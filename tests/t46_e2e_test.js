// #46 in the browser (made-up FX1), iPad (1180×820) + phone (390): Home like SML (one highlighted box, Assigned box,
// Practice tree folded → open → ticks → sticky Start bar → 5 questions one at a time → "Your Results"), ★ labels,
// the SML test shell (Exit · title · icon tools · dashed line · question bar · footer "Question n of 5" + buttons),
// teacher sample-question panel (E / M / H, Show answer, Next sample, Examples), Present (pen over the WHOLE screen,
// 2 × start space, Example panel on top), "Your code has changed". Screenshots → SHOTS (T46_*).
const { setup, login, check, summary, shot, practise } = require('./h'); const { goTab } = require('./h');
const { wTick, wOpen } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    srv('hwPublish', TEACHER, { title: 'Labels homework', target: 'st:FX-T03', qids: ['FX-001', 'FX-007'], due: '2099-01-01' });

    console.log('iPad: Home');
    const sp = (await E.newPage()).page; await sp.setViewportSize({ width: 1180, height: 820 });
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    check(!(await sp.$('.hfocus')) && (await sp.$$('.hasg.hi')).length === 1, 'no Practise with teacher open → the next assignment is the ONE highlighted box');
    check(!(await sp.$eval('details.ptopic', d => d.open)) && (await sp.$$eval('details.ptopic', d => d.length)) >= 1, 'Practice: topic lines only (folded)');
    check(/Hi Pat\. What do you want to practice\?/.test(await sp.textContent('#home-hello')) && !/sample question/i.test(await sp.textContent('#home-list')), 'no "sample questions" home');
    await shot(sp, 'T46_01_home_folded_ipad');
    await sp.click('details.ptopic > summary'); await sp.click('details.pskill > summary');
    check(await sp.evaluate(() => localStorage.getItem('msb_open_t:TRIG') === '1'), 'opening is remembered on this device');
    const rowTxt = await sp.textContent('[data-psub="TRIG.RT.LABEL"]');
    check(!/From your teacher/.test(rowTxt) && /Example/.test(rowTxt) && /Learn on Khan/.test(rowTxt) && !!(await sp.$('[data-pstick="TRIG.RT.LABEL"]')), 'sub-skill row: tick · name · level · Example · Learn on Khan (#71: no "From your teacher")');
    check(/No questions yet/.test(await sp.textContent('[data-psub="TRIG.RT.RATIO"]')) && !(await sp.$('[data-pstick="TRIG.RT.RATIO"]')), 'no live question → "No questions yet", no tick');
    check(!/Easy|Medium|Hard/.test(await sp.textContent('#home-list')), 'no Easy / Medium / Hard words for the student');
    await sp.check('[data-pstick="TRIG.RT.LABEL"]'); await sp.check('[data-pstick="TRIG.RT.SIDE_NUM"]');
    check(await sp.isVisible('#ps-bar') && /2 ticked/.test(await sp.textContent('#ps-bar')) && /Start 5 questions/.test(await sp.textContent('#ps-start')), 'sticky bar: "2 ticked · 5 / 10 / 20 · Start 5 questions"');
    await shot(sp, 'T46_02_home_ticks_startbar_ipad');
    await sp.reload(); await sp.waitForSelector('#scr-home.on .ptree');
    check(await sp.$eval('details.ptopic', d => d.open), 'after a reload the opened topic stays open');
    await practise(sp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 5);

    console.log('the 5 questions (SML shell)');
    for (let i = 1; i <= 5; i++) {
      await sp.waitForFunction(() => S.cur && S.spec && !S.busy && document.querySelector('#q-check'));
      check(new RegExp('Question ' + i + ' of 5').test(await sp.textContent('#q-pos')) && (await sp.textContent('#q-no')) === String(i) && (await sp.textContent('#q-lv')) === '', `Q${i}: footer "Question ${i} of 5", number bar ${i}, no ★ level (#226)`);
      const mcq = await sp.evaluate(() => S.cur.q.type === 'mcq'), k = await sp.evaluate(() => String(S.spec.k[0]));
      const wrong = i === 2;
      if (mcq) await sp.click(`.ch[data-l="${wrong ? (k === 'A' ? 'B' : 'A') : k}"]`); else await sp.fill('#q-num', wrong ? '9.99' : k);
      if (i === 1) { await shot(sp, 'T46_03_question_shell_ipad'); check(!!(await sp.$('#scr-q .qtop .qexit')) && (await sp.$$('#scr-q .qtop .tool')).length === 5 && !!(await sp.$('#scr-q .qbar [data-ask]')) && !!(await sp.$('#scr-q .qfoot #q-check')), 'Exit · title · 5 icon tools · Ask teacher in the question bar · Check bottom-right'); }
      await sp.click('#q-check');
      if (wrong) { await sp.waitForFunction(() => /1 try left/.test(document.querySelector('#q-fb').textContent)); if (mcq) await sp.click(`.ch[data-l="${k}"]`); else await sp.fill('#q-num', k); await sp.click('#q-check'); }
      await sp.waitForSelector(i === 5 ? '#q-res' : '#q-next');
      if (i < 5) await sp.click('#q-next');
    }
    check(/See results/.test(await sp.textContent('#q-res')), 'after the 5th: "See results"');
    await sp.click('#q-res'); await sp.waitForSelector('#hw-main .sm-scores');
    const rt = await sp.textContent('#hw-main');
    check(/Your Results/.test(rt) && /RIGHT\s*4\/5/i.test(rt) && /IN THE END\s*5\/5/i.test(rt) && (await sp.$$('#hw-main .rcell')).length === 5, '"Your Results": Right 4/5 · In the end 5/5 · 5 cells');
    check((await sp.$$('#hw-main .rcell .trybadge')).length === 1 && !(await sp.$('#hw-main .pbadge.s')) && !/Slow and wrong|Slow but right|Speed up/.test(rt), 'round try badge "2" on the fixed one; no "Slow" for the student');
    await shot(sp, 'T46_04_result_ipad');
    await sp.click('#scr-hw [data-hw="history"]'); await sp.waitForSelector('[data-psres]');
    check(/4\/5/.test(await sp.textContent('.sm-hist')), 'My history: the practice set with its result');

    console.log('phone');
    const ph = (await E.newPage('phone')).page;
    await login(ph, E.url, 'FX-T03'); await ph.waitForSelector('#scr-home.on .ptree');
    const sw = () => ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    check(await sw(), 'phone home: no sideways scroll');
    await shot(ph, 'T46_05_home_phone');
    await ph.evaluate(() => { document.querySelectorAll('details.ptopic, details.pskill').forEach(d => { d.open = true; }); });
    await ph.check('[data-pstick="TRIG.RT.LABEL"]');
    check(await ph.isVisible('#ps-start') && await sw(), 'phone: ticks + Start bar, no sideways scroll');
    await shot(ph, 'T46_06_home_opened_ticks_phone');
    await ph.click('#ps-start'); await ph.waitForSelector('#q-check');
    check(await sw() && (await ph.$eval('#q-check', b => b.getBoundingClientRect().height)) >= 44, 'phone question: no sideways scroll, Check ≥ 44 px');
    await shot(ph, 'T46_07_question_phone');

    console.log('teacher: sample questions while picking');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    check(/Teacher/.test(await tp.textContent('.tbadge')), 'teacher top bar with the black "Teacher" badge (SML)');
    await goTab(tp, 'with'); await tp.waitForSelector('[data-wform="FX-T01"]'); await tp.click('[data-wform="FX-T01"]'); await tp.waitForSelector('#w-panel');
    await wTick(tp, ['TRIG.RT.ANGLE']);
    await tp.click('#w-panel [data-preview="TRIG.RT.LABEL"]'); await tp.waitForSelector('#pv-modal:not(.hidden) .pvcol .stem');
    check((await tp.$$('#pv-modal .pvcol')).length === 3 && /E/.test(await tp.textContent('.pvcol[data-pvl="E"] .pvhd')) && !(await tp.isVisible('.pvcol[data-pvl="E"] .pvans')), 'panel: one sample for E / M / H, the key hidden');
    await tp.click('.pvcol[data-pvl="E"] [data-pvans]'); check(await tp.isVisible('.pvcol[data-pvl="E"] .pvans'), 'Show answer → the key');
    const q0 = await tp.textContent('.pvcol[data-pvl="E"] .pvcode');
    await tp.click('.pvcol[data-pvl="E"] [data-pvnext]'); await tp.waitForFunction(q => document.querySelector('.pvcol[data-pvl="E"] .pvcode').textContent !== q, q0);
    check(true, 'Next sample → ' + (await tp.textContent('.pvcol[data-pvl="E"] .pvcode')));
    check((await tp.$$('#pv-modal .pvex')).length === 2, 'the 2 Examples below');
    await shot(tp, 'T46_08_teacher_preview_ipad');
    await tp.click('#pv-x');
    check(await tp.$eval('input[data-wsub="TRIG.RT.ANGLE"]', x => x.checked) && await tp.$eval('#pv-modal', m => m.classList.contains('hidden')), 'Close → back to the ticks, unchanged');
    check((await tp.$$('[data-preview]')).length >= 3, 'the eye next to every sub-skill with questions');
    await goTab(tp, 'hw'); await tp.waitForSelector('#hw-new'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb-to');
    await tp.selectOption('#hwb-to', 'st:FX-T01'); await tp.waitForSelector('#hwb [data-preview]', { state: 'attached' });
    check(true, 'the eye also in the Assignments builder');

    console.log('Present');
    srv('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
    srv('nextQuestion', 'FX-T01', { teacher: gas().table('Teacher_Sessions').slice(-1)[0].session_id });
    await goTab(tp, 'with'); await tp.waitForSelector('[data-wpresent="FX-T01"]'); await tp.click('[data-wpresent="FX-T01"]'); await tp.waitForSelector('#scr-tp.on #tp-card .stem');
    const geo = await tp.evaluate(() => { const w = document.querySelector('#tp-work').getBoundingClientRect(), q = document.querySelector('#tp-card').getBoundingClientRect(); return { ww: w.width, vw: innerWidth, below: w.bottom - q.bottom }; });
    check(geo.ww >= geo.vw - 20, 'the work area (= the pen layer) is the whole width (' + Math.round(geo.ww) + ' of ' + geo.vw + ' px)');
    check(geo.below >= 840, 'writing space under the question from the start: ' + Math.round(geo.below) + ' px (2 × the "More space" block)');
    await tp.click('#scr-tp [data-tool="pen"]');
    const bx = await (await tp.$('#tp-work .pen-cv')).boundingBox();
    await tp.mouse.move(bx.x + 12, bx.y + 180); await tp.mouse.down(); await tp.mouse.move(bx.x + 80, bx.y + 280, { steps: 6 }); await tp.mouse.up();                 // left margin
    await tp.mouse.move(bx.x + bx.width - 80, bx.y + 200); await tp.mouse.down(); await tp.mouse.move(bx.x + bx.width - 20, bx.y + 330, { steps: 6 }); await tp.mouse.up();   // right margin
    check(await tp.evaluate(() => PEN.strokes.length) === 2, 'ink in BOTH white margins (2 strokes)');
    await tp.click('.screen.on [data-tool="pen"]');
    await tp.click('#tp-ex'); await tp.waitForSelector('#tp-expanel:not(.hidden) .stem');
    check((await tp.$$('#tp-extabs [data-tpx]')).length === 2 && await tp.evaluate(() => document.querySelector('#tp-expanel').getBoundingClientRect().top < document.querySelector('#tp-card').getBoundingClientRect().top) && await tp.evaluate(() => PEN.strokes.length === 2),
          'Example = a panel on TOP (Basic / Harder), the question below, the ink kept');
    await shot(tp, 'T46_09_present_example_panel_ipad');
    await tp.click('#tp-exx'); await tp.evaluate(() => window.scrollTo(0, 0));
    await shot(tp, 'T46_10_present_ink_full_width_ipad');
    check(!/★/.test(await tp.textContent('#scr-tp .tpq')) && !/Easy/.test(await tp.textContent('#scr-tp')), 'Present shows no level (no ★, no Easy — #85: Control only)');

    console.log('code changed');
    srv('studentRenameCode', TEACHER, 'FX-T03', 'PAT-NEW');
    await sp.evaluate(() => goHome()); await sp.waitForSelector('#msgbox:not(.hidden)');
    check(/Your code has changed/.test(await sp.textContent('#msgbox')) && await sp.isVisible('#scr-login.on'), 'signed-in student → "Your code has changed" + the sign-in page');
    await shot(sp, 'T46_11_code_changed_box');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
