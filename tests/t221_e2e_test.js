// #221 + #226c browser (made-up FX1; every nextQuestion slowed by 2.5 s like the real link): Practice with teacher — Next
// shows the question that came with the save at once (the server is told behind); if the teacher changes Up next 1 while the
// student reads the feedback, the page learns it (tsHeldCheck every 3 s) and Next shows the teacher's question; nothing on
// screen is ever replaced, no box. Shot T221_01.
const { setup, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const att = aid => gas().table('Attempts').find(r => String(r.attempt_id) === String(aid));
    const SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'];
    srv('tsStart', TEACHER, 'FX-T03', SUBS, 'E', '', '', 'steady', '', 0);
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
    await sp.waitForFunction(() => S.cur && S.cur.attempt_id && !S.cur.pending && document.querySelector('#q-stem'));
    const answerRight = () => sp.evaluate(() => { const k = S.spec.k[0];
      if (S.cur.q.type === 'mcq') document.querySelector('.ch[data-l="' + k + '"]').click();
      else if (S.cur.q.type === 'proof') proofSetVals(document.getElementById('q-card'), k.split('|')); else numBoxSet(document.getElementById('q-num'), k);
      return S.cur.attempt_id; });
    E.st.fnLatency = { nextQuestion: 2500 };

    console.log('1. #226c Next after a saved answer: the question that came with the save at once; the server opens it behind');
    let a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await sp.waitForFunction(a => S.next && S.next.from === a, a0, { timeout: 15000 });
    const held = await sp.evaluate(() => S.next.attempt_id);
    const seen = [];
    const t = await sp.evaluate(() => new Promise(res => { const t0 = performance.now(), a = S.cur.attempt_id; document.querySelector('#q-next').click();
      const iv = setInterval(() => { const b = document.querySelector('#q-check'); if (S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending && b && !b.disabled) { clearInterval(iv); res(Math.round(performance.now() - t0)); } }, 10); }));
    check(t < 400, 'Next → the question at once (nextQuestion slowed to 2.5 s here): ' + t + ' ms');
    check(await sp.evaluate(() => S.cur.attempt_id) === held, 'it is the question that came with the save');
    await sp.waitForFunction(() => true); await new Promise(r => setTimeout(r, 3000)); check(!/^pre:/.test(String(att(held).device)), 'opened on the server (confirmed behind)');
    check(!(await sp.evaluate(() => !document.querySelector('#msgbox').classList.contains('hidden'))), 'no box');

    console.log('2. the teacher changes Up next 1 while the student reads the feedback → the page learns it (every 3 s) → Next shows the teacher\'s question');
    a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await sp.waitForFunction(a => S.next && S.next.from === a, a0, { timeout: 15000 });
    const held2 = await sp.evaluate(() => ({ aid: S.next.attempt_id, qid: S.next.q.qid }));
    gas().fresh(); const used = gas().table('Attempts').filter(r => r.student_code === 'FX-T03').map(r => r.qid);
    const X = gas().ctx.livePool_().filter(r => SUBS.includes(r.subskill) && !used.includes(r.qid) && r.qid !== held2.qid && !r.group_id).map(r => r.qid)[0];
    srv('tsAssignNext', TEACHER, 'FX-T03', X);
    await sp.waitForFunction(x => S.next && S.next.q && S.next.q.qid === x, X, { timeout: 15000 });
    await sp.click('#q-next');
    for (let i = 0; i < 40; i++) { seen.push(await sp.evaluate(() => S.cur && S.cur.q ? S.cur.q.qid : '…')); await new Promise(r => setTimeout(r, 100)); }
    const shown = [...new Set(seen.filter(x => x !== '…'))];
    check(shown.length === 1 && shown[0] === X && !seen.includes(held2.qid), 'Next → the teacher\'s ' + X + ' only (the one that came with the save is never shown): ' + seen.filter((x, i) => x !== seen[i - 1]).join(' → '));
    const box = await sp.evaluate(() => !document.querySelector('#msgbox').classList.contains('hidden'));
    check(!box, 'no box (nothing on screen was replaced)');
    check(att(held2.aid).status === 'skipped', 'the replaced one is skipped on the server');
    await shot(sp, 'T221_01_teacher_chose_phone');
    a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    check(await sp.evaluate(() => /✓|Right|Correct/.test(document.querySelector('#q-fb').textContent)), 'the teacher\'s question can be answered (right)');
    console.log('3. once shown it stays');
    await sp.waitForFunction(a => S.next && S.next.from === a, a0, { timeout: 15000 });
    await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a, a0, { timeout: 15000 });
    const a3 = await sp.evaluate(() => S.cur.attempt_id); await new Promise(r => setTimeout(r, 4500));
    check(await sp.evaluate(a => S.cur && S.cur.attempt_id === a, a3), 'the same question 4.5 s later');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
