// #219b Daily goal in the browser (SML goal136_e2e_test.js ported): the teacher's third choice "Daily goal" in Assign homework
// (count 5 / 10 / 15 / any · how often · Recommended or ticked skills, the same picker, no per-row settings) → the student's
// Home card on top (ring = today's set, Start) → a normal homework set (no hint, one question at a time on the page) → answer
// 3 of 5 → the next day the card shows 7 = 5 + 2 owed and the half-done set is closed → the student page line "Daily goal
// 5/day · last 7 days · owed 2 · missed 0" + strip (◐ opens that day's Result), Pause / Edit / Stop → finish → "Done ✓ · next
// set". Screenshots T219b_01 (Home card, phone) · T219b_02 (teacher form, iPad) · T219b_03 (owed, phone) · T219b_04 (student
// page line, iPad) · T219b_05 (done, phone).
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_219b');
const { setup, sleep, login, check, summary, SHOTS } = require('./h');
const { TEACHER } = require('./server');
const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: true });
const DAY = 86400000, ST = 'FX-T01';
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; }, T = n => { gas().fresh(); return gas().table(n); };
    X().dataAppend_('Paths', [['skill', 'TRIG.RT'], ['skill', 'TRIG.BR'], ['subskill', 'TRIG.MIX.RT']].map(x => ({ student_code: ST, target_type: x[0], target_id: x[1], active: 'Yes', added_at: '', added_by: 'test', note: '' })));

    console.log('1. teacher: Assign homework → Daily goal');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard3');
    await tp.evaluate(c => openProfile(c, true), ST); await tp.waitForSelector('.pfbtns');
    await tp.evaluate(() => pfGo('hw')); await tp.waitForSelector('[data-hahow="goal"]');
    check((await tp.$$eval('[data-hahow]', b => b.map(x => x.textContent))).join(' · ') === 'Fixed · Adaptive · Daily goal', 'How: Fixed · Adaptive · Daily goal (a third choice)');
    await tp.click('[data-hahow="goal"]'); await tp.waitForSelector('#ha-goal');
    check((await tp.$$eval('[data-hagn]', b => b.map(x => x.textContent))).join(',') === '5,10,15' && !!(await tp.$('#ha-gnx')) && (await tp.$$eval('#ha-gf option', o => o.map(x => x.textContent))).join(' · ') === 'Every day · Every 2 days · Every 3 days · Every week',
      'count 5 / 10 / 15 + Other · how often every day / 2 / 3 days / week');
    check(!(await tp.$('#ha-title')) && !(await tp.$('#ha-tree')) && /Recommended/.test(await tp.textContent('#ha-sum')) && /from their path/.test(await tp.textContent('#hwa')), 'Recommended (default): no title, no tree, "from their path"');
    await tp.click('[data-hagm="choose"]'); await tp.waitForSelector('#ha-tree');
    const sk = await tp.$eval('[data-hask]:not([disabled])', x => x.getAttribute('data-hask'));
    await tp.evaluate(k => { const x = document.querySelector('[data-hask="' + k + '"]'); let d = x.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }, sk);
    await tp.check('[data-hask="' + sk + '"]'); await sleep(200);
    check(!(await tp.$('[data-haset]')) && /1 ticked/.test(await tp.textContent('#ha-sum')), 'Choose skills: the same picker, a ticked skill has no number / level settings (the app picks)');
    await tp.click('[data-hagm="recommended"]'); await sleep(200);
    await tp.click('[data-hagn="10"]'); await tp.click('[data-hagn="5"]');
    check(/5 questions every day/.test(await tp.textContent('#ha-sum')), 'summary: "5 questions every day · Recommended"');
    await tp.evaluate(() => document.getElementById('hwa').scrollIntoView({ block: 'start' }));
    await shot(tp, 'T219b_02_teacher_form_ipad');
    await tp.click('#ha-go'); await tp.waitForSelector('.okline', { timeout: 15000 });
    check(/Daily goal started: Tess Test · 5\/day/.test(await tp.textContent('.okline')), '"Daily goal started: Tess Test · 5/day from …"');
    const goal = T('Goals')[0];
    check(goal && goal.goal === 5 && goal.freq_days === 1 && goal.topics_mode === 'recommended' && goal.target_id === ST, 'Goals row: 5 · every 1 day · recommended · FX-T01');
    await tp.waitForSelector('.hwgrow');
    check(/Daily goal · 5\/day/.test(await tp.textContent('.hwgrow')), 'Homework list: "Daily goals" with Pause · Edit · Stop');

    console.log('2. student: the Home card on top → Start → a homework set');
    const { page: sp } = await E.newPage('phone');
    await login(sp, E.url, ST); await sp.waitForSelector('.hgoal');
    check(await sp.$eval('#home-list', l => l.querySelector('.hgoal') === l.firstElementChild), 'the Daily goal card is the first thing on Home');
    check(/Daily goal/.test(await sp.textContent('.hgoal h1')) && /5\s*questions/.test(await sp.textContent('.gring')) && /Start/.test(await sp.textContent('.hgoal [data-hwstart]')), 'card: "Daily goal" · ring 5 questions · Start');
    await shot(sp, 'T219b_01_home_card_phone');
    await sp.click('.hgoal [data-hwstart]'); await sp.waitForSelector('#set-card .stem');
    check(/Question 1 of 5/.test(await sp.textContent('#set-pill')) && !(await sp.$('#q-hint')), 'a homework set: "Question 1 of 5", no Hint');
    const order = await sp.evaluate(() => H.set.questions.map(q => q.qid));
    for (let i = 0; i < 3; i++) {
      if (await sp.$('#set-card .hwnum')) await sp.fill('#set-card .hwnum', '1'); else await sp.click('#set-card .ch >> nth=0');
      await sp.click(`[data-hwnav="${i + 1}"].btn`);
    }
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#set-sync').textContent), null, { timeout: 8000 });
    await sp.reload(); await sp.waitForSelector('.hgoal');
    check(/3\/5/.test(await sp.textContent('.gring')) && /Continue/.test(await sp.textContent('.hgoal')), 'back on Home: ring 3/5 done · Continue');

    console.log('3. the next day: 5 + 2 owed; the half-done set closed');
    gas().shift(DAY);
    await sp.reload(); await sp.waitForSelector('.hgoal');
    const s1 = T('Sets').find(s => s.assignment_id === goal.goal_id);
    check(s1.status === 'submitted' && Number(s1.n) === 3 && /3 of 5/.test(s1.progress), 'day 1 set: closed, the 3 answered graded, the 2 others released');
    check(/7\s*questions/.test(await sp.textContent('.gring')) && /includes 2 owed/.test(await sp.textContent('.hgoal')), 'card: ring 7 questions · "includes 2 owed"');
    await shot(sp, 'T219b_03_home_owed_phone');

    console.log('4. teacher: the student page line + strip; Pause / Edit');
    await tp.evaluate(c => openProfile(c, true), ST); await tp.waitForSelector('#pf-goals');
    const line = await tp.textContent('#pf-goals');
    check(/Daily goal 5\/day · last 7 days 0\/1 done · owed 2 · missed 0/.test(line.replace(/\s+/g, ' ')), 'line: "Daily goal 5/day · last 7 days 0/1 done · owed 2 · missed 0"');
    check(await tp.$$eval('#pf-goals .hwgp', g => g.map(x => x.className.replace('hwgp ', '')).join(',')) === 'partial,due now' && !!(await tp.$('#pf-goals button.hwgp.partial')), 'strip: ◐ (partly, opens its Result) · today');
    await tp.evaluate(() => document.getElementById('pf-goals').scrollIntoView({ block: 'center' }));
    await shot(tp, 'T219b_04_student_page_line_ipad');
    await tp.click('#pf-goals button.hwgp.partial'); await tp.waitForSelector('#pf-res .rgrid, #pf-res .sm-scores, #pf-res h1', { timeout: 15000 });
    check(/Daily goal/.test(await tp.textContent('.pfpagebar')), 'tap ◐ → that day\'s Result page');
    await tp.click('#pf-pback'); await tp.waitForSelector('#pf-goals');
    await tp.click('#pf-goals [data-gact="pause"]'); await tp.waitForFunction(() => /Pauses from/.test((document.querySelector('#pf-goals') || {}).textContent || ''), null, { timeout: 15000 });
    check(/Pauses from/.test(await tp.textContent('#pf-goals')) && /Resume/.test(await tp.textContent('#pf-goals')), 'Pause → "Pauses from <next day>" (today\'s set stays) · the button says Resume');
    await tp.click('#pf-goals [data-gact="resume"]'); await tp.waitForFunction(() => !/Pauses from/.test((document.querySelector('#pf-goals') || {}).textContent || ''), null, { timeout: 15000 });
    await tp.click('#pf-goals [data-gedit]'); await tp.waitForSelector('#ha-goal');
    check(/Edit the daily goal/.test(await tp.textContent('#hwa h3')) && /Save changes/.test(await tp.textContent('#ha-go')) && await tp.$eval('[data-hagn="5"]', b => b.classList.contains('on')), 'Edit: the form filled in (5) · Save changes');
    await tp.click('[data-hagn="10"]'); await tp.click('#ha-go'); await tp.waitForSelector('.okline', { timeout: 15000 });
    check(/from .* on, 10\/day/.test(await tp.textContent('.okline')) && (await sp.reload(), await sp.waitForSelector('.hgoal'), /7\s*questions/.test(await sp.textContent('.gring'))), 'Save → 10/day from the next period; today stays 7');

    console.log('5. student finishes today\'s set → Done ✓ · next set');
    await sp.click('.hgoal [data-hwstart]'); await sp.waitForSelector('#set-card .stem');
    const n2 = await sp.evaluate(() => H.set.questions.length);
    for (let i = 0; i < n2; i++) {
      if (await sp.$('#set-card .hwnum')) await sp.fill('#set-card .hwnum', '1'); else await sp.click('#set-card .ch >> nth=0');
      await sp.click(`[data-hwnav="${i + 1}"]${i < n2 - 1 ? '.btn' : '.qn'}`);
    }
    await sp.waitForSelector('.chkgrid'); await sp.click('#hw-submit'); await sp.waitForSelector('.sm-scores');
    check(n2 === 7 && !/Answer:/.test(await sp.textContent('#hw-main')), 'Submit → the Result page (7 questions; no correct answer shown)');
    await sp.reload(); await sp.waitForSelector('.hgoal');
    check(/Done ✓ · next set/.test(await sp.textContent('.hgoal')) && !!(await sp.$('.hgoal [data-hwres]')), 'card: "Done ✓ · next set …" · See result');
    await shot(sp, 'T219b_05_home_done_phone');
    await sp.click('.hgoal [data-hwres]'); await sp.waitForSelector('.sm-scores');
    check(/Daily goal/.test(await sp.textContent('#hw-main')), 'See result → that set\'s Result');
    check(order.length === 5, 'day 1 had 5 questions');
    check(!E.errors.length, 'no page errors');
  } catch (e) { console.log('ERROR', e); check(false, 'no exception'); }
  finally { E.st.gas.resetShift(); await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
