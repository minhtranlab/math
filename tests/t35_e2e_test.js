// #35 in the browser: Practice — the next question comes with the save, so Next makes NO server call (even pressed
// before "Saved ✓" on a slow link) and shows no "This question has changed" box. Made-up FX1.
const { setup, sleep, login, check, summary, shot } = require('./h');
(async () => {
  const E = await setup();
  try {
    const sp = (await E.newPage('phone')).page, nQ = () => E.st.rpcLog.filter(r => r.fn === 'nextQuestion').length;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    await sp.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await sp.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'));
    for (let i = 0; i < 3; i++) {
      E.st.latency = i === 1 ? 1500 : 0;
      const q0 = await sp.evaluate(() => S.cur.q.qid), n0 = nQ();
      await sp.evaluate(() => { if (S.cur.q.type === 'mcq') document.querySelector(`.ch[data-l="${S.spec.k[0]}"]`).click(); else document.querySelector('#q-num').value = S.spec.k[0]; });
      await sp.click('#q-check'); await sp.waitForSelector('#q-next');
      if (i !== 1) await sp.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
      await sp.click('#q-next'); await sp.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), q0, { timeout: 20000 });
      check(nQ() === n0 && await sp.$eval('#msgbox', b => b.classList.contains('hidden')), `Next ${i + 1}${i === 1 ? ' (pressed before Saved, slow link)' : ''}: new question with no nextQuestion call, no box`);
    }
    E.st.latency = 0;
    const shown = await sp.evaluate(() => S.cur.attempt_id);
    await sp.click('#scr-q [data-go="home"]').catch(async () => { await sp.evaluate(() => show('scr-home')); });
    await sp.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await sp.waitForFunction(() => S.cur && document.querySelector('#q-check'));
    const a = E.st.gas.table('Attempts').find(x => x.attempt_id === shown);
    check(a.status === 'open' && await sp.evaluate(id => S.cur.attempt_id === id, shown), '#229 Home → Practise again: the handed-out question that was never answered comes back (the same; never replaced unless the path changed)');
    check(E.errors.length === 0, 'no page errors');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
