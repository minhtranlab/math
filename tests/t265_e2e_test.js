// #265 in the browser (phone, made-up FX1): own practice (a sub-skill, the path) with a SLOW server (each call 1.5 s):
// the student taps Next right after Check → the prepared question of its outcome shows at once (Check on, its attempt id),
// the save makes the server keep it (never swapped), page = server on every try, right / wrong / right on try 2 / a hint.
// Two tabs: a second tab opens the same practice → one place answers, one open question. Shots T265_*.
const { setup, login, check, summary, shot } = require('./h');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const p = (await E.newPage('phone')).page;
    await login(p, E.url, 'FX-T03'); await p.waitForSelector('#scr-home.on');
    const answer = async (right) => {   // (right may turn true below)
      const k = await p.evaluate(() => S.spec && S.spec.k[0]), mcq = await p.$('#q-card .ch');
      if (mcq) { await p.waitForFunction(() => document.querySelector('#q-card .ch:not([disabled])'), null, { timeout: 8000 }).catch(() => {});
                 const free = await p.evaluate(kk => [...document.querySelectorAll('#q-card .ch:not([disabled])')].map(b => b.getAttribute('data-l')).filter(l => l !== kk), k);
                 if (!right && !free.length) right = true;                            // a 2-choice question: no second wrong choice left
                 await p.click('#q-card .ch[data-l="' + (right ? k : free[0]) + '"]'); }
      else await p.evaluate(v => document.getElementById('q-num')._mf.latex(v), right ? k : '9.99');
      await p.click('#q-check');
    };
    const ready = () => p.waitForFunction(() => S.cur && S.cur.attempt_id && !S.cur.pending && S.br && S.br.from === S.cur.attempt_id && S.br.list.length, null, { timeout: 20000 });
    const ms = [], rows = [];
    async function one(label, plan) {
      await ready();
      const q1 = await p.evaluate(() => S.cur.q.qid), aid1 = await p.evaluate(() => S.cur.attempt_id);
      if (plan === 'hint' && await p.$('#q-hint')) { await p.click('#q-hint'); await p.waitForTimeout(300); await ready(); }
      if (plan === 'wrong2' || plan === 'r2') { await answer(false); await p.waitForSelector('#q-fb .fb.no'); await p.waitForTimeout(150); }
      if (plan === 'wrong2') { await answer(false); } else await answer(true);
      await p.waitForSelector('#q-next', { timeout: 15000 });
      const t0 = Date.now(); await p.click('#q-next');                     // right after Check: the save (1.5 s) is still on its way
      await p.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && document.querySelector('#q-card .stem'), aid1, { timeout: 20000 });
      const dt = Date.now() - t0, st = await p.evaluate(() => ({ qid: S.cur.q.qid, aid: S.cur.attempt_id, pending: !!S.cur.pending, chk: !document.getElementById('q-check').disabled }));
      ms.push(dt); rows.push(st);
      check(dt < 1000 && !st.pending && st.chk, label + ': Next → the prepared question at once (' + dt + ' ms; the save takes 1.5 s), Check on');
      await p.waitForFunction(() => !S.pendSave, null, { timeout: 20000 }); await p.waitForTimeout(300);
      const kept = await p.evaluate(a => S.cur.attempt_id === a, st.aid), row = gas().table('Attempts').find(r => r.attempt_id === st.aid);
      check(kept && row && row.qid === st.qid && row.status === 'open', label + ': the save made the server keep it (same attempt id, same question) — never swapped');
    }
    E.st.latency = 1500;
    await p.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); });
    await one('1 right', 'right'); await one('2 wrong twice', 'wrong2'); await one('3 right on try 2', 'r2'); await one('4 right with a hint', 'hint'); await one('5 right', 'right');
    await shot(p, 'T265_01_solo_next_at_once');
    console.log('the path (Practice from Home)');
    await p.evaluate(() => { S.scope = {}; openQuestion(null); });
    await one('P1 right', 'right'); await one('P2 wrong twice', 'wrong2');
    const srt = ms.slice().sort((a, b) => a - b);
    check(srt[Math.floor((srt.length - 1) / 2)] <= 1000, 'Next p50 ' + srt[Math.floor((srt.length - 1) / 2)] + ' ms, max ' + srt[srt.length - 1] + ' ms (slow server)');
    check(await p.evaluate(() => (S.brSwaps || 0) === 0), 'no swap on the page (S.brSwaps 0)');
    const mm = gas().table('Tries').filter(t => t.student_code === 'FX-T03' && t.client_said !== '' && String(t.client_said) !== String(t.correct));
    check(!mm.length, 'page = server on every try (' + mm.length + ' mismatches)');
    const notes = gas().table('Attempts').filter(a => a.student_code === 'FX-T03' && /br≠server/.test(String(a.note || '')));
    check(!notes.length, 'no branch disagreement logged (' + notes.length + ')');
    E.st.latency = 0;
    console.log('two tabs');
    const p2 = (await E.newPage('phone')).page;
    await login(p2, E.url, 'FX-T03'); await p2.waitForSelector('#scr-home.on');
    await p2.evaluate(() => { S.scope = {}; openQuestion(null, null); }); await p2.waitForFunction(() => S.cur && S.cur.attempt_id && !S.cur.pending, null, { timeout: 15000 });
    await p.waitForTimeout(1500);
    const op = gas().table('Attempts').filter(a => a.student_code === 'FX-T03' && a.status === 'open' && a.scope === 'path');
    const t2 = await p2.evaluate(() => S.cur.attempt_id);
    check(op.length === 1 && op[0].attempt_id === t2, 'the 2nd tab gets the ONE open question of the path (' + op.length + ' open)');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
