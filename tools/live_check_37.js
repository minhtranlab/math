const { chromium } = require('playwright');
// Live check of #37 on the deployed app: TEA=<teacher code> S1=<TEST student> node tools/live_check_37.js
// Codes only from env (never in files or logs). Fresh iPad / phone windows: "✋ Finger draws" OFF (nothing saved); the race:
// the teacher presses Assign next + Refresh on Control (phone) while the student's Check is saving → the answer is saved, Next
// gives the assigned question, Present Refresh writes nothing visible to the student; a stale Check in a second student
// window → box "This question has changed" + OK → the current question. The practice is closed at the end.
// Screenshots hold question text: PROJECT/app/shots only (private), never the repo.
const EXEC = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec';
const OUT = (process.env.SHOTS || 'tests/.work/live37') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
(async () => {
  const b = await chromium.launch(), errs = [], W8 = { timeout: 60000 }, S1 = process.env.S1, SUB = process.env.SUB || 'TRIG.RT.RATIO';
  const ctx = async (vp, mobile) => b.newContext(mobile ? { viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: vp, hasTouch: true });
  const open = async (c, url, code) => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f]; };
  const answer = async (s, right) => {
    const mcq = await s.evaluate(() => S.cur.q.type === 'mcq'), key = await s.evaluate(() => S.spec.k[0]);
    if (mcq) { const l = right ? key : (await s.$$eval('.ch:not([disabled])', (xs, k) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== k), key))[0]; await s.click(`.ch[data-l="${l}"]`); }
    else await s.fill('#q-num', right ? String(key) : '1.11');
  };
  const [tp, t] = await open(await ctx({ width: 1180, height: 820 }), EXEC, process.env.TEA); await t.waitForSelector('#t-refresh', W8);
  await t.evaluate(([st, sub]) => API.tsStart(S.teacher, st, [sub], 'E', sub, ''), [S1, SUB]);

  console.log('Finger draws OFF on fresh devices');
  const [sp, s] = await open(await ctx({ width: 1180, height: 820 }), EXEC, S1); await s.waitForSelector('[data-start="teacher"]', W8); await s.click('[data-start="teacher"]');
  await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#scr-q.on #q-check'), null, W8);
  await s.click('#scr-q [data-tool="pen"]'); await s.waitForSelector('#pen-bar:not([hidden])', W8);
  check(await s.evaluate(() => localStorage.getItem('msb_finger_draws') === null && document.querySelector('#pen-bar [data-pt="finger"]').getAttribute('aria-pressed') === 'false'), 'iPad size (student, fresh): nothing saved → Finger draws OFF');
  await sp.screenshot({ path: OUT + 'L37_01_ipad_finger_off.png' });
  await s.click('#pen-bar [data-pt="off"]');
  const [cp, c] = await open(await ctx({ width: 375, height: 812 }, true), EXEC, process.env.TEA); await c.waitForSelector('#t-refresh', W8);
  check(await c.evaluate(() => localStorage.getItem('msb_finger_draws') === null && penFingerDraws() === false), 'phone (teacher, fresh): Finger draws OFF');

  console.log('THE RACE: Assign next + Refresh while the student\'s Check is saving');
  await c.click('[data-tab="with"]'); await c.waitForSelector(`[data-wcontrol="${S1}"]`, W8); await c.click(`[data-wcontrol="${S1}"]`); await c.waitForSelector('#scr-tc.on .clines', W8);
  await c.click('#tc-next'); await c.waitForSelector('#nx-list [data-nxpick]', W8);
  const q1 = await s.evaluate(() => S.cur.q.qid), a1 = await s.evaluate(() => S.cur.attempt_id);
  const nq = await c.$$eval('#nx-list [data-nxpick]', (xs, cq) => xs.map(x => x.getAttribute('data-nxpick')).filter(q => q !== cq)[0], q1);
  await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wpresent="${S1}"]`, W8); await t.click(`[data-wpresent="${S1}"]`); await t.waitForSelector('#scr-tp.on #tp-card .stem', W8);
  await answer(s, true);
  await Promise.all([s.click('#q-check'), c.click(`#nx-list [data-nxpick="${nq}"]`), t.click('#tp-refresh')]);   // at the same moment
  await c.waitForFunction(q => document.querySelector('#tc-state').textContent.includes('Next: ' + q), nq, W8);
  await c.click('#tc-refresh'); await c.waitForFunction(() => !document.querySelector('#tc-refresh').disabled, null, W8);
  await s.waitForSelector('#q-next', W8); await s.click('#q-next');
  await s.waitForFunction(q => S.cur && S.cur.q.qid === q, nq, W8);
  check(true, 'student: Check saved, Next → the assigned ' + nq + ' (not ' + q1 + ' again)');
  const L = await t.evaluate(st => API.tsLive(S.teacher, st, 'control'), S1);
  check(L.done === 1 && L.current.q.qid === nq, 'the answer to ' + q1 + ' was saved (1 done in this practice)');
  await c.click('#tc-refresh'); await c.waitForFunction(q => document.querySelector('#scr-tc').textContent.includes(q) && !document.querySelector('#tc-refresh').disabled, nq, W8);
  const st = await c.textContent('#tc-state');
  check(st.includes(nq) && !/Next: /.test(st), 'Control Refresh → student on ' + nq + ', Assign next used once (no "Next:" left)');
  check(await s.evaluate(() => document.querySelector('#msgbox').classList.contains('hidden')), 'no box in the normal case');
  await cp.screenshot({ path: OUT + 'L37_02_control_after_race_phone.png' });

  console.log('a stale Check from a second student window');
  const [sp2, s2] = await open(await ctx({ width: 1180, height: 820 }), EXEC, S1); await s2.waitForSelector('[data-start="teacher"]', W8); await s2.click('[data-start="teacher"]');
  await s2.waitForFunction(q => S.cur && S.spec && S.cur.q.qid === q, nq, W8);
  check(true, 'window 2 is on the same question (' + nq + ')');
  await answer(s, true); await s.click('#q-check'); await s.waitForSelector('#q-next', W8);
  await s.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent), null, W8);
  await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid && S.cur.q.qid !== q && document.querySelector('#q-check'), nq, W8);
  const cur = await s.evaluate(() => S.cur.attempt_id);
  await answer(s2, false); await s2.click('#q-check');
  await s2.waitForSelector('#msgbox:not(.hidden)', W8);
  check(await s2.textContent('#mb-t') === 'This question has changed' && /not saved/.test(await s2.textContent('#mb-p')), 'window 2: box "This question has changed" — answer not saved');
  await sp2.screenshot({ path: OUT + 'L37_03_question_changed_box.png' });
  await s2.click('#mb-ok'); await s2.waitForFunction(id => S.cur && S.cur.attempt_id === id, cur, W8);
  check(true, 'OK → window 2 shows the current question');

  // close the practice (test student left clean)
  await c.click('#tc-refresh'); await c.waitForSelector('#tc-close:not([disabled])', W8);
  await c.click('#tc-close'); await c.click('#tc-close'); await c.waitForSelector('#scr-teacher.on', W8);
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #37: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
