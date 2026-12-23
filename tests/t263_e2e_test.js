// #263 in the browser: (1) #253 review 6 — a late reply of an EARLIER open never paints over the newer screen: open a sub-skill
// (the server is slow this time), press Home → Home stays; open sub-skill A (slow) then B at once → B's question stays on screen.
// (2) the save with its next question (picked after the lock) still gives Next at once, page = server on every try.
const { setup, login, check, summary } = require('./h');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const p = (await E.newPage('phone')).page;
    await login(p, E.url, 'FX-T01'); await p.waitForSelector('#scr-home.on');
    const slowOnce = ms => p.evaluate(ms => { const f = API.nextQuestion; let first = true; API.nextQuestion = function () { const r = f.apply(API, arguments); if (!first) return r; first = false; return r.then(x => new Promise(z => setTimeout(() => z(x), ms))); }; window._restoreNQ = () => { API.nextQuestion = f; }; }, ms);
    console.log('1. a slow open, then Home: the late reply is ignored');
    await slowOnce(2500);
    await p.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); });
    await p.waitForTimeout(200); await p.evaluate(() => goHome ? goHome() : show('scr-home')).catch(() => p.evaluate(() => show('scr-home')));
    await p.waitForTimeout(3500);
    const s1 = await p.evaluate(() => ({ home: !!document.querySelector('#scr-home.on'), q: !!document.querySelector('#scr-q.on'), cur: !!S.cur }));
    check(s1.home && !s1.q && !s1.cur, 'Home stays on screen; no question painted over it (' + JSON.stringify(s1) + ')');
    await p.evaluate(() => window._restoreNQ());
    console.log('2. open A (slow) then B at once: B stays');
    await slowOnce(2500);
    await p.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); });
    await p.waitForTimeout(150);
    await p.evaluate(() => { S.scope = { subskill: 'TRIG.RT.ANGLE' }; openQuestion(null); });
    await p.waitForTimeout(4000);
    const s2 = await p.evaluate(() => ({ scope: S.cur && S.cur.scope, sub: S.cur && S.cur.sub_id, scopeNow: JSON.stringify(S.scope) }));
    check(s2.sub === 'TRIG.RT.ANGLE' && /TRIG\.RT\.ANGLE/.test(s2.scopeNow), 'the newer open (B) is on screen and is the scope (' + JSON.stringify(s2) + ')');
    await p.evaluate(() => window._restoreNQ());
    console.log('3. saves with their next question: Next at once, page = server');
    await p.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await p.waitForSelector('#q-check:not([disabled])');
    const msN = [];
    for (let i = 0; i < 3; i++) {
      const qid = await p.evaluate(() => S.cur.q.qid);
      gas().fresh(); const key = String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]);
      await p.evaluate(k => { if (S.cur.q.type === 'mcq') document.querySelector('.ch[data-l="' + k + '"]').click(); else { const i = document.getElementById('q-num'); i._mf.latex(k); } }, key);
      await p.click('#q-check'); await p.waitForSelector('#q-next', { timeout: 15000 }).catch(() => {});
      if (!(await p.$('#q-next'))) { check(false, 'no Next after a Check'); break; }
      await p.waitForFunction(() => !S.pendSave, null, { timeout: 20000 }).catch(() => {});
      const t0 = Date.now(); await p.click('#q-next'); await p.waitForFunction(q => S.cur && S.cur.q && S.cur.q.qid !== q && S.cur.attempt_id && !S.cur.pending, qid, { timeout: 20000 }); msN.push(Date.now() - t0);
    }
    check(msN.length === 3 && Math.max(...msN) < 1500, 'Next after each save: ' + msN.join(', ') + ' ms (the next question came with the save)');
    const mm = gas().table('Tries').filter(t => t.student_code === 'FX-T01' && t.client_said !== '' && String(t.client_said) !== String(t.correct));
    check(!mm.length, 'page = server on every try (' + mm.length + ' mismatches)');
    const op = gas().table('Attempts').filter(a => a.student_code === 'FX-T01' && a.status === 'open' && a.scope === 'sub:TRIG.RT.LABEL');
    check(op.length === 1, 'one open question in the scope (' + op.length + ')');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
