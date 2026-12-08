/* ==========================================================================
   semester.js — Semester Management System (student UI layer)

   Adds, on top of the existing semester feature (My Growth > Semester):
     * a Semester switcher (Current Semester + Previous Semesters) in the student top bar
     * a "Semesters" section with an overview of every semester the student may view
     * a read-only banner while a previous semester is selected
   Every student data call made while a previous semester is selected is tagged with
   `semesterView`; firebase-semester.js enforces it (filtering + authorisation + read-only).

   The selected view lives in memory only, so it ALWAYS starts on Current Semester after login or
   page reload, and switching it never writes anything. It cannot change the enrolled semester.
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return escapeHtml(s == null ? '' : s); };

  STUDENT_SECTIONS.push('student-semesters');
  STUDENT_TITLES['student-semesters'] = 'Semesters';

  var Ctx = window.SemesterCtx = { currentNum: null, currentLabel: '', previous: [], view: 'current', loaded: false, history: [], currentAttempts: 0, hasPending: false };
  var SWITCHER_SECTIONS = ['student-dashboard', 'student-quizzes', 'student-results', 'student-history', 'student-leaderboard', 'student-growth'];

  function viewLabel() { return Ctx.view === 'current' ? (Ctx.currentLabel || 'Current Semester') : 'Semester ' + Ctx.view; }
  function isPrevious() { return Ctx.view !== 'current'; }
  function studentAppVisible() { var a = $('studentApp'); return !!a && !a.classList.contains('hidden'); }

  /* ---------- 1. Tag every student data call with the selected view ---------- */
  var SCOPED = { getQuizzes: 1, getStudentResults: 1, getStudentDashboard: 1, fxMistakes: 1, fxRecordPractice: 1, fxMyConsistency: 1, fxPeriodLeaderboard: 1 };
  var baseApiCall = window.apiCall;
  window.apiCall = function (action, params) {
    params = params || {};
    if (studentAppVisible() && !params.adminEmail) {
      var s = Session.getStudent();
      if ((action === 'getQuizzes' || action === 'getLeaderboard') && !params.studentId && s) params = Object.assign({ studentId: s.studentId }, params);
      if (SCOPED[action] && params.studentId && params.semesterView === undefined) params = Object.assign({}, params, { semesterView: Ctx.view });
    }
    return baseApiCall(action, params);
  };

  /* ---------- 2. Load the semester context from the server ---------- */
  var _setStudent = Session.setStudent, _clearStudent = Session.clearStudent;
  Session.setStudent = function (obj) {                      // a fresh login always starts on Current Semester
    var prev = Session.getStudent();
    if (!prev || !obj || prev.studentId !== obj.studentId) { Ctx.view = 'current'; Ctx.loaded = false; }
    _setStudent.call(Session, obj);
  };
  Session.clearStudent = function () { Ctx.view = 'current'; Ctx.loaded = false; Ctx.currentNum = null; Ctx.previous = []; _clearStudent.call(Session); updateChrome(); };

  async function refresh() {
    var s = Session.getStudent(); if (!s) return;
    var r = await window.apiCall('semGetContext', { studentId: s.studentId });
    if (!r || !r.success) return;
    var d = r.data;
    if (Ctx.loaded && Ctx.currentNum !== d.currentNum) Ctx.view = 'current';      // promoted since last look: start on the new Current Semester
    if (isPrevious() && !d.previous.some(function (p) { return p.num === Ctx.view; })) Ctx.view = 'current';
    Ctx.currentNum = d.currentNum; Ctx.currentLabel = d.currentLabel; Ctx.previous = d.previous; Ctx.history = d.history || [];
    Ctx.currentAttempts = d.currentAttempts; Ctx.hasPending = d.hasPending; Ctx.loaded = true;
    if (d.className && d.className !== s.className) { _setStudent.call(Session, Object.assign({}, s, { className: d.className })); if (window.applyStudentSessionToUI) applyStudentSessionToUI(); }
    updateChrome();
  }

  /* ---------- 3. Switcher + banner ---------- */
  function optionsHtml() {
    var cur = 'Current Semester' + (Ctx.currentLabel ? ' (' + Ctx.currentLabel + ')' : '');
    var h = '<option value="current"' + (Ctx.view === 'current' ? ' selected' : '') + '>' + esc(cur) + '</option>';
    if (Ctx.previous.length) {
      h += '<optgroup label="Previous Semesters">' + Ctx.previous.map(function (p) {
        return '<option value="' + p.num + '"' + (Ctx.view === p.num ? ' selected' : '') + '>' + esc(p.label) + '</option>';
      }).join('') + '</optgroup>';
    }
    return h;
  }
  function ensureChrome() {
    if (!$('semSwitch')) {
      var bar = document.querySelector('#studentApp .app-topbar'), bell = $('studentNotifBellBtn');
      if (bar) {
        var wrap = document.createElement('label'); wrap.id = 'semSwitch'; wrap.className = 'sem-switch hidden';
        wrap.innerHTML = '<span class="sem-switch-ico" aria-hidden="true">📚</span><select id="semSelect" aria-label="Semester"></select>';
        bar.insertBefore(wrap, bell || null);
        $('semSelect').addEventListener('change', onPick);
      }
    }
    if (!$('semBanner')) {
      var content = document.querySelector('#studentApp .app-content');
      if (content) {
        var b = document.createElement('div'); b.id = 'semBanner'; b.className = 'sem-banner hidden';
        content.insertBefore(b, content.firstChild);
        b.addEventListener('click', function (e) { if (e.target.closest('[data-sem-back]')) pick('current'); });
      }
    }
  }
  function activeSection() { var a = document.querySelector('#studentSidebar .sidebar-nav a.is-active'); return a ? a.dataset.nav : ''; }
  function updateChrome() {
    ensureChrome();
    var sel = $('semSelect'), main = $('semSelectMain'), html = optionsHtml();
    if (sel) sel.innerHTML = html;
    if (main) main.innerHTML = html;
    var sec = activeSection(), show = Ctx.loaded && Ctx.currentNum !== null && SWITCHER_SECTIONS.indexOf(sec) !== -1;
    if ($('semSwitch')) { $('semSwitch').classList.toggle('hidden', !show); $('semSwitch').classList.toggle('is-previous', isPrevious()); }
    var banner = $('semBanner');
    if (banner) {
      var showBanner = isPrevious() && (SWITCHER_SECTIONS.indexOf(sec) !== -1 || sec === 'student-semesters');
      banner.classList.toggle('hidden', !showBanner);
      if (showBanner) banner.innerHTML = '<span>📖 You are viewing <b>' + esc(viewLabel()) + '</b> — <b>read-only</b>. Your enrolled semester is still <b>' + esc(Ctx.currentLabel) + '</b>.</span>' +
        '<button type="button" class="btn btn-sm btn-primary" data-sem-back>Back to Current Semester</button>';
    }
  }
  function onPick(e) { pick(e.target.value); }
  async function pick(v) {
    var next = (v === 'current' || v === '' || v == null) ? 'current' : Number(v);
    if (next === Ctx.view) { updateChrome(); return; }
    Ctx.view = next; updateChrome();
    var sec = activeSection();
    if (sec === 'student-semesters') renderOverview();
    else if (SWITCHER_SECTIONS.indexOf(sec) !== -1) window.navigate(sec);        // reload the page the student is on, for the chosen semester
  }

  /* ---------- 4. Semesters section ---------- */
  function ensureSection() {
    if ($('studentSectionSemesters')) return;
    var host = $('studentSectionGrowth'); if (!host) return;
    var sec = document.createElement('section'); sec.id = 'studentSectionSemesters'; sec.className = 'content-section hidden';
    sec.innerHTML = '<h2>Semesters</h2><p class="section-sub">Switch between your current semester and the ones you have completed. Earlier semesters are view-only and never change your enrolment.</p>' +
      '<div class="sem-picker"><label class="field"><span>Viewing</span><select id="semSelectMain"></select></label></div><div id="semOverview"></div>';
    host.parentNode.insertBefore(sec, host);
    $('semSelectMain').addEventListener('change', onPick);
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sem-go]'); if (!b) return;
      Ctx.view = b.dataset.semGo === 'current' ? 'current' : Number(b.dataset.semGo); updateChrome(); window.navigate(b.dataset.to);
    });
  }
  function ensureNavLink() {
    if (document.querySelector('#studentSidebar [data-nav="student-semesters"]')) return;
    var after = document.querySelector('#studentSidebar [data-nav="student-growth"]'); if (!after) return;
    var a = document.createElement('a'); a.href = '#'; a.dataset.nav = 'student-semesters'; a.dataset.icon = 'list'; a.textContent = 'Semesters';
    after.parentNode.insertBefore(a, after.nextSibling);
  }
  function card(title, tag, stats, actions, cls) {
    return '<div class="chart-card sem-card ' + (cls || '') + '"><div class="chart-head"><h4>' + esc(title) + '</h4>' + (tag ? '<span class="badge badge-' + (cls === 'is-current' ? 'approved' : 'pending') + '">' + esc(tag) + '</span>' : '') + '</div>' +
      '<div class="sem-stats">' + stats + '</div><div class="sem-actions">' + actions + '</div></div>';
  }
  var stat = function (v, l) { return '<div><b>' + esc(v) + '</b><small>' + esc(l) + '</small></div>'; };
  function actions(num) {
    var v = num === 'current' ? 'current' : num;
    return '<button type="button" class="btn btn-sm btn-outline" data-sem-go="' + v + '" data-to="student-quizzes">Quizzes</button>' +
      '<button type="button" class="btn btn-sm btn-outline" data-sem-go="' + v + '" data-to="student-results">Results</button>' +
      '<button type="button" class="btn btn-sm btn-outline" data-sem-go="' + v + '" data-to="student-leaderboard">Leaderboard</button>';
  }
  function renderOverview() {
    var el = $('semOverview'); if (!el) return;
    if (Ctx.currentNum === null) {
      el.innerHTML = '<div class="empty-state"><h4>Your semester has not been set yet</h4><p>Ask an admin to assign it, or request it from My Growth.</p></div>'; return;
    }
    var h = '<div class="charts-grid">' + card(Ctx.currentLabel, 'Current', stat(Ctx.currentAttempts, 'attempts') + stat('Enrolled', 'status'), actions('current') +
      '<button type="button" class="btn btn-sm btn-primary" data-sem-go="current" data-to="student-growth">' + (Ctx.hasPending ? 'Request pending' : 'Request next semester') + '</button>', 'is-current');
    h += Ctx.previous.map(function (p) {
      return card(p.label, 'Read-only', stat(p.quizzes, 'quizzes') + stat(p.attempts, 'attempts') + stat(p.average === null ? '—' : p.average + '%', 'average'), actions(p.num));
    }).join('') + '</div>';
    if (!Ctx.previous.length) h += '<p class="field-hint">Once an admin approves your move to the next semester, the one you leave appears here with all its quizzes and results.</p>';
    if (Ctx.history.length) h += '<div class="panel"><div class="panel-head"><h3>Semester history</h3></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>From</th><th>To</th></tr></thead><tbody>' +
      Ctx.history.slice().reverse().map(function (x) { return '<tr><td>' + esc(x.Date || '') + '</td><td>' + esc(x.From || '—') + '</td><td>' + esc(x.To) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    el.innerHTML = h;
  }
  window.loadStudentSemesters = async function () { ensureSection(); await refresh(); updateChrome(); renderOverview(); };

  /* ---------- 5. Hook navigation ---------- */
  var baseNavigate = window.navigate;
  window.navigate = async function (name) {
    var isStudent = STUDENT_SECTIONS.indexOf(name) !== -1 && Session.getStudent();
    if (isStudent) {
      ensureChrome(); ensureSection(); ensureNavLink();
      if (!Ctx.loaded || name === 'student-dashboard' || name === 'student-semesters' || name === 'student-growth') await refresh();
    }
    var r = await baseNavigate(name);
    if (isStudent) updateChrome();
    return r;
  };

  /* Quiz cards: previous-semester quizzes are view-only (no Start button). Called from script.js. */
  window.semQuizActionHtml = function (q) {
    if (q.readOnly) return '<div class="sem-readonly-note">🔒 ' + esc(viewLabel()) + ' — view only' + (q.attempted ? ' · you attempted this' : '') + '</div>';
    return null;
  };
  window.semIsPrevious = isPrevious;
})();
