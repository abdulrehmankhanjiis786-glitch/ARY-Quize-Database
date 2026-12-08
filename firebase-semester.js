/* ==========================================================================
   firebase-semester.js — Semester Management System (backend layer)

   This EXTENDS the existing semester feature in firebase-features.js
   (semesterRequests + students/{id}/Semester). It is not a second system.

   Data model (all additive — nothing is renamed or deleted):
     students/{id}/Semester            "Semester 4"  — the ONE source of truth for the enrolled semester.
                                       Older students without it fall back to the number in Class ("BSN - Semester 3").
     students/{id}/SemesterHistory/{requestId}   audit trail: From, To, Date, DecidedBy, Source
     results/{id}/Semester             "3"  — semester the attempt belongs to (same format quizSettings uses)
     results/{id}/SemesterLabel        "Semester 3"
     results/{id}/StudentSemester      "3"  — the student's enrolled semester when they made the attempt
     quizSettings/{quiz}/Semester      "3"  — already existed

   Rules enforced here (the Firebase layer every page goes through):
     * Default view is always the student's CURRENT semester.
     * A student may only view their current semester or earlier ones; never a later one.
     * Previous semesters are read-only: no attempts, no practice saving.
     * Promotion never deletes or edits old data. It only stamps old results that had no tag yet
       with the semester the student is leaving, so they stay in that semester forever.
     * Untagged quizzes (legacy) stay visible in the current semester, as they did before.
   ========================================================================== */
var SEM_MAX = 8;

function semNum(v) {
  var m = String(v === undefined || v === null ? '' : v).match(/\d+/);
  if (!m) return null;
  var n = Number(m[0]);
  return (n >= 1 && n <= SEM_MAX) ? n : null;
}
function semLabel(n) { return 'Semester ' + n; }
/* Number from a Class string such as "BSN - Semester 3" or "BSN 3rd semester". Never guesses from other digits. */
function semFromClass(cls) {
  var s = String(cls || ''), m = s.match(/semester\s*(\d+)/i) || s.match(/(\d+)\s*(?:st|nd|rd|th)?\s*semester/i);
  if (!m) return null;
  var n = Number(m[1]);
  return (n >= 1 && n <= SEM_MAX) ? n : null;
}
function semClassLabel(cls) { var n = semFromClass(cls); return n === null ? '' : semLabel(n); }
function semStudentCurrent(st) {
  if (!st) return null;
  var n = semNum(st.Semester);
  return n !== null ? n : semFromClass(st.Class);
}
function semEffectiveLabel(st) { var n = semStudentCurrent(st); return n === null ? '' : semLabel(n); }
function semRebuildClass(cls, n) {
  var s = String(cls || '');
  if (/semester\s*\d+/i.test(s)) return s.replace(/(semester\s*)\d+/i, '$1' + n);
  if (/\d+\s*(?:st|nd|rd|th)?\s*semester/i.test(s)) return s.replace(/\d+(\s*(?:st|nd|rd|th)?\s*semester)/i, n + '$1');
  return s;
}

/* requested: undefined | '' | 'current' | 1..8  ->  a resolved, authorised view or {ok:false} */
function semResolveView(st, requested) {
  var cur = semStudentCurrent(st);
  var wantsCurrent = (requested === undefined || requested === null || requested === '' || requested === 'current');
  if (wantsCurrent) return { ok: true, current: cur, viewNum: cur, isCurrent: true, readOnly: false, unfiltered: cur === null };
  var req = semNum(requested);
  if (req === null) return { ok: false, message: 'Invalid semester selection.' };
  if (cur === null) return { ok: false, message: 'Your semester has not been set yet, so only the current view is available.' };
  if (req === cur) return { ok: true, current: cur, viewNum: cur, isCurrent: true, readOnly: false, unfiltered: false };
  if (req > cur) return { ok: false, message: 'You are not authorised to view ' + semLabel(req) + '.' };
  return { ok: true, current: cur, viewNum: req, isCurrent: false, readOnly: true, unfiltered: false };
}
function semMeta(view) {
  return { currentNum: view.current, currentLabel: view.current ? semLabel(view.current) : '', viewNum: view.viewNum,
    viewLabel: view.viewNum ? semLabel(view.viewNum) : '', isCurrent: view.isCurrent, readOnly: view.readOnly };
}
/* The semester a result belongs to: its own stamp, else its quiz's tag, else (legacy) the owner's current semester. */
function semOfResult(r, quizSettings, st) {
  var n = semNum(r && r.Semester);
  if (n !== null) return n;
  var qs = quizSettings && r ? quizSettings[r.QuizName] : null;
  n = qs ? semNum(qs.Semester) : null;
  if (n !== null) return n;
  return semStudentCurrent(st);
}
function semQuizVisible(quizNum, view) {
  if (view.unfiltered) return true;
  if (quizNum === null) return view.isCurrent;        // untagged legacy quiz: current semester only
  return quizNum === view.viewNum;
}
async function semLoadStudent(studentId) {
  if (isEmpty(studentId)) return null;
  var st = (await db.ref('students/' + studentId).once('value')).val();
  if (st) st.StudentID = studentId;
  return st;
}
async function semGetQuizSettings() { return (await db.ref('quizSettings').once('value')).val() || {}; }

