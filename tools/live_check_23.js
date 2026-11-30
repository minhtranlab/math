const { chromium } = require('playwright');
// Live check of #23 on the deployed app: TEA=<teacher code> S1=<TEST student> node tools/live_check_23.js
// Codes only from env (never in files or logs). Student (iPad size): header logo, Example from the Home row (steps one by
// one, answer + common mistake), practice Example box + "See example" after a wrong try (panel, question kept). Teacher:
// Assign path → Example (no working, book source), Practise with teacher → Live → Example; the session is closed at the end.
// Screenshots hold question / example text: PROJECT/app/shots only (private), never the repo.
const URL = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec', OUT = (process.env.SHOTS || 'tests/.work/live23') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
(async () => {
  const b = await chromium.launch(), errs = [], W = { timeout: 60000 }, SUB = process.env.EX_SUB || 'TRIG.RT.SIDE_NUM';
  const mk = async (code, vp) => { const p = await (await b.newContext({ viewport: vp || { width: 1366, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL, { timeout: 60000 }); const f = await app(p); return [p, f, async () => { await f.fill('#login-code', code); await f.click('#login-btn'); }]; };
  const [sp, s, sIn] = await mk(process.env.S1, { width: 1180, height: 820 });
  const lg = await s.evaluate(() => { const i = document.querySelector('#scr-login .wm i'); const r = i.getBoundingClientRect(); return { h: r.height, bg: decodeURIComponent(getComputedStyle(i).backgroundImage) }; });
  check(lg.h >= 26 && lg.h <= 32 && /M32 21/.test(lg.bg), 'sign-in page: the kettlebell + π mark (' + lg.h + ' px) next to "Math Gym"');
  await sp.screenshot({ path: OUT + 'L23_01_signin_logo_ipad.png' });
  await sIn(); await s.waitForSelector('#home-list .row', W);
  await (await s.$('#scr-home header')).screenshot({ path: OUT + 'L23_02_header_logo.png' });
  const btn = await s.$(`#home-list [data-exopen="${SUB}"]`);
  check(!!btn, 'Home: "Example" on ' + SUB);
  await btn.click(); await s.waitForSelector('#scr-ex.on #ex-card .stem', W);
  check((await s.$$eval('#ex-tabs [data-extab]', x => x.map(y => y.textContent))).join() === 'Basic,Harder' && !!(await s.$('#ex-card .fig img')), 'Example screen: Basic / Harder, question + figure');
  await sp.screenshot({ path: OUT + 'L23_03_example_start_ipad.png' });
  const n = await s.evaluate(() => EXV.list[0].steps.length);
  for (let i = 0; i < n; i++) { await s.click('[data-exnext]'); await s.waitForTimeout(250); }
  check((await s.$$('#ex-card .exstep')).length === n && !(await s.$('#ex-card .exans')), '"Next step" × ' + n + ' → all steps, answer still hidden');
  await s.click('[data-exnext]'); await s.waitForSelector('#ex-card .exans', W);
  check(/Answer:/.test(await s.textContent('#ex-card .exans')) && !!(await s.$('#ex-card .exmis')) && !/Haese|p\.\d/.test(await s.textContent('#scr-ex')), 'then the answer + common mistake; no book source for the student');
  await s.evaluate(() => document.querySelector('#ex-card .exans').scrollIntoView({ block: 'center' }));
  await sp.screenshot({ path: OUT + 'L23_04_example_steps_ipad.png' });
  await s.click('#ex-back'); await s.waitForSelector('#scr-home.on', W);
  await s.click(`#home-list [data-start="sub"][data-id="${SUB}"]`);
  try { await s.waitForSelector('#q-check', W); } catch (e) { await sp.screenshot({ path: OUT + 'L23_ERR.png' }); console.log('DBG', await s.evaluate(() => [location.hash, document.querySelector('.screen.on').id, document.querySelector('#q-card').innerText.slice(0, 200)].join(' | '))); throw e; }
  check(!!(await s.$('#q-ex .exbox')), 'practice: the Example box at the top');
  const aid = await s.evaluate(() => S.cur.attempt_id), mcq = await s.evaluate(() => S.cur.q.type === 'mcq');
  if (mcq) { const k = await s.evaluate(() => S.spec.k[0]); const w = (await s.$$eval('.ch', (xs, kk) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== kk), k))[0]; await s.click(`.ch[data-l="${w}"]`); }
  else await s.fill('#q-num', '1.11');
  await s.click('#q-check'); await s.waitForSelector('#q-fb .seeex', W);
  await s.click('#q-fb .seeex'); await s.waitForSelector('#ex-panel:not(.hidden) #ex-pbody .stem', W);
  await s.click('#ex-panel [data-exnext]');
  check(await s.evaluate(a => S.cur && S.cur.attempt_id === a && document.querySelector('#scr-q').classList.contains('on'), aid) && (await s.$$('#ex-pbody .exstep')).length === 1, 'wrong try → "See example" → panel with the step view; the question stays');
  await sp.screenshot({ path: OUT + 'L23_05_see_example_ipad.png' });
  await s.click('#ex-pclose');

  const [tp, t, tIn] = await mk(process.env.TEA); await tIn(); await t.waitForSelector('#t-refresh', W);
  await t.click('[data-tab="path"]'); await t.waitForSelector(`[data-texopen="${SUB}"]`, W);
  await t.click(`[data-texopen="${SUB}"]`); await t.waitForSelector('#scr-tex.on #tex-card .stem', W);
  const tt = await t.textContent('#scr-tex');
  check(!(await t.$('#scr-tex .exstep')) && !(await t.$('#scr-tex .exans')) && !(await t.$('[data-exnext]')), 'teacher view: question + figure only — no steps, no answer');
  check(/Haese/.test(tt), 'teacher only: the book source ("' + ((tt.match(/Haese[^\n]*?Example [^\s]+/) || [''])[0]) + '")');
  await t.click('[data-host="tex-work"] [data-tool="pen"]'); await t.waitForSelector('#pen-bar:not([hidden]) [data-pt="select"]', W);
  await tp.screenshot({ path: OUT + 'L23_06_teacher_example.png' });
  await t.click('#pen-bar [data-pt="off"]'); await t.click('#tex-back'); await t.waitForSelector('#scr-teacher.on', W);
  await t.evaluate(([st, sub]) => API.tsStart(S.teacher, st, [sub], 'E', '', ''), [process.env.S1, SUB]);
  await s.evaluate(() => goHome()); await s.waitForSelector('[data-start="teacher"]', W); await s.click('[data-start="teacher"]');
  try { await s.waitForSelector('#q-check', W); } catch (e) { await sp.screenshot({ path: OUT + 'L23_ERR2.png' }); console.log('DBG2', await s.evaluate(() => [location.hash, document.querySelector('.screen.on').id, document.querySelector('#q-card').innerText.slice(0, 300), JSON.stringify(S.scope)].join(' | '))); }
  await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wlive="${process.env.S1}"]`, W); await t.click(`[data-wlive="${process.env.S1}"]`); await t.waitForSelector('#scr-tq.on #tq-state', W);
  check(!(await t.$eval('#tq-ex', x => x.classList.contains('hidden'))), 'Live: "Example" button');
  await t.click('#tq-ex'); await t.waitForSelector('#scr-tex.on #tex-card .stem', W);
  check(!(await t.$('#scr-tex .exstep')), 'from Live: the teacher view (no working)');
  await tp.screenshot({ path: OUT + 'L23_07_live_example.png' });
  await t.click('#tex-back'); await t.waitForSelector('#scr-tq.on', W);
  const sid = await t.evaluate(() => W.live && W.live.d && W.live.d.session && W.live.d.session.session_id);
  if (sid) await t.evaluate(x => API.tsClose(S.teacher, x), sid);
  check(!!sid, 'Practise with teacher closed (test student left clean)');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #23: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
