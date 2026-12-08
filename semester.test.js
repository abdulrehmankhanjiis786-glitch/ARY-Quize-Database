// Runs the REAL backend files against an in-memory Realtime Database mock.
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const DIR = process.argv[2] || '/home/claude/proj';

function makeDb(initial) {
  let root = JSON.parse(JSON.stringify(initial || {}));
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const parts = p => String(p || '').split('/').filter(Boolean);
  function get(p) { let n = root; for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
  function setAt(p, v) {
    const ks = parts(p); if (!ks.length) { root = v || {}; return; }
    let n = root; for (let i = 0; i < ks.length - 1; i++) { if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {}; n = n[ks[i]]; }
    if (v === null || v === undefined) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = clone(v);
  }
  const db = { __failNextRootUpdate: false, dump: () => clone(root),
    ref(p) { const base = p || '';
      return {
        once: async () => ({ val: () => clone(get(base)), exists: () => get(base) != null }),
        set: async v => setAt(base, v),
        update: async obj => {
          if (!base && db.__failNextRootUpdate) { db.__failNextRootUpdate = false; throw new Error('simulated network failure'); }
          const snapshot = clone(root);
          try { for (const k of Object.keys(obj)) setAt(base + '/' + k, obj[k]); } catch (e) { root = snapshot; throw e; }
        },
        child: c => db.ref(base + '/' + c),
        transaction: async fn => { const cur = clone(get(base)); const nv = fn(cur); if (nv === undefined) return { committed: false }; setAt(base, nv); return { committed: true }; }
      }; } };
  return db;
}

function load(initial) {
  const db = makeDb(initial);
  const ctx = vm.createContext({ db, console, crypto: globalThis.crypto, TextEncoder, Date, Promise, setTimeout, Math, JSON, Object, Array, String, Number, isNaN, parseInt, Uint8Array, RegExp, Error, window: {}, localStorage: {} });
  for (const f of ['firebase-backend.js', 'firebase-backend-2.js', 'firebase-certificates.js', 'firebase-email.js', 'firebase-content.js', 'firebase-features.js', 'firebase-semester.js']) {
    try { vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }); }
    catch (e) { if (f === 'firebase-certificates.js' || f === 'firebase-email.js' || f === 'firebase-content.js') continue; throw e; }
  }
  const call = async (a, p) => { try { return await vm.runInContext('FIREBASE_ACTIONS', ctx)[a](p || {}); } catch (e) { return { success: false, message: 'Error: ' + e.message, data: {} }; } }; // mirrors apiCall() in script.js
  return { db, call };
}

const today = new Date(), pad = n => String(n).padStart(2, '0');
const D = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
const q = n => ({ Question: 'Q' + n, OptionA: 'a', OptionB: 'b', OptionC: 'c', OptionD: 'd', CorrectAnswer: 'A', Explanation: '' });
const quiz = (sem, extra) => Object.assign({ Subject: 'Anatomy', ReviewStatus: 'Published', Active: true, DurationMinutes: 10, AllowMultipleAttempts: true, QuizType: 'Regular', CreatedDate: D }, sem ? { Semester: sem } : {}, extra || {});
const res = (id, sid, quizName, extra) => Object.assign({ ResultID: id, StudentID: sid, StudentName: 'Ali', QuizName: quizName, Subject: 'Anatomy', Score: 1, TotalQuestions: 2, Percentage: 50, CorrectAnswers: 1, WrongAnswers: 1, SkippedAnswers: 0, Date: D, Time: '10:00:00', AnswerDetails: [] }, extra || {});