/* Filters a list of results for a student's view. Used by the other modules too. */
async function semFilterResults(rows, st, requested) {
  var view = semResolveView(st, requested);
  if (!view.ok) return { ok: false, message: view.message };
  if (view.unfiltered) return { ok: true, rows: rows, view: view };
  var qs = await semGetQuizSettings();
  return { ok: true, view: view, rows: rows.filter(function (r) { return semOfResult(r, qs, st) === view.viewNum; }) };
}

/* Builds the multi-path update that moves a student to a new semester. Nothing is deleted:
   old results that were never tagged are stamped with the semester being left, so they stay behind. */
async function semPromotionUpdates(studentId, st, toNum, info) {
  var cur = semStudentCurrent(st), up = {}, base = 'students/' + studentId + '/';
  var now = new Date(), qs = await semGetQuizSettings();
  up[base + 'Semester'] = semLabel(toNum);
  var newClass = semRebuildClass(st.Class, toNum);
  if (!isEmpty(st.Class) && newClass !== st.Class) up[base + 'Class'] = newClass;
  var hid = (info && info.id) || fbGenerateId('SH');
  up[base + 'SemesterHistory/' + hid] = { From: cur === null ? '' : semLabel(cur), To: semLabel(toNum), Date: fbFormatDate(now), Time: fbFormatTime(now),
    DecidedBy: (info && info.by) || '', Source: (info && info.source) || '', RequestID: (info && info.requestId) || '' };
  var resSnap = (await db.ref('results').once('value')).val() || {};
  Object.keys(resSnap).forEach(function (rid) {
    var r = resSnap[rid]; if (!r || r.StudentID !== studentId || semNum(r.Semester) !== null) return;
    var qn = qs[r.QuizName] ? semNum(qs[r.QuizName].Semester) : null;
    var n = qn !== null ? qn : cur;
    if (n === null) return;
    up['results/' + rid + '/Semester'] = String(n);
    up['results/' + rid + '/SemesterLabel'] = semLabel(n);
    up['results/' + rid + '/StudentSemester'] = String(cur === null ? n : cur);
  });
  return up;
}

