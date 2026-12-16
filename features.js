/* ==========================================================================
   features.js — UI for: Semester requests + celebration, Monthly Consistency,
   Personal Question Bank, weekly/monthly leaderboards (student + admin).
   Uses the shared helpers from script.js (apiCall, escapeHtml, toast, photoOrDefault)
   and charts from charts.js.
   ========================================================================== */
(function () {
  'use strict';
  STUDENT_SECTIONS.push('student-growth', 'student-semester'); ADMIN_SECTIONS.push('admin-growth');
  STUDENT_TITLES['student-growth'] = 'My Growth'; STUDENT_TITLES['student-semester'] = 'Semester'; ADMIN_TITLES['admin-growth'] = 'Semesters & Consistency';

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return escapeHtml(s == null ? '' : s); };
  var semOptions = function (sel) { var o = ''; for (var i = 1; i <= 8; i++) o += '<option' + (('Semester ' + i) === sel ? ' selected' : '') + '>Semester ' + i + '</option>'; return o; };
  var badge = function (st) { return '<span class="badge badge-' + String(st).toLowerCase() + '">' + esc(st) + '</span>'; };
  var admin = function (extra) { return Object.assign({}, adminAuthParams(), extra || {}); };

  /* ======================= CELEBRATION ======================= */
  var cel = null;
  function celebrate(name, semester, requestId) {
    if (cel) return;
    var ov = document.createElement('div'); ov.className = 'fx-celebrate';
    ov.innerHTML = '<canvas class="fx-confetti"></canvas><div class="fx-spark-layer"></div>' +
      '<div class="fx-cel-card"><div class="fx-cel-emoji">🎓</div><h2>Congratulations, ' + esc(name) + '!</h2>' +
      '<p class="fx-cel-sub">Your request was approved. Welcome to</p><div class="fx-cel-sem">' + esc(semester) + '</div>' +
      '<p class="fx-cel-note">Your previous quizzes and results stay available.</p>' +
      '<div class="fx-cel-actions"><button class="btn btn-outline" id="fxMute">🔊 Mute</button><button class="btn btn-primary" id="fxSkip">Continue →</button></div>' +
      '<p class="fx-cel-hint hidden" id="fxHint">Tap anywhere to enable sound</p></div>';
    document.body.appendChild(ov);
    var st = { muted: false, raf: 0, ctx: null, master: null, stopped: false, timers: [] };
    cel = st;
    // sparkles
    var layer = ov.querySelector('.fx-spark-layer');
    for (var i = 0; i < 26; i++) { var sp = document.createElement('i'); sp.textContent = '✦'; sp.style.cssText = 'left:' + Math.random() * 100 + '%;top:' + Math.random() * 100 + '%;animation-delay:' + (Math.random() * 2.4).toFixed(2) + 's;font-size:' + (10 + Math.random() * 18).toFixed(0) + 'px'; layer.appendChild(sp); }
    // confetti
    var cv = ov.querySelector('canvas'), g = cv.getContext('2d'), parts = [], colors = ['#3B82F6', '#22D3EE', '#34D399', '#FBBF24', '#F472B6', '#A78BFA', '#fff'];
    function size() { cv.width = innerWidth; cv.height = innerHeight; } size(); addEventListener('resize', size);
    for (var k = 0; k < 220; k++) parts.push({ x: Math.random() * innerWidth, y: -Math.random() * innerHeight, w: 6 + Math.random() * 8, h: 8 + Math.random() * 10, vx: -1.5 + Math.random() * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, vr: -.2 + Math.random() * .4, c: colors[k % colors.length] });
    (function loop() {
      g.clearRect(0, 0, cv.width, cv.height);
      parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.r += p.vr; if (p.y > cv.height + 20) { p.y = -20; p.x = Math.random() * cv.width; }
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); });
      st.raf = requestAnimationFrame(loop);
    })();
    // sound: synthesized applause + deep male voice (browser speech synthesis; best voice available is used)
    function startAudio() {
      if (st.stopped || st.audioStarted) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext; st.ctx = st.ctx || new AC();
        if (st.ctx.state === 'suspended') { st.ctx.resume(); }
        if (st.ctx.state !== 'running') { $('fxHint').classList.remove('hidden'); return; }
        st.audioStarted = true; $('fxHint').classList.add('hidden');
        st.master = st.ctx.createGain(); st.master.gain.value = st.muted ? 0 : 1; st.master.connect(st.ctx.destination);
        var len = st.ctx.sampleRate * .14, buf = st.ctx.createBuffer(1, len, st.ctx.sampleRate), d = buf.getChannelData(0);
        for (var n = 0; n < len; n++) d[n] = (Math.random() * 2 - 1) * Math.pow(1 - n / len, 3);
        for (var c = 0; c < 46; c++) (function (t) {
          st.timers.push(setTimeout(function () { if (st.stopped) return; var s = st.ctx.createBufferSource(), f = st.ctx.createBiquadFilter(), gn = st.ctx.createGain();
            s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 1800; f.Q.value = .7; gn.gain.value = .35 + Math.random() * .5;
            s.connect(f); f.connect(gn); gn.connect(st.master); s.start(); }, t));
        })(Math.random() * 3600);
        if ('speechSynthesis' in window) {
          var say = function () {
            var u = new SpeechSynthesisUtterance('Congratulations ' + name + '! You have been promoted to ' + semester + '. Welcome to the next chapter of your journey.');
            var vs = speechSynthesis.getVoices().filter(function (v) { return /^en/i.test(v.lang); });
            var male = vs.filter(function (v) { return /(male|david|daniel|george|mark|guy|james|alex|fred|ryan)/i.test(v.name) && !/female|zira|samantha|susan|hazel/i.test(v.name); })[0];
            if (male) u.voice = male; u.pitch = .55; u.rate = .85; u.volume = st.muted ? 0 : 1; speechSynthesis.cancel(); speechSynthesis.speak(u);
          };
          st.timers.push(setTimeout(say, 900));
        }
      } catch (e) { /* audio is optional */ }
    }
    startAudio(); ov.addEventListener('click', startAudio, { once: false });
    $('fxMute').onclick = function (e) { e.stopPropagation(); st.muted = !st.muted; this.textContent = st.muted ? '🔇 Unmute' : '🔊 Mute';
      if (st.master) st.master.gain.value = st.muted ? 0 : 1; if ('speechSynthesis' in window) { if (st.muted) speechSynthesis.pause(); else speechSynthesis.resume(); } };
    $('fxSkip').onclick = function (e) { e.stopPropagation(); st.stopped = true; cancelAnimationFrame(st.raf); st.timers.forEach(clearTimeout);
      if ('speechSynthesis' in window) speechSynthesis.cancel(); try { st.ctx && st.ctx.close(); } catch (x) { } removeEventListener('resize', size); ov.remove(); cel = null;
      if (requestId) apiCall('fxMarkCelebrated', { requestId: requestId }).then(function () { window.refreshSemesterChrome(true); }); };
  }
  window.fxCheckCelebration = async function () {
    var s = Session.getStudent(); if (!s) return;
    var r = await apiCall('fxSemesterInfo', { studentId: s.studentId });
    if (r.success) { applyInfo(r.data); if (r.data.celebration) celebrate(s.name, r.data.celebration.ToSemester, r.data.celebration.RequestID); }
  };

  /* ======================= STUDENT: MY GROWTH ======================= */
  var tab = 'consistency';
  window.loadStudentGrowth = function () {
    var bar = $('growthTabs');
    if (!bar.dataset.bound) { bar.dataset.bound = '1'; bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (!b) return; tab = b.dataset.tab; render(); }); }
    render();
  };
  function render() {
    document.querySelectorAll('#growthTabs button').forEach(function (b) { b.classList.toggle('is-active', b.dataset.tab === tab); });
    $('growthBody').innerHTML = '<div class="empty-state">Loading…</div>';
    ({ consistency: renderConsistency, pqb: renderPqb })[tab]();
  }

  /* ---- Semester chrome: chip + read-only banner, kept in sync with the server ---- */
  var semInfo = null;
  function viewingNum() { var v = semViewValue(); return v === 'current' ? null : Number(v); }
  function applyInfo(d) {
    semInfo = d; var s = Session.getStudent();
    if (s && d.className && s.className !== d.className) { s.className = d.className; Session.setStudent(s); applyStudentSessionToUI(); }   // enrolment changed by approval -> update everywhere
    var top = document.querySelector('#studentApp .app-topbar'); if (!top) return;
    if (!$('semChip')) { top.insertAdjacentHTML('beforeend', '<span class="sem-chip" id="semChip"></span>'); top.insertAdjacentHTML('afterend', '<div class="sem-banner hidden" id="semViewBanner"></div>'); }
    var v = viewingNum(), chip = $('semChip'), banner = $('semViewBanner');
    if (v !== null && (!d.authorized || d.authorized.indexOf(v) === -1 || v === d.currentNumber)) { SemView.value = 'current'; v = null; }   // never keep an unauthorised/stale view
    chip.textContent = v === null ? (d.semester || 'Semester —') : 'Viewing Semester ' + v + ' · read-only'; chip.classList.toggle('is-archive', v !== null);
    banner.classList.toggle('hidden', v === null);
    if (v !== null) { banner.innerHTML = '📚 <b>Semester ' + v + '</b> is a read-only archive — you can review its quizzes, results and mistakes, but cannot attempt or change anything. <button class="btn btn-primary btn-sm" id="semBack">Return to ' + esc(d.semester) + ' (current)</button>';
      $('semBack').onclick = function () { switchSemester('current'); }; }
  }
  window.refreshSemesterChrome = async function (force) {
    var s = Session.getStudent(); if (!s) return;
    if (!semInfo || force) { var r = await apiCall('fxSemesterInfo', { studentId: s.studentId }); if (r.success) applyInfo(r.data); } else applyInfo(semInfo);
  };
  function switchSemester(val) {
    SemView.studentId = Session.getStudent().studentId; SemView.value = val;      // view only — enrolment is never touched
    applyInfo(semInfo);
    navigate(window.__lastStudentNav || 'student-semester');
  }

  /* ---- Semester section: enrolled semester, switcher, request ---- */
  window.loadStudentSemester = async function () {
    var s = Session.getStudent(), r = await apiCall('fxSemesterInfo', { studentId: s.studentId }), body = $('semBody');
    if (!r.success) { body.innerHTML = '<div class="empty-state">' + esc(r.message) + '</div>'; return; }
    var d = r.data; applyInfo(d);
    var v = semViewValue(), prev = (d.authorized || []).filter(function (n) { return n !== d.currentNumber; });
    var reqRows = d.requests.map(function (q) {
      return '<tr><td>' + esc(q.FromSemester || '—') + ' → <b>' + esc(q.ToSemester) + '</b></td><td>' + esc(q.RequestedDate) + '</td><td>' + badge(q.Status) + '</td><td>' + esc(q.AdminNote || '') + '</td></tr>'; }).join('');
    body.innerHTML = '<div class="charts-grid"><div class="chart-card"><div class="chart-head"><h4>Enrolled semester</h4><small>set only by admin approval</small></div><div class="fx-big">' + esc(d.semester || 'Not assigned yet') + '</div>' +
      '<p class="field-hint">Browsing other semesters below never changes this.</p></div>' +
      '<div class="chart-card"><div class="chart-head"><h4>Semester switcher</h4></div><label class="field"><span>Show quizzes, MCQs, results and reports from</span><select id="semSwitch"><option value="current"' + (v === 'current' ? ' selected' : '') + '>Current Semester' + (d.semester ? ' (' + esc(d.semester) + ')' : '') + '</option>' +
      prev.map(function (n) { return '<option value="' + n + '"' + (String(v) === String(n) ? ' selected' : '') + '>Semester ' + n + ' (previous · read-only)</option>'; }).join('') + '</select></label>' +
      '<p class="field-hint">' + (prev.length ? 'Applies across the whole student site: dashboard, quizzes, results, leaderboards and Question Bank.' : 'Previous semesters will appear here after you move up.') + '</p></div>' +
      '<div class="chart-card"><div class="chart-head"><h4>Next semester</h4></div>' +
      (d.nextNumber === null ? '<p class="field-hint">' + (d.currentNumber === null ? 'Your semester is not set yet — please ask the admin to assign it.' : 'You are in the final semester.') + '</p>' :
        d.hasPending ? '<p class="fx-pending">⏳ Your request for Semester ' + d.nextNumber + ' is waiting for admin approval.</p>' :
        '<p>Ready to move to <b>Semester ' + d.nextNumber + '</b>? The admin will review your request.</p><label class="field"><span>Note (optional)</span><input id="fxSemNote" maxlength="120" placeholder="Anything the admin should know"></label><button class="btn btn-primary" id="fxSemBtn">Request Semester ' + d.nextNumber + '</button>') + '</div></div>' +
      '<div class="panel"><div class="panel-head"><h3>My requests</h3></div>' + (reqRows ? '<div class="table-wrap"><table><thead><tr><th>Change</th><th>Date</th><th>Status</th><th>Admin note</th></tr></thead><tbody>' + reqRows + '</tbody></table></div>' : '<div class="empty-state"><p>No requests yet.</p></div>') + '</div>';
    $('semSwitch').onchange = function () { var val = this.value; switchSemester(val); toast(val === 'current' ? 'Showing your current semester.' : 'Viewing Semester ' + val + ' (read-only).', 'success'); };
    var btn = $('fxSemBtn');
    if (btn) btn.onclick = async function () {
      btn.disabled = true; var res = await apiCall('fxRequestSemester', { studentId: s.studentId, note: $('fxSemNote').value.trim() });
      toast(res.message, res.success ? 'success' : 'error'); loadStudentSemester();
    };
    if (d.celebration) celebrate(s.name, d.celebration.ToSemester, d.celebration.RequestID);
  };

  async function renderConsistency() {
    var s = Session.getStudent(), r = await apiCall('fxMyConsistency', { studentId: s.studentId }), body = $('growthBody');
    if (!r.success) { body.innerHTML = '<div class="empty-state">' + esc(r.message) + '</div>'; return; }
    var d = r.data, cur = d.current;
    var list = cur.quizzes.length ? cur.quizzes.map(function (q) { return '<div class="fx-q-row ' + (q.attempted ? 'done' : '') + '"><span>' + (q.attempted ? '✔' : '○') + '</span>' + esc(q.name) + '</div>'; }).join('') : '<p class="field-hint">No eligible quizzes this month yet.</p>';
    body.innerHTML = '<div class="charts-grid">' +
      chCard('This month (' + cur.label + ')', cur.attempted + ' of ' + cur.eligible + ' quizzes', chGauge(cur.pct === null ? 0 : cur.pct, 'consistency') +
        '<p class="fx-status ' + (d.eligible ? 'ok' : '') + '">' + (d.eligible ? '✅ ' : '🔒 ') + esc(d.reason) + '</p><p class="field-hint" style="text-align:center">Target set by admin: ' + d.settings.threshold + '%</p>') +
      chCard('Last 6 months', 'consistency %', chBars(d.months.map(function (m) { return m.label.split(' ')[0]; }), d.months.map(function (m) { return m.pct === null ? 0 : m.pct; }), { colors: [CH.blue] })) +
      '<div class="chart-card wide"><div class="chart-head"><h4>Quizzes this month</h4><small>based on your semester</small></div>' + list + '</div></div>' +
      '<p class="field-hint">Consistency = quizzes you attempted ÷ eligible quizzes in that month × 100. It is not based on days, logins or streaks.</p>';
  }

  /* ---- Personal Question Bank ---- */
  var practice = null;
  async function renderPqb() {
    var s = Session.getStudent(), r = await apiCall('fxMistakes', { studentId: s.studentId }), body = $('growthBody');
    if (!r.success) {
      if (r.data && r.data.locked) { var c = r.data.consistency, cur = c.current;
        body.innerHTML = '<div class="panel fx-lock"><div class="fx-lock-ico">🔒</div><h3>Personal Question Bank is locked</h3><p>' + esc(r.message) + '</p>' +
          '<p>This month: <b>' + cur.attempted + '/' + cur.eligible + '</b> quizzes (' + (cur.pct === null ? '—' : cur.pct + '%') + '). Target: <b>' + c.settings.threshold + '%</b>.</p></div>'; return; }
      body.innerHTML = '<div class="empty-state">' + esc(r.message) + '</div>'; return; }
    var d = r.data, m = d.mistakes, ro = d.readOnly === true;
    var tests = d.tests.length ? chLine(d.tests.map(function (t) { return t.Date.slice(5); }), d.tests.map(function (t) { return t.Percentage; }), { color: CH.green }) : '<div class="empty-state"><p>Take a monthly improvement test to start tracking.</p></div>';
    body.innerHTML = '<div class="stat-grid"><div class="stat-card"><div class="stat-label">To review</div><div class="stat-value">' + m.length + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Mastered</div><div class="stat-value">' + d.masteredCount + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Weak topics</div><div class="stat-value" style="font-size:1.05rem">' + (d.weakSubjects.map(esc).join(', ') || '—') + '</div></div></div>' +
      (ro ? '<p class="fx-pending">📖 Viewing a previous semester — read-only. Switch back to your current semester to practise.</p>' : '') +
      '<div class="fx-actions"><button class="btn btn-primary" id="pqbPractice" ' + (m.length && !ro ? '' : 'disabled') + '>Retry my mistakes</button>' +
      '<button class="btn btn-outline" id="pqbWeak" ' + (m.some(function (x) { return x.weak; }) && !ro ? '' : 'disabled') + '>Practice weak topics</button>' +
      '<button class="btn btn-outline" id="pqbTest" ' + (m.length && !ro ? '' : 'disabled') + '>Monthly improvement test</button></div>' +
      '<div id="pqbRunner"></div>' +
      '<div class="charts-grid">' + chCard('Improvement tracking', 'monthly test scores', tests) + '</div>' +
      '<div class="panel"><div class="panel-head"><h3>My saved mistakes</h3></div>' + (m.length ? m.slice(0, 60).map(function (q) {
        return '<details class="fx-mistake"><summary>' + (q.weak ? '<span class="badge badge-pending">weak topic</span> ' : '') + esc(q.question) + '<small> · ' + esc(q.subject) + ' · wrong ×' + q.timesWrong + '</small></summary>' +
          '<p>Correct answer: <b>' + esc(q.correctAnswer) + '. ' + esc(q['option' + q.correctAnswer]) + '</b></p>' + (q.selected ? '<p>You chose: ' + esc(q.selected) + '. ' + esc(q['option' + q.selected]) + '</p>' : '<p>You skipped this.</p>') +
          (q.explanation ? '<p class="field-hint">' + esc(q.explanation) + '</p>' : '') + '</details>'; }).join('') : '<div class="empty-state"><h4>No mistakes to review 🎉</h4><p>Wrong answers from your quizzes are collected here automatically.</p></div>') + '</div>';
    $('pqbPractice').onclick = function () { startPractice(m.slice(0, 10), 'practice'); };
    $('pqbWeak').onclick = function () { startPractice(m.filter(function (x) { return x.weak; }).slice(0, 10), 'practice'); };
    $('pqbTest').onclick = function () { var pool = m.slice().sort(function () { return Math.random() - .5; }).slice(0, 15); startPractice(pool, 'monthly_test'); };
  }
  function startPractice(items, mode) {
    if (!items.length) return;
    practice = { items: items, i: 0, results: [], mode: mode, answered: false }; drawQuestion();
    $('pqbRunner').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function drawQuestion() {
    var p = practice, q = p.items[p.i], el = $('pqbRunner');
    var opts = ['A', 'B', 'C', 'D', 'E'].filter(function (l) { return q['option' + l]; });
    el.innerHTML = '<div class="panel fx-runner"><div class="chart-head"><h4>' + (p.mode === 'monthly_test' ? 'Monthly improvement test' : 'Retry mistakes') + '</h4><small>Question ' + (p.i + 1) + ' of ' + p.items.length + '</small></div>' +
      '<p class="question-text">' + esc(q.question) + '</p><div class="attempt-options">' + opts.map(function (l) {
        return '<button class="attempt-option" data-l="' + l + '"><span class="opt-letter">' + l + '</span> ' + esc(q['option' + l]) + '</button>'; }).join('') + '</div><div id="pqbFeedback"></div></div>';
    el.querySelectorAll('.attempt-option').forEach(function (b) { b.onclick = function () { if (p.answered) return; p.answered = true;
      var ok = b.dataset.l === q.correctAnswer; p.results.push({ key: q.key, correct: ok });
      el.querySelectorAll('.attempt-option').forEach(function (x) { x.disabled = true; if (x.dataset.l === q.correctAnswer) x.classList.add('is-correct'); else if (x === b) x.classList.add('is-wrong'); });
      $('pqbFeedback').innerHTML = '<p class="fx-status ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✅ Correct — saved as mastered.' : '❌ Not quite. Correct answer: ' + esc(q.correctAnswer)) + '</p>' + (q.explanation ? '<p class="field-hint">' + esc(q.explanation) + '</p>' : '') +
        '<button class="btn btn-primary" id="pqbNext">' + (p.i + 1 < p.items.length ? 'Next →' : 'Finish') + '</button>';
      $('pqbNext').onclick = function () { p.answered = false; if (p.i + 1 < p.items.length) { p.i++; drawQuestion(); } else finishPractice(); }; }; });
  }
  async function finishPractice() {
    var s = Session.getStudent(), p = practice, good = p.results.filter(function (r) { return r.correct; }).length;
    var res = await apiCall('fxRecordPractice', { studentId: s.studentId, mode: p.mode, items: p.results });
    toast(res.success ? 'Saved: ' + good + '/' + p.results.length + ' correct' : res.message, res.success ? 'success' : 'error');
    practice = null; renderPqb();
  }

  /* ======================= ADMIN ======================= */
  var atab = 'requests';
  window.loadAdminGrowth = function () {
    var bar = $('adminGrowthTabs');
    if (!bar.dataset.bound) { bar.dataset.bound = '1'; bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (!b) return; atab = b.dataset.tab; adminRender(); }); }
    adminRender();
  };
  function adminRender() {
    document.querySelectorAll('#adminGrowthTabs button').forEach(function (b) { b.classList.toggle('is-active', b.dataset.tab === atab); });
    $('adminGrowthBody').innerHTML = '<div class="empty-state">Loading…</div>';
    ({ requests: adminRequests, consistency: adminConsistency, assign: adminAssign })[atab]();
  }
  async function adminRequests() {
    var r = await apiCall('fxListSemesterRequests', admin()), body = $('adminGrowthBody');
    if (!r.success) { body.innerHTML = '<div class="empty-state">' + esc(r.message) + '</div>'; return; }
    var rows = r.data.requests, pend = rows.filter(function (x) { return x.Status === 'Pending'; }), done = rows.filter(function (x) { return x.Status !== 'Pending'; });
    body.innerHTML = '<div class="panel"><div class="panel-head"><h3>Pending requests (' + pend.length + ')</h3></div>' + (pend.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Change</th><th>Requested</th><th>Admin note</th><th></th></tr></thead><tbody>' +
      pend.map(function (q) { return '<tr><td>' + esc(q.StudentName) + '</td><td>' + esc(q.Class) + '</td><td>' + esc(q.FromSemester || '—') + ' → <b>' + esc(q.ToSemester) + '</b>' + (q.Note ? '<br><small>' + esc(q.Note) + '</small>' : '') + '</td><td>' + esc(q.RequestedDate) + '</td>' +
        '<td><input class="fx-note" data-n="' + esc(q.RequestID) + '" placeholder="optional"></td><td class="fx-btns"><button class="btn btn-primary btn-sm" data-a="Approved" data-id="' + esc(q.RequestID) + '">Approve</button> <button class="btn btn-outline btn-sm" data-a="Rejected" data-id="' + esc(q.RequestID) + '">Reject</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty-state"><h4>No pending requests</h4></div>') + '</div>' +
      '<div class="panel"><div class="panel-head"><h3>History</h3></div>' + (done.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Change</th><th>Status</th><th>Decided</th></tr></thead><tbody>' + done.slice(0, 50).map(function (q) {
        return '<tr><td>' + esc(q.StudentName) + '</td><td>' + esc(q.FromSemester || '—') + ' → ' + esc(q.ToSemester) + '</td><td>' + badge(q.Status) + '</td><td>' + esc(q.DecidedDate || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty-state"><p>Nothing yet.</p></div>') + '</div>';
    body.querySelectorAll('button[data-a]').forEach(function (b) { b.onclick = async function () {
      b.disabled = true; var id = b.dataset.id, note = body.querySelector('input[data-n="' + id + '"]').value.trim();
      var res = await apiCall('fxDecideSemester', admin({ requestId: id, decision: b.dataset.a, note: note })); toast(res.message, res.success ? 'success' : 'error'); adminRequests(); }; });
  }
  async function adminConsistency(month) {
    var r = await apiCall('fxAdminConsistency', admin({ month: month || undefined })), body = $('adminGrowthBody');
    if (!r.success) { body.innerHTML = '<div class="empty-state">' + esc(r.message) + '</div>'; return; }
    var d = r.data, q = d.rows.filter(function (x) { return x.qualifies; }).length;
    body.innerHTML = '<div class="panel"><div class="panel-head"><h3>Monthly consistency settings</h3></div><div class="fx-form-row">' +
      '<label class="field"><span>Month</span><input type="month" id="fxMonth" value="' + esc(d.month) + '"></label>' +
      '<label class="field"><span>Minimum % to qualify</span><input type="number" id="fxThr" min="1" max="100" value="' + d.settings.threshold + '"></label>' +
      '<label class="field-inline"><input type="checkbox" id="fxOpen" ' + (d.settings.openToAll ? 'checked' : '') + '> Open Question Bank to all students</label>' +
      '<button class="btn btn-primary" id="fxSave">Save</button></div><p class="field-hint">' + q + ' of ' + d.rows.length + ' students qualify in ' + esc(d.label) + '. Consistency = attempted ÷ eligible quizzes (by month and semester).</p></div>' +
      '<div class="panel"><div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Semester</th><th>Attempted / Eligible</th><th>Consistency</th><th>Status</th></tr></thead><tbody>' +
      d.rows.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.className) + '</td><td>' + esc(x.semester || '—') + '</td><td>' + x.attempted + ' / ' + x.eligible + '</td><td style="min-width:140px">' +
        (x.pct === null ? '—' : '<div class="hbar-track"><div class="hbar-fill" style="width:' + x.pct + '%;background:' + (x.qualifies ? CH.green : CH.amber) + '"></div></div><small>' + x.pct + '%</small>') + '</td><td>' + (x.pct === null ? '<span class="badge badge-deactivated">No quizzes</span>' : x.qualifies ? '<span class="badge badge-approved">Qualifies</span>' : '<span class="badge badge-pending">Below target</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    $('fxMonth').onchange = function () { adminConsistency(this.value); };
    $('fxSave').onclick = async function () { var res = await apiCall('fxSaveConsistencySettings', admin({ threshold: Number($('fxThr').value), openToAll: $('fxOpen').checked })); toast(res.message, res.success ? 'success' : 'error'); if (res.success) adminConsistency($('fxMonth').value); };
  }
  async function adminAssign() {
    var r = await apiCall('fxAdminConsistency', admin()), body = $('adminGrowthBody');
    if (!r.success) { body.innerHTML = '<div class="empty-state">' + esc(r.message) + '</div>'; return; }
    body.innerHTML = '<div class="panel"><div class="panel-head"><h3>Tag existing data with semesters</h3></div><p class="field-hint">Adds the Semester to every question and to older results that do not have one yet. Safe to repeat; nothing is deleted or changed otherwise. New quizzes and results are tagged automatically.</p><button class="btn btn-outline" id="fxBackfill">Tag existing questions &amp; results</button></div>' +
      '<div class="panel"><div class="panel-head"><h3>Assign semester to students</h3></div><p class="field-hint">Quizzes tagged with a semester are only counted for students in that semester.</p><div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Semester</th><th></th></tr></thead><tbody>' +
      r.data.rows.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.className) + '</td><td><select data-s="' + esc(x.studentId) + '">' + semOptions(x.semester) + '</select></td><td><button class="btn btn-outline btn-sm" data-save="' + esc(x.studentId) + '">Save</button></td></tr>'; }).join('') + '</tbody></table></div></div>';
    $('fxBackfill').onclick = async function () { this.disabled = true; var res = await apiCall('fxBackfillSemesters', admin()); toast(res.message, res.success ? 'success' : 'error'); this.disabled = false; };
    body.querySelectorAll('button[data-save]').forEach(function (b) { b.onclick = async function () {
      var id = b.dataset.save, sel = body.querySelector('select[data-s="' + id + '"]'); var res = await apiCall('fxSetStudentSemester', admin({ studentId: id, semester: sel.value })); toast(res.message, res.success ? 'success' : 'error'); }; });
  }

  /* ======================= PERIOD LEADERBOARDS ======================= */
  function initPeriodLb(sectionId, selectId, listId, who) {
    var sec = $(sectionId); if (!sec) return;
    var periods = who === 'student' ? [['quiz', 'By quiz'], ['week', 'This week'], ['month', 'This month'], ['semester', 'My semester'], ['overall', 'Overall']] : [['quiz', 'By quiz'], ['week', 'This week'], ['month', 'This month'], ['overall', 'Overall']];
    var bar = document.createElement('div'); bar.className = 'fx-tabs'; bar.innerHTML = periods.map(function (p, i) { return '<button data-p="' + p[0] + '" class="' + (i ? '' : 'is-active') + '">' + p[1] + '</button>'; }).join('');
    var panel = document.createElement('div'); panel.className = 'hidden'; panel.id = who + 'PeriodLb';
    var head = sec.querySelector('.section-head-row'); head.insertAdjacentElement('afterend', bar); bar.insertAdjacentElement('afterend', panel);
    var original = [$(selectId), $(listId), sec.querySelector('.section-sub')];
    bar.addEventListener('click', async function (e) {
      var b = e.target.closest('button[data-p]'); if (!b) return; bar.querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      var p = b.dataset.p, isQuiz = p === 'quiz';
      original.forEach(function (el) { if (el) el.classList.toggle('hidden', !isQuiz); }); panel.classList.toggle('hidden', isQuiz);
      if (isQuiz) return;
      panel.innerHTML = '<div class="empty-state">Loading…</div>';
      var s = who === 'student' ? Session.getStudent() : null, res = await apiCall('fxPeriodLeaderboard', { period: p, studentId: s ? s.studentId : undefined, adminView: who === 'admin' });
      if (!res.success) { panel.innerHTML = '<div class="empty-state">' + esc(res.message) + '</div>'; return; }
      var d = res.data, medals = ['🥇', '🥈', '🥉'], label = { week: 'this week (Mon–Sun)', month: 'this month', semester: 'your semester', overall: 'all time' }[p];
      panel.innerHTML = '<p class="section-sub">Ranked by average % across quizzes attempted ' + label + '. Ties: higher total marks, then more quizzes.</p>' +
        (who === 'student' ? '<label class="field-inline"><input type="checkbox" id="fxHide" ' + (d.hideName ? 'checked' : '') + '> Hide my name from other students</label>' : '') +
        (d.rows.length ? '<div class="leaderboard-list">' + d.rows.map(function (r) { var top = r.rank <= 3 ? ' is-top' + r.rank : '', you = s && r.studentId === s.studentId ? ' is-you' : '';
          return '<div class="leaderboard-row' + top + you + '"><div class="leaderboard-rank">' + (medals[r.rank - 1] || r.rank) + '</div><div class="leaderboard-name"><img class="avatar-sm" src="' + photoOrDefault(r.photo) + '" alt=""><span>' + esc(r.name) + (you ? ' (you)' : '') + '</span></div>' +
            '<div class="leaderboard-meta"><span><strong>' + r.avg.toFixed(2) + '%</strong></span><span>' + r.marks + ' marks</span><span>' + r.quizzes + ' quiz' + (r.quizzes > 1 ? 'zes' : '') + '</span></div></div>'; }).join('') + '</div>' : '<div class="empty-state"><h4>No attempts in this period</h4><p>' + esc(d.note || '') + '</p></div>') +
        (d.you && d.you.rank > 20 ? '<p class="fx-status">Your rank: #' + d.you.rank + ' of ' + d.total + '</p>' : '');
      var h = $('fxHide'); if (h) h.onchange = async function () { await apiCall('fxSetHideName', { studentId: s.studentId, hide: h.checked }); toast(h.checked ? 'Your name is hidden from others.' : 'Your name is visible.', 'success'); };
    });
  }
  initPeriodLb('studentSectionLeaderboard', 'studentLeaderboardQuizSelect', 'studentLeaderboardList', 'student');
  initPeriodLb('adminSectionLeaderboard', 'adminLeaderboardQuizSelect', 'adminLeaderboardList', 'admin');
})();
