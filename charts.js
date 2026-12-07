/* ==========================================================================
   charts.js — dependency-free SVG dashboards built from REAL database records.
   Student dashboard: trend, subject averages, answer breakdown, weak subjects.
   Admin dashboard: activity, score distribution, student status, quiz/subject averages.
   ========================================================================== */
var CH = { blue:'#3B82F6', cyan:'#22D3EE', green:'#34D399', amber:'#FBBF24', violet:'#A78BFA', red:'#F87171', pink:'#F472B6' };
var _chUid = 0;
function chEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function chNum(n) { var v = Number(n); return isNaN(v) ? 0 : v; }
function chR1(n) { return Math.round(chNum(n) * 10) / 10; }
function chShort(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function chRowTime(r) { return new Date((r.Date || '') + 'T' + (r.Time || '00:00:00')).getTime() || 0; }
function chCard(title, sub, body, cls) {
  return '<div class="chart-card ' + (cls || '') + '"><div class="chart-head"><h4>' + chEsc(title) + '</h4>' + (sub ? '<small>' + chEsc(sub) + '</small>' : '') + '</div>' + body + '</div>';
}
function chEmpty(msg) { return '<div class="empty-state" style="padding:26px 8px"><p>' + chEsc(msg || 'No data yet.') + '</p></div>'; }
function chLegend(items) { return '<div class="chart-legend">' + items.map(function (i) { return '<span><i style="background:' + i.color + '"></i>' + chEsc(i.label) + (i.value != null ? ' · <b>' + i.value + '</b>' : '') + '</span>'; }).join('') + '</div>'; }

/* Area/line chart. labels[], values[] (0-100 by default). */
function chLine(labels, values, o) {
  o = o || {}; var color = o.color || CH.blue, max = o.max || 100, id = 'chg' + (++_chUid);
  var w = 560, h = 230, pl = 36, pr = 14, pt = 16, pb = 30, cw = w - pl - pr, ch = h - pt - pb, n = values.length;
  if (!n) return chEmpty();
  var sx = n > 1 ? cw / (n - 1) : 0;
  var pts = values.map(function (v, i) { return { x: pl + (n > 1 ? i * sx : cw / 2), y: pt + ch - (Math.min(chNum(v), max) / max) * ch, v: v, l: labels[i] }; });
  var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
  var area = d + ' L' + pts[n - 1].x.toFixed(1) + ',' + (pt + ch) + ' L' + pts[0].x.toFixed(1) + ',' + (pt + ch) + ' Z';
  var grid = [0, .25, .5, .75, 1].map(function (f) { var y = pt + ch * (1 - f); return '<line class="ch-grid" x1="' + pl + '" x2="' + (w - pr) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(max * f) + (o.unit === undefined ? '%' : o.unit) + '</text>'; }).join('');
  var step = Math.max(1, Math.ceil(n / 7));
  var xl = pts.map(function (p, i) { return (i % step === 0 || i === n - 1) ? '<text x="' + p.x.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle">' + chEsc(chShort(p.l, 9)) + '</text>' : ''; }).join('');
  var dots = pts.map(function (p) { return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4" fill="#0F1B3D" stroke="' + color + '" stroke-width="2.5"><title>' + chEsc(p.l) + ': ' + chR1(p.v) + (o.unit === undefined ? '%' : o.unit) + '</title></circle>'; }).join('');
  return '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".38"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    grid + '<path d="' + area + '" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' + dots + xl + '</svg>';
}

/* Vertical bar chart. */
function chBars(labels, values, o) {
  o = o || {}; var max = o.max || 100, n = values.length;
  if (!n) return chEmpty();
  var w = Math.min(640, Math.max(420, n * 70)), h = 230, pl = 34, pb = 36, pt = 22, ch = h - pt - pb, bw = Math.min(46, (w - pl - 10) / n * .62), gap = (w - pl - 10) / n;
  var palette = o.colors || [CH.blue, CH.green, CH.violet, CH.amber, CH.cyan, CH.pink, CH.red];
  var grid = [0, .5, 1].map(function (f) { var y = pt + ch * (1 - f); return '<line class="ch-grid" x1="' + pl + '" x2="' + (w - 6) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + Math.round(max * f) + (o.unit === undefined ? '%' : o.unit) + '</text>'; }).join('');
  var bars = values.map(function (v, i) {
    var bh = Math.max(3, (Math.min(chNum(v), max) / max) * ch), x = pl + gap * i + (gap - bw) / 2, y = pt + ch - bh, c = palette[i % palette.length];
    return '<rect class="chart-bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="7" fill="' + c + '"><title>' + chEsc(labels[i]) + ': ' + chR1(v) + (o.unit === undefined ? '%' : o.unit) + '</title></rect>' +
      '<text class="ch-val" x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle">' + chR1(v) + (o.unit === undefined ? '' : '') + '</text>' +
      '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 12) + '" text-anchor="middle">' + chEsc(chShort(labels[i], 11)) + '</text>';
  }).join('');
  return '<div style="overflow-x:auto"><svg class="chart-svg" style="min-width:' + Math.min(w, 420) + 'px" viewBox="0 0 ' + w + ' ' + h + '" role="img">' + grid + bars + '</svg></div>';
}

/* Donut: segments [{label,value,color}] */
function chDonut(segs, centerBig, centerSmall) {
  var total = segs.reduce(function (a, s) { return a + chNum(s.value); }, 0);
  if (!total) return chEmpty();
  var r = 62, c = 2 * Math.PI * r, off = 0, arcs = segs.map(function (s) {
    var len = (chNum(s.value) / total) * c, el = '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="22" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 90 90)"><title>' + chEsc(s.label) + ': ' + s.value + '</title></circle>';
    off += len; return el;
  }).join('');
  return '<div class="chart-split"><svg class="chart-svg" viewBox="0 0 180 180" role="img"><circle cx="90" cy="90" r="' + r + '" fill="none" stroke="#132250" stroke-width="22"/>' + arcs +
    '<text class="ch-big" x="90" y="92" text-anchor="middle">' + chEsc(centerBig) + '</text><text x="90" y="112" text-anchor="middle">' + chEsc(centerSmall || '') + '</text></svg>' +
    chLegend(segs.map(function (s) { return { label: s.label, value: s.value, color: s.color }; })) + '</div>';
}

/* Ring gauge for a single percentage. */
function chGauge(pct, label) {
  var p = Math.max(0, Math.min(100, chNum(pct))), r = 62, c = 2 * Math.PI * r, len = p / 100 * c, id = 'chg' + (++_chUid);
  return '<svg class="chart-svg" style="max-width:220px;margin:0 auto" viewBox="0 0 180 180" role="img"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset="1" stop-color="#3B82F6"/></linearGradient></defs>' +
    '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="#132250" stroke-width="16"/><circle cx="90" cy="90" r="' + r + '" fill="none" stroke="url(#' + id + ')" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '" transform="rotate(-90 90 90)"/>' +
    '<text class="ch-big" x="90" y="94" text-anchor="middle">' + chR1(p) + '%</text><text x="90" y="114" text-anchor="middle">' + chEsc(label || '') + '</text></svg>';
}

/* Horizontal progress rows: items [{label,value,color,right}] */
function chHBars(items, max) {
  if (!items.length) return chEmpty();
  max = max || 100;
  return items.map(function (i) {
    return '<div class="hbar-row"><div class="hbar-top"><span title="' + chEsc(i.label) + '">' + chEsc(i.label) + '</span><span>' + (i.right != null ? i.right : chR1(i.value) + '%') + '</span></div><div class="hbar-track"><div class="hbar-fill" style="width:' + Math.min(100, chNum(i.value) / max * 100) + '%;background:' + (i.color || CH.blue) + '"></div></div></div>';
  }).join('');
}

function chGroupAvg(rows, keyFn) {
  var g = {};
  rows.forEach(function (r) { var k = keyFn(r) || 'General'; (g[k] = g[k] || { sum: 0, n: 0 }); g[k].sum += chNum(r.Percentage); g[k].n++; });
  return Object.keys(g).map(function (k) { return { label: k, avg: g[k].sum / g[k].n, n: g[k].n }; });
}

/* ------------------------- STUDENT ------------------------- */
async function renderStudentCharts(studentId) {
  var wrap = document.getElementById('studentChartsWrap'); if (!wrap) return;
  wrap.innerHTML = '<div class="empty-state" style="grid-column:1/-1">Loading your performance charts…</div>';
  var res = await apiCall(API_ACTIONS.getStudentResults, { studentId: studentId });
  var rows = (res && res.success && res.data && res.data.results) ? res.data.results.slice().sort(function (a, b) { return chRowTime(a) - chRowTime(b); }) : [];
  if (!rows.length) { wrap.innerHTML = chCard('Your performance', '', chEmpty('Attempt a quiz and your charts will appear here.'), 'wide'); return; }

  var last = rows.slice(-12), avg = rows.reduce(function (a, r) { return a + chNum(r.Percentage); }, 0) / rows.length;
  var correct = 0, wrong = 0, skipped = 0;
  rows.forEach(function (r) { correct += chNum(r.CorrectAnswers != null ? r.CorrectAnswers : r.Score); wrong += chNum(r.WrongAnswers); skipped += chNum(r.SkippedAnswers); });
  var subj = chGroupAvg(rows, function (r) { return r.Subject; }).sort(function (a, b) { return b.avg - a.avg; });
  var weak = subj.slice().sort(function (a, b) { return a.avg - b.avg; }).slice(0, 4);
  var firstHalf = rows.slice(0, Math.floor(rows.length / 2)), secondHalf = rows.slice(Math.floor(rows.length / 2));
  var mean = function (a) { return a.length ? a.reduce(function (s, r) { return s + chNum(r.Percentage); }, 0) / a.length : 0; };
  var delta = rows.length >= 4 ? mean(secondHalf) - mean(firstHalf) : null;

  wrap.innerHTML =
    chCard('Overall performance', rows.length + ' quizzes attempted', chGauge(avg, 'Average score') +
      (delta === null ? '' : '<p style="text-align:center;margin:8px 0 0;font-weight:700;color:' + (delta >= 0 ? CH.green : CH.red) + '">' + (delta >= 0 ? '▲ +' : '▼ ') + chR1(delta) + '% vs your earlier quizzes</p>')) +
    chCard('Score trend', 'last ' + last.length + ' attempts', chLine(last.map(function (r) { return r.Date ? r.Date.slice(5) : ''; }), last.map(function (r) { return chR1(r.Percentage); })), '') +
    chCard('Subject-wise performance', 'average %', chBars(subj.slice(0, 8).map(function (s) { return s.label; }), subj.slice(0, 8).map(function (s) { return s.avg; }))) +
    chCard('Answer breakdown', 'all your attempts', chDonut([{ label: 'Correct', value: correct, color: CH.green }, { label: 'Wrong', value: wrong, color: CH.red }, { label: 'Skipped', value: skipped, color: CH.amber }], chR1(correct + wrong + skipped ? correct / (correct + wrong + skipped) * 100 : 0) + '%', 'accuracy')) +
    chCard('Needs attention', 'lowest subjects', chHBars(weak.map(function (s) { return { label: s.label, value: s.avg, color: s.avg < 50 ? CH.red : s.avg < 70 ? CH.amber : CH.green }; })));
}

/* ------------------------- ADMIN ------------------------- */
function renderAdminCharts(students, quizzes, results) {
  var wrap = document.getElementById('adminChartsWrap'); if (!wrap) return;
  if (!results.length && !students.length) { wrap.innerHTML = chCard('Platform analytics', '', chEmpty('Charts appear once students attempt quizzes.'), 'wide'); return; }
  var sorted = results.slice().sort(function (a, b) { return chRowTime(a) - chRowTime(b); });
  var byDay = {}; sorted.forEach(function (r) { var k = r.Date || '—'; (byDay[k] = byDay[k] || { n: 0, sum: 0 }); byDay[k].n++; byDay[k].sum += chNum(r.Percentage); });
  var days = Object.keys(byDay).sort().slice(-14);
  var overall = results.length ? results.reduce(function (a, r) { return a + chNum(r.Percentage); }, 0) / results.length : 0;
  var bins = [{ label: '0–39%', c: 0, color: CH.red }, { label: '40–59%', c: 0, color: CH.amber }, { label: '60–79%', c: 0, color: CH.cyan }, { label: '80–100%', c: 0, color: CH.green }];
  results.forEach(function (r) { var p = chNum(r.Percentage); bins[p < 40 ? 0 : p < 60 ? 1 : p < 80 ? 2 : 3].c++; });
  var status = {}; students.forEach(function (s) { var k = s.Status || 'Unknown'; status[k] = (status[k] || 0) + 1; });
  var sc = { Approved: CH.green, Pending: CH.amber, Rejected: CH.red, Deactivated: '#94A3B8' };
  var quizAvg = chGroupAvg(results, function (r) { return r.QuizName; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
  var subjAvg = chGroupAvg(results, function (r) { return r.Subject; }).sort(function (a, b) { return b.avg - a.avg; }).slice(0, 8);
  var stuAvg = chGroupAvg(results, function (r) { return r.StudentName; }).filter(function (s) { return s.n >= 1; }).sort(function (a, b) { return b.avg - a.avg; }).slice(0, 5);

  wrap.innerHTML =
    chCard('Overall class performance', results.length + ' results logged', chGauge(overall, 'Platform average')) +
    chCard('Quiz attempts per day', 'last ' + days.length + ' active days', chBars(days.map(function (d) { return d.slice(5); }), days.map(function (d) { return byDay[d].n; }), { max: Math.max(5, Math.max.apply(null, days.map(function (d) { return byDay[d].n; }))), unit: '', colors: [CH.blue] })) +
    chCard('Average score trend', 'by day', chLine(days.map(function (d) { return d.slice(5); }), days.map(function (d) { return chR1(byDay[d].sum / byDay[d].n); }), { color: CH.cyan })) +
    chCard('Score distribution', 'all attempts', chDonut(bins.map(function (b) { return { label: b.label, value: b.c, color: b.color }; }), String(results.length), 'attempts')) +
    chCard('Student status', students.length + ' students', chDonut(Object.keys(status).map(function (k) { return { label: k, value: status[k], color: sc[k] || CH.violet }; }), String(students.length), 'students')) +
    chCard('Most attempted quizzes', 'average % shown', chBars(quizAvg.map(function (q) { return q.label; }), quizAvg.map(function (q) { return q.avg; }))) +
    chCard('Subject-wise average', '', chBars(subjAvg.map(function (q) { return q.label; }), subjAvg.map(function (q) { return q.avg; }), { colors: [CH.violet, CH.green, CH.amber, CH.blue] })) +
    chCard('Top students by average', 'across their attempts', chHBars(stuAvg.map(function (s) { return { label: s.label, value: s.avg, right: chR1(s.avg) + '% · ' + s.n + ' quiz' + (s.n > 1 ? 'zes' : ''), color: CH.green }; })));
}