const seed = () => ({
  admins: { A1: { 'Admin ID': 'A1', Email: 'admin@x.com', Password: 'adminpw', Status: 'Active', Role: 'Super Admin' } },
  settings: { consistency: { Threshold: 90, OpenToAll: true } },
  students: {
    S1: { StudentID: 'S1', Name: 'Ali', Email: 'ali@x.com', Class: 'BSN - Semester 3', Status: 'Approved', Photo: 'p' },          // legacy: no Semester field
    S2: { StudentID: 'S2', Name: 'Sara', Email: 'sara@x.com', Class: 'BSN - Semester 3', Semester: 'Semester 3', Status: 'Approved', Photo: 'p' },
    S3: { StudentID: 'S3', Name: 'NoSem', Email: 'n@x.com', Class: '', Status: 'Approved', Photo: 'p' }
  },
  quizSettings: {
    'Q-S1': quiz('1'), 'Q-S2': quiz('2', { ExpiryDate: '2020-01-01' }), 'Q-S3': quiz('3'), 'Q-S4': quiz('4'), 'Q-S5': quiz('5'), 'Q-UNTAGGED': quiz(null)
  },
  quizzes: Object.fromEntries(['Q-S1', 'Q-S2', 'Q-S3', 'Q-S4', 'Q-S5', 'Q-UNTAGGED'].map(n => [n, { questions: [q(1), q(2)] }])),
  results: {
    R1: res('R1', 'S1', 'Q-S3'),                // legacy result, quiz tagged 3
    R2: res('R2', 'S1', 'Q-UNTAGGED'),          // legacy result, untagged quiz
    R3: res('R3', 'S1', 'Q-S2', { Percentage: 80, Date: '2026-05-01' }),   // semester 2 history
    R4: res('R4', 'S2', 'Q-S3')
  }
});

let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  PASS  ' + name); } catch (e) { fail++; console.log('  FAIL  ' + name + '\n        ' + e.message); } }
const names = r => r.data.quizzes.map(x => x.quizName).sort();
const ids = r => r.data.results.map(x => x.ResultID).sort();

