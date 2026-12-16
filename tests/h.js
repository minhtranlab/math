// Shared Playwright helpers (copied from SAT Math Lib tests/h.js, cut to what MSB uses).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { start } = require('./server');

const MJ = path.join(__dirname, 'node_modules/mathjax');
const SHOTS = process.env.SHOTS || require('./paths').WORK + '/shots';
fs.mkdirSync(SHOTS, { recursive: true });

async function routes(ctx) {
  await ctx.route('https://cdn.jsdelivr.net/npm/mathjax@3.2.2/**', r => {
    const rel = new URL(r.request().url()).pathname.replace('/npm/mathjax@3.2.2/', '');
    const f = path.join(MJ, rel);
    if (fs.existsSync(f)) r.fulfill({ path: f, contentType: f.endsWith('.js') ? 'application/javascript' : undefined }); else r.continue();
  });
  // the question tools' CDN files → the same versions from npm; Desmos → a small stand-in (its real script needs the network)
  const NPM = { 'mathquill@0.10.1': 'mathquill', 'jquery@3.7.1': 'jquery', 'html2canvas@1.4.1': 'html2canvas' };
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/(mathquill|jquery|html2canvas)@/, r => {
    const m = /\/npm\/([^/]+)\/(.*)$/.exec(new URL(r.request().url()).pathname), f = path.join(__dirname, 'node_modules', NPM[m[1]], m[2]);
    if (fs.existsSync(f)) r.fulfill({ path: f, contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' }); else r.abort();
  });
  await ctx.route(/www\.desmos\.com\/api\//, r => r.fulfill({ contentType: 'application/javascript', body: DESMOS_STUB }));
  if (!process.env.FONTS) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());   // FONTS=1: real web fonts (parity screenshots)
}
const DESMOS_STUB = `window.DESMOS_URL = (document.currentScript || {}).src || '';
window.Desmos = { GraphingCalculator: function (el) { el.innerHTML = '<div class="desmos-stub" style="padding:20px;border:1px dashed #999;height:100%">Desmos graphing (test stand-in)</div>'; return { resize: function () {} }; },
  ScientificCalculator: function (el) { el.innerHTML = '<div class="desmos-stub">Desmos scientific (test stand-in)</div>'; return { resize: function () {} }; } };`;
async function setup(opts = {}) {
  const port = opts.port || 8090 + Math.floor(Math.random() * 800);
  const { server, st } = await start(port);
  const browser = await chromium.launch();
  const url = `http://localhost:${port}/`;
  const errors = [];
  async function newPage(device, o) {   // o.qx: keep #217's "See an example first?" card (other tests skip it at once, as a student would)
    const ctxOpts = device === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
      : device === 'ipad' ? { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 }   // #90 iPad landscape (pen tests / bench)
      : device === 'ipadt' ? { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }   // #228 an iPad held upright, touch only (the maths keypad)
      : { viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 };
    const ctx = await browser.newContext(ctxOpts);
    await routes(ctx);
    const page = await ctx.newPage();
    if (!(o && o.qx)) await page.addInitScript(() => {
      new MutationObserver(() => { const b = document.querySelector('#qx [data-qxsee]') && document.querySelector('#qx [data-qxclose]'); if (b) b.click(); })
        .observe(document, { childList: true, subtree: true });
    });
    page.on('pageerror', e => { errors.push(e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 4).join(' / ')); });
    page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g|ERR_FAILED/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text()); } });
    return { ctx, page };
  }
  return { st, browser, url, newPage, errors, close: async () => { await browser.close(); server.close(); } };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function shot(page, name) { await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true }); }
async function login(page, url, code) { await page.goto(url); await page.fill('#login-code', code); await page.click('#login-btn'); }
let FAILS = 0, PASSES = 0;
function check(cond, msg) { if (cond) { PASSES++; console.log('  ✓ ' + msg); } else { FAILS++; console.log('  ✗ FAIL: ' + msg); } }
function summary() { console.log(`\n${PASSES} passed, ${FAILS} failed`); return FAILS; }
module.exports = { setup, sleep, shot, login, check, summary, SHOTS };
/** #46: tick sub-skills on Home (opens topic + skill) and Start a practice set of n questions. */
async function practise(page, subs, n = 20) {
  await page.waitForSelector('#scr-home.on .ptree');
  for (const s of [].concat(subs)) {
    await page.evaluate(id => { const b = document.querySelector('[data-pstick="' + id + '"]'); let d = b && b.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }, s);
    await page.check(`[data-pstick="${s}"]`);
  }
  await page.click(`#ps-seg [data-psn="${n}"]`); await page.click('#ps-start'); await page.waitForSelector('#q-check');
}
module.exports.practise = practise;
/** #46: open the Home Practice tree down to a sub-skill (topics / skills start folded). */
async function homeOpen(page, sub) {
  await page.waitForSelector('#scr-home.on .ptree');
  await page.evaluate(id => { const r = document.querySelector('[data-psub="' + id + '"]'); let d = r && r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }, sub);
}
module.exports.homeOpen = homeOpen;
/** #158 Practice with teacher form: topics / skills start closed. wTick = exactly these sub-skills ticked (others unticked),
 *  their topic + skill opened so the rows can be seen; wOpen = open the topic + skill of one sub-skill. */
async function wOpen(page, sub) {
  await page.evaluate(u => { const x = document.querySelector('#w-tree input[data-wsub="' + u + '"]'); if (!x) return; let d = x.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }, sub);
}
async function wTick(page, subs) {
  await page.evaluate(want => { document.querySelectorAll('#w-tree input[data-wsub]').forEach(x => { const on = want.includes(x.getAttribute('data-wsub')); if (x.checked !== on && !x.disabled) { x.checked = on; x.dispatchEvent(new Event('change', { bubbles: true })); } }); }, subs);
  for (const u of subs) await wOpen(page, u);
}
module.exports.wOpen = wOpen; module.exports.wTick = wTick;
/** #226 the teacher home has no tabs any more: go to a former tab's screen the way its button did (Practice with teacher,
 *  Assignments, Go over, Asked, Status grid stay reachable from the student page; tests jump there directly). */
async function goTab(page, tab) {
  await page.evaluate(t => { if (!document.querySelector('#scr-teacher.on')) show('scr-teacher'); T.tab = t; T.cell = null; T.retProf = ''; T.askStu = ''; $('#t-main').innerHTML = tabsBar() + '<div class="spinner"></div>'; openTeacher(false); }, tab);
}
module.exports.goTab = goTab;
