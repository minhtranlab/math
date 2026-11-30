// #20 in the browser (made-up FX1): the ONE result screen as the TZ result report — assignment result + practice summary:
// one legend line at the top, Results by sub-skill (skill bar + x/y, missed Q chips), What to practise first (tip → click
// the sub-skill → "Practise: … in Math Gym" + Learn on Khan; Practise opens Practice for it), Types of mistakes with
// "Could be a lucky guess", time under every question number, S / R badges and the orange try badge 2 / 3 at the top-right
// of the cell; My history lists practice days → Summary; teacher Go over / Status grid / Live show the try badge.
const { setup, sleep, shot, login, check, summary } = require('./h');
const { TEACHER } = require('./server');
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' };
(async () => {
  const E = await setup();
  try {
    const gas = E.st.gas, sp = (await E.newPage()).page, tp = (await E.newPage()).page;
    const wrongOf = (qid, choices) => choices.find(l => l !== KEY[qid]);
    console.log('data (server calls): practice today + a submitted assignment');
    const pq = [];
    for (let i = 0; i < 3; i++) {
      const q = gas.call('nextQuestion', ['FX-T03', { subskill: 'TRIG.RT.LABEL' }]), ch = q.q.choices.map(c => c.label);
      if (i === 0) { gas.call('submitTry', ['FX-T03', q.attempt_id, wrongOf(q.q.qid, ch), { sec: 40 }, false]); gas.call('submitTry', ['FX-T03', q.attempt_id, KEY[q.q.qid], { sec: 12 }, true]); }
      else if (i === 1) gas.call('submitTry', ['FX-T03', q.attempt_id, KEY[q.q.qid], { sec: 3 }, true]);
      else { gas.call('submitTry', ['FX-T03', q.attempt_id, wrongOf(q.q.qid, ch), { sec: 30 }, false]); gas.call('submitTry', ['FX-T03', q.attempt_id, ch.filter(l => l !== KEY[q.q.qid])[1] || wrongOf(q.q.qid, ch), { sec: 9 }, false]); }
      pq.push(q.q.qid);
    }
    const aid = gas.call('hwPublish', [TEACHER, { title: 'Report HW', target: 'st:FX-T03', qids: ['FX-007', 'FX-001', 'FX-005', 'FX-003'] }]).assignment_id;
    const set = gas.call('hwStart', ['FX-T03', aid, 'd']), sid = set.set_id;
    const at = { 'FX-007': 3, 'FX-001': 6, 'FX-005': 500, 'FX-003': 90 };
    gas.call('hwSubmit', ['FX-T03', sid, { copy: set.copy, state: { ans: { 'FX-007': 'A', 'FX-001': 'C', 'FX-005': 'B', 'FX-003': '36.9' }, t: at, at } }]);
    gas.call('homeData', ['FX-T03']);
    gas.call('hwFixTry', ['FX-T03', sid, 'FX-001', 'A', { sec: 9 }]); gas.call('hwFixTry', ['FX-T03', sid, 'FX-001', 'B', { sec: 9 }]);   // right on try 3
    gas.call('hwFixTry', ['FX-T03', sid, 'FX-005', 'A', { sec: 9 }]);                                                                        // right on try 2

    console.log('practice summary');
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#home-list .row');
    await sp.click('#home-list [data-id="TRIG.RT.LABEL"]'); await sp.waitForSelector('#q-check');
    check(!!(await sp.$('#scr-q #q-summary')), 'practice screen: "Summary" in the header');
    await sp.evaluate(() => { const k = S.spec.k[0]; document.querySelector('#q-choices .ch[data-l="' + k + '"]').click(); }); await sp.click('#q-check');
    await sp.click('#q-summary');                                                    // at once: the summary waits for this save
    await sp.waitForFunction(() => /Practice summary/.test(document.querySelector('#hw-main').textContent) && document.querySelector('#hw-main .qcells'));
    const txt = await sp.textContent('#hw-main'); 
    check(/Practice summary/.test(txt) && /2\/4\s*Right 1st try/.test(txt) && /3\/4\s*Right in the end/.test(txt), 'Practice summary: Right 1st try 2/4 · Right in the end 3/4 (incl. the answer given just before Summary)');
    check((await sp.$$('#hw-main .legend')).length === 1 && await sp.$eval('#hw-main', m => m.querySelector('.legend') === m.querySelector('.legend, .h2, .rskills') || m.querySelector('.legend').compareDocumentPosition(m.querySelector('.rskills')) & 4), 'ONE legend line, at the top (before the report)');
    check(/Results by sub-skill/.test(txt) && !!(await sp.$('#hw-main .rskill .rbar i')) && /Label hypotenuse/.test(await sp.textContent('#hw-main .rsub')), 'Results by sub-skill: skill row with the green bar + sub-skill row');
    const cellsP = await sp.$$eval('#hw-main .qcell', cs => cs.map(c => ({ t: c.querySelector('.qtime').textContent, b: (c.querySelector('.trybadge') || {}).textContent || '', st: c.className })));
    check(cellsP.length === 4 && cellsP[0].b === '2' && cellsP[1].b === '' && /st-wrong/.test(cellsP[2].st) && cellsP.every(c => /\d+ s/.test(c.t)), 'cells: time under each number; try badge "2" on Q1; ✗ on Q3 (' + cellsP.map(c => c.t).join(', ') + ')');
    const pos = await sp.$eval('#hw-main .qcell .trybadge', b => { const r = b.getBoundingClientRect(), c = b.closest('.qcell').getBoundingClientRect(), s = getComputedStyle(b); return { tr: r.right >= c.right - 2 && r.top <= c.top + 2, bg: s.backgroundColor, round: s.borderRadius }; });
    check(pos.tr && /rgb\(242, 140, 40\)/.test(pos.bg) && /50%|9\.5px|px/.test(pos.round), 'try badge = orange circle at the TOP-RIGHT of the cell (' + pos.bg + ')');
    check(/Could be a lucky guess ×\d \(Q2/.test(txt), 'Types of mistakes: "Could be a lucky guess … (Q2…)" (MCQ right in 3 s)');
    await shot(sp, 'T20_01_practice_summary');

    console.log('assignment result (same view)');
    await sp.click('#hw-main [data-go="home"]'); await sp.waitForSelector('#home-list .row');
    await sp.click('#scr-home [data-hw="history"]'); await sp.waitForSelector('[data-prday]');
    check(/Practice/.test(await sp.textContent('#hw-main')) && (await sp.$$('[data-prday]')).length === 1, 'My history: a Practice section (today → Summary)');
    await shot(sp, 'T20_02_history_practice');
    await sp.click(`[data-hwres="${sid}"]`); await sp.waitForSelector('#hw-main .qcells');
    const rt = await sp.textContent('#hw-main');
    check(/Report HW/.test(rt) && /First Try/.test(rt) && (await sp.$$('#hw-main .legend')).length === 1, 'assignment result: the same report, one legend');
    const cellsH = await sp.$$eval('#hw-main .qcell', cs => cs.map(c => ({ b: (c.querySelector('.trybadge') || {}).textContent || '', p: [...c.querySelectorAll('.pbadge')].map(x => x.textContent).join(''), t: c.querySelector('.qtime').textContent })));
    check(cellsH[1].b === '3' && cellsH[2].b === '2' && cellsH[0].b === '' && cellsH[0].p === 'R' && cellsH[2].p === 'S', 'cells: Q2 fixed on try 3 → "3", Q3 on try 2 → "2", next to R (Q1, 3 s) / S (Q3, 8m 20s)');
    check(/Rushed and wrong ×1 \(Q2\)/.test(rt) && /Slow and wrong ×1 \(Q3\)/.test(rt) && /Could be a lucky guess ×1 \(Q1\)/.test(rt), 'Types of mistakes: rushed and wrong, slow and wrong, lucky guess');
    const nTips = (await sp.$$('#hw-main .tip')).length;
    check(nTips >= 2 && nTips <= 4, 'What to practise first: ' + nTips + ' tips');
    const tipBtn = await sp.$('#hw-main [data-tip]');
    const tipId = await tipBtn.getAttribute('data-tip');
    check(await sp.$eval('#tipl-' + tipId, l => l.classList.contains('hidden')), 'the practice line is hidden until the sub-skill is clicked');
    await tipBtn.click();
    const line = await sp.textContent('#tipl-' + tipId);
    check(/^Practise: .+ in Math Gym/.test(line.trim()) && !!(await sp.$('#tipl-' + tipId + ' details.khan')), 'click → "Practise: <sub-skill> in Math Gym" + Learn on Khan');
    await shot(sp, 'T20_03_hw_result_report');
    const sub = await sp.$eval('#tipl-' + tipId + ' [data-practise]', b => b.getAttribute('data-practise'));
    await sp.click('#tipl-' + tipId + ' [data-practise]'); await sp.waitForSelector('#scr-q.on #q-check');
    check(await sp.evaluate(s => S.scope.subskill === s, sub), 'Practise → opens Practice for that sub-skill');

    console.log('teacher views');
    gas.call('tsStart', [TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '']);
    const sess = gas.table('Teacher_Sessions').slice(-1)[0].session_id, tq = gas.call('nextQuestion', ['FX-T01', { teacher: sess }]), tch = tq.q.choices.map(c => c.label);
    const tw = tch.filter(l => l !== KEY[tq.q.qid]);
    gas.call('submitTry', ['FX-T01', tq.attempt_id, tw[0], { sec: 20 }, false]);
    if (tw[1]) gas.call('submitTry', ['FX-T01', tq.attempt_id, tw[1], { sec: 20 }, false]);
    gas.call('submitTry', ['FX-T01', tq.attempt_id, KEY[tq.q.qid], { sec: 20 }, true]);
    const nTry = tw[1] ? 3 : 2;
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector('[data-wlive="FX-T01"]'); await tp.click('[data-wlive="FX-T01"]'); await tp.waitForSelector('#scr-tq.on #tq-state');
    check((await tp.textContent('#tq-state .trybadge')) === String(nTry), 'Live: "Right on try ' + nTry + '" + the orange badge');
    await shot(tp, 'T20_04_live_badge');
    await tp.click('#scr-tq [data-go="teacher"], #tq-back').catch(() => tp.evaluate(() => openTeacher(true)));
    await tp.evaluate(() => { T.tab = 'grid'; openTeacher(true); }); await tp.waitForSelector('[data-cell]');
    await tp.click('[data-cell="FX-T03|TRIG.RT.LABEL"]'); await tp.waitForSelector('#t-panel table');
    check((await tp.$$eval('#t-panel .trybadge', b => b.map(x => x.textContent))).includes('2'), 'Status grid details: the practice answer right on try 2 shows "2"');
    await shot(tp, 'T20_05_grid_badge');
    await tp.evaluate(a => { TB.target = ''; TB.scope = 'a:' + a; T.tab = 'go'; openTeacher(true); }, aid); await tp.waitForSelector('[data-gorow]');
    const gi = await tp.evaluate(() => TB.go.rows.findIndex(r => r.qid === 'FX-001'));
    await tp.click(`[data-gorow="${gi}"]`); await tp.waitForSelector('.gostud');
    check((await tp.textContent('.gostud .trybadge')) === '3', 'Go over: the student\'s answer right on try 3 shows "3"');
    await shot(tp, 'T20_06_goover_badge');
    check(E.errors.length === 0, 'no page errors (' + E.errors.join(' | ') + ')');
  } catch (e) { console.log('  ✗ FAIL: exception ' + e.stack); check(false, 'no exception'); }
  await E.close();
  process.exit(summary() ? 1 : 0);
})();
