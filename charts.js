/* ==========================================================================
   charts.js — dependency-free SVG analytics (shadcn/Tremor-style) built from REAL records.
   Line/area, bar, donut, radial, heatmap, horizontal bars — all with hover tooltips,
   legends, responsive sizing and period/subject filters.
   ========================================================================== */
var CH = { blue:'#1D4ED8', sky:'#38BDF8', green:'#16A34A', amber:'#F59E0B', violet:'#7C3AED', red:'#DC2626', pink:'#DB2777', navy:'#102B55' };
var CH_PALETTE = [CH.blue, CH.sky, CH.green, CH.amber, CH.violet, CH.pink, CH.red];
var _chUid = 0;
function chEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function chNum(n) { var v = Number(n); return isNaN(v) ? 0 : v; }
function chR1(n) { return Math.round(chNum(n) * 10) / 10; }
function chShort(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function chRowTime(r) { return new Date((r.Date || '') + 'T' + (r.Time || '00:00:00')).getTime() || 0; }
function chTip(title, value) { return chEsc(title) + '|' + chEsc(value); }
function chCard(title, sub, body, cls) { return '<div class="chart-card ' + (cls || '') + '"><div class="chart-head"><h4>' + chEsc(title) + '</h4>' + (sub ? '<small>' + chEsc(sub) + '</small>' : '') + '</div>' + body + '</div>'; }
function chEmpty(msg) { return '<div class="empty-state" style="padding:26px 8px"><p>' + chEsc(msg || 'No data for this selection yet.') + '</p></div>'; }
function chLegend(items) { return '<div class="chart-legend">' + items.map(function (i) { return '<span><i style="background:' + i.color + '"></i>' + chEsc(i.label) + (i.value != null ? ' · <b>' + i.value + '</b>' : '') + '</span>'; }).join('') + '</div>'; }

/* ---- shared hover tooltip (works on mouse + touch) ---- */
(function () {
  var tip; function el() { if (!tip) { tip = document.createElement('div'); tip.className = 'ch-tip'; document.body.appendChild(tip); } return tip; }
  function show(t, x, y) { var p = t.getAttribute('data-tip').split('|'); var e = el(); e.innerHTML = '<b>' + p[0] + '</b><span>' + (p[1] || '') + '</span>'; e.classList.add('on');
    var w = e.offsetWidth, h = e.offsetHeight; e.style.left = Math.min(innerWidth - w - 8, Math.max(8, x + 14)) + 'px'; e.style.top = Math.max(8, y - h - 12) + 'px'; }
  document.addEventListener('mousemove', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) show(t, ev.clientX, ev.clientY); else if (tip) tip.classList.remove('on'); });
  document.addEventListener('touchstart', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) { var c = ev.touches[0]; show(t, c.clientX, c.clientY); } else if (tip) tip.classList.remove('on'); }, { passive: true });
})();

