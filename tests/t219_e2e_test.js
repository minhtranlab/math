// #219 helper-tool signals in the browser (simulated events): the screenshot shortcut, the Mac Cmd+Shift → blur, a drag across the
// question, a browser side panel (narrower page, same window), leaving and coming back → "Try it yourself first" (black, ~4 s, once
// per question; never blocks); the pen / an answer pick / the calculator are not signals; the try carries the counts; the
// teacher's result page shows ⚠ (the student's never). Screenshots T219_01 (the note), T219_02 (the teacher's ⚠).
const { setup, sleep, login, check, summary, practise, SHOTS } = require('./h');
const path = require('path');
const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png') });
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, T = n => { gas().fresh(); return gas().table(n); };
    const { page: sp } = await E.newPage();
    await login(sp, E.url, 'FX-T03'); await practise(sp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 5);
    const note = () => sp.evaluate(() => { const n = document.getElementById('hlp-note'); return n && n.classList.contains('on') ? n.textContent : ''; });
    const aid = () => sp.evaluate(() => S.cur.attempt_id);
    const right = async () => { const a = await aid(); gas().fresh(); const k = String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(await sp.evaluate(() => S.cur.q.qid))).k[0]);
      if (await sp.$(`#q-card .ch[data-l="${k}"]`)) await sp.click(`#q-card .ch[data-l="${k}"]`); else await sp.evaluate(v => { const i = document.getElementById('q-num'); if (i._mf) i._mf.latex(v); else i.value = v; S.typed = true; }, k);
      await sp.click('#q-check'); await sp.waitForSelector('#q-next, #q-fb .fb.ok'); return a; };
    const next = async a => { await sp.click('#q-next'); await sp.waitForFunction(x => S.cur && S.cur.attempt_id !== x && !S.busy, a); await sleep(300); };

    console.log('1. the screenshot shortcut');
    check(!(await note()), 'nothing before');
    await sp.keyboard.down('Meta'); await sp.keyboard.down('Shift'); await sp.keyboard.press('Digit4'); await sp.keyboard.up('Shift'); await sp.keyboard.up('Meta');
    await sleep(300);
    check(await note() === 'Try it yourself first', 'Cmd+Shift+4 → the note says exactly "Try it yourself first"');
    check(await sp.$eval('#hlp-note', n => { const s = getComputedStyle(n); return s.backgroundColor === 'rgb(17, 17, 17)' && s.pointerEvents === 'none'; }), 'black, never takes a click (does not block)');
    check(await sp.$eval('#q-check', b => !b.disabled), 'the question is still usable');
    await shot(sp, 'T219_01_nudge_laptop');
    await sleep(4300);
    check(!(await note()), 'gone after about 4 s');
    await sp.keyboard.press('PrintScreen'); await sleep(300);
    check(!(await note()), 'a second signal on the same question → no second note (once per question)');
    const a1 = await right(); await sleep(400);
    const t1 = T('Tries').filter(t => t.attempt_id === a1);
    check(Number(t1[0].helper_n) === 2 && t1[0].helper_kinds === 'shot', 'the try carries helper_n 2 · shot');
    await next(a1);

    console.log('2. a drag across the question; an answer pick and the pen are not signals');
    const box = await sp.$eval('#q-card', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - r.top) }; });
    await sp.mouse.move(box.x + 6, box.y + 6); await sp.mouse.down(); await sp.mouse.move(box.x + box.w * 0.6, box.y + 60, { steps: 4 }); await sp.mouse.up(); await sleep(250);
    check(!(await note()), 'a short drag (not across, not down) → nothing');
    if (await sp.$('#q-card .ch')) { await sp.click('#q-card .ch >> nth=0'); await sleep(200); check(!(await note()), 'picking an answer → nothing'); }
    const bar = await sp.$eval('.qbar', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, h: r.height }; });
    await sp.mouse.move(bar.x + 30, bar.y + bar.h / 2); await sp.mouse.down(); await sp.mouse.move(box.x + box.w - 8, box.y + box.h - 8, { steps: 8 }); await sp.mouse.up(); await sleep(250);
    check(!(await note()), '#236 a drag started on the question toolbar (Example / Mark) → nothing');
    await sp.mouse.move(box.x + 6, box.y + 6); await sp.mouse.down(); await sp.mouse.move(box.x + box.w - 8, box.y + box.h - 8, { steps: 8 }); await sp.mouse.up(); await sleep(250);
    check(await note() === 'Try it yourself first', 'top-left → bottom-right across the question → the note');
    const a2 = await right(); await sleep(400);
    check(T('Tries').find(t => t.attempt_id === a2).helper_kinds === 'drag', 'the try: drag');
    await next(a2);
    await sp.evaluate(() => penSet(true));
    const box2 = await sp.$eval('#q-card', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - r.top) }; });
    await sp.mouse.move(box2.x + 6, box2.y + 6); await sp.mouse.down(); await sp.mouse.move(box2.x + box2.w - 8, box2.y + box2.h - 8, { steps: 8 }); await sp.mouse.up(); await sleep(250);
    check(!(await note()), 'the same drag with the pen on → nothing (drawing)');
    await sp.evaluate(() => penSet(false));

    console.log('3. a browser side panel (the page narrower, the window the same)');
    await sp.evaluate(() => { Object.defineProperty(window, 'outerWidth', { get: () => 1400, configurable: true }); HLP.ow = 1400; HLP.iw = innerWidth; });
    await sp.setViewportSize({ width: 1280, height: 800 }); await sleep(200);
    check(!(await note()), 'the window itself made wider → nothing');
    await sp.evaluate(() => { HLP.iw = innerWidth; });
    await sp.setViewportSize({ width: 900, height: 800 }); await sleep(300);
    check(await note() === 'Try it yourself first', 'the page 380 px narrower, window the same → side panel → the note');
    await sleep(1200); await sp.setViewportSize({ width: 1280, height: 800 }); await sleep(200);
    const a3 = await right(); await sleep(400);
    const t3 = T('Tries').find(t => t.attempt_id === a3);
    check(t3.helper_kinds === 'panel' && Number(t3.helper_sec) >= 1, 'the try: panel, open ' + t3.helper_sec + ' s');
    await sp.evaluate(() => { delete window.outerWidth; });
    await next(a3);

    console.log('4. leaving and coming back; the Mac Cmd+Shift → blur');
    await sp.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(2300);
    check(!(await note()), 'while away: no note yet');
    await sp.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(200);
    check(!(await note()), '#236 back after 2.3 s → nothing (the rule is ≥ 30 s now)');
    await sp.evaluate(() => { window.dispatchEvent(new Event('blur')); }); await sleep(100);
    await sp.evaluate(() => { HLP.leftAt -= 31000; window.dispatchEvent(new Event('focus')); }); await sleep(200);   // 31 s away (clock moved back, no real wait)
    check(await note() === 'Try it yourself first', 'back after 31 s → the note');
    const a4 = await right(); await sleep(400);
    const t4 = T('Tries').find(t => t.attempt_id === a4);
    check(t4.helper_kinds === 'away' && Number(t4.helper_sec) >= 30, 'the try: away ' + t4.helper_sec + ' s');
    if (await sp.$('#q-next')) {
      await next(a4);
      await sp.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); }); await sleep(200);
      check(!(await note()), 'a blink away (< 2 s) → nothing');
      await sp.keyboard.down('Meta'); await sp.keyboard.down('Shift'); await sp.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(400);
      await sp.keyboard.up('Shift'); await sp.keyboard.up('Meta'); await sp.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(200);
      check(await note() === 'Try it yourself first', 'Cmd+Shift held then the window loses focus (macOS took the digit) → screenshot → the note');
      const a5 = await right(); await sleep(400);
      check(T('Tries').find(t => t.attempt_id === a5).helper_kinds === 'shot', 'the try: shot (not away)');
    }

    console.log('5. the teacher\'s result page: ⚠; the student\'s: never');
    await sp.waitForSelector('#q-res, .sm-scores, #q-next', { timeout: 15000 }).catch(() => {});
    const { page: tp } = await E.newPage();
    await login(tp, E.url, require('./server').TEACHER); await tp.waitForSelector('.tcard3');
    await tp.evaluate(() => openProfile('FX-T03', true)); await tp.waitForSelector('.pfbtns');
    const i = await tp.evaluate(() => PF.d.sets.findIndex(x => x.kind === 'pset' || /Practice/.test(x.title || '')));
    await tp.click('[data-pfview="' + Math.max(0, i) + '"]'); await tp.waitForSelector('#pf-res .rgrid .rcell');
    const marks = await tp.$$eval('#pf-res .rcell', cs => cs.map(c => (c.querySelector('.rhlp') || {}).title || ''));
    check(marks.filter(Boolean).length >= 4 && /screenshot shortcut/.test(marks.join('|')) && /browser side panel/.test(marks.join('|')), 'the teacher\'s result: ⚠ on ' + marks.filter(Boolean).length + ' questions, hover says what (' + marks.filter(Boolean)[0] + ')');
    await tp.evaluate(() => document.querySelector('#pf-res .rgrid').scrollIntoView({ block: 'center' })); await sleep(300);
    await tp.screenshot({ path: path.join(SHOTS, 'T219_02_teacher_icon_laptop.png') });
    const ps = await sp.evaluate(() => S.scope.pset);
    const mine = await sp.evaluate(p => API.practiceSummary(S.code, { pset: p }), ps);
    check(mine.report.cells.every(c => !c.helper), 'the student\'s own summary: no ⚠');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ') : ''));
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(summary() ? 1 : 0);
})();
