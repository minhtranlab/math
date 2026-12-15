// #98 browser (made-up library_0580): the student answers an EQUATION (keys = x y) and a COORDINATE (key "( , )") on a phone,
// a "y = mx + c" item gets "Right line — now write it as y = mx + c." (#102); no Hint button for items without a hint; the teacher's Path "0580 packs"
// + "Include notes questions"; Assignments by pack + notes questions; Control "Pack 24". Shots T98_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_0580');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const ST = 'FX-T03';
    const begin = qid => { const o = gas().table('Teacher_Sessions').find(x => x.student_code === ST && x.status === 'open'); if (o) srv('tsClose', TEACHER, o.session_id); srv('tsStart', TEACHER, ST, ['TRIG.RT.ANGLE'], 'E', '', qid, 'revise', '0580:Extended|notes'); };
    const { page: sp } = await E.newPage('phone');
    await login(sp, E.url, ST); await sp.waitForSelector('#scr-home.on');
    const open = async qid => { begin(qid); await sp.evaluate(() => goHome()); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
      await sp.waitForFunction(q => S.cur && S.cur.q && S.cur.q.qid === q, qid); await sp.waitForSelector('#q-card .mqans .mq-editable-field, #q-card .mqans'); await sleep(400); };
    console.log('1. equation on a phone: keys = x y, any equivalent form');
    await open('FX-P06');
    const keys = await sp.$$eval('#q-card .mqkeys .mqk', xs => xs.map(x => x.getAttribute('data-mk')));
    check(keys.slice(0, 3).join(',') === 'eq,vx,vy' && !keys.includes('sf'), 'equation keys: = x y first (' + keys.join(' ') + ')');
    check(!(await sp.$('#q-hint')), 'no Hint button (the item has no hint)');
    await sp.click('#q-card .mqans');
    await sp.keyboard.type('2'); await sp.click('.mqk[data-mk="vx"]'); await sp.keyboard.type('-'); await sp.click('.mqk[data-mk="vy"]'); await sp.click('.mqk[data-mk="eq"]'); await sp.keyboard.type('3');
    check((await sp.inputValue('#q-num')).replace(/\s/g, '') === '2x-y=3', 'typed "2x − y = 3" (' + await sp.inputValue('#q-num') + ')');
    await shot(sp, 'T98_01_equation_typed_phone');
    await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    check(true, '"2x − y = 3" for y = 2x − 3 → ✓ Correct');
    await shot(sp, 'T98_02_equation_right_phone');
    console.log('2. form "y = mx + c": the right line in another form → simplest-form message, the try is not used');
    await open('FX-P08');
    await sp.click('#q-card .mqans'); await sp.keyboard.type('2x-y=1');
    await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.form');
    const fm = await sp.textContent('#q-fb'), tr = await sp.evaluate(() => (S.cur.tries || []).length);
    check(/Right line — now write it as y = mx \+ c\./.test(fm) && tr === 0, '"2x − y = 1" → "' + fm.trim() + '" (tries used: ' + tr + ')');
    await shot(sp, 'T98_03_equation_form_message_phone');
    await sp.evaluate(() => numBoxSet(document.getElementById('q-num'), ''));
    await sp.click('#q-card .mqans'); await sp.keyboard.type('y=2x-1'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    check(true, 'then "y = 2x − 1" → ✓ Correct');
    console.log('3. coordinate: the "( , )" key');
    await open('FX-P07');
    const ck = await sp.$$eval('#q-card .mqkeys .mqk', xs => xs.map(x => x.textContent));
    check(ck[0] === '( , )' && ck[1] === ',', 'coordinate keys: "( , )" "," first (' + ck.join(' ') + ')');
    await sp.tap('#q-card .mqans'); await sleep(600); console.log('   (keypad state: ' + JSON.stringify(await sp.evaluate(() => ({ touch: kpTouch(), mtp: navigator.maxTouchPoints, coarse: matchMedia('(pointer: coarse)').matches, hw: KP.hw, el: !!KP.el, hid: KP.el ? KP.el.className : '', act: document.activeElement && (document.activeElement.tagName + '.' + document.activeElement.className), inp: !!kpInpOf(document.querySelector('#q-card .mqans')), n: document.querySelectorAll('#q-card .mqans').length }))) + ')');
    await sp.waitForSelector('#mkpad:not(.hidden) [data-kp="("]', { state: 'visible', timeout: 10000 }); for (const k of ['(', '4', ',', '5']) await sp.click('#mkpad [data-kp="' + k + '"]');   // #228 a phone: the keypad
    const cv = (await sp.inputValue('#q-num')).replace(/\\left|\\right|\s/g, '');
    check(cv === '(4,5)', 'typed (4, 5) → "' + cv + '"');
    await shot(sp, 'T98_04_coordinate_typed_phone');
    await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    check(true, '(4, 5) → ✓ Correct');
    console.log('4. teacher: Control "Pack 24"; Path "0580 packs" + "Include notes questions"; Assignments by pack');
    const { page: cp } = await E.newPage();
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    begin('FX-P06'); await sp.evaluate(() => goHome()); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]'); await sp.waitForFunction(() => S.cur && S.cur.q && S.cur.q.qid === 'FX-P06');
    await cp.evaluate(c => openControl(c), ST); await cp.waitForSelector('#tc-state .clines');
    await cp.waitForSelector('.chint'); const ct = await cp.evaluate(() => document.getElementById('scr-tc').innerText);
    check(/MADE-UP FX-P06 · Pack 24/.test(ct) && /No hint for this question/.test(ct), 'Control: "… · Pack 24" and "No hint for this question."' + (/Pack 24/.test(ct) && /No hint/.test(ct) ? '' : ' — ' + ct.replace(/\s+/g, ' ').slice(0, 300)));
    await shot(cp, 'T98_05_control_pack');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(c => openProfile(c), 'FX-T01'); await tp.waitForSelector('.pfhead');
    await tp.evaluate(() => pfOpen('path')); await tp.waitForSelector('#pa-tree');   // #230 the Path page, Customize
    check(!(await tp.$('.papacks')) && !(await tp.$('[data-papack]')), '#215: no "0580 packs" row in the path panel (packs stay in the homework builder)');
    gas().fresh(); gas().call('teacherSetPath', [TEACHER, 'FX-T01', ['TRIG.RT.ANGLE', 'TRIG.RT.SIDE_NUM', 'TRIG.NR.AREA'], true, '0580:Extended|notes|p:24,35']);   // a path saved with packs (before #215) keeps them
    check(gas().table('Students').find(s => s.student_code === 'FX-T01').path_filter === '0580:Extended|notes|p:24,35', 'a path with packs + notes (saved earlier) is kept: "0580:Extended|notes|p:24,35"');
    await tp.evaluate(c => openProfile(c, true), 'FX-T01'); await tp.waitForSelector('.pfhead');
    await tp.click('[data-pfpage="path"]'); await tp.waitForSelector('.pp-head');
    await tp.waitForFunction(() => /0580 · 24, 35 only/.test((document.querySelector('.pp-head') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});   // #216 wait for the reload (CI was flaky)
    check(/0580 · 24, 35 only/.test(await tp.textContent('.pp-head')), '#230 the Path page still says "' + (await tp.textContent('.pp-head .muted')).trim() + '"');
    await shot(tp, 'T98_06_path_packs_notes_ipad');
    await tp.evaluate(() => { T.tab = 'hw'; openTeacher(true); }); await tp.waitForSelector('#hw-new'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb');
    await tp.selectOption('#hwb-to', 'st:FX-T03'); await tp.waitForSelector('#hwb-exam'); await tp.check('#hwb-exam'); await tp.waitForSelector('#hwb-pack');
    await tp.selectOption('#hwb-pack', '26'); await tp.waitForFunction(() => document.querySelector('#hwb-pack') && document.querySelector('#hwb-pack').value === '26' && !document.querySelector('#hw-builder .spinner'));
    const off = await tp.evaluate(() => document.querySelector('.hwsub[data-sub="TRIG.RT.ANGLE"]').classList.contains('off'));
    await tp.check('#hwb-notes'); await tp.waitForFunction(() => document.querySelector('#hwb-notes') && document.querySelector('#hwb-notes').checked && !document.querySelector('#hw-builder .spinner'));
    const on = await tp.evaluate(() => !document.querySelector('.hwsub[data-sub="TRIG.RT.ANGLE"]').classList.contains('off'));
    check(off && on, 'Assignments: Pack 26 → ANGLE greyed (its item is in the notes); "Include notes questions" → available');
    await shot(tp, 'T98_07_assignment_pack_notes_ipad');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ') : ''));
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(summary() ? 1 : 0);
})();
