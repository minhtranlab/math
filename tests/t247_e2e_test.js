// #247 in the browser. (6) Practice with teacher, every save slowed to 3 s: the teacher puts a question of a sub-skill the student
// never met as Up next 1; Next during the save shows it at once (peek, pending) WITH the first-meeting card "See an example first?"
// (#217); Skip → the question; its attempt comes; Check works. (7) a right "6/10" on a fraction key shows "✓ Correct — simplify to
// 3/5". Shots T247_01 (card on the instant question), T247_02 (fraction note).
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; }, call = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const keyOf = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const STU = 'FX-T01';
    call('tsStart', TEACHER, STU, ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE'], 'M', 'TRIG.RT.LABEL', '', 'steady', '', 0);
    const sid = X().dataRows_('Teacher_Sessions').filter(x => x.student_code === STU && x.status === 'open').slice(-1)[0].session_id;
    const sp = (await E.newPage('ipad', { qx: true })).page; await login(sp, E.url, STU); await sp.waitForSelector('#scr-home.on', { timeout: 15000 });
    await sp.evaluate(s => { S.scope = { teacher: s }; openQuestion(); }, sid); await sp.waitForFunction(() => S.cur && S.spec, null, { timeout: 15000 });
    if (await sp.$('#qx [data-qxclose]')) await sp.click('#qx [data-qxclose]');
    const q1 = await sp.evaluate(() => S.cur.q.qid);
    const ang = ['M', 'E', 'H'].flatMap(l => call('tsCandidates', TEACHER, STU, 'TRIG.RT.ANGLE', l).items || []).map(x => x.qid)[0];
    call('tsAssignNext', TEACHER, STU, ang);
    await sp.waitForFunction(q => S.pre && S.pre.r && S.pre.r.q && S.pre.r.q.qid === q, ang, { timeout: 15000 });
    check(await sp.evaluate(() => S.pre.r.first_meet === true), 'the peek of ' + ang + ' (TRIG.RT.ANGLE, never met) carries first_meet');
    E.st.fnLatency = { submitTry: 3000 };
    await sp.click('#q-card .ch[data-l="' + keyOf(q1) + '"]'); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    const t0 = Date.now(); await sp.click('#q-next'); await sp.waitForSelector('#qx [data-qxsee]', { timeout: 15000 });
    const dt = Date.now() - t0;
    check(dt < 900 && await sp.evaluate(q => S.cur.q.qid === q && !!S.cur.pending, ang), 'Next during the save → ' + ang + ' at once (' + dt + ' ms), pending');
    check(/New kind of question/.test(await sp.textContent('#qx')) && /See an example first\?/.test(await sp.textContent('#qx')), 'the first-meeting card is on it: "New kind of question. See an example first?"');
    await shot(sp, 'T247_01_first_meet_on_peek');
    await sp.click('#qx [data-qxclose]');
    await sp.waitForFunction(() => S.cur && S.cur.attempt_id && !S.cur.pending, null, { timeout: 15000 });
    const aid = await sp.evaluate(() => S.cur.attempt_id);
    check(await sp.evaluate(a => sessionStorage.getItem('msb_exfm_' + a) === '1', aid), 'its attempt came (' + aid + '); the card is marked seen for it (not shown twice)');
    E.st.fnLatency = {};
    if (await sp.$('#q-num')) await sp.fill('#q-num', keyOf(ang)); else await sp.click('#q-card .ch[data-l="' + keyOf(ang) + '"]'); await sp.click('#q-check'); await sp.waitForSelector('.fb.ok', { timeout: 15000 });
    check(true, 'Check works on it → right');
    console.log('7. fraction note on the page');
    const msg = await sp.evaluate(() => {
      const keep = S.spec; S.spec = { t: 'num', y: 'exact', k: ['\\frac{3}{5}'], x: { latex: '\\frac{3}{5}', form: 'fraction', vars: [] } };
      const g = msbGradeX_(S.spec, '6/10'); const box = document.createElement('div'); document.querySelector('#q-fb').innerHTML = '';
      feedback(g.ok, true, '6/10', null); const t = document.querySelector('#q-fb').textContent; S.spec = keep; return t; });
    check(/✓ Correct — simplify to 3\/5/.test(msg.replace(/\s+/g, ' ')), 'the page: "' + msg.trim().replace(/\s+/g, ' ') + '"');
    await shot(sp, 'T247_02_fraction_simplify_note');
    check(!E.errors.length, 'no page errors ' + E.errors.join(' | '));
  } catch (e) { console.log('ERROR', e); check(false, 'exception: ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