(async () => {
  console.log('\n== CRITICAL FLOW: Semester 3 -> request -> approve -> Semester 4 ==');
  const { db, call } = load(seed());
  const admin = { adminEmail: 'admin@x.com', adminPassword: 'adminpw' };
  let reqId, beforePromotion;

  await t('1. student is in Semester 3 (derived from legacy Class); previous = Semester 2, 1', async () => {
    const r = await call('semGetContext', { studentId: 'S1' });
    assert.equal(r.data.currentNum, 3); assert.deepEqual(r.data.previous.map(x => x.num), [2, 1]);
  });
  await t('   default view shows ONLY Semester 3 quizzes (+ untagged legacy), never 4/5/2', async () => {
    assert.deepEqual(names(await call('getQuizzes', { studentId: 'S1' })), ['Q-S3', 'Q-UNTAGGED']);
  });
  await t('2a. student cannot skip ahead (request Semester 5 rejected)', async () => {
    const r = await call('fxRequestSemester', { studentId: 'S1', toSemester: 'Semester 5' }); assert.equal(r.success, false);
  });
  await t('2b. student requests Semester 4', async () => {
    const r = await call('fxRequestSemester', { studentId: 'S1', toSemester: 'Semester 4', note: 'please' }); assert.equal(r.success, true); reqId = r.data.requestId;
  });
  await t('   student cannot change own class/semester via profile call', async () => {
    await call('updateStudentProfile', { studentId: 'S1', name: 'Ali', class: 'BSN - Semester 8' });
    const s = db.dump().students.S1; assert.equal(s.Class, 'BSN - Semester 3'); assert.ok(!s.Semester);
  });
  await t('   still Semester 3 while request is pending', async () => {
    assert.equal((await call('semGetContext', { studentId: 'S1' })).data.currentNum, 3);
  });
  await t('3a. approval with wrong admin password is refused', async () => {
    const r = await call('fxDecideSemester', { requestId: reqId, decision: 'Approved', adminEmail: 'admin@x.com', adminPassword: 'nope' }); assert.equal(r.success, false);
    assert.equal(db.dump().semesterRequests[reqId].Status, 'Pending');
  });
  beforePromotion = db.dump();
  await t('3b. admin approves', async () => {
    const r = await call('fxDecideSemester', Object.assign({ requestId: reqId, decision: 'Approved' }, admin)); assert.equal(r.success, true, r.message);
  });
  await t('4. student semester AUTOMATICALLY becomes Semester 4 (field, class label, history, notification)', async () => {
    const d = db.dump(), s = d.students.S1;
    assert.equal(s.Semester, 'Semester 4'); assert.equal(s.Class, 'BSN - Semester 4');
    const h = Object.values(s.SemesterHistory); assert.equal(h.length, 1); assert.equal(h[0].From, 'Semester 3'); assert.equal(h[0].To, 'Semester 4'); assert.equal(h[0].DecidedBy, 'admin@x.com');
    assert.ok(Object.values(d.notifications).some(n => n.TargetValue === 'S1' && /Semester 4/.test(n.Message)));
    assert.equal((await call('studentLogin', { email: 'ali@x.com', password: 'x' })).success, false); // login path still works (wrong pw rejected, no crash)
  });
  await t('   approving the same request twice is refused (no double apply)', async () => {
    const r = await call('fxDecideSemester', Object.assign({ requestId: reqId, decision: 'Approved' }, admin)); assert.equal(r.success, false);
    assert.equal(Object.keys(db.dump().students.S1.SemesterHistory).length, 1);
  });
  await t('5. CURRENT semester shows Semester 4 content only', async () => {
    assert.deepEqual(names(await call('getQuizzes', { studentId: 'S1' })), ['Q-S4', 'Q-UNTAGGED']);
    assert.deepEqual(ids(await call('getStudentResults', { studentId: 'S1' })), []);   // nothing attempted in sem 4 yet
    const dash = await call('getStudentDashboard', { studentId: 'S1' }); assert.equal(dash.data.quizzesTaken, 0);
  });
  await t('6. PREVIOUS semester 3 shows Semester 3 content (quizzes + results), read-only', async () => {
    const qz = await call('getQuizzes', { studentId: 'S1', semesterView: 3 });
    assert.deepEqual(names(qz), ['Q-S3']); assert.equal(qz.data.readOnly, true); assert.ok(qz.data.quizzes.every(x => x.readOnly));
    assert.deepEqual(ids(await call('getStudentResults', { studentId: 'S1', semesterView: 3 })), ['R1', 'R2']);  // R2 = untagged legacy, stamped to 3 on approval
    const dash = await call('getStudentDashboard', { studentId: 'S1', semesterView: 3 }); assert.equal(dash.data.quizzesTaken, 2); assert.equal(dash.data.availableQuizzes, 1);
  });
  await t('   Semester 2 (expired quiz still listed, read-only) and its result', async () => {
    assert.deepEqual(names(await call('getQuizzes', { studentId: 'S1', semesterView: 2 })), ['Q-S2']);
    assert.deepEqual(ids(await call('getStudentResults', { studentId: 'S1', semesterView: 2 })), ['R3']);
  });
  await t('   a future semester (5) is NOT authorised, nor is an invalid value', async () => {
    assert.equal((await call('getQuizzes', { studentId: 'S1', semesterView: 5 })).success, false);
    assert.equal((await call('getStudentResults', { studentId: 'S1', semesterView: 5 })).success, false);
    assert.equal((await call('getStudentResults', { studentId: 'S1', semesterView: 'abc' })).success, false);
  });
  await t('7a. switching semesters never modifies the database (full snapshot identical)', async () => {
    const before = JSON.stringify(db.dump());
    for (const v of [undefined, 'current', 3, 2, 1, 4, 'current', 3]) {
      await call('getQuizzes', { studentId: 'S1', semesterView: v }); await call('getStudentResults', { studentId: 'S1', semesterView: v });
      await call('getStudentDashboard', { studentId: 'S1', semesterView: v }); await call('semGetContext', { studentId: 'S1' });
      await call('fxMistakes', { studentId: 'S1', semesterView: v }); await call('fxMyConsistency', { studentId: 'S1', semesterView: v });
      await call('fxPeriodLeaderboard', { studentId: 'S1', period: 'overall', semesterView: v });
    }
    assert.equal(JSON.stringify(db.dump()), before);
  });
  await t('7b. previous semester is READ-ONLY: cannot attempt or submit a Semester 3 quiz, cannot save practice', async () => {
    assert.equal((await call('getQuizQuestions', { studentId: 'S1', quizName: 'Q-S3' })).success, false);
    const sub = await call('submitQuiz', { studentId: 'S1', quizName: 'Q-S3', answers: [] }); assert.equal(sub.success, false);
    assert.equal((await call('fxRecordPractice', { studentId: 'S1', semesterView: 3, items: [{ key: 'qabc', correct: true }] })).success, false);
    assert.ok(!db.dump().personalBank);
  });
  await t('   future-semester quiz (Q-S5) cannot be opened either', async () => {
    assert.equal((await call('getQuizQuestions', { studentId: 'S1', quizName: 'Q-S5' })).success, false);
  });
  await t('   current semester quiz CAN be attempted; result is stamped Semester 4 with semester stored', async () => {
    assert.equal((await call('getQuizQuestions', { studentId: 'S1', quizName: 'Q-S4' })).success, true);
    const s = await call('submitQuiz', { studentId: 'S1', quizName: 'Q-S4', answers: [{ questionIndex: 0, selected: 'A' }], attemptStartedAt: 'x1' }); assert.equal(s.success, true, s.message);
    const r = db.dump().results[s.data.resultId]; assert.equal(r.Semester, '4'); assert.equal(r.SemesterLabel, 'Semester 4'); assert.equal(r.StudentSemester, '4');
  });
  await t('   after attempting: current has 1 result, Semester 3 still has exactly its 2 (never mixed)', async () => {
    assert.equal((await call('getStudentResults', { studentId: 'S1' })).data.results.length, 1);
    assert.deepEqual(ids(await call('getStudentResults', { studentId: 'S1', semesterView: 3 })), ['R1', 'R2']);
  });
  await t('8. NOTHING from before was deleted or overwritten (old results byte-identical apart from the added tags)', async () => {
    const now = db.dump();
    for (const id of ['R1', 'R2', 'R3', 'R4']) {
      const o = beforePromotion.results[id], n = Object.assign({}, now.results[id]);
      delete n.Semester; delete n.SemesterLabel; delete n.StudentSemester;
      assert.deepEqual(n, o, id + ' changed');
    }
    assert.deepEqual(Object.keys(now.quizSettings).sort(), Object.keys(beforePromotion.quizSettings).sort());
    assert.equal(now.students.S2.Semester, 'Semester 3');           // other students untouched
    assert.equal(now.results.R2.Semester, '3');                      // untagged legacy result kept in the semester being left
  });
  await t('   other student (still Semester 3) is unaffected by S1 moving to 4', async () => {
    assert.deepEqual(names(await call('getQuizzes', { studentId: 'S2' })), ['Q-S3', 'Q-UNTAGGED']);
    assert.deepEqual(ids(await call('getStudentResults', { studentId: 'S2' })), ['R4']);
  });
  await t('   leaderboards are scoped to the viewed semester', async () => {
    const cur = await call('fxPeriodLeaderboard', { studentId: 'S1', period: 'overall' });
    const prev = await call('fxPeriodLeaderboard', { studentId: 'S1', period: 'overall', semesterView: 3 });
    assert.deepEqual(cur.data.rows.map(r => r.studentId), ['S1']); assert.equal(cur.data.rows[0].quizzes, 1);
    assert.equal(prev.data.rows.find(r => r.studentId === 'S1').quizzes, 2);
    assert.equal((await call('fxPeriodLeaderboard', { studentId: 'S1', period: 'overall', semesterView: 7 })).success, false);
  });
  await t('   consistency & personal question bank follow the viewed semester', async () => {
    const c4 = await call('fxMyConsistency', { studentId: 'S1' }), c3 = await call('fxMyConsistency', { studentId: 'S1', semesterView: 3 });
    assert.equal(c4.data.semester, 'Semester 4'); assert.equal(c3.data.semester, 'Semester 3');
    const names4 = c4.data.current.quizzes.map(x => x.name), names3 = c3.data.current.quizzes.map(x => x.name);
    assert.ok(names4.includes('Q-S4') && !names4.includes('Q-S3')); assert.ok(names3.includes('Q-S3') && !names3.includes('Q-S4'));
    assert.equal((await call('fxMistakes', { studentId: 'S1', semesterView: 5 })).success, false);
  });

  console.log('\n== EDGE CASES ==');
  await t('stale request: student promoted manually while a request is pending -> approval refused', async () => {
    const e = load(seed()); const r = await e.call('fxRequestSemester', { studentId: 'S2', toSemester: 'Semester 4' });
    await e.call('fxSetStudentSemester', Object.assign({ studentId: 'S2', semester: 'Semester 5' }, admin));
    const d = await e.call('fxDecideSemester', Object.assign({ requestId: r.data.requestId, decision: 'Approved' }, admin)); assert.equal(d.success, false); assert.match(d.message, /out of date/);
  });
  await t('failed write during approval is rolled back: request returns to Pending, student unchanged', async () => {
    const e = load(seed()); const r = await e.call('fxRequestSemester', { studentId: 'S2', toSemester: 'Semester 4' });
    e.db.__failNextRootUpdate = true;
    const out = await e.call('fxDecideSemester', Object.assign({ requestId: r.data.requestId, decision: 'Approved' }, admin));
    assert.equal(out.success, false);
    const d = e.db.dump(); assert.equal(d.semesterRequests[r.data.requestId].Status, 'Pending'); assert.equal(d.students.S2.Semester, 'Semester 3');
    const again = await e.call('fxDecideSemester', Object.assign({ requestId: r.data.requestId, decision: 'Approved' }, admin)); assert.equal(again.success, true);
  });
  await t('rejecting a request changes nothing about the student', async () => {
    const e = load(seed()); const r = await e.call('fxRequestSemester', { studentId: 'S2', toSemester: 'Semester 4' });
    await e.call('fxDecideSemester', Object.assign({ requestId: r.data.requestId, decision: 'Rejected', note: 'no' }, admin));
    assert.equal(e.db.dump().students.S2.Semester, 'Semester 3'); assert.equal((await e.call('semGetContext', { studentId: 'S2' })).data.currentNum, 3);
  });
  await t('admin edit of a student\'s class moves the semester too (and stamps old results); students cannot', async () => {
    const e = load(seed());
    await e.call('updateStudentProfile', Object.assign({ studentId: 'S2', name: 'Sara', class: 'BSN - Semester 6' }, admin));
    const s = e.db.dump().students.S2; assert.equal(s.Semester, 'Semester 6'); assert.equal(s.Class, 'BSN - Semester 6');
    assert.equal(e.db.dump().results.R4.Semester, '3');
    assert.deepEqual((await e.call('semGetContext', { studentId: 'S2' })).data.previous.map(x => x.num), [5, 4, 3, 2, 1]);
    const bad = await e.call('updateStudentProfile', { studentId: 'S2', adminEmail: 'admin@x.com', adminPassword: 'wrong', class: 'BSN - Semester 1' }); assert.equal(bad.success, false);
  });
  await t('student with NO semester on record behaves exactly as before (no filtering, no previous list)', async () => {
    const e = load(seed());
    assert.equal(names(await e.call('getQuizzes', { studentId: 'S3' })).length, 5);   // all published, non-expired quizzes, as before
    assert.equal((await e.call('semGetContext', { studentId: 'S3' })).data.previous.length, 0);
    assert.equal((await e.call('getStudentResults', { studentId: 'S3', semesterView: 2 })).success, false);
  });
  await t('registration now stores the Semester field', async () => {
    const e = load(seed()); const r = await e.call('registerStudent', { name: 'New', email: 'new@x.com', password: 'secret1', class: 'BSN - Semester 2', photo: 'x' });
    assert.equal(r.success, true); assert.equal(e.db.dump().students[r.data.studentId].Semester, 'Semester 2');
  });
  await t('public home page quiz list (no student) is unchanged', async () => {
    assert.equal(names(await load(seed()).call('getQuizzes', {})).length, 5);   // 6 quizzes minus the expired Semester 2 one
  });
  await t('cannot request below/at current, nor past the final semester', async () => {
    const e = load(seed()); assert.equal((await e.call('fxRequestSemester', { studentId: 'S2', toSemester: 'Semester 3' })).success, false);
    await e.call('fxSetStudentSemester', Object.assign({ studentId: 'S2', semester: 'Semester 8' }, admin));
    assert.match((await e.call('fxRequestSemester', { studentId: 'S2', toSemester: 'Semester 8' })).message, /already/);
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
