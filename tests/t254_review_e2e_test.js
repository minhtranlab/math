// #254-3/4 (Minh 22/12) the teacher's review of a set (SAT Math Lib look): the student page → View result → tap ANY question →
// the question with every try (as typed, ✓/✗, time per try), MCQ: the student's pick + the correct choice marked, the correct
// answer, time on the question + notes (example / away / hint), ‹ › through the whole set, Go over as a button. Made-up FX1.
// Shots T254_01 (MCQ, wrong then right), T254_02 (typed answer).
const { setup, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => gas().ctx, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(X().answerSpec_(X().libQuestion_(qid)).k[0]); };
    const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
    const ST = 'FX-T03';
    const ps = srv('psStart', ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 3, 'd');
    const done = [];
    for (let i = 0; i < 3; i++) {
      const q = srv('nextQuestion', ST, { pset: ps.pset_id }); if (!q.ok) break;
      if (i === 0) { srv('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 12, false); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 9, true); }
      else if (i === 1) { srv('useHint', ST, q.attempt_id); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 30, true); }
      else srv('submitTry', ST, q.attempt_id, key(q.q.qid), 20, true);
      done.push({ qid: q.q.qid, type: q.q.type, aid: q.attempt_id });
    }
    gas().fresh(); const a0 = X().attemptRow_(ST, done[0].aid); X().dataUpdate_('Attempts', a0._row, { away_sec: 40 });
    X().dataAppend_('Examples_Log', [{ log_id: 'X1', student_code: ST, subskill: 'TRIG.RT.LABEL', ex_id: 'E1', trigger: 'first', sec: 56, steps_seen: 3, attempt_id: done[0].aid, scope: 'ps:' + ps.pset_id, session_id: '', at: new Date().toISOString() }]);
    const tp = (await E.newPage('ipad')).page; await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-main .tcard2');
    await tp.click(`.tcard2[data-profile="${ST}"]`); await tp.waitForSelector('.pfhead');
    const ix = await tp.evaluate(() => PF.d.sets.findIndex(x => x.kind === 'pset' || /set/i.test(x.kind)));
    check(ix >= 0, 'the practice set is in Recent sets (' + (await tp.evaluate(() => PF.d.sets.map(x => x.kind).join(','))) + ')');
    await tp.click('[data-pfview="' + ix + '"]'); await tp.waitForSelector('#pf-res .rgrid .rcell');
    const n = (await tp.$$('#pf-res .rcell.rvable')).length;
    check(n === 3, '3 questions in the grid, every one tappable');
    await tp.click('#pf-res .rcell.rvable'); await tp.waitForSelector('#trv:not(.hidden) .rvinfo', { timeout: 8000 });
    const t1 = (await tp.textContent('#trv')).replace(/\s+/g, ' ');
    check(/1 \/ 3/.test(t1) && await tp.$('#trv-prev[disabled]') && await tp.$('#trv-next:not([disabled])'), '‹ 1 / 3 › on the first question');
    check(/Try 1 · 12 s/.test(t1) && /Try 2 · 9 s/.test(t1) && /✗/.test(t1) && /✓/.test(t1), 'every try with ✓/✗ and its time: ' + (t1.match(/answers?:.*?(?=Time on)/) || [''])[0].slice(0, 120));
    check(/Correct answer:/.test(t1) && /Time on question:/.test(t1) && /example 56 s/.test(t1) && /away 40 s/.test(t1), 'correct answer + time on question + notes (example 56 s, away 40 s)');
    if (done[0].type === 'mcq') check(await tp.$('#trv .ch.rvno') && await tp.$('#trv .ch.right') && /picked \(try 1\)/.test(t1) && /correct/.test(t1), 'MCQ: the wrong pick (try 1) in red, the right pick + "correct" in green');
    check(!!(await tp.$('#trv [data-trvgo]')), 'a wrong-first question: "Go over (pen, mistake type)" button');
    await shot(tp, 'T254_01_teacher_review_mcq');
    await tp.click('#trv-next'); await tp.waitForFunction(() => /2 \/ 3/.test(document.querySelector('#trv').textContent) && document.querySelector('#trv .rvinfo'), null, { timeout: 8000 });
    const t2 = (await tp.textContent('#trv')).replace(/\s+/g, ' ');
    check(/hint used/.test(t2) && /Hint used:/.test(t2) && /Right on the first try/.test(t2), '› question 2: right first try, "hint used" + the hint');
    await shot(tp, 'T254_02_teacher_review_hint');
    await tp.keyboard.press('ArrowRight'); await tp.waitForFunction(() => /3 \/ 3/.test(document.querySelector('#trv').textContent) && document.querySelector('#trv .rvinfo'), null, { timeout: 8000 });
    check(await tp.$('#trv-next[disabled]') && !(await tp.$('#trv [data-trvgo]')), '→ key: question 3 (last: › off; right: no Go over)');
    await tp.click('#trv-prev'); await tp.click('#trv-prev'); await tp.waitForFunction(() => /1 \/ 3/.test(document.querySelector('#trv').textContent) && document.querySelector('#trv [data-trvgo]'), null, { timeout: 8000 });
    await tp.click('#trv [data-trvgo]'); await tp.waitForSelector('#scr-go.on', { timeout: 15000 });
    check(true, 'Go over → the go-over screen (pen, mistake type)');
    // the student's own review is unchanged: no teacher notes, no key for a homework
    const sp = (await E.newPage('phone')).page; await login(sp, E.url, ST); await sp.waitForSelector('#scr-home.on', { timeout: 15000 });
    const r = await sp.evaluate(a => API.reviewQuestion(S.code, { attempt_id: a }), done[0].aid);
    check(!r.q.rv && r.q.tries.every(t => t.sec === undefined), 'the student\'s review: no teacher time / notes');
    check(!E.errors.length, 'no page errors ' + E.errors.join(' | '));
  } catch (e) { console.log('ERROR', e); check(false, 'exception: ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
