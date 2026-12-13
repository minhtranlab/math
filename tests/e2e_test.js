// Browser (Chromium) on the real page + server code (mock Sheet, made-up FX1). #4 + #7 flow:
// sample question with 2 tries → teacher ticks a path (Assign path) → student practises the path: Easy ×3 → "Level up: Medium"
// → per-sub-skill Practise, Hint, wrong twice → answer + review → My skills ladder → teacher Status grid → cell → Set Solid
// → Overview Refresh. Screenshots → SHOTS.
const { setup, sleep, shot, login, check, summary, practise } = require('./h'); const { goTab } = require('./h');
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' };
(async () => {
  const E = await setup();
  try {
    const { page } = await E.newPage();
    console.log('student: sample');
    await login(page, E.url, 'FX-TXX');
    await page.waitForSelector('#login-err:not(:empty)'); check(/not found/i.test(await page.textContent('#login-err')), 'wrong code → message');
    await shot(page, '01_sign_in');
    await page.fill('#login-code', 'fx-t01'); await page.click('#login-btn');
    await page.waitForSelector('#scr-home.on .ptree');
    check(/Hi Tess\. What do you want to practice\?/.test(await page.textContent('#home-hello')) && !/sample question/i.test(await page.textContent('#home-list')) && (await page.$$('[data-pstick]')).length >= 3 && !(await page.$('#home-list .fromt')),
          '#46 home: "Hi Tess. What do you want to practice?" · Practice tree of the live sub-skills (no "sample questions"), nothing "From your teacher" yet');
    await practise(page, 'TRIG.RT.ANGLE', 5);
    const mcq1 = await page.evaluate(() => S.cur.q.type === 'mcq'), wa = await page.evaluate(() => S.spec.k[0] === 'A' ? 'B' : 'A');
    if (mcq1) await page.click('.ch[data-l="' + wa + '"]'); else await page.fill('#q-num', '1.23');
    await page.click('#q-check');
    await page.waitForSelector('.fb.no'); check(/1 try left/.test(await page.textContent('#q-fb')), 'wrong → "Not quite — 1 try left" at once');
    await page.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    await shot(page, '02_q_wrong_once');
    check(/Question 1 of 5/.test(await page.textContent('#q-pos')) && (await page.textContent('#q-lv')) === '', '#46 footer "Question 1 of 5"; #226 no level shown to the student (no ★)');
    const k1 = await page.evaluate(() => String(S.spec.k[0]));
    if (mcq1) await page.click('.ch[data-l="' + k1 + '"]'); else await page.fill('#q-num', k1);
    await page.click('#q-check'); await page.waitForSelector('.fb.ok');
    await page.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));

    console.log('teacher: no Assign path tab (#71 C) — a path set the old way still works for Continue');
    const tp = (await E.newPage()).page;
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh');
    check(!(await tp.$('[data-tab="path"]')) && (await tp.$$('#t-main .tabs [data-tab]')).length === 0, '#71 C · #226: no Assign path tab (the home has no tabs at all)');
    E.st.gas.fresh(); const rtSubs = E.st.gas.ctx.SKILLMAP_.rows.filter(r => r.skill === 'TRIG.RT').map(r => r.subskill);
    E.st.gas.call('teacherSetPath', ['TEACH-FX-9', 'FX-T01', rtSubs]);
    check(E.st.gas.table('Paths').filter(r => r.student_code === 'FX-T01').length === rtSubs.length && E.st.gas.table('Paths').filter(r => r.student_code === 'FX-T01').every(r => r.target_type === 'subskill'), 'Paths data kept (hidden): one row per sub-skill (#221)');

    console.log('student: path practice');
    await page.click('#scr-q .qexit'); await page.waitForSelector('#scr-home.on .ptree');
    check(/Continue your practice/.test(await page.textContent('#home-list')) && (await page.$$('#home-list .fromt')).length === 0, '#71 home: "Continue your practice", no "From your teacher"');
    await shot(page, '04_home_path');
    await practise(page, 'TRIG.RT.LABEL', 20);
    for (let i = 0; i < 2; i++) {                         // #189: 2 FAST rights (+2 each) reach M
      await page.waitForSelector('.ch'); await sleep(150);
      const qid = await page.evaluate(() => S.cur.q.qid);
      check(qid === 'FX-007' || qid === 'FX-001', `path Q${i + 1}: Easy item ${qid}`);
      await page.click(`.ch[data-l="${KEY[qid]}"]`); await page.click('#q-check');
      await page.waitForSelector('#q-prog');
      if (i < 1) { check(/★ · 2 of 9/.test(await page.textContent('#q-prog')), 'progress line "★ · 2 of 9" (the 0–9 score)'); await page.click('#q-next'); }
    }
    check(/Level up: ★★/.test(await page.textContent('#q-prog')) && /★★ · 3 of 9/.test(await page.textContent('#q-prog')), '2nd FAST right → "Level up: ★★", ★★ · 3 of 9');
    await sleep(300); await shot(page, '05_level_up');
    await page.click('#scr-q .qexit'); await page.waitForSelector('#scr-home.on .ptree');
    check(/★★ · 3\/9/.test(await page.textContent('#home-list [data-psub="TRIG.RT.LABEL"]')) && !/Easy|Medium|Hard/.test(await page.textContent('#home-list')), 'home chip: ★★ · 3/9 (no Easy / Medium / Hard)');
    await practise(page, 'TRIG.RT.SIDE_NUM', 5); await page.waitForSelector('#q-num');
    await page.click('#q-hint'); await page.waitForSelector('.hint');
    await page.fill('#q-num', '8.66'); await page.press('#q-num', 'Enter'); await page.waitForSelector('.fb.no');
    await page.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    await page.fill('#q-num', '9'); await page.click('#q-check'); await page.waitForSelector('.fb.ans');
    await page.waitForSelector('#q-prog');
    check(/Answer: 5\.00 cm/.test(await page.textContent('#q-fb')) && /★ · 0 of 9/.test(await page.textContent('#q-prog')), 'wrong twice → "Answer: 5.00 cm" + review; ★ · 0 of 9');
    await sleep(300); await shot(page, '06_wrong_twice_hint');
    await page.click('#scr-q .qexit'); await page.waitForSelector('#scr-home.on .ptree');
    await page.click('#scr-home .hlinks [data-go="skills"]'); await page.waitForSelector('.ms9-r');
    await page.evaluate(() => { document.querySelectorAll('.ms9-r').forEach(b => { MS.open[b.dataset.ms9] = 1; }); msDraw(); });   // #216 1D: open every skill
    const lad = await page.$$eval('.ms9-s', rs => rs.map(r => r.querySelectorAll('.b9 i.f, .b9 i.n').length));
    check(lad[0] === 3 && /of 12 solid/.test(await page.textContent('#ms-list')), 'My skills: LABEL ladder 3 blocks (Medium), "0 of 12 solid"');
    check(/\+6 this week/.test(await page.textContent('#ms-list .rmeta')), 'My skills: "+6 this week" (LABEL +3 · #192 Q1: ANGLE has only M items, so its first answer starts at the M floor +3)');
    await shot(page, '07_my_skills');
    const tr = E.st.gas.table('Tries'), at = E.st.gas.table('Attempts');
    check(tr.every(t => t.client_said === t.correct) && tr.every(t => t.time_answer_sec !== ''), 'every instant ✓/✗ = server; every try has time to the final answer (' + tr.length + ')');
    check(!E.st.rpcLog.some(r => r.fn !== 'teacherCell' && /"key"|accepted|mistake_type/.test(r.res)), 'no key / mistake type in any student payload (' + E.st.rpcLog.length + ' calls)');

    console.log('teacher: Status grid');
    await goTab(tp, 'grid'); await tp.waitForSelector('table.grid');
    check(/M 3\/9/.test(await tp.textContent('table.grid')) && !/Not started/.test(await tp.textContent('table.grid')) && /Trigonometry/.test(await tp.textContent('table.grid tr.tp')), '#71 grid: only worked sub-skills (topic → skill), LABEL "M 3/9"');
    await tp.click('[data-cell="FX-T01|TRIG.RT.LABEL"]'); await tp.waitForSelector('.panel table');
    check((await tp.$$('.panel tbody tr')).length === 2 && /→M/.test(await tp.textContent('.panel')), 'cell → 2 answers + history "→M" (#46: the first practice was another sub-skill)');
    await shot(tp, '08_teacher_grid_cell');
    await tp.click('[data-set="SOLID"]'); await tp.waitForFunction(() => /Solid/.test((document.querySelector('[data-cell="FX-T01|TRIG.RT.LABEL"]') || {}).textContent || ''));
    check(/set Solid/.test(await tp.textContent('.panel')), 'Set Solid → grid cell Solid, history "set Solid"');
    await shot(tp, '09_teacher_set_solid');
    await goTab(tp, 'overview'); await tp.waitForSelector('#t-refresh');
    const before = await tp.textContent('.stamp'); await sleep(1100); await tp.click('#t-refresh');
    await tp.waitForFunction(b => document.querySelector('.stamp') && document.querySelector('.stamp').textContent !== b, before);
    check((await tp.$$('#t-main .tcard2')).length >= 1, 'Students (home) Refresh works: one card per student (#191)');
    await shot(tp, '10_teacher_overview');

    console.log('phone');
    const ph = (await E.newPage('phone')).page;
    await login(ph, E.url, 'FX-T01'); await ph.waitForSelector('#scr-home.on .ptree');
    check(/1 of 12 solid/.test(await ph.textContent('#home-list')), 'phone home: "1 of 12 solid" after the override');
    await shot(ph, '11_phone_home');
    await ph.click('#scr-home .hlinks [data-go="skills"]'); await ph.waitForSelector('.ms9-r'); await shot(ph, '12_phone_my_skills');
    check(E.errors.length === 0, 'no page errors (' + E.errors.length + ')');
  } catch (e) { console.log('  ✗ FAIL: exception ' + e.stack); check(false, 'no exception'); }
  await E.close();
  process.exit(summary() ? 1 : 0);
})();
