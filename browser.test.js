// Drives the REAL site (index.html + all scripts) in Chromium against an in-memory Realtime Database.
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const DIR = '/home/claude/proj';
const src = fs.readFileSync('/home/claude/tests/semester.test.js', 'utf8');
// reuse makeDb + seed from the backend test file
const makeDbSrc = src.slice(src.indexOf('function makeDb'), src.indexOf('function load('));
const seedSrc = src.slice(src.indexOf("const today"), src.indexOf('let pass = 0'));
const server = http.createServer((req, res) => {
  const f = path.join(DIR, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); res.end(d); });
});
let pass = 0, fail = 0;
async function t(n, fn) { try { await fn(); pass++; console.log('  PASS  ' + n); } catch (e) { fail++; console.log('  FAIL  ' + n + '\n        ' + e.message.split('\n')[0]); } }

server.listen(8765, async () => {
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route(/gstatic\.com|cdnjs\.cloudflare|cdn\.jsdelivr|fonts\.g/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.route(/gstatic\.com\/firebasejs\/.*app-compat/, r => r.fulfill({ contentType: 'text/javascript', body: 'window.firebase={initializeApp(){},database(){return window.__db;}};' }));
  await page.addInitScript(`
    ${makeDbSrc}
    ${seedSrc}
    (function(){ var saved = localStorage.getItem('__mockdb'); var init = saved ? JSON.parse(saved) : seed();
      var base = makeDb(init); var persist = function(){ localStorage.setItem('__mockdb', JSON.stringify(base.dump())); };
      window.__db = { dump: base.dump, ref: function(p){ var r = base.ref(p); var w = {}; ['set','update','transaction'].forEach(function(k){ var f = r[k]; w[k] = async function(){ var o = await f.apply(r, arguments); persist(); return o; }; });
        return Object.assign({}, r, w, { child: function(c){ return window.__db.ref((p||'') + '/' + c); } }); } };
      if (!saved) persist(); })();
  `);
  await page.goto('http://localhost:8765/');
  const adminP = { adminEmail: 'admin@x.com', adminPassword: 'adminpw' };
  const loginAs = id => page.evaluate(id => { const s = window.__db.dump().students[id]; localStorage.setItem('aryStudent', JSON.stringify({ studentId: id, name: s.Name, email: s.Email, className: s.Class, photo: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', status: 'Approved' })); }, id);
  const nav = n => page.evaluate(n => window.navigate(n), n);
  const options = () => page.$$eval('#semSelect option', o => o.map(x => x.textContent.trim()));
  const quizCards = () => page.$$eval('#studentQuizGrid .quiz-card', c => c.map(x => ({ name: x.querySelector('h3').textContent.trim(), start: !!x.querySelector('.start-quiz-btn'), note: (x.querySelector('.sem-readonly-note') || {}).textContent || '' })));
  const visible = sel => page.$eval(sel, e => !e.classList.contains('hidden') && e.offsetParent !== null).catch(() => false);

  console.log('\n== BROWSER: real UI, student in Semester 3 ==');
  await loginAs('S1'); await page.reload(); await page.evaluate(() => window.navigate('student-dashboard')); await page.waitForTimeout(500);
  await t('switcher is visible in the student top bar with Current + Previous Semesters', async () => {
    assert.ok(await visible('#semSwitch')); const o = await options();
    assert.deepEqual(o, ['Current Semester (Semester 3)', 'Semester 2', 'Semester 1']);
  });
  await t('default selection is Current Semester; no read-only banner', async () => {
    assert.equal(await page.$eval('#semSelect', s => s.value), 'current'); assert.ok(!(await visible('#semBanner')));
  });
  await nav('student-quizzes'); await page.waitForTimeout(400);
  await t('Available Quizzes (Current = Semester 3): only Semester 3 quizzes, with Start buttons', async () => {
    const c = await quizCards(); assert.deepEqual(c.map(x => x.name).sort(), ['Q-S3', 'Q-UNTAGGED']); assert.ok(c.every(x => x.start));
  });

  console.log('\n== BROWSER: request -> admin approval -> Semester 4 ==');
  await nav('student-growth'); await page.waitForTimeout(500);
  await t('request form offers only the NEXT semester; student submits request through the UI', async () => {
    assert.deepEqual(await page.$$eval('#fxToSem option', o => o.map(x => x.textContent)), ['Semester 4']);
    await page.click('#fxSemBtn'); await page.waitForTimeout(500);
    const d = await page.evaluate(() => window.__db.dump()); const r = Object.values(d.semesterRequests)[0];
    assert.equal(r.Status, 'Pending'); assert.equal(r.ToSemester, 'Semester 4');
  });
  await t('still Semester 3 while pending', async () => { assert.equal((await page.evaluate(() => window.__db.dump())).students.S1.Semester, undefined); });
  await t('admin approves', async () => {
    const out = await page.evaluate(async a => { const id = Object.keys(window.__db.dump().semesterRequests)[0]; return window.apiCall('fxDecideSemester', Object.assign({ requestId: id, decision: 'Approved' }, a)); }, adminP);
    assert.equal(out.success, true, out.message);
  });
  await nav('student-dashboard'); await page.waitForTimeout(600);
  await t('student is now Semester 4 everywhere: switcher, sidebar class, default = Current', async () => {
    assert.deepEqual(await options(), ['Current Semester (Semester 4)', 'Semester 3', 'Semester 2', 'Semester 1']);
    assert.equal(await page.$eval('#semSelect', s => s.value), 'current');
    assert.match(await page.$eval('#studentSidebarClass', e => e.textContent), /Semester 4/);
  });
  await nav('student-quizzes'); await page.waitForTimeout(400);
  await t('Current Semester shows Semester 4 content', async () => { assert.deepEqual((await quizCards()).map(x => x.name).sort(), ['Q-S4', 'Q-UNTAGGED']); });
  await t('select Semester 3 -> page reloads for Semester 3: view-only cards (no Start), amber banner, enrolment unchanged', async () => {
    const before = JSON.stringify((await page.evaluate(() => window.__db.dump())));
    await page.selectOption('#semSelect', '3'); await page.waitForTimeout(600);
    const c = await quizCards(); assert.deepEqual(c.map(x => x.name), ['Q-S3']); assert.ok(c.every(x => !x.start && /view only/.test(x.note)));
    assert.ok(await visible('#semBanner')); assert.match(await page.textContent('#semBanner'), /read-only/);
    assert.equal(JSON.stringify(await page.evaluate(() => window.__db.dump())), before, 'database changed by switching!');
    assert.equal((await page.evaluate(() => window.__db.dump())).students.S1.Semester, 'Semester 4');
  });
  await nav('student-results'); await page.waitForTimeout(500);
  await t('Results page in Semester 3 view keeps the selection and shows only Semester 3 results', async () => {
    assert.equal(await page.$eval('#semSelect', s => s.value), '3');
    const txt = await page.textContent('#studentResultsTable'); assert.ok(/Q-S3/.test(txt) && /Q-UNTAGGED/.test(txt) && !/Q-S2/.test(txt));
  });
  await nav('student-dashboard'); await page.waitForTimeout(500);
  await t('Dashboard stats follow the selected semester (2 attempts in Semester 3)', async () => {
    assert.match(await page.textContent('#studentStatGrid'), /Quizzes Taken\s*2/);
  });
  await page.evaluate(() => { const b = document.getElementById('fxSkip'); if (b) b.click(); }); await page.waitForTimeout(700);
  await page.click('[data-sem-back]'); await page.waitForTimeout(600);
  await t('"Back to Current Semester" returns to Semester 4 (0 attempts) and hides the banner', async () => {
    assert.equal(await page.$eval('#semSelect', s => s.value), 'current'); assert.ok(!(await visible('#semBanner')));
    assert.match(await page.textContent('#studentStatGrid'), /Quizzes Taken\s*0/);
  });
  await nav('student-semesters'); await page.waitForTimeout(500);
  await t('Semesters section: current card + Semester 3/2/1 cards with counts, dropdown present', async () => {
    const titles = await page.$$eval('#semOverview .sem-card h4', h => h.map(x => x.textContent.trim())); assert.deepEqual(titles, ['Semester 4', 'Semester 3', 'Semester 2', 'Semester 1']);
    assert.ok(await page.$('#semSelectMain')); assert.match(await page.textContent('#semOverview'), /Semester history/);
  });
  await t('"Results" button on the Semester 2 card opens Results in Semester 2 view', async () => {
    await page.click('.sem-card:has(h4:text-is("Semester 2")) [data-to="student-results"]'); await page.waitForTimeout(600);
    assert.equal(await page.$eval('#semSelect', s => s.value), '2'); assert.match(await page.textContent('#studentResultsTable'), /Q-S2/);
  });
  await t('page reload ALWAYS starts on Current Semester (view is never persisted)', async () => {
    await page.reload(); await page.evaluate(() => window.navigate('student-dashboard')); await page.waitForTimeout(600);
    assert.equal(await page.$eval('#semSelect', s => s.value), 'current');
  });
  await t('quiz attempt in a previous semester is refused by the backend even if the UI is bypassed', async () => {
    const r = await page.evaluate(() => window.apiCall('getQuizQuestions', { studentId: 'S1', quizName: 'Q-S3' })); assert.equal(r.success, false);
  });
  await t('no JavaScript errors were thrown during the whole session', async () => { assert.deepEqual(errors, []); });
  await page.screenshot({ path: '/home/claude/tests/shot-current.png' });
  await page.selectOption('#semSelect', '3'); await nav('student-quizzes'); await page.waitForTimeout(500);
  await page.screenshot({ path: '/home/claude/tests/shot-previous.png' });
  await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(300);
  await page.screenshot({ path: '/home/claude/tests/shot-mobile.png' });
  console.log(`\n${pass} passed, ${fail} failed`); await browser.close(); server.close(); process.exit(fail ? 1 : 0);
});
