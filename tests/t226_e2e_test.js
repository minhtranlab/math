// #226 + #226b in the browser. Student (phone): placement "Don't know"; no difficulty stars; with a SLOW save the next question
// is shown only once the server chose it and never changes on screen (#226b). Teacher (iPad): home = name cards only (+ "Asked");
// the student page: Back, open assignments + Close, Angles inside Path, answers log filter; homework rows (count + level, total,
// no Start level / per-sub-skill defaults); Assign homework from the Skills box. Shots T226_01–04. Made-up FX214 items only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
const ST = 'FX-T03';
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; }, call = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.SIDE_NUM', 'TRIG.AP.ELEV', 'TRIG.BR.READ', 'TRIG.BR.SCALE', 'TRIG.BR.BACK'];
    call('teacherSetPath', TEACHER, ST, SUBS, true, '');
    const units = { names: { '1': 'Pythagoras', '2': 'Trigonometry' }, subs: {} };
    SUBS.forEach((u, i) => { units.subs[u] = [/^PYTH/.test(u) ? '1' : '2', i + 1]; });
    X().dataUpdate_(X().TAB.STUDENTS, X().findStudent_(ST)._row, { path_units: JSON.stringify(units) });
    const su = call('plSetup', TEACHER, ST); call('plAssign', TEACHER, ST, su.units[1].unit, '');

    console.log('1. placement: Don\'t know, no stars');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('[data-hwastart]');
    await sp.click('[data-hwastart]'); await sp.waitForSelector('#q-dk');
    check(await sp.isVisible('#q-check') && (await sp.textContent('#q-dk')) === "Don't know", 'a "Don\'t know" button next to Check');
    check(!/★/.test(await sp.textContent('#scr-q')), 'no difficulty stars on the question screen');
    await shot(sp, 'T226_01_placement_dontknow_phone');
    const q1 = await sp.evaluate(() => S.cur.q.qid);
    await sp.click('#q-dk');
    await sp.waitForFunction(q => S.cur && S.cur.q && S.cur.q.qid !== q, q1, { timeout: 15000 });
    const a1 = X().dataRows_('Attempts').find(a => a.qid === q1 && a.student_code === ST);
    check(a1.result === 'dont_know' && a1.status === 'done', 'one tap → saved as don\'t know, the next question opened');

    console.log('2. #226b slow save: the next question is shown once, never swapped');
    await sp.waitForFunction(() => S.br && S.cur && S.br.from === S.cur.attempt_id, null, { timeout: 15000 });
    E.st.fnLatency = { submitTry: 2500 };
    const q2 = await sp.evaluate(() => S.cur.q.qid), k2 = String(X().answerSpec_(X().libQuestion_(q2)).k[0]);
    await sp.fill('#q-num', k2).catch(async () => { await sp.click('[data-choice="' + k2 + '"]'); });
    await sp.click('#q-check'); await sp.waitForSelector('#q-next'); await sp.click('#q-next');
    const seen = [];
    for (let i = 0; i < 45; i++) { seen.push(await sp.evaluate(() => S.cur && S.cur.q ? S.cur.q.qid : (document.querySelector('#q-card .spinner') ? '…' : '?'))); await sleep(100); }
    const shown = seen.filter(x => x !== '…' && x !== '?'), distinct = [...new Set(shown)];
    check(shown.length > 0 && distinct.length === 1 && distinct[0] !== q2, 'Next during a 2.5 s save: a spinner, then ONE question that stays (' + seen.filter((x, i) => x !== seen[i - 1]).join(' → ') + ')');
    E.st.fnLatency = {};

    console.log('3. teacher home: name cards only, "Asked"');
    const qa = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.LABEL' });
    call('askTeacher', 'FX-T01', { attempt_id: qa.attempt_id, qid: qa.q.qid }, true, 'help');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard3');
    const tabs = await tp.$$eval('#t-main .ttabs button, #t-main [data-tab]', xs => xs.map(x => x.textContent));
    check(tabs.length === 0, 'no home tabs (Practice with teacher / Assignments / Go over / Asked / Status grid)');
    const cards = await tp.$$eval('.tcard3', xs => xs.map(x => x.textContent.trim()));
    check(cards.length >= 2 && cards.some(c => /Asked$/.test(c)) && cards.filter(c => /Asked$/.test(c)).length === 1, 'one card a student, the name only; "Asked" on the one with an open asked question: ' + cards.join(' | '));
    await shot(tp, 'T226_02_home_ipad');

    console.log('4. the student page');
    await tp.click('[data-profile="' + ST + '"]'); await tp.waitForSelector('.pfhead');
    check(await tp.isVisible('#pf-asg') && /Placement/.test(await tp.textContent('#pf-asg')), 'Open assignments with the placement');
    check(!(await tp.$('[data-pfopen="angles"]')) && /^Path$/.test((await tp.textContent('.pfbtns [data-pfpage="path"]')).trim()), 'one "Path" button (Angles is inside Path)');
    await tp.click('.pfbtns [data-pfpage="path"]'); await tp.click('[data-ppmode="ang"]'); await tp.waitForSelector('#pa-angrow');
    check(/Angles/.test(await tp.textContent('#pa-angrow')), 'Path panel: the "Angles: Degrees / Radians" line');
    await tp.click('#pf-pback'); await tp.waitForSelector('.pfbtns');
    await tp.evaluate(() => pfOpen('log')); await tp.waitForSelector('[data-pflognr="1"]');
    const nAll = await tp.$$eval('#pf-log tbody tr', xs => xs.length);
    await tp.click('[data-pflognr="1"]'); const nNr = await tp.$$eval('#pf-log tbody tr', xs => xs.length);
    check(nNr <= nAll && nNr >= 1, 'answers log: All ' + nAll + ' · Not right on first try ' + nNr);
    await tp.evaluate(() => pfOpen('skills')).catch(() => {});
    await tp.waitForSelector('[data-pfks]');
    const sks = await tp.$$eval('[data-pfks]', xs => xs.map(x => x.getAttribute('data-pfks')));
    await tp.check('[data-pfks="' + sks[0] + '"]');
    const oneSub = await tp.$eval('[data-pfku]:not([data-pfkof="' + sks[0] + '"])', x => x.getAttribute('data-pfku')).catch(() => null);
    if (oneSub) await tp.check('[data-pfku="' + oneSub + '"]');
    const btn = await tp.textContent('#pf-skassign');
    check(btn === 'Assign homework (' + (oneSub ? 2 : 1) + ')', 'Skills box ticks → "' + btn + '"');
    await shot(tp, 'T226_03_student_page_ipad');

    console.log('5. homework rows (from the Skills box)');
    await tp.click('#pf-skassign'); await tp.waitForSelector('[data-haset]');
    const rows = await tp.$$eval('[data-haset]', xs => xs.map(x => x.querySelector('[data-harn]').value + ' · ' + [...x.querySelectorAll('.chipb.on')].map(c => c.textContent).join('+')));
    check(rows.length === (oneSub ? 2 : 1) && rows.every(r => /^5 · (Easy|Medium|Hard)$/.test(r)), '#230 the settings under each ticked item, 5 questions + a level: ' + rows.join(' | '));
    check(/^10 questions|^5 questions/.test(await tp.textContent('#ha-sum')), 'running total: ' + await tp.textContent('#ha-sum'));
    const txt = await tp.textContent('#hwa');
    check(!/Start level|Questions per sub-skill/.test(txt) && !(await tp.$('#ha-fl')), 'no "Start level", no "Questions per sub-skill", no 0580 filter (path filter is not 0580)');
    const k0 = await tp.$eval('[data-haset]', x => x.getAttribute('data-haset'));
    await tp.fill('[data-harn="' + k0 + '"]', '7'); await tp.dispatchEvent('[data-harn="' + k0 + '"]', 'change');
    await tp.click('[data-harl="' + k0 + '|H"]');
    for (const L of ['E', 'M']) { if (await tp.$('[data-harl="' + k0 + '|' + L + '"].on')) await tp.click('[data-harl="' + k0 + '|' + L + '"]'); }
    const on0 = await tp.$$eval('[data-haset="' + k0 + '"] .chipb.on', xs => xs.map(x => x.textContent).join('+'));
    check(/^12 questions|^7 questions/.test(await tp.textContent('#ha-sum')) && on0 === 'Hard', 'change a row: 7 questions, Hard → ' + await tp.textContent('#ha-sum'));
    await shot(tp, 'T226_04_homework_rows_ipad');
    await tp.click('#ha-go'); await tp.waitForSelector('.okline', { timeout: 15000 });
    const AS = X().dataRows_('Assignments').filter(a => a.mode === 'adaptive').pop(), spec = JSON.parse(AS.spec);
    check(spec.rows.length === (oneSub ? 2 : 1) && spec.rows[0].n === 7 && (spec.rows[0].level === 'H' || (spec.rows[0].levels || []).join() === 'H'), 'Assign → rows saved: ' + JSON.stringify(spec.rows));

    console.log('6. Close from the student page; Back');
    await tp.evaluate(c => openProfile(c, true), ST); await tp.waitForSelector('[data-pfclose]');
    const nOpen = await tp.$$eval('[data-pfclose]', xs => xs.length);
    await tp.click('[data-pfclose]'); await tp.waitForFunction(n => document.querySelectorAll('[data-pfclose]').length === n - 1, nOpen, { timeout: 15000 });
    check(true, 'Close → one open assignment fewer (' + nOpen + ' → ' + (nOpen - 1) + ')');
    await tp.click('[data-pfgo="with"]'); await tp.waitForSelector('#t-backstu');
    check(/Back to/.test(await tp.textContent('#t-backstu')), 'Practice with teacher has "‹ Back to <name>"');
    await tp.click('#t-backstu'); await tp.waitForSelector('.pfhead');
    check(true, 'Back → the student page');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
