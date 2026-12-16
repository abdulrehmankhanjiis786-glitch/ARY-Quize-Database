/* ==========================================================================
   firebase-features.js — Semester management, monthly consistency, Personal
   Question Bank, weekly/monthly leaderboards. Runs on the existing Firebase
   Realtime Database (no new services, no cost, no email).

   New database nodes (all additive — nothing existing is changed):
     semesterRequests/{id}            student requests + admin decisions
     students/{id}/Semester           current semester (new optional field)
     students/{id}/HideName           optional leaderboard privacy flag
     settings/consistency             { Threshold, OpenToAll }
     personalBank/{studentId}/mastered/{key}   mistakes answered correctly on retry
     personalBank/{studentId}/tests/{id}       monthly improvement test results
   ========================================================================== */
function fxPad(n) { return String(n).padStart(2, '0'); }
function fxMonthKey(d) { return d.getFullYear() + '-' + fxPad(d.getMonth() + 1); }
function fxMonthLabel(key) { var p = key.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, 1).toLocaleString('en', { month: 'short', year: 'numeric' }); }
function fxLastMonths(n) { var out = [], d = new Date(); d.setDate(1); for (var i = 0; i < n; i++) { out.unshift(fxMonthKey(d)); d.setMonth(d.getMonth() - 1); } return out; }
function fxSemNum(s) { var m = String(s || '').match(/\d+/); return m ? Number(m[0]) : null; }
function fxNorm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function fxSemMatch(quizSem, studentSem) {
  if (isEmpty(quizSem) || isEmpty(studentSem)) return true;      // untagged quiz or student => no filtering
  var a = fxSemNum(quizSem), b = fxSemNum(studentSem);
  return (a !== null && b !== null) ? a === b : fxNorm(quizSem) === fxNorm(studentSem);
}
function fxHash(str) { var h = 5381; str = String(str); for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return 'q' + h.toString(36); }
function fxStamp(r) { return new Date((r.Date || '1970-01-01') + 'T' + (r.Time || '00:00:00')).getTime() || 0; }

/* ---------------- SEMESTER CORE (single source of truth) ----------------
   A student's ENROLLED semester is the number in Class ("BSN - Semester 4"), falling back to the
   Semester field — both are always written together. Quizzes carry Semester as a number string.
   Every result stores the Semester it belongs to; older results are resolved from their quiz,
   then from the student's semesterLog (upgrade history). Nothing is ever deleted or rewritten. */
function fxStudentSem(st) {
  if (!st) return null;
  var m = String(st.Class || '').match(/semester\s*(\d+)/i);
  return m ? Number(m[1]) : fxSemNum(st.Semester);
}
function fxClassWithSem(cls, n) {
  cls = String(cls || '');
  return /semester\s*\d+/i.test(cls) ? cls.replace(/(semester\s*)\d+/i, '$1' + n) : (cls ? cls + ' - ' : 'BSN - ') + 'Semester ' + n;
}
async function fxSetEnrolledSemester(studentId, st, n, by, extra) {
  var now = new Date(), from = fxStudentSem(st), upd = { Semester: 'Semester ' + n, Class: fxClassWithSem(st.Class, n) };
  await db.ref('students/' + studentId).update(upd);
  var id = fbGenerateId('SLG');
  await db.ref('semesterLog/' + studentId + '/' + id).set(Object.assign({ From: from, To: n, Date: fbFormatDate(now), Time: fbFormatTime(now), By: by }, extra || {}));
}
/* Resolve which semester a student is viewing. Default (blank / "current") = enrolled semester.
   Only semesters 1..current are authorised; anything else is refused. */
