// #214 in the browser (made-up FX214): teacher (iPad) + Add student → the new student's page → Path → Copy from another
// student (units come too) → Assign placement (unit, skills, representative) → the student (phone) alone: Home card
// "Placement — Trigonometry", "Placement" on the bar, no names, no hint, no answers → the teacher's result table → change a
// row → Apply. Screenshots T214_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; };
    const key = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const FROM = 'FX-T03';
    const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.SIDE_NUM', 'TRIG.AP.ELEV', 'TRIG.BR.READ', 'TRIG.BR.SCALE', 'TRIG.BR.BACK'];
    gas().fresh(); gas().call('teacherSetPath', [TEACHER, FROM, SUBS, true, '']);
    const units = { names: { '1': 'Pythagoras', '2': 'Trigonometry' }, subs: {} }; SUBS.forEach((u, i) => { units.subs[u] = [/^PYTH/.test(u) ? '1' : '2', i + 1]; });
    X().dataUpdate_(X().TAB.STUDENTS, X().findStudent_(FROM)._row, { path_units: JSON.stringify(units) });

    console.log('1. teacher (iPad): Add student → Copy path');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-addbtn');
    await tp.click('#t-addbtn'); await tp.fill('#t-addname', 'Nova Lee');
    check(await tp.inputValue('#t-addcode') === 'NovaLee', 'Add student: the code follows the name ("NovaLee")');
    await shot(tp, 'T214_01_add_student_ipad');
    await tp.click('#t-addgo'); await tp.waitForSelector('.pfhead'); await tp.waitForSelector('#pa-copyfrom');
    check(/Nova Lee/.test(await tp.textContent('.pfhead')) && gas().table('Students').some(s => s.student_code === 'NovaLee'), 'click 1 → the new student\'s page opens with the Path open');
    await tp.selectOption('#pa-copyfrom', FROM); await tp.click('#pa-copy');
    check(/Replace Nova Lee's path with .* \(10 sub-skills, 2 units\)/.test(await tp.textContent('#pa-copymsg')), 'click 2 → "Replace … with …\'s (10 sub-skills, 2 units)?"');
    await shot(tp, 'T214_02_copy_path_ipad');
    await tp.click('#pa-copyyes'); await tp.waitForFunction(() => PF.d && PF.d.path.subs.length === 10, null, { timeout: 15000 });
    check(X().pathSubskills_('NovaLee').length === 10 && X().findStudent_('NovaLee').path_units === X().findStudent_(FROM).path_units, 'click 3 "Yes, copy" → 10 sub-skills + the units on the new student');

    console.log('2. Assign placement');
    await tp.click('#pf-pback').catch(() => {}); await tp.evaluate(() => pfPage('pl')); await tp.waitForSelector('#pl-assign');
    const units2 = await tp.$$eval('[data-plunit]', xs => xs.map(x => x.textContent));
    check(units2.join('|') === 'Unit 1 · Pythagoras|Unit 2 · Trigonometry', 'units: ' + units2.join(' · '));
    await tp.click('[data-plunit="2"]'); await sleep(100);
    check(!(await tp.$('.plsk')), '#230 C8 Unit 2 picked: no skill table on the placement page');
    await shot(tp, 'T214_03_assign_placement_ipad');
    await tp.click('#pl-assign'); await tp.click('#pl-yes'); await tp.waitForFunction(() => /Assigned/.test(document.getElementById('pl-msg').textContent));
    check(/Assigned/.test(await tp.textContent('#pl-msg')) && /Recent sets/.test(await tp.textContent('#pl-box')), 'Assign → "Assigned ✓" (it shows in Recent sets once started)');

    console.log('3. the student (phone), alone');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'NovaLee'); await sp.waitForSelector('[data-hwastart]');
    const card = (await sp.textContent('.hasg')).replace(/\s+/g, ' ');
    check(/Placement — Trigonometry/.test(card) && /Stop and continue any time/.test(card), 'Home card: "' + card.trim() + '"');
    await shot(sp, 'T214_04_student_home_phone');
    await sp.click('[data-hwastart]'); await sp.waitForSelector('#q-num'); await sleep(300);
    check((await sp.textContent('#q-cnt')).trim() === 'Placement' && (await sp.textContent('#q-sub')).trim() === '' && !(await sp.isVisible('#q-hint')) && /Question 1/.test(await sp.textContent('#q-pos')), 'bar: "Placement", "Question 1", no skill name, no Hint');
    await shot(sp, 'T214_05_student_question_phone');
    // strong at RT, then weak: plan by sub-skill
    const plan = { 'TRIG.RT.SIDE_NUM': ['R', 'R'], 'TRIG.AP.ELEV': ['R'], 'TRIG.BR.READ': ['W', 'W'] }, seen = {};   // #214c: RT E right + M right → M · AP at H right → H · #226 BR (no prerequisite in the unit) starts at M: wrong, E wrong → Not learned yet
    let n = 0, gotAnswer = false;
    for (; n < 12; n++) {
      if (await sp.$('#hw-main .pldone')) break;
      const qid = await sp.evaluate(() => S.cur && S.cur.q.qid); if (!qid) break;
      const sub = X().questionRow_(qid).subskill, i = (seen[sub] = (seen[sub] || 0) + 1) - 1, w = plan[sub][i];
      await sp.fill('#q-num', w === 'R' ? key(qid) : '999'); await sp.click('#q-check');
      if (w !== 'R') { await sp.waitForFunction(() => !S.busy); await sleep(300); if (await sp.$('#q-check:not([disabled])')) { await sp.fill('#q-num', '998'); await sp.click('#q-check'); } }
      await sp.waitForSelector('#q-next, #q-res'); await sleep(300);
      if (/correct answer|The answer is/i.test(await sp.textContent('#q-fb'))) gotAnswer = true;
      if (n === 0) await shot(sp, 'T214_06_student_answered_phone');
      await sp.click('#q-next, #q-res');
      await sp.waitForFunction(q => (S.cur && S.cur.q.qid !== q) || document.querySelector('#hw-main .pldone'), qid);
    }
    await sp.waitForSelector('#hw-main .pldone');
    check(n === 5 && !gotAnswer, '#214c ended by itself after 5 questions (one a skill + spares); the correct answer never shown');
    const endt = (await sp.textContent('#hw-main')).replace(/\s+/g, ' ').trim();
    check(/^Placement done — your teacher will look at it\./.test(endt) && !/Bearing|SIDE|Right|Wrong|First Try|\d+\/\d+/.test(endt), '#214b end screen: only "' + endt + '"');
    await shot(sp, 'T214B_student_end_phone');
    await sp.evaluate(() => goHome()); await sp.waitForSelector('#scr-home.on');
    check(!(await sp.$('[data-hwastart]')), 'Home → the placement card is gone');

    console.log('4. teacher: the result table → change a row → Apply');
    await tp.click('#t-refresh'); await tp.waitForSelector('.pfhead');
    await tp.evaluate(c => openProfile(c, true), 'NovaLee'); await tp.waitForSelector('[data-pfview]');
    await tp.click('[data-pfview]'); await tp.waitForSelector('.plrt', { timeout: 15000 });   // #230 C8 Recent sets → Result + Apply (the result page)
    const placed = await tp.$$eval('[data-plsk]', xs => xs.map(x => x.getAttribute('data-plsk') + '=' + x.value));
    check(placed.join() === 'TRIG.RT=M,TRIG.AP=H,TRIG.BR=N', 'placed: ' + placed.join(' · '));
    check((await tp.$$('.plq')).length === 5, 'the questions with level, ✓ / ✗ and time (5)');
    const notes = await tp.$$eval('.plrt tbody tr', rs => rs.map(r => r.children[4].textContent.trim()));
    check(notes.join('|') === 'one more a level up|started at Hard|started at Medium · one more a level lower', 'notes: ' + notes.join(' | '));
    await tp.selectOption('[data-plsk="TRIG.AP"]', 'M');
    await shot(tp, 'T214_07_result_apply_ipad'); await shot(tp, 'T214B_result_ipad');
    await tp.click('#pl-apply'); await tp.click('#pl-ayes'); await tp.waitForFunction(() => /Applied ✓/.test((document.getElementById('pl-amsg') || {}).textContent || '') || /Applied/.test(document.querySelector('.plres') ? document.querySelector('.plres').textContent : ''));
    const ov = gas().table('Level_Overrides').filter(o => o.student_code.toUpperCase() === 'NOVALEE').map(o => o.subskill + ':' + o.set_to + ':' + o.score).sort();
    check(ov.join() === ['TRIG.RT.SIDE_NUM:M:3', 'TRIG.RT.LABEL:E:1.5', 'TRIG.RT.RATIO_PYTH:E:1.5', 'TRIG.AP.ELEV:M:3'].sort().join(), 'Apply → ' + ov.join(' · '));
    await shot(tp, 'T214_08_applied_ipad');
    check(await tp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'iPad: no sideways scroll');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