/* Line/area. labels[], values[] */
function chLine(labels, values, o) {
  o = o || {}; var color = o.color || CH.blue, max = o.max || 100, unit = o.unit === undefined ? '%' : o.unit, id = 'chg' + (++_chUid);
  var w = o.w || 560, h = 230, pl = 38, pr = 14, pt = 16, pb = 30, cw = w - pl - pr, ch = h - pt - pb, n = values.length;
  if (!n) return chEmpty();
  var sx = n > 1 ? cw / (n - 1) : 0;
  var pts = values.map(function (v, i) { return { x: pl + (n > 1 ? i * sx : cw / 2), y: pt + ch - (Math.min(chNum(v), max) / max) * ch, v: v, l: labels[i] }; });
  var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
  var area = d + ' L' + pts[n - 1].x.toFixed(1) + ',' + (pt + ch) + ' L' + pts[0].x.toFixed(1) + ',' + (pt + ch) + ' Z';
  var grid = [0, .25, .5, .75, 1].map(function (f) { var y = pt + ch * (1 - f); return '<line class="ch-grid" x1="' + pl + '" x2="' + (w - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(max * f) + unit + '</text>'; }).join('');
  var step = Math.max(1, Math.ceil(n / 7));
  var xl = pts.map(function (p, i) { return (i % step === 0 || i === n - 1) ? '<text x="' + p.x.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle">' + chEsc(chShort(p.l, 9)) + '</text>' : ''; }).join('');
  var bw = n > 1 ? sx : cw;
  var hits = pts.map(function (p) { return '<rect class="ch-hit" x="' + (p.x - bw / 2).toFixed(1) + '" y="' + pt + '" width="' + bw.toFixed(1) + '" height="' + ch + '" data-tip="' + chTip(p.l, (o.name ? o.name + ': ' : '') + chR1(p.v) + unit) + '"/>'; }).join('');
  var dots = pts.map(function (p) { return '<circle class="ch-dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4" stroke="' + color + '" stroke-width="2.5" pointer-events="none"/>'; }).join('');
  return '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    grid + '<path d="' + area + '" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>' + dots + hits + xl + '</svg>' + (o.name ? chLegend([{ label: o.name, color: color }]) : '');
}

/* Vertical bars */
function chBars(labels, values, o) {
  o = o || {}; var max = o.max || 100, n = values.length, unit = o.unit === undefined ? '%' : o.unit;
  if (!n) return chEmpty();
  var w = Math.min(640, Math.max(420, n * 70)), h = 230, pl = 36, pb = 36, pt = 22, ch = h - pt - pb, gap = (w - pl - 10) / n, bw = Math.min(44, gap * .62), pal = o.colors || CH_PALETTE;
  var grid = [0, .5, 1].map(function (f) { var y = pt + ch * (1 - f); return '<line class="ch-grid" x1="' + pl + '" x2="' + (w - 6) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(max * f) + unit + '</text>'; }).join('');
  var bars = values.map(function (v, i) {
    var bh = Math.max(3, (Math.min(chNum(v), max) / max) * ch), x = pl + gap * i + (gap - bw) / 2, y = pt + ch - bh, c = pal[i % pal.length];
    return '<rect class="chart-bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="6" fill="' + c + '" data-tip="' + chTip(labels[i], chR1(v) + unit + (o.extra ? ' · ' + o.extra[i] : '')) + '"/>' +
      '<text class="ch-val" x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle">' + chR1(v) + '</text>' +
      '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 12) + '" text-anchor="middle">' + chEsc(chShort(labels[i], 11)) + '</text>';
  }).join('');
  return '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img">' + grid + bars + '</svg>';
}

/* Donut + legend */
function chDonut(segs, centerBig, centerSmall) {
  var total = segs.reduce(function (a, s) { return a + chNum(s.value); }, 0);
  if (!total) return chEmpty();
  var r = 62, c = 2 * Math.PI * r, off = 0, arcs = segs.map(function (s) {
    var len = (chNum(s.value) / total) * c, el = '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="22" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 90 90)" data-tip="' + chTip(s.label, s.value + ' (' + chR1(chNum(s.value) / total * 100) + '%)') + '"/>';
    off += len; return el; }).join('');
  return '<div class="chart-split"><svg class="chart-svg" viewBox="0 0 180 180" role="img"><circle class="ch-track" cx="90" cy="90" r="' + r + '" fill="none" stroke-width="22"/>' + arcs +
    '<text class="ch-big" x="90" y="92" text-anchor="middle">' + chEsc(centerBig) + '</text><text x="90" y="112" text-anchor="middle">' + chEsc(centerSmall || '') + '</text></svg>' +
    chLegend(segs.map(function (s) { return { label: s.label, value: s.value, color: s.color }; })) + '</div>';
}

/* Radial progress */
function chGauge(pct, label, o) {
  o = o || {}; var p = Math.max(0, Math.min(100, chNum(pct))), r = 62, c = 2 * Math.PI * r, len = p / 100 * c, color = o.color || CH.blue, small = o.small;
  return '<svg class="chart-svg" style="max-width:' + (small ? 130 : 220) + 'px;margin:0 auto" viewBox="0 0 180 180" role="img" data-tip="' + chTip(label || 'Progress', chR1(p) + '%') + '"><circle class="ch-track" cx="90" cy="90" r="' + r + '" fill="none" stroke-width="16"/>' +
    '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '" transform="rotate(-90 90 90)"/>' +
    '<text class="ch-big" x="90" y="' + (small ? 100 : 94) + '" text-anchor="middle" style="font-size:' + (small ? 34 : 26) + 'px">' + chR1(p) + '%</text>' + (small ? '' : '<text x="90" y="114" text-anchor="middle">' + chEsc(label || '') + '</text>') + '</svg>';
}
function chRadials(items) {
  if (!items.length) return chEmpty();
  return '<div class="radial-row">' + items.map(function (i, k) { return '<div style="text-align:center">' + chGauge(i.value, i.label, { small: true, color: CH_PALETTE[k % CH_PALETTE.length] }) + '<div style="font-size:.78rem;font-weight:600;margin-top:2px">' + chEsc(chShort(i.label, 14)) + '</div></div>'; }).join('') + '</div>';
}

/* Horizontal progress rows */
function chHBars(items, max) {
  if (!items.length) return chEmpty();
  max = max || 100;
  return items.map(function (i) { return '<div class="hbar-row" data-tip="' + chTip(i.label, i.right != null ? i.right : chR1(i.value) + '%') + '"><div class="hbar-top"><span>' + chEsc(i.label) + '</span><span>' + (i.right != null ? chEsc(i.right) : chR1(i.value) + '%') + '</span></div><div class="hbar-track"><div class="hbar-fill" style="width:' + Math.min(100, chNum(i.value) / max * 100) + '%;background:' + (i.color || CH.blue) + '"></div></div></div>'; }).join('');
}

/* Activity heatmap: counts = { 'YYYY-MM-DD': n }, last `weeks` weeks (Mon-first columns) */
function chHeat(counts, weeks) {
  weeks = weeks || 14;
  var cell = 15, gap = 3, left = 30, top = 18, today = new Date(); today.setHours(0, 0, 0, 0);
  var end = new Date(today); var start = new Date(today); start.setDate(start.getDate() - ((today.getDay() + 6) % 7) - (weeks - 1) * 7);
  var max = 0; Object.keys(counts).forEach(function (k) { max = Math.max(max, counts[k]); });
  var shades = ['#E8EEF6', '#BFD3F6', '#7FA6EC', '#3F76DE', '#1D4ED8'];
  var cells = '', months = '', lastM = -1, total = 0;
  for (var w = 0; w < weeks; w++) for (var d = 0; d < 7; d++) {
    var dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d); if (dt > end) continue;
    var key = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'), n = counts[key] || 0; total += n;
    var lvl = !n ? 0 : Math.min(4, Math.ceil(n / Math.max(1, max) * 4));
    cells += '<rect class="heat-cell" x="' + (left + w * (cell + gap)) + '" y="' + (top + d * (cell + gap)) + '" width="' + cell + '" height="' + cell + '" rx="3" fill="' + shades[lvl] + '" data-tip="' + chTip(dt.toDateString().slice(0, 10), n + ' attempt' + (n === 1 ? '' : 's')) + '"/>';
    if (d === 0 && dt.getMonth() !== lastM) { lastM = dt.getMonth(); months += '<text x="' + (left + w * (cell + gap)) + '" y="11">' + dt.toLocaleString('en', { month: 'short' }) + '</text>'; }
  }
  var W = left + weeks * (cell + gap), H = top + 7 * (cell + gap);
  var days = ['Mon', 'Wed', 'Fri'].map(function (t, i) { return '<text x="0" y="' + (top + i * 2 * (cell + gap) + 12) + '">' + t + '</text>'; }).join('');
  return '<div style="overflow-x:auto"><svg class="chart-svg" style="min-width:' + Math.min(W, 380) + 'px;max-width:' + Math.round(W * 1.6) + 'px" viewBox="0 0 ' + W + ' ' + H + '" role="img">' + months + days + cells + '</svg></div>' +
    '<div class="chart-legend"><span>Less</span>' + shades.map(function (c) { return '<span><i style="background:' + c + ';margin:0"></i></span>'; }).join('') + '<span>More</span><span style="margin-left:auto">' + total + ' attempts in ' + weeks + ' weeks</span></div>';
}

/* ---------- data helpers ---------- */
function chGroupAvg(rows, keyFn) {
  var g = {}; rows.forEach(function (r) { var k = keyFn(r) || 'General'; (g[k] = g[k] || { sum: 0, n: 0 }); g[k].sum += chNum(r.Percentage); g[k].n++; });
  return Object.keys(g).map(function (k) { return { label: k, avg: g[k].sum / g[k].n, n: g[k].n }; });
}
function chMean(rows) { return rows.length ? rows.reduce(function (a, r) { return a + chNum(r.Percentage); }, 0) / rows.length : 0; }
function chDateKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function chCutoff(days) { if (!days) return ''; var d = new Date(); d.setDate(d.getDate() - Number(days)); return chDateKey(d); }
function chWeekKey(dateStr) { var d = new Date(dateStr + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return chDateKey(d); }
function chBucket(rows, mode) { // mode: day | week | month -> sorted [{key, n, sum}]
  var g = {}; rows.forEach(function (r) { if (!r.Date) return; var k = mode === 'month' ? r.Date.slice(0, 7) : mode === 'week' ? chWeekKey(r.Date) : r.Date; (g[k] = g[k] || { key: k, n: 0, sum: 0 }); g[k].n++; g[k].sum += chNum(r.Percentage); });
  return Object.keys(g).sort().map(function (k) { return g[k]; });
}
function chLabelFor(key, mode) { return mode === 'month' ? new Date(key + '-01T00:00:00').toLocaleString('en', { month: 'short', year: '2-digit' }) : key.slice(5); }
function chFilterBar(id, state, subjects, showSubject) {
  return '<div class="an-filters" id="' + id + '"><label>Period <span class="an-seg" data-k="period">' + [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['', 'All time']].map(function (p) { return '<button data-v="' + p[0] + '" class="' + (String(state.period) === p[0] ? 'is-active' : '') + '">' + p[1] + '</button>'; }).join('') + '</span></label>' +
    '<label>Activity view <span class="an-seg" data-k="bucket">' + [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']].map(function (p) { return '<button data-v="' + p[0] + '" class="' + (state.bucket === p[0] ? 'is-active' : '') + '">' + p[1] + '</button>'; }).join('') + '</span></label>' +
    (showSubject ? '<label>Subject <select data-k="subject"><option value="">All subjects</option>' + subjects.map(function (s) { return '<option' + (state.subject === s ? ' selected' : '') + '>' + chEsc(s) + '</option>'; }).join('') + '</select></label>' : '') + '</div>';
}
function chBindFilters(id, state, rerender) {
  var bar = document.getElementById(id); if (!bar) return;
  bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (!b) return; state[b.parentNode.dataset.k] = b.dataset.v; rerender(); });
  var sel = bar.querySelector('select'); if (sel) sel.onchange = function () { state.subject = sel.value; rerender(); };
}

/* ------------------------- STUDENT ------------------------- */
var _stCtx = null;
async function renderStudentCharts(studentId) {
  var wrap = document.getElementById('studentChartsWrap'); if (!wrap) return;
  wrap.className = ''; wrap.innerHTML = '<div class="empty-state">Loading your performance charts…</div>';
  var res = await apiCall(API_ACTIONS.getStudentResults, { studentId: studentId });
  var rows = (res && res.success && res.data && res.data.results) ? res.data.results.slice().sort(function (a, b) { return chRowTime(a) - chRowTime(b); }) : [];
  if (!rows.length) { wrap.innerHTML = '<div class="charts-grid">' + chCard('Your performance', '', chEmpty('Attempt a quiz and your analytics will appear here.'), 'wide') + '</div>'; return; }
  _stCtx = { rows: rows, state: { period: '', bucket: 'week', subject: '' } };
  drawStudentCharts();
}
function drawStudentCharts() {
  var wrap = document.getElementById('studentChartsWrap'), c = _stCtx, st = c.state, cut = chCutoff(st.period);
  var subjects = Object.keys(c.rows.reduce(function (a, r) { a[r.Subject || 'General'] = 1; return a; }, {})).sort();
  var rows = c.rows.filter(function (r) { return (!cut || r.Date >= cut) && (!st.subject || (r.Subject || 'General') === st.subject); });
  var html = chFilterBar('stFilters', st, subjects, true);
  if (!rows.length) { wrap.innerHTML = html + '<div class="charts-grid">' + chCard('No attempts', '', chEmpty()) + '</div>'; chBindFilters('stFilters', st, drawStudentCharts); return; }
  var avg = chMean(rows), best = Math.max.apply(null, rows.map(function (r) { return chNum(r.Percentage); }));
  var correct = 0, wrong = 0, skipped = 0; rows.forEach(function (r) { correct += chNum(r.CorrectAnswers != null ? r.CorrectAnswers : r.Score); wrong += chNum(r.WrongAnswers); skipped += chNum(r.SkippedAnswers); });
  var subj = chGroupAvg(rows, function (r) { return r.Subject; }).sort(function (a, b) { return b.avg - a.avg; });
  var weak = subj.slice().sort(function (a, b) { return a.avg - b.avg; }).slice(0, 4);
  var trend = rows.slice(-14), buckets = chBucket(rows, st.bucket).slice(-14), half = Math.floor(rows.length / 2);
  var delta = rows.length >= 4 ? chMean(rows.slice(half)) - chMean(rows.slice(0, half)) : null;
  var heat = {}; c.rows.forEach(function (r) { heat[r.Date] = (heat[r.Date] || 0) + 1; });
  wrap.innerHTML = html + '<div class="kpi-grid"><div class="kpi"><small>Quizzes attempted</small><b>' + rows.length + '</b><span>in selected period</span></div><div class="kpi"><small>Average score</small><b>' + chR1(avg) + '%</b><span>' + (delta === null ? 'more attempts needed for trend' : (delta >= 0 ? '▲ +' : '▼ ') + chR1(delta) + '% vs earlier') + '</span></div><div class="kpi"><small>Best score</small><b>' + chR1(best) + '%</b><span>highest attempt</span></div><div class="kpi"><small>Accuracy</small><b>' + chR1(correct + wrong + skipped ? correct / (correct + wrong + skipped) * 100 : 0) + '%</b><span>correct answers overall</span></div></div>' +
    '<div class="charts-grid">' +
    chCard('Score trend', 'last ' + trend.length + ' attempts', chLine(trend.map(function (r) { return r.Date ? r.Date.slice(5) : ''; }), trend.map(function (r) { return chR1(r.Percentage); }), { name: 'Score' })) +
    chCard('Overall performance', rows.length + ' attempts', chGauge(avg, 'Average score') + '<p class="field-hint" style="text-align:center;margin-top:8px">Pass target and weak areas are shown below.</p>') +
    chCard(st.bucket === 'day' ? 'Daily progress' : st.bucket === 'week' ? 'Weekly performance' : 'Monthly performance', 'average % per ' + st.bucket, chLine(buckets.map(function (b) { return chLabelFor(b.key, st.bucket); }), buckets.map(function (b) { return chR1(b.sum / b.n); }), { color: CH.sky, name: 'Average %' })) +
    chCard('Correct vs incorrect', 'selected period', chDonut([{ label: 'Correct', value: correct, color: CH.green }, { label: 'Incorrect', value: wrong, color: CH.red }, { label: 'Skipped', value: skipped, color: CH.amber }], chR1(correct + wrong + skipped ? correct / (correct + wrong + skipped) * 100 : 0) + '%', 'accuracy')) +
    chCard('Subject comparison', 'average %', chBars(subj.slice(0, 8).map(function (s) { return s.label; }), subj.slice(0, 8).map(function (s) { return s.avg; }), { extra: subj.slice(0, 8).map(function (s) { return s.n + ' attempts'; }) })) +
    chCard('Subject progress', 'radial', chRadials(subj.slice(0, 4).map(function (s) { return { label: s.label, value: s.avg }; }))) +
    chCard('Weak areas', 'lowest subjects', chHBars(weak.map(function (s) { return { label: s.label, value: s.avg, color: s.avg < 50 ? CH.red : s.avg < 70 ? CH.amber : CH.green }; }))) +
    chCard('My activity', 'last 14 weeks', chHeat(heat, 14), '') + '</div>';
  chBindFilters('stFilters', st, drawStudentCharts);
}

/* ------------------------- ADMIN ------------------------- */
var _adCtx = null;
function renderAdminCharts(students, quizzes, results) {
  var wrap = document.getElementById('adminChartsWrap'); if (!wrap) return;
  wrap.className = '';
  if (!results.length && !students.length) { wrap.innerHTML = '<div class="charts-grid">' + chCard('Platform analytics', '', chEmpty('Charts appear once students attempt quizzes.'), 'wide') + '</div>'; return; }
  _adCtx = { students: students, quizzes: quizzes, results: results, state: { period: '30', bucket: 'day', subject: '' }, consistency: null };
  drawAdminCharts();
  if (typeof apiCall === 'function') apiCall('fxAdminConsistency', adminAuthParams()).then(function (r) { if (r && r.success) { _adCtx.consistency = r.data; drawAdminCharts(); } });
}
function drawAdminCharts() {
  var wrap = document.getElementById('adminChartsWrap'), c = _adCtx, st = c.state, cut = chCutoff(st.period);
  var all = c.results, approved = c.students.filter(function (s) { return s.Status === 'Approved'; });
  var subjects = Object.keys(all.reduce(function (a, r) { a[r.Subject || 'General'] = 1; return a; }, {})).sort();
  var rows = all.filter(function (r) { return (!cut || r.Date >= cut) && (!st.subject || (r.Subject || 'General') === st.subject); });
  var html = chFilterBar('adFilters', st, subjects, true);
  var activeIds = {}; rows.forEach(function (r) { activeIds[r.StudentID] = 1; }); var activeN = Object.keys(activeIds).length;
  var publishedQ = c.quizzes.filter(function (q) { return q.Active === true || String(q.Active).toUpperCase() === 'TRUE'; });
  var pubNames = {}; publishedQ.forEach(function (q) { pubNames[q.QuizName || q.quizName] = 1; });
  var aprIds = {}; approved.forEach(function (s) { aprIds[s.StudentID] = 1; });
  var pairs = {}; all.forEach(function (r) { if (pubNames[r.QuizName] && aprIds[r.StudentID]) pairs[r.StudentID + '|' + r.QuizName] = 1; });
  var possible = approved.length * publishedQ.length, completion = possible ? Object.keys(pairs).length / possible * 100 : 0;
  var avg = chMean(rows), engagement = approved.length ? activeN / approved.length * 100 : 0;
  if (!rows.length) { wrap.innerHTML = html + '<div class="charts-grid">' + chCard('No attempts in this selection', '', chEmpty('Try a longer period or another subject.'), 'wide') + '</div>'; chBindFilters('adFilters', st, drawAdminCharts); return; }

  var buckets = chBucket(rows, st.bucket).slice(-(st.bucket === 'day' ? 21 : 14)), lbl = function (b) { return chLabelFor(b.key, st.bucket); };
  var weekly = chBucket(rows, 'week').slice(-12), monthly = chBucket(all.filter(function (r) { return !st.subject || (r.Subject || 'General') === st.subject; }), 'month').slice(-12);
  var bins = [{ label: '0–39%', c: 0, color: CH.red }, { label: '40–59%', c: 0, color: CH.amber }, { label: '60–79%', c: 0, color: CH.sky }, { label: '80–100%', c: 0, color: CH.green }];
  rows.forEach(function (r) { var p = chNum(r.Percentage); bins[p < 40 ? 0 : p < 60 ? 1 : p < 80 ? 2 : 3].c++; });
  var cor = 0, wr = 0, sk = 0; rows.forEach(function (r) { cor += chNum(r.CorrectAnswers != null ? r.CorrectAnswers : r.Score); wr += chNum(r.WrongAnswers); sk += chNum(r.SkippedAnswers); });
  var subjAvg = chGroupAvg(rows, function (r) { return r.Subject; }).sort(function (a, b) { return b.avg - a.avg; }).slice(0, 8);
  var heat = {}; all.forEach(function (r) { heat[r.Date] = (heat[r.Date] || 0) + 1; });
  var status = {}; c.students.forEach(function (s) { var k = s.Status || 'Unknown'; status[k] = (status[k] || 0) + 1; });
  var sc = { Approved: CH.green, Pending: CH.amber, Rejected: CH.red, Deactivated: '#94A3B8' };
  var quizAvg = chGroupAvg(rows, function (r) { return r.QuizName; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
  // difficult questions (lowest correct rate, min 2 answers)
  var dq = {}; rows.forEach(function (r) { (r.AnswerDetails || []).forEach(function (a) { var k = r.QuizName + '|' + a.question, x = dq[k] = dq[k] || { q: a.question, quiz: r.QuizName, n: 0, bad: 0 }; if (a.status !== 'Skipped') { x.n++; if (a.status !== 'Correct') x.bad++; } }); });
  var hard = Object.keys(dq).map(function (k) { return dq[k]; }).filter(function (x) { return x.n >= 2; }).sort(function (a, b) { return b.bad / b.n - a.bad / a.n || b.n - a.n; }).slice(0, 7);
  // leaderboard statistics (weekly + monthly top 5)
  var nameOf = {}; c.students.forEach(function (s) { nameOf[s.StudentID] = s.Name; });
  var lb = function (from) { var g = {}; all.filter(function (r) { return r.Date >= from && aprIds[r.StudentID]; }).forEach(function (r) { var x = g[r.StudentID] = g[r.StudentID] || { s: 0, n: 0 }; x.s += chNum(r.Percentage); x.n++; });
    return Object.keys(g).map(function (id) { return { label: nameOf[id] || id, value: g[id].s / g[id].n, right: chR1(g[id].s / g[id].n) + '% · ' + g[id].n + ' quiz' + (g[id].n > 1 ? 'zes' : '') }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 5); };
  var mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7)); var monthStart = new Date(); monthStart.setDate(1);
  var cons = c.consistency, consBlock = cons ? chDonut([{ label: 'Qualify', value: cons.rows.filter(function (x) { return x.qualifies; }).length, color: CH.green }, { label: 'Below target', value: cons.rows.filter(function (x) { return x.pct !== null && !x.qualifies; }).length, color: CH.amber }, { label: 'No quizzes', value: cons.rows.filter(function (x) { return x.pct === null; }).length, color: '#CBD5E1' }], cons.settings.threshold + '%', 'target · ' + cons.label) : '<div class="empty-state">Loading consistency…</div>';

  wrap.innerHTML = html +
    '<div class="kpi-grid">' +
    '<div class="kpi"><small>Total students</small><b>' + c.students.length + '</b><span>' + approved.length + ' approved</span></div>' +
    '<div class="kpi"><small>Active students</small><b>' + activeN + '</b><span>attempted in selection</span></div>' +
    '<div class="kpi"><small>Quiz attempts</small><b>' + rows.length + '</b><span>' + all.length + ' all-time</span></div>' +
    '<div class="kpi"><small>Average marks</small><b>' + chR1(avg) + '%</b><span>selected period</span></div>' +
    '<div class="kpi"><small>Completion rate</small><b>' + chR1(completion) + '%</b><span>of published quizzes attempted</span></div>' +
    '<div class="kpi"><small>Engagement</small><b>' + chR1(engagement) + '%</b><span>approved students active</span></div></div>' +
    '<div class="charts-grid">' +
    chCard(st.bucket === 'day' ? 'Daily activity' : st.bucket === 'week' ? 'Weekly activity' : 'Monthly activity', 'quiz attempts', chLine(buckets.map(lbl), buckets.map(function (b) { return b.n; }), { max: Math.max(5, Math.max.apply(null, buckets.map(function (b) { return b.n; }))), unit: '', color: CH.blue, name: 'Attempts', w: 1100 }), 'wide') +
    chCard('Weekly performance', 'average % per week', chLine(weekly.map(function (b) { return chLabelFor(b.key, 'week'); }), weekly.map(function (b) { return chR1(b.sum / b.n); }), { color: CH.sky, name: 'Average %' })) +
    chCard('Monthly performance', 'average % per month', chLine(monthly.map(function (b) { return chLabelFor(b.key, 'month'); }), monthly.map(function (b) { return chR1(b.sum / b.n); }), { color: CH.violet, name: 'Average %' })) +
    chCard('Activity heatmap', 'attempts per day', chHeat(heat, 16), 'wide') +
    chCard('Correct vs incorrect', 'all answers', chDonut([{ label: 'Correct', value: cor, color: CH.green }, { label: 'Incorrect', value: wr, color: CH.red }, { label: 'Skipped', value: sk, color: CH.amber }], chR1(cor + wr + sk ? cor / (cor + wr + sk) * 100 : 0) + '%', 'accuracy')) +
    chCard('Score distribution', 'attempts by score band', chDonut(bins.map(function (b) { return { label: b.label, value: b.c, color: b.color }; }), String(rows.length), 'attempts')) +
    chCard('Overall class performance', 'average', chGauge(avg, 'Class average')) +
    chCard('Student status', c.students.length + ' students', chDonut(Object.keys(status).map(function (k) { return { label: k, value: status[k], color: sc[k] || CH.violet }; }), String(c.students.length), 'students')) +
    chCard('Subject comparison', 'average %', chBars(subjAvg.map(function (q) { return q.label; }), subjAvg.map(function (q) { return q.avg; }), { extra: subjAvg.map(function (q) { return q.n + ' attempts'; }) })) +
    chCard('Most attempted quizzes', 'average % shown', chBars(quizAvg.map(function (q) { return q.label; }), quizAvg.map(function (q) { return q.avg; }), { extra: quizAvg.map(function (q) { return q.n + ' attempts'; }), colors: [CH.blue, CH.sky] })) +
    chCard('Difficult questions', 'highest wrong-answer rate', chHBars(hard.map(function (x) { return { label: chShort(x.q, 70), value: x.bad / x.n * 100, right: Math.round(x.bad / x.n * 100) + '% wrong · ' + x.n + ' answers', color: CH.red }; }))) +
    chCard('Leaderboard — this week', 'average %', chHBars(lb(chDateKey(mon)), 100)) +
    chCard('Leaderboard — this month', 'average %', chHBars(lb(chDateKey(monthStart)), 100)) +
    chCard('Monthly consistency', 'students meeting the target', consBlock) + '</div>';
  chBindFilters('adFilters', st, drawAdminCharts);
}