async function fxResolveView(p) {
  var st = (await db.ref('students/' + p.studentId).once('value')).val();
  if (!st) return { ok: false, response: jsonResponse(false, 'Student not found.') };
  var cur = fxStudentSem(st), want = p.semester;
  if (want === undefined || want === null || want === '' || String(want).toLowerCase() === 'current') return { ok: true, student: st, current: cur, num: cur, isCurrent: true };
  var n = fxSemNum(want);
  if (n === null || cur === null || n < 1 || n > cur) return { ok: false, response: jsonResponse(false, 'You are not authorized to view that semester.') };
  return { ok: true, student: st, current: cur, num: n, isCurrent: n === cur };
}
function fxInView(quizSem, view) { if (view.num === null) return true; if (quizSem === null) return view.isCurrent; return quizSem === view.num; }
async function fxQuizSemMap() { var all = (await db.ref('quizSettings').once('value')).val() || {}, m = {}; Object.keys(all).forEach(function (k) { m[k] = fxSemNum(all[k].Semester); }); return m; }
function fxLogList(logNode) { return Object.values(logNode || {}).map(function (l) { return { at: fxStamp({ Date: l.Date, Time: l.Time }), from: l.From === undefined ? null : l.From, to: Number(l.To) }; }).sort(function (a, b) { return a.at - b.at; }); }
function fxEffectiveSem(r, quizSems, log, cur) {
  if (r.Semester !== undefined && r.Semester !== null && r.Semester !== '') return fxSemNum(r.Semester);
  var q = quizSems[r.QuizName]; if (q !== undefined && q !== null) return q;
  if (log && log.length) { var t = fxStamp(r), sem = log[0].from !== null ? log[0].from : log[0].to - 1; log.forEach(function (pt) { if (t >= pt.at) sem = pt.to; }); return sem; }
  return cur;
}
/* The student's results that belong to the viewed semester (each row gets its effective Semester). */
async function fxResultsInView(studentId, view) {
  var rows = (await fbGetAll('results')).filter(function (r) { return r.StudentID === studentId; });
  var quizSems = await fxQuizSemMap(), log = fxLogList((await db.ref('semesterLog/' + studentId).once('value')).val()), out = [];
  rows.forEach(function (r) {
    var sem = fxEffectiveSem(r, quizSems, log, view.current);
    if (view.num !== null && (sem === null ? !view.isCurrent : sem !== view.num)) return;
    out.push(Object.assign({}, r, { Semester: sem === null ? '' : String(sem) }));
  });
  return out;
}
/* Write the quiz's Semester onto each of its questions (additive; safe to repeat). */
async function fxTagQuestions(quizName) {
  var settings = (await db.ref('quizSettings/' + quizName).once('value')).val(); if (!settings) return 0;
  var sem = fxSemNum(settings.Semester); if (sem === null) return 0;
  var qs = (await db.ref('quizzes/' + quizName + '/questions').once('value')).val(); if (!qs) return 0;
  var upd = {}, n = 0; Object.keys(qs).forEach(function (k) { if (qs[k] && String(qs[k].Semester) !== String(sem)) { upd[k + '/Semester'] = String(sem); n++; } });
  if (n) await db.ref('quizzes/' + quizName + '/questions').update(upd);
  return n;
}

async function fxGetConsistencySettings() {
  var v = (await db.ref('settings/consistency').once('value')).val() || {};
  var t = Number(v.Threshold); if (isNaN(t) || t <= 0 || t > 100) t = 90;
  return { threshold: t, openToAll: v.OpenToAll === true };
}

/* Consistency = attempted eligible quizzes / total eligible quizzes (per month). Not days, not streaks.
   A quiz is eligible for a month when: it was created in that month, is Published (so Draft/Archived/
   cancelled quizzes are excluded), matches the student's semester, and is not expired — an expired quiz is
   excluded unless the student did attempt it. */
function fxConsistencyForMonth(student, monthKey, allSettings, attemptedNames, semNum, isCur) {
  if (semNum === undefined) { semNum = fxStudentSem(student); isCur = true; }
  var eligible = [], attempted = 0;
  Object.keys(allSettings || {}).forEach(function (name) {
    var s = allSettings[name]; if (!s) return;
    if (fbGetEffectiveReviewStatus(s) !== 'Published') return;
    if (String(s.CreatedDate || '').slice(0, 7) !== monthKey) return;
    var qsn = fxSemNum(s.Semester);
    if (semNum !== null && qsn !== null && qsn !== semNum) return;
    if (qsn === null && isCur === false) return;                  // untagged quizzes belong to the current semester
    var did = !!attemptedNames[name];
    if (fbIsQuizExpired(s) && !did) return;
    eligible.push({ name: name, attempted: did });
    if (did) attempted++;
  });
  return { month: monthKey, label: fxMonthLabel(monthKey), eligible: eligible.length, attempted: attempted,
    pct: eligible.length ? Math.round(attempted / eligible.length * 1000) / 10 : null, quizzes: eligible };
}

