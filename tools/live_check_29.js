const { chromium } = require('playwright');
// Live check of #29 on the deployed app: TEA=<teacher code> S1=<TEST student> node tools/live_check_29.js
// Codes only from env (never in files or logs). Teacher: Present on an iPad-size window, Control on a phone-size window
// (375 px, touch); the TEST student works on a third window. Checks: no key / hint on Present until Show answer, Control
// shows status + key + hint with no sideways scroll, each screen changes only on its own Refresh, Assign next from Control
// reaches the student and shows on Present after its Refresh, "Open Present" link (…/math/#present=<id>) opens Present
// after sign-in, Close practice (two taps). The practice is closed at the end (test student left clean).
// Screenshots hold question text: PROJECT/app/shots only (private), never the repo.
const EXEC = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec', PAGES = 'https://minhtranlab.github.io/math/';
const OUT = (process.env.SHOTS || 'tests/.work/live29') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
(async () => {
  const b = await chromium.launch(), errs = [], W8 = { timeout: 60000 }, S1 = process.env.S1, SUB = process.env.SUB || 'TRIG.RT.RATIO';
  const ctx = async (vp, mobile) => b.newContext(mobile ? { viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: vp });
  const open = async (c, url, code) => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f]; };
  const ipad = await ctx({ width: 1180, height: 820 }), phone = await ctx({ width: 375, height: 812 }, true), stu = await ctx({ width: 1180, height: 820 });
  const [tp, t] = await open(ipad, EXEC, process.env.TEA); await t.waitForSelector('#t-refresh', W8);
  await t.evaluate(([st, sub]) => API.tsStart(S.teacher, st, [sub], 'E', sub, ''), [S1, SUB]);
  const [sp, s] = await open(stu, EXEC, S1); await s.waitForSelector('[data-start="teacher"]', W8); await s.click('[data-start="teacher"]');
  await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#scr-q.on #q-check'), null, W8);
  const mcq = await s.evaluate(() => S.cur.q.type === 'mcq'), key = await s.evaluate(() => S.spec.k[0]);
  const wrongs = mcq ? await s.$$eval('.ch', (xs, k) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== k), key) : ['1.11', '2.22'];
  if (mcq) { await s.click(`.ch[data-l="${wrongs[0]}"]`); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8); await s.click(`.ch[data-l="${wrongs[1] || wrongs[0]}"]`); }
  else { await s.fill('#q-num', wrongs[0]); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8); await s.fill('#q-num', wrongs[1]); }
  await s.waitForTimeout(2500);
  // Control on the phone
  const [cp, c] = await open(phone, EXEC, process.env.TEA); await c.waitForSelector('#t-refresh', W8);
  await c.click('[data-tab="with"]'); await c.waitForSelector(`[data-wcontrol="${S1}"]`, W8); await c.click(`[data-wcontrol="${S1}"]`); await c.waitForSelector('#scr-tc.on .clines', W8);
  const ct = await c.textContent('#scr-tc');
  check(/Tries 1 of 3/.test(ct) && /Now (chosen|typed)/.test(ct) && /Answer/.test(await c.textContent('#tc-key')), 'Control (phone): status "Tries 1 of 3 … Now chosen / typed" + the key');
  check(/Hint/.test(await c.textContent('#tc-key')), 'Control: the hint (teacher only)');
  const cw = await c.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, small: [...document.querySelectorAll('#scr-tc .cbtns .btn')].filter(x => x.getBoundingClientRect().height < 44).length }));
  check(cw.sw <= cw.cw && cw.small === 0, 'Control at 375 px: no sideways scroll (' + cw.sw + '/' + cw.cw + '), buttons ≥ 44 px');
  await cp.screenshot({ path: OUT + 'L29_02_control_phone.png' });
  await cp.screenshot({ path: OUT + 'L29_02b_control_phone_full.png', fullPage: true });
  // Present on the iPad
  await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wpresent="${S1}"]`, W8); await t.click(`[data-wpresent="${S1}"]`); await t.waitForSelector('#scr-tp.on #tp-card .stem', W8);
  const html = await t.evaluate(() => document.querySelector('#scr-tp').innerHTML + JSON.stringify(W.pres.d));
  check(!/"answer"|hint_html|Tries \d of|Now chosen|class="hint"/.test(html) && !(await t.$('#tp-key .lab')), 'Present: no key, no hint, no status in the page');
  if (mcq) check(await t.$eval(`#tp-card .ch[data-tl="${wrongs[0]}"]`, e => e.classList.contains('tried')), 'Present: the tried choice crossed out');
  await t.click('#scr-tp [data-tool="pen"]'); const bx = await (await t.$('#tp-work .pen-cv')).boundingBox();
  const fb = await (await t.frameElement()).boundingBox();
  await tp.mouse.move(fb.x + bx.x + 80, fb.y + bx.y + 80); await tp.mouse.down(); await tp.mouse.move(fb.x + bx.x + 300, fb.y + bx.y + 140, { steps: 8 }); await tp.mouse.up();
  await t.click('#pen-bar [data-pt="off"]');
  await tp.screenshot({ path: OUT + 'L29_01_present_ipad.png' });
  await t.click('#tp-ans'); await t.waitForSelector('#tp-key:not(.hidden) .lab', W8);
  check(/Answer/.test(await t.textContent('#tp-key')) && !/Hint/.test(await t.textContent('#tp-key')), 'Show answer on Present: the key only (no hint)');
  await tp.screenshot({ path: OUT + 'L29_03_present_show_answer_ipad.png' });
  await t.click('#tp-ans');
  // independent Refresh
  const before = await t.evaluate(() => document.querySelector('#tp-card').innerHTML.length);
  if (mcq) await s.click(`.ch[data-l="${key}"]`); else await s.fill('#q-num', String(key));
  await s.waitForTimeout(2500);
  await c.click('#tc-refresh'); await c.waitForFunction(k => new RegExp('Now (chosen|typed): ' + k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).test(document.querySelector('#tc-state').textContent), String(key), W8);
  check(await t.evaluate(() => PEN.strokes.length) === 1, 'Control Refresh shows the new choice; Present not changed (ink still there)');
  await t.click('#tp-refresh'); await t.waitForFunction(() => !document.querySelector('#tp-refresh').disabled, null, W8);
  check(await t.evaluate(() => PEN.strokes.length) === 1, 'Present Refresh on the same question keeps the ink');
  // Assign next from Control
  await c.click('#tc-next'); await c.waitForSelector('#nx-list [data-nxpick]', W8);
  const curQ = await s.evaluate(() => S.cur.q.qid), oldAid = await t.evaluate(() => W.pres.aid);
  const nq = await c.$$eval('#nx-list [data-nxpick]', (xs, cq) => (xs.map(x => x.getAttribute('data-nxpick')).filter(q => q !== cq)[0]), curQ);   // a DIFFERENT question
  check(await c.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'Assign next panel at 375 px: no sideways scroll');
  await cp.screenshot({ path: OUT + 'L29_04_control_assign_next_phone.png' });
  await c.click(`#nx-list [data-nxpick="${nq}"]`); await c.waitForFunction(q => document.querySelector('#tc-state').textContent.includes('Next: ' + q), nq, W8);
  check(true, 'Control → Assign next ' + nq);
  if (mcq) await s.click(`.ch[data-l="${key}"]`); else await s.fill('#q-num', String(key));
  await s.click('#q-check'); await s.waitForSelector('#q-next', W8); await s.click('#q-next');
  try { await s.waitForFunction(q => S.cur && S.cur.q.qid === q, nq, W8); } catch (e) { await sp.screenshot({ path: OUT + 'L29_ERR_student.png' }); console.log('   STU', JSON.stringify(await s.evaluate(() => ({ q: S.cur && S.cur.q.qid, scr: document.querySelector('.screen.on').id, fb: (document.querySelector('#q-fb') || {}).textContent, card: document.querySelector('#q-card').textContent.slice(0, 120) })))); throw e; }
  check(true, 'student gets ' + nq + ' next');
  await t.click('#tp-refresh'); await t.waitForFunction(o => W.pres.aid && W.pres.aid !== o && !document.querySelector('#tp-refresh').disabled, oldAid, W8); await t.waitForTimeout(800);
  check(await t.evaluate(q => W.pres.d.current.q.qid === q && PEN.strokes.length === 0, nq), 'Present Refresh → the new question, clean ink');
  await tp.screenshot({ path: OUT + 'L29_05_present_new_question_ipad.png' });
  // "Open Present" link on another tab
  const href = await c.$eval('#tc-present', a => a.href);
  check(href.startsWith(PAGES + '#present='), 'Control "Open Present" = ' + href.replace(/=.*/, '=<practice id>'));
  const [dp, d] = await open(ipad, href, process.env.TEA);
  await d.waitForSelector('#scr-tp.on #tp-card .stem', W8);
  check(await d.evaluate(q => W.pres.d.current.q.qid === q, nq), 'the link opens Present for this student after the teacher signs in');
  // Close practice (two taps)
  await c.click('#tc-refresh'); await c.waitForSelector('#tc-close:not([disabled])', W8);
  await c.click('#tc-close'); await c.click('#tc-close'); await c.waitForSelector('#scr-teacher.on', W8);
  check(true, 'Close practice (two taps) → closed (test student left clean)');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #29: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