(function () {
  var A = FIREBASE_ACTIONS;
  var orig = {};
  ['getQuizzes', 'getQuizQuestions', 'submitQuiz', 'getStudentResults', 'getStudentDashboard', 'getLeaderboard', 'fxRecordPractice',
    'studentLogin', 'getStudentProfile', 'updateStudentProfile'].forEach(function (k) { orig[k] = A[k]; });

  /* ---------- Quizzes list (student): scoped by semester ---------- */
  A.getQuizzes = async function (p) {
    p = p || {};
    if (isEmpty(p.studentId)) return orig.getQuizzes(p);            // public home page list is unchanged
    var st = await semLoadStudent(p.studentId); if (!st) return jsonResponse(false, 'Student not found.');
    var view = semResolveView(st, p.semesterView); if (!view.ok) return jsonResponse(false, view.message);
    var meta = semMeta(view);
    var myResults = (await fbGetAll('results')).filter(function (r) { return r.StudentID === p.studentId; });
    var tried = {}; myResults.forEach(function (r) { tried[r.QuizName] = true; });

    if (view.isCurrent) {
      var base = await orig.getQuizzes({});
      var list = (base.data.quizzes || []).filter(function (q) { return semQuizVisible(semNum(q.semester), view); })
        .map(function (q) { return Object.assign({}, q, { attempted: !!tried[q.quizName], readOnly: false }); });
      return jsonResponse(true, 'OK', { quizzes: list, semesterView: meta, readOnly: false });
    }
    // Previous semester: that semester's published quizzes (even if expired now) plus anything the student attempted. View only.
    var all = await semGetQuizSettings(), names = Object.keys(all).filter(function (n) {
      var s = all[n]; if (!s || semNum(s.Semester) !== view.viewNum) return false;
      return fbGetEffectiveReviewStatus(s) === 'Published' || tried[n];
    });
    var out = await Promise.all(names.map(async function (n) {
      var s = all[n], qn = (await db.ref('quizzes/' + n + '/questions').once('value')).val() || [];
      return { quizName: n, subject: s.Subject || '', semester: s.Semester || '', quizType: s.QuizType || 'Regular', durationMinutes: s.DurationMinutes || 30,
        allowMultipleAttempts: false, expiryDate: s.ExpiryDate || '', expiryTime: s.ExpiryTime || '', questionCount: qn.length, attempted: !!tried[n], readOnly: true };
    }));
    return jsonResponse(true, 'OK', { quizzes: out, semesterView: meta, readOnly: true });
  };

  /* ---------- Attempts: only quizzes of the CURRENT semester ---------- */
  async function guardCurrentSemesterQuiz(p) {
    if (isEmpty(p.studentId) || isEmpty(p.quizName)) return null;
    var st = await semLoadStudent(p.studentId); if (!st) return null;
    var settings = (await db.ref('quizSettings/' + p.quizName).once('value')).val(); if (!settings) return null;
    var cur = semStudentCurrent(st), qn = semNum(settings.Semester);
    if (cur !== null && qn !== null && qn !== cur) {
      return jsonResponse(false, qn < cur ? 'This quiz belongs to ' + semLabel(qn) + ', which is read-only. You can only attempt ' + semLabel(cur) + ' quizzes.'
        : 'This quiz belongs to ' + semLabel(qn) + ', which you are not authorised to access yet.');
    }
    return null;
  }
  A.getQuizQuestions = async function (p) { var g = await guardCurrentSemesterQuiz(p || {}); return g || orig.getQuizQuestions(p); };
  A.submitQuiz = async function (p) {
    p = p || {};
    var g = await guardCurrentSemesterQuiz(p); if (g) return g;
    var res = await orig.submitQuiz(p);
    if (res && res.success && res.data && res.data.resultId) {
      try {
        var st = await semLoadStudent(p.studentId), settings = (await db.ref('quizSettings/' + p.quizName).once('value')).val() || {};
        var cur = semStudentCurrent(st), qn = semNum(settings.Semester), n = qn !== null ? qn : cur;
        if (n !== null) {
          await db.ref('results/' + res.data.resultId).update({ Semester: String(n), SemesterLabel: semLabel(n), StudentSemester: String(cur === null ? n : cur) });
        }
      } catch (e) { console.error('Could not stamp semester on result (it still resolves through its quiz tag):', e); }
    }
    return res;
  };

  /* ---------- Results / dashboard / leaderboard: scoped ---------- */
  A.getStudentResults = async function (p) {
    p = p || {};
    if (isEmpty(p.studentId)) return orig.getStudentResults(p);
    var st = await semLoadStudent(p.studentId); if (!st) return jsonResponse(false, 'Student not found.');
    var mine = (await fbGetAll('results')).filter(function (r) { return r.StudentID === p.studentId; });
    var f = await semFilterResults(mine, st, p.semesterView); if (!f.ok) return jsonResponse(false, f.message);
    return jsonResponse(true, 'OK', { results: f.rows, semesterView: semMeta(f.view), readOnly: f.view.readOnly });
  };
  A.getStudentDashboard = async function (p) {
    p = p || {};
    var missing = validateRequired(p, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
    var rr = await A.getStudentResults(p); if (!rr.success) return rr;
    var mine = rr.data.results, total = 0, best = null;
    mine.forEach(function (r) { total += Number(r.Percentage) || 0; if (best === null || Number(r.Percentage) > Number(best.Percentage)) best = r; });
    var qr = await A.getQuizzes(p); if (!qr.success) return qr;
    mine.sort(function (a, b) { return fxStamp(a) - fxStamp(b); });
    return jsonResponse(true, 'OK', { quizzesTaken: mine.length, averagePercentage: mine.length ? Math.round((total / mine.length) * 100) / 100 : 0, bestResult: best,
      availableQuizzes: qr.data.quizzes.length, recentResults: mine.slice(-5).reverse(), semesterView: rr.data.semesterView, readOnly: rr.data.readOnly });
  };
  A.getLeaderboard = async function (p) {
    p = p || {};
    if (!isEmpty(p.studentId) && !isEmpty(p.quizName)) {
      var st = await semLoadStudent(p.studentId), s = (await db.ref('quizSettings/' + p.quizName).once('value')).val();
      var cur = semStudentCurrent(st), qn = s ? semNum(s.Semester) : null;
      if (cur !== null && qn !== null && qn > cur) return jsonResponse(false, 'You are not authorised to view ' + semLabel(qn) + '.');
    }
    return orig.getLeaderboard(p);
  };

  /* ---------- Personal Question Bank practice is read-only outside the current semester ---------- */
  A.fxRecordPractice = async function (p) {
    p = p || {};
    var st = await semLoadStudent(p.studentId);
    if (st) { var v = semResolveView(st, p.semesterView); if (!v.ok) return jsonResponse(false, v.message); if (!v.isCurrent) return jsonResponse(false, 'Previous semesters are read-only.'); }
    return orig.fxRecordPractice(p);
  };

  /* ---------- Login / profile: report the effective semester ---------- */
  A.studentLogin = async function (p) {
    var res = await orig.studentLogin(p);
    if (res && res.success && res.data) { var st = await semLoadStudent(res.data.studentId); res.data.semester = semEffectiveLabel(st); if (st && st.Class) res.data.className = st.Class; }
    return res;
  };
  A.getStudentProfile = async function (p) {
    var res = await orig.getStudentProfile(p);
    if (res && res.success && res.data) { var st = await semLoadStudent(p.studentId); res.data.semester = semEffectiveLabel(st); }
    return res;
  };

  /* ---------- Profile edits: only an admin may change a student's class/semester ---------- */
  A.updateStudentProfile = async function (p) {
    p = Object.assign({}, p || {});
    var admin = null, before = null;
    if (!isEmpty(p['class'])) {
      if (!isEmpty(p.adminEmail)) { var auth = await fbRequireAdmin(p); if (!auth.ok) return auth.response; admin = auth.admin; }
      else delete p['class'];                                      // students cannot move themselves between semesters
    }
    if (admin) before = await semLoadStudent(p.studentId);
    var res = await orig.updateStudentProfile(p);
    if (res && res.success && admin && before) {
      var to = semFromClass(p['class']), cur = semStudentCurrent(before);
      if (to !== null && to !== cur) {
        var up = await semPromotionUpdates(p.studentId, before, to, { by: admin.Email || '', source: 'Admin edit' });
        await db.ref().update(up);
      } else if (to !== null && isEmpty(before.Semester)) {
        await db.ref('students/' + p.studentId).update({ Semester: semLabel(to) });
      }
    }
    return res;
  };

  /* ---------- New: context for the Semester switcher ---------- */
  A.semGetContext = async function (p) {
    var missing = validateRequired(p || {}, ['studentId']); if (missing.length) return jsonResponse(false, 'Missing fields: ' + missing.join(', '));
    var st = await semLoadStudent(p.studentId); if (!st) return jsonResponse(false, 'Student not found.');
    var cur = semStudentCurrent(st), qs = await semGetQuizSettings();
    var mine = (await fbGetAll('results')).filter(function (r) { return r.StudentID === p.studentId; });
    var previous = [];
    if (cur !== null) {
      for (var n = cur - 1; n >= 1; n--) {
        var attempts = mine.filter(function (r) { return semOfResult(r, qs, st) === n; });
        var quizzes = Object.keys(qs).filter(function (k) { return qs[k] && semNum(qs[k].Semester) === n && fbGetEffectiveReviewStatus(qs[k]) === 'Published'; }).length;
        var avg = attempts.length ? Math.round(attempts.reduce(function (a, r) { return a + (Number(r.Percentage) || 0); }, 0) / attempts.length * 10) / 10 : null;
        previous.push({ num: n, label: semLabel(n), quizzes: quizzes, attempts: attempts.length, average: avg });
      }
    }
    var currentAttempts = cur === null ? mine.length : mine.filter(function (r) { return semOfResult(r, qs, st) === cur; }).length;
    var pending = (await fbGetAll('semesterRequests')).some(function (r) { return r.StudentID === p.studentId && r.Status === 'Pending'; });
    var hist = Object.values(st.SemesterHistory || {}).sort(function (a, b) { return fxStamp(a) - fxStamp(b); });
    return jsonResponse(true, 'OK', { currentNum: cur, currentLabel: cur === null ? '' : semLabel(cur), className: st.Class || '', previous: previous,
      currentAttempts: currentAttempts, hasPending: pending, history: hist });
  };
})();