async function fxStudentConsistency(student, viewNum, isCur) {
  var settings = await fxGetConsistencySettings();
  var allSettings = (await db.ref('quizSettings').once('value')).val() || {};
  var results = (await fbGetAll('results')).filter(function (r) { return r.StudentID === student.StudentID; });
  var names = {}; results.forEach(function (r) { names[r.QuizName] = true; });
  var months = fxLastMonths(6).map(function (m) { return fxConsistencyForMonth(student, m, allSettings, names, viewNum === undefined ? undefined : viewNum, isCur); });
  var cur = months[months.length - 1], prev = months[months.length - 2];
  var ok = function (m) { return m && m.pct !== null && m.pct >= settings.threshold; };
  var eligible = settings.openToAll || ok(cur) || ok(prev);
  var reason = settings.openToAll ? 'Open to all students right now.' : ok(cur) ? 'You meet the target this month.' : ok(prev) ? 'You met the target last month.' : 'Attempt at least ' + settings.threshold + '% of this month\u2019s quizzes to unlock it.';
  return { settings: settings, months: months, current: cur, previous: prev, eligible: eligible, reason: reason };
}

/* ---------------- SEMESTERS ---------------- */
async function fbFxSemesterInfo(p) {
  var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  var st = (await db.ref('students/' + p.studentId).once('value')).val();
  if (!st) return jsonResponse(false, 'Student not found.');
  var cur = fxStudentSem(st);
  var reqs = (await fbGetAll('semesterRequests')).filter(function (r) { return r.StudentID === p.studentId; });
  reqs.sort(function (a, b) { return fxStamp({ Date: b.RequestedDate, Time: b.RequestedTime }) - fxStamp({ Date: a.RequestedDate, Time: a.RequestedTime }); });
  var celebration = reqs.filter(function (r) { return r.Status === 'Approved' && r.Celebrated !== true; })[0] || null;
  var authorized = []; if (cur !== null) for (var i = cur; i >= 1; i--) authorized.push(i);
  return jsonResponse(true, 'OK', { semester: cur === null ? '' : 'Semester ' + cur, currentNumber: cur, nextNumber: (cur !== null && cur < 8) ? cur + 1 : null,
    authorized: authorized, className: st.Class || '', studentName: st.Name, requests: reqs,
    hasPending: reqs.some(function (r) { return r.Status === 'Pending'; }), celebration: celebration });
}
async function fbFxRequestSemester(p) {
  var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  var st = (await db.ref('students/' + p.studentId).once('value')).val();
  if (!st) return jsonResponse(false, 'Student not found.');
  if (st.Status !== 'Approved') return jsonResponse(false, 'Your account must be approved first.');
  var cur = fxStudentSem(st);
  if (cur === null) return jsonResponse(false, 'Your semester is not set yet. Please ask the admin to assign it.');
  if (cur >= 8) return jsonResponse(false, 'You are already in the final semester.');
  var existing = (await fbGetAll('semesterRequests')).filter(function (r) { return r.StudentID === p.studentId && r.Status === 'Pending'; });
  if (existing.length) return jsonResponse(false, 'You already have a pending request.');
  var id = fbGenerateId('SEM'), now = new Date();      // students can only ask for the NEXT semester
  await db.ref('semesterRequests/' + id).set({ RequestID: id, StudentID: p.studentId, StudentName: st.Name, Class: st.Class || '',
    FromSemester: 'Semester ' + cur, ToSemester: 'Semester ' + (cur + 1), Note: p.note || '', Status: 'Pending',
    RequestedDate: fbFormatDate(now), RequestedTime: fbFormatTime(now), Celebrated: false });
  return jsonResponse(true, 'Request sent to the admin.', { requestId: id });
}
async function fbFxListSemesterRequests(p) {
  var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response;
  var rows = await fbGetAll('semesterRequests');
  rows.sort(function (a, b) { return fxStamp({ Date: b.RequestedDate, Time: b.RequestedTime }) - fxStamp({ Date: a.RequestedDate, Time: a.RequestedTime }); });
  return jsonResponse(true, 'OK', { requests: rows });
}
async function fbFxDecideSemester(p) {
  var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response;
  var missing = validateRequired(p, ['requestId', 'decision']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  if (['Approved', 'Rejected'].indexOf(p.decision) === -1) return jsonResponse(false, 'Decision must be Approved or Rejected.');
  var ref = db.ref('semesterRequests/' + p.requestId), req = (await ref.once('value')).val();
  if (!req) return jsonResponse(false, 'Request not found.');
  if (req.Status !== 'Pending') return jsonResponse(false, 'This request was already ' + req.Status.toLowerCase() + '.');
  var now = new Date(), toN = fxSemNum(req.ToSemester), st = (await db.ref('students/' + req.StudentID).once('value')).val();
  if (p.decision === 'Approved') {
    if (!st) return jsonResponse(false, 'Student record not found.');
    var cur = fxStudentSem(st);
    if (toN === null || (cur !== null && toN <= cur)) return jsonResponse(false, 'This request is outdated: the student is already in Semester ' + cur + '. Reject it instead.');
    await fxSetEnrolledSemester(req.StudentID, st, toN, 'approval', { RequestID: p.requestId });   // Class + Semester updated together; old data untouched
  }
  await ref.update({ Status: p.decision, AdminNote: p.note || '', DecidedDate: fbFormatDate(now), DecidedTime: fbFormatTime(now), Celebrated: false });
  var nid = fbGenerateId('NTF');
  await db.ref('notifications/' + nid).set({ NotificationID: nid, TargetType: 'Student', TargetValue: req.StudentID, Status: 'Active',
    Title: p.decision === 'Approved' ? 'Semester upgrade approved \uD83C\uDF89' : 'Semester request not approved',
    Message: p.decision === 'Approved' ? 'Congratulations! You are now in ' + req.ToSemester + '. Your previous semesters stay available (read-only) in the Semester section.'
      : 'Your request for ' + req.ToSemester + ' was not approved.' + (p.note ? ' Note: ' + p.note : ''),
    CreatedDate: fbFormatDate(now), CreatedTime: fbFormatTime(now) });
  return jsonResponse(true, 'Request ' + p.decision.toLowerCase() + '.');
}
async function fbFxMarkCelebrated(p) {
  if (isEmpty(p.requestId)) return jsonResponse(false, 'Missing requestId.');
  await db.ref('semesterRequests/' + p.requestId).update({ Celebrated: true });
  return jsonResponse(true, 'OK');
}
async function fbFxSetStudentSemester(p) {
  var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response;
  var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  var st = (await db.ref('students/' + p.studentId).once('value')).val(); if (!st) return jsonResponse(false, 'Student not found.');
  var n = fxSemNum(p.semester);
  if (n === null || n < 1 || n > 8) return jsonResponse(false, 'Choose a semester between 1 and 8.');
  await fxSetEnrolledSemester(p.studentId, st, n, 'admin');
  return jsonResponse(true, 'Semester updated to Semester ' + n + '.');
}
/* One-time (repeatable) tagging of existing data: adds Semester to questions and to results that lack it. */
async function fbFxBackfillSemesters(p) {
  var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response;
  var quizzes = Object.keys((await db.ref('quizSettings').once('value')).val() || {}), qn = 0;
  for (var i = 0; i < quizzes.length; i++) qn += await fxTagQuestions(quizzes[i]);
  var quizSems = await fxQuizSemMap(), students = {}; (await fbGetAll('students')).forEach(function (s) { students[s.StudentID] = s; });
  var logs = (await db.ref('semesterLog').once('value')).val() || {}, results = await fbGetAll('results'), upd = {}, rn = 0, skipped = 0;
  results.forEach(function (r) {
    if (r.Semester !== undefined && r.Semester !== null && r.Semester !== '') return;
    var st = students[r.StudentID], sem = fxEffectiveSem(r, quizSems, fxLogList(logs[r.StudentID]), fxStudentSem(st));
    if (sem === null) { skipped++; return; } upd[r.ResultID + '/Semester'] = String(sem); rn++;
  });
  var keys = Object.keys(upd); for (var k = 0; k < keys.length; k += 400) { var part = {}; keys.slice(k, k + 400).forEach(function (x) { part[x] = upd[x]; }); await db.ref('results').update(part); }
  return jsonResponse(true, 'Tagged ' + qn + ' questions and ' + rn + ' results with their semester.' + (skipped ? ' ' + skipped + ' results could not be matched (no semester known).' : ''), { questions: qn, results: rn, skipped: skipped });
}

/* ---------------- CONSISTENCY ---------------- */
async function fbFxMyConsistency(p) {
  var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  var st = (await db.ref('students/' + p.studentId).once('value')).val();
  if (!st) return jsonResponse(false, 'Student not found.');
  st.StudentID = p.studentId;
  var view = await fxResolveView(p); if (!view.ok) return view.response;
  var c = await fxStudentConsistency(st, view.num, view.isCurrent);
  c.eligible = (await fxStudentConsistency(st)).eligible;     // benefit status always follows the CURRENT semester
  return jsonResponse(true, 'OK', Object.assign({ semester: view.num === null ? '' : 'Semester ' + view.num, readOnly: !view.isCurrent }, c));
}
async function fbFxAdminConsistency(p) {
  var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response;
  var month = p.month || fxMonthKey(new Date());
  var settings = await fxGetConsistencySettings();
  var allSettings = (await db.ref('quizSettings').once('value')).val() || {};
  var students = (await fbGetAll('students')).filter(function (s) { return s.Status === 'Approved'; });
  var results = await fbGetAll('results'), byStudent = {};
  results.forEach(function (r) { (byStudent[r.StudentID] = byStudent[r.StudentID] || {})[r.QuizName] = true; });
  var rows = students.map(function (s) {
    var m = fxConsistencyForMonth(s, month, allSettings, byStudent[s.StudentID] || {});
    return { studentId: s.StudentID, name: s.Name, className: s.Class || '', semester: fxStudentSem(s) === null ? '' : 'Semester ' + fxStudentSem(s), eligible: m.eligible, attempted: m.attempted, pct: m.pct,
      qualifies: m.pct !== null && m.pct >= settings.threshold };
  });
  rows.sort(function (a, b) { return (b.pct === null ? -1 : b.pct) - (a.pct === null ? -1 : a.pct) || a.name.localeCompare(b.name); });
  return jsonResponse(true, 'OK', { month: month, label: fxMonthLabel(month), settings: settings, rows: rows });
}
async function fbFxSaveConsistencySettings(p) {
  var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response;
  var t = Number(p.threshold); if (isNaN(t) || t < 1 || t > 100) return jsonResponse(false, 'Threshold must be between 1 and 100.');
  await db.ref('settings/consistency').set({ Threshold: t, OpenToAll: p.openToAll === true });
  return jsonResponse(true, 'Settings saved.');
}

/* ---------------- PERSONAL QUESTION BANK ---------------- */
async function fxPqbAccess(studentId) {
  var st = (await db.ref('students/' + studentId).once('value')).val();
  if (!st) return { ok: false, response: jsonResponse(false, 'Student not found.') };
  st.StudentID = studentId;
  var c = await fxStudentConsistency(st);
  if (!c.eligible) return { ok: false, response: jsonResponse(false, c.reason, { locked: true, consistency: c }) };
  return { ok: true, student: st, consistency: c };
}
async function fbFxMistakes(p) {
  var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  var acc = await fxPqbAccess(p.studentId); if (!acc.ok) return acc.response;
  var view = await fxResolveView(p); if (!view.ok) return view.response;
  var results = (await fxResultsInView(p.studentId, view)).sort(function (a, b) { return fxStamp(a) - fxStamp(b); });
  var mastered = (await db.ref('personalBank/' + p.studentId + '/mastered').once('value')).val() || {};
  var tests = Object.values((await db.ref('personalBank/' + p.studentId + '/tests').once('value')).val() || {}).sort(function (a, b) { return fxStamp({ Date: a.Date, Time: a.Time }) - fxStamp({ Date: b.Date, Time: b.Time }); });
  var map = {}, subj = {};
  results.forEach(function (r) {
    var sj = r.Subject || 'General'; (subj[sj] = subj[sj] || { sum: 0, n: 0 }); subj[sj].sum += Number(r.Percentage) || 0; subj[sj].n++;
    (r.AnswerDetails || []).forEach(function (a) {
      var key = fxHash(r.QuizName + '|' + a.question);
      if (a.status === 'Correct') { if (map[key]) map[key].lastCorrect = true; return; }
      map[key] = { key: key, quizName: r.QuizName, subject: sj, date: r.Date, question: a.question, optionA: a.optionA, optionB: a.optionB, optionC: a.optionC,
        optionD: a.optionD, optionE: a.optionE || '', correctAnswer: a.correctAnswer, selected: a.selected, status: a.status, explanation: a.explanation || '',
        timesWrong: ((map[key] && map[key].timesWrong) || 0) + 1, lastCorrect: false };
    });
  });
  var weakSubjects = Object.keys(subj).map(function (k) { return { subject: k, avg: subj[k].sum / subj[k].n }; }).sort(function (a, b) { return a.avg - b.avg; }).slice(0, 3).map(function (s) { return s.subject; });
  var all = Object.values(map), open = all.filter(function (m) { return !m.lastCorrect && !mastered[m.key]; });
  open.forEach(function (m) { m.weak = weakSubjects.indexOf(m.subject) !== -1; });
  open.sort(function (a, b) { return (b.weak ? 1 : 0) - (a.weak ? 1 : 0) || b.timesWrong - a.timesWrong; });
  return jsonResponse(true, 'OK', { readOnly: !view.isCurrent, semester: view.num, mistakes: open, totalMistakesEver: all.length, masteredCount: all.length - open.length, weakSubjects: weakSubjects,
    tests: tests, consistency: acc.consistency });
}
async function fbFxRecordPractice(p) {
  var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
  var acc = await fxPqbAccess(p.studentId); if (!acc.ok) return acc.response;
  var vw = await fxResolveView(p); if (!vw.ok) return vw.response;
  if (!vw.isCurrent) return jsonResponse(false, 'Previous semesters are read-only. Nothing was saved.');
  var items = Array.isArray(p.items) ? p.items : [], correct = 0, updates = {};
  items.forEach(function (i) { if (i && i.key && /^q[a-z0-9]+$/.test(i.key) && i.correct === true) { updates['mastered/' + i.key] = true; correct++; } });
  var now = new Date();
  if (p.mode === 'monthly_test' && items.length) {
    var tid = fbGenerateId('PT');
    updates['tests/' + tid] = { Date: fbFormatDate(now), Time: fbFormatTime(now), Month: fxMonthKey(now), Total: items.length, Correct: correct, Percentage: Math.round(correct / items.length * 1000) / 10 };
  }
  if (Object.keys(updates).length) await db.ref('personalBank/' + p.studentId).update(updates);
  return jsonResponse(true, 'Practice saved.', { correct: correct, total: items.length });
}

/* ---------------- PERIOD LEADERBOARD ---------------- */
function fxPeriodRange(period) {
  var now = new Date(), start = null;
  if (period === 'week') { var dow = (now.getDay() + 6) % 7; start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow); }
  else if (period === 'month') start = new Date(now.getFullYear(), now.getMonth(), 1);
  return start ? fbFormatDate(start) : null;
}
async function fbFxPeriodLeaderboard(p) {
  var period = ['week', 'month', 'semester', 'overall'].indexOf(p.period) === -1 ? 'overall' : p.period;
  var students = await fbGetAll('students'), sMap = {};
  students.forEach(function (s) { sMap[s.StudentID] = s; });
  var viewer = p.studentId ? sMap[p.studentId] : null, from = fxPeriodRange(period);
  var rows = (await fbGetAll('results')).filter(function (r) { return !from || (r.Date >= from); });
  var lbMeta = null;
  if (p.studentId) {                                   // students only ever see the semester they are viewing (default: current)
    var view = await fxResolveView(p); if (!view.ok) return view.response;
    if (view.num === null) return jsonResponse(true, 'OK', { period: period, rows: [], you: null, note: 'No semester assigned to you yet.' });
    var qsm = await fxQuizSemMap(), logs = (await db.ref('semesterLog').once('value')).val() || {};
    rows = rows.filter(function (r) { var s = sMap[r.StudentID]; return s && fxEffectiveSem(r, qsm, fxLogList(logs[r.StudentID]), fxStudentSem(s)) === view.num; });
  }
  var g = {};
  rows.forEach(function (r) { var s = sMap[r.StudentID]; if (!s || s.Status !== 'Approved') return;
    var x = g[r.StudentID] = g[r.StudentID] || { sum: 0, marks: 0, n: 0 }; x.sum += Number(r.Percentage) || 0; x.marks += Number(r.Score) || 0; x.n++; });
  var list = Object.keys(g).map(function (id) { var s = sMap[id], x = g[id], hide = s.HideName === true && id !== p.studentId && !p.adminView;
    return { studentId: id, name: hide ? 'Anonymous student' : s.Name, photo: hide ? '' : (s.Photo || ''), avg: Math.round(x.sum / x.n * 100) / 100, marks: x.marks, quizzes: x.n, hidden: s.HideName === true }; });
  list.sort(function (a, b) { return b.avg - a.avg || b.marks - a.marks || b.quizzes - a.quizzes; });
  list.forEach(function (r, i) { r.rank = i + 1; });
  var you = p.studentId ? (list.filter(function (r) { return r.studentId === p.studentId; })[0] || null) : null;
  return jsonResponse(true, 'OK', { period: period, from: from, rows: list.slice(0, 20), total: list.length, you: you, hideName: viewer ? viewer.HideName === true : false, semesterView: lbMeta });
}
async function fbFxSetHideName(p) {
  if (isEmpty(p.studentId)) return jsonResponse(false, 'Missing studentId.');
  await db.ref('students/' + p.studentId).update({ HideName: p.hide === true });
  return jsonResponse(true, 'Saved.');
}

