// #217 in the browser (made-up FX items + FXEX examples): A. the first question of a sub-skill never answered → "See an example
// first?" card before the question; See example → the Basic example step by step → Go to the question (its time starts then).
// B. 2nd wrong try → "See an example like this" → the example at the question's level → "Next question like this" → a new question
// of the same sub-skill and level. C. Practice with teacher: the card says "Example" (no skill name); the teacher's Control knows.
// D. Examples_Log rows. Screenshots T217_01 (first-meet card), T217_02 (after-wrong example).
const { setup, sleep, login, check, summary, SHOTS } = require('./h');
const shot = (p, n) => p.screenshot({ path: require('path').join(SHOTS, n + '.png') });   // the screen as the student sees it (not the full page)
const { TEACHER } = require('./server');
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' };
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const { page: sp } = await E.newPage('ipad', { qx: true });
    console.log('A. first meeting');
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    await sp.evaluate(() => { const b = document.querySelector('[data-pstick="TRIG.RT.LABEL"]'); let d = b.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } });
    await sp.check('[data-pstick="TRIG.RT.LABEL"]'); await sp.click('#ps-seg [data-psn="5"]'); await sp.click('#ps-start');
    await sp.waitForSelector('#qx [data-qxsee]');
    check(/See an example first\?/.test(await sp.textContent('#qx')) && /Label/.test(await sp.textContent('#qx')), 'card before the question: "New sub-skill: … See an example first?" [See example] [Skip]');
    check(await sp.$eval('#q-stem', x => getComputedStyle(x).display === 'none') && await sp.$eval('#q-fr', x => getComputedStyle(x).visibility === 'hidden'), 'the question and its Check are hidden under the card');
    await shot(sp, 'T217_01_first_meet_card_ipad');
    await sp.click('#qx [data-qxsee]'); await sp.waitForSelector('#qx .stem');
    check(/Basic made-up example/.test(await sp.textContent('#qx .stem')) && /Basic/.test(await sp.textContent('#qx .exlvl')) && (await sp.$$('#qx .exstep')).length === 0, 'See example → the BASIC example, no step shown yet');
    await sp.click('#qx [data-exnext]'); await sp.click('#qx [data-exnext]');
    check((await sp.$$('#qx .exstep')).length === 2, 'Next step → one step at a time');
    await sleep(1200);
    await sp.click('#qx [data-qxclose]');
    check(!(await sp.$('#qx')) && await sp.$eval('#q-stem', x => getComputedStyle(x).display !== 'none'), 'Go to the question → the question');
    check(await sp.evaluate(() => Date.now() - S.shownAt < 800), 'the question\'s time starts now (not while reading the example)');
    const aid1 = await sp.evaluate(() => S.cur.attempt_id), qid1 = await sp.evaluate(() => S.cur.q.qid);

    console.log('B. after the 2nd wrong try');
    const wrong = await sp.evaluate(k => S.cur.q.choices.map(c => c.label).filter(l => l !== k), KEY[qid1]);
    await sp.click(`#q-card .ch[data-l="${wrong[0]}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.no');
    check(!(await sp.$('#q-fb [data-exlike]')), '1st wrong try: no "See an example like this" yet');
    await sp.click(`#q-card .ch[data-l="${wrong[1]}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-fb [data-exlike]');
    check(/See an example like this/.test(await sp.textContent('#q-fb')) && !!(await sp.$('#q-next')), '2nd wrong try → "See an example like this" (Next still there)');
    await sp.click('#q-fb [data-exlike]'); await sp.waitForSelector('#qx .stem');
    check(/Basic made-up example/.test(await sp.textContent('#qx .stem')) && /a different question/.test(await sp.textContent('#qx .qx-head')), 'the example at the question\'s level (E → Basic), "a different question, worked step by step"');
    await sp.click('#qx [data-exall]'); await sleep(200);
    check(/Answer:/.test(await sp.textContent('#qx .exans')) && /Next question like this/.test(await sp.textContent('#qx .qx-go')), 'Show all → the answer + common mistake; "Next question like this"');
    await shot(sp, 'T217_02_after_wrong_example_ipad');
    await sp.click('#qx [data-qxlike]');
    await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a, aid1);
    const n2 = await sp.evaluate(() => ({ qid: S.cur.q.qid, lv: S.cur.lv, sub: S.cur.sub_id }));
    gas().fresh(); const a1 = gas().table('Attempts').find(a => a.attempt_id === aid1);
    check(n2.sub === 'TRIG.RT.LABEL' && n2.lv === 'E' && n2.qid !== qid1, 'a NEW question of the same sub-skill and level: ' + n2.qid + ' (E)');
    check(a1.status === 'done' && !/^right/.test(a1.result), 'the missed question stays wrong (' + a1.result + ')');
    check(!(await sp.$('#qx')), 'the new question: no first-meet card (the sub-skill was answered)');
    await sleep(600);
    const log = gas().table('Examples_Log') || [];
    check(log.length === 2 && log[0].trigger === 'first' && log[1].trigger === 'after_wrong' && Number(log[0].sec) >= 1 && log.every(r => r.subskill === 'TRIG.RT.LABEL' && /^ps:/.test(r.scope)), 'Examples_Log: first (' + (log[0] || {}).sec + ' s) + after_wrong, the set\'s scope');

    console.log('C. Practice with teacher');
    const { page: qp } = await E.newPage('ipad', { qx: true });
    srv('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.ANGLE'], 'M', '', '', 'revise', '');
    await login(qp, E.url, 'FX-T01'); await qp.waitForSelector('[data-start="teacher"]'); await qp.click('[data-start="teacher"]');
    await qp.waitForSelector('#qx [data-qxsee]');
    check(/New kind of question/.test(await qp.textContent('#qx')) && !/angle|Angle|TRIG/.test(await qp.textContent('#qx')), 'the card does not name the skill ("New kind of question")');
    await qp.click('#qx [data-qxsee]'); await qp.waitForSelector('#qx .stem');
    check((await qp.textContent('#qx .qx-head b')).trim() === 'Example' && !/Angle|angle|TRIG/.test(await qp.textContent('#qx .qx-head')), 'the example\'s title is just "Example"');
    await sleep(800);
    const live = srv('tsLive', TEACHER, 'FX-T01', 'control', []);
    check(live.current && live.current.example === true, 'the teacher\'s Control: current.example → "<name> is looking at an example"');
    await qp.click('#qx [data-qxclose]'); await sleep(800);
    check(srv('tsLive', TEACHER, 'FX-T01', 'control', []).current.example === false, 'closed → the line goes');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ') : ''));
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(summary() ? 1 : 0);
})();
