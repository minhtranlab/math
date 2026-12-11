// #221 browser (made-up FX1; every nextQuestion slowed by 2.5 s like the real link): Practice with teacher — after a saved
// answer, Next gives a question the student can Check at once (it came with the save); the server is told in the
// background. The teacher changes Up next 1 during the feedback → the screen switches to the teacher's question with
// "Your teacher chose a different question". Shot T221_01.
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

    console.log('1. Next after a saved answer: a question the student can Check at once');
    let a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await sp.waitForFunction(a => S.next && S.next.from === a, a0, { timeout: 15000 });
    const held = await sp.evaluate(() => S.next.attempt_id);
    const t = await sp.evaluate(() => new Promise(res => { const t0 = performance.now(), a = S.cur.attempt_id; document.querySelector('#q-next').click();
      const iv = setInterval(() => { const b = document.querySelector('#q-check'); if (S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending && b && !b.disabled) { clearInterval(iv); res(Math.round(performance.now() - t0)); } }, 10); }));
    check(t < 1000, 'Next → a question with Check ready in ' + t + ' ms (nextQuestion itself is slowed to 2.5 s here)');
    check(await sp.evaluate(() => S.cur.attempt_id) === held, 'it is the question that came with the save');
    await new Promise(r => setTimeout(r, 3500));
    check(!/^pre:/.test(String(att(held).device)), 'the server was told in the background: opened (no longer held)');
    check(!(await sp.evaluate(() => !document.querySelector('#msgbox').classList.contains('hidden'))), 'no box');

    console.log('2. the teacher changes Up next 1 while the student reads the feedback');
    a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await sp.waitForFunction(a => S.next && S.next.from === a, a0, { timeout: 15000 });
    const held2 = await sp.evaluate(() => ({ aid: S.next.attempt_id, qid: S.next.q.qid }));
    gas().fresh(); const used = gas().table('Attempts').filter(r => r.student_code === 'FX-T03').map(r => r.qid);
    const X = gas().ctx.livePool_().filter(r => SUBS.includes(r.subskill) && !used.includes(r.qid) && r.qid !== held2.qid && !r.group_id).map(r => r.qid)[0];
    srv('tsAssignNext', TEACHER, 'FX-T03', X);
    await sp.click('#q-next');
    check(await sp.evaluate(() => S.cur.attempt_id) === held2.aid, 'Next shows the question that came with the save first');
    await sp.waitForFunction(x => S.cur && S.cur.q && S.cur.q.qid === x && !S.cur.pending, X, { timeout: 15000 });
    const box = await sp.evaluate(() => ({ on: !document.querySelector('#msgbox').classList.contains('hidden'), t: document.querySelector('#mb-p').textContent }));
    check(box.on && /Your teacher chose a different question/.test(box.t), 'then switches to the teacher\'s ' + X + ' with "' + box.t + '"');
    check(att(held2.aid).status === 'skipped', 'the replaced one is skipped on the server');
    await shot(sp, 'T221_01_teacher_chose_phone');
    await sp.click('#mb-ok');
    a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    check(await sp.evaluate(() => /✓|Right|Correct/.test(document.querySelector('#q-fb').textContent)), 'the teacher\'s question can be answered (right)');
    console.log('3. the student answers before the "open" call is back: the feedback stays, no box');
    await sp.waitForFunction(a => S.next && S.next.from === a, a0, { timeout: 15000 });
    await sp.click('#q-next'); a0 = await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await new Promise(r => setTimeout(r, 4500));
    const st3 = await sp.evaluate(() => ({ box: !document.querySelector('#msgbox').classList.contains('hidden'), next: !!document.querySelector('#q-next'), same: S.cur.attempt_id }));
    check(!st3.box && st3.next && st3.same === a0, 'still on its feedback with Next, no box');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