Object.assign(FIREBASE_ACTIONS, {
  fxSemesterInfo: fbFxSemesterInfo, fxRequestSemester: fbFxRequestSemester, fxListSemesterRequests: fbFxListSemesterRequests,
  fxDecideSemester: fbFxDecideSemester, fxMarkCelebrated: fbFxMarkCelebrated, fxSetStudentSemester: fbFxSetStudentSemester,
  fxMyConsistency: fbFxMyConsistency, fxAdminConsistency: fbFxAdminConsistency, fxSaveConsistencySettings: fbFxSaveConsistencySettings,
  fxBackfillSemesters: fbFxBackfillSemesters, fxMistakes: fbFxMistakes, fxRecordPractice: fbFxRecordPractice, fxPeriodLeaderboard: fbFxPeriodLeaderboard, fxSetHideName: fbFxSetHideName
});

/* Keep every question's Semester in step with its quiz whenever quizzes are created or edited. */
['createQuiz', 'updateQuizQuestions'].forEach(function (name) {
  var orig = FIREBASE_ACTIONS[name]; if (!orig) return;
  FIREBASE_ACTIONS[name] = async function (p) { var r = await orig(p); try { if (p && p.quizName) await fxTagQuestions(p.quizName); } catch (e) { /* non-fatal */ } return r; };
});
