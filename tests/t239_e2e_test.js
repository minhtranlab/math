// #239 in the browser, every save slowed to 3 s (like the live link): Practice with teacher — Next pressed right after the
// feedback (the save still on its way) shows the peeked question at once (< 0.6 s), Check waits for its key and grades it, it is
// the question the server then holds (same qid, never swapped); the teacher's change after the peek comes after it. Present
// gets End (tap twice) → "Ending — student is finishing the last question"; Control (another page) shows Closing; the student
// finishes only that question → the report. Control shows "Next took … s". Shots T239_01 (Present ending), T239_02 (Control).
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; }, call = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const keyOf = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const TS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.RATIO_PYTH'], STU = 'FX-T01';
    const tp = (await E.newPage('ipad')).page; await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard3');
    call('tsStart', TEACHER, STU, TS, 'E', '', '', 'steady', '', 0);
    const sid = X().dataRows_('Teacher_Sessions').filter(x => x.student_code === STU && x.status === 'open').slice(-1)[0].session_id;
    const sp = (await E.newPage('phone')).page; await login(sp, E.url, STU); await sp.waitForSelector('#scr-home.on', { timeout: 15000 });
    await sp.evaluate(s => { S.scope = { teacher: s }; openQuestion(); }, sid); await sp.waitForFunction(() => S.cur && S.spec, null, { timeout: 15000 });
    const ans = async () => { const q = await sp.evaluate(() => ({ qid: S.cur.q.qid, t: S.cur.q.type })), k = keyOf(q.qid); if (q.t === 'mcq') await sp.click('#q-card .ch[data-l="' + k + '"]'); else await sp.fill('#q-num', k); };

    console.log('1. Next while the save is still on its way → the peeked question at once');
    await sp.waitForFunction(() => S.pre && S.pre.r && S.cur && S.pre.from === S.cur.attempt_id, null, { timeout: 15000 });
    const peekQ = await sp.evaluate(() => S.pre.r.q.qid), a0 = await sp.evaluate(() => S.cur.attempt_id);
    E.st.fnLatency = { submitTry: 3000 };
    await ans(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    check(await sp.evaluate(a => S.pendSave === a && !(S.next && S.next.from === a), a0), 'feedback shown, the save still on its way');
    let t1 = Date.now(); await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.q && S.cur !== null && document.querySelector('#q-card .stem') && S.cur.attempt_id !== a, a0, { timeout: 15000 });
    const dt = Date.now() - t1;
    check(dt < 600 && await sp.evaluate(q => S.cur.q.qid === q && S.cur.pending, peekQ), 'Next → ' + peekQ + ' on screen in ' + dt + ' ms (Check waits for its key)');
    await ans(); await sp.click('#q-check');
    check(/Checking/.test(await sp.textContent('#q-check')), 'Check pressed before the key came: "Checking …"');
    await sp.waitForSelector('#q-next', { timeout: 15000 });
    const shownAid = await sp.evaluate(() => S.cur.attempt_id);
    gas().fresh(); const held = X().dataRows_('Attempts').find(a => a.attempt_id === shownAid);
    check(held && held.qid === peekQ && await sp.evaluate(q => S.cur.q.qid === q, peekQ), 'the server held the same ' + peekQ + ' (attempt ' + shownAid + '), graded after its key came');
    check(await sp.evaluate(() => (S.peekSwaps || 0) === 0), 'no swap');

    console.log('2. the teacher changes Up next after the peek → the shown peek stays, the pick comes after it');
    await sp.waitForSelector('#q-next'); await sp.evaluate(() => Promise.resolve(S.saving));
    await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id !== a && S.spec, shownAid, { timeout: 15000 });
    await sp.waitForFunction(() => S.pre && S.pre.r && S.cur && S.pre.from === S.cur.attempt_id, null, { timeout: 15000 });
    const pk2 = await sp.evaluate(() => S.pre.r.q.qid), cur2 = await sp.evaluate(() => S.cur.q.qid);
    const pick = TS.flatMap(u => call('tsCandidates', TEACHER, STU, u, '').items.map(x => x.qid)).filter(q => q !== pk2 && q !== cur2)[0];
    call('tsAssignNext', TEACHER, STU, pick);
    const a2 = await sp.evaluate(() => S.cur.attempt_id);
    await ans(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    t1 = Date.now(); await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id !== a && document.querySelector('#q-card .stem'), a2, { timeout: 15000 });
    check(Date.now() - t1 < 600 && await sp.evaluate(q => S.cur.q.qid === q, pk2), 'Next → the peeked ' + pk2 + ' at once (the teacher\'s ' + pick + ' was set after the peek)');
    await sp.evaluate(() => Promise.resolve(S.saving)); await sleep(1500);
    const seen = []; for (let i = 0; i < 20; i++) { seen.push(await sp.evaluate(() => S.cur.q.qid)); await sleep(100); }
    const lv = call('tsLive', TEACHER, STU);
    check(seen.every(q => q === pk2) && lv.current.qid === pk2 && lv.upnext[0].qid === pick, 'it never changes; Control: Now ' + pk2 + ', Up next 1 = ' + pick);
    E.st.fnLatency = {};

    console.log('3. Control shows how long the last Next took');
    await tp.evaluate(c => openControl(c), STU); await tp.waitForSelector('#tc-state .cname, #tc-state .nxperf', { timeout: 15000 });
    await sp.evaluate(() => API.perfNote(S.code, { fn: 'next', ms: 7800, path: 'server', scope: 'teacher', session: S.scope.teacher }));
    await tp.click('#tc-refresh'); await tp.waitForFunction(() => /Next took 7\.8 s \(cold pick\)/.test(document.querySelector('#tc-state').textContent), null, { timeout: 15000 });
    check(true, 'Control: "Next took 7.8 s (cold pick)"');
    await shot(tp, 'T239_02_control_next_took');

    console.log('4. Present: End (tap twice) → Ending; Control follows; the student finishes only this question');
    const pp = (await E.newPage('ipad')).page; await login(pp, E.url, TEACHER); await pp.waitForSelector('.tcard3');
    await pp.evaluate(c => openPresent(c), STU); await pp.waitForSelector('#tp-card .stem', { timeout: 15000 });
    check(await pp.isVisible('#tp-end') && (await pp.textContent('#tp-end')).trim() === 'End', 'Present has End');
    await pp.click('#tp-end');
    check((await pp.textContent('#tp-end')) === 'Tap again to end', 'first tap: "Tap again to end"');
    await pp.click('#tp-end'); await pp.waitForSelector('#tp-ending:not(.hidden)', { timeout: 15000 });
    check(/Ending — student is finishing the last question/.test(await pp.textContent('#tp-ending')) && await pp.isDisabled('#tp-end'), 'Present: "Ending — student is finishing the last question"');
    await shot(pp, 'T239_01_present_ending');
    await tp.waitForFunction(() => /Closing/.test(document.querySelector('#tc-state').textContent) || /Closing/.test(document.querySelector('#tc-close').textContent), null, { timeout: 12000 });
    check(true, 'Control (another page) shows Closing by itself');
    gas().fresh(); const plan = X().dataRows_('Teacher_Sessions').find(x => x.session_id === sid);
    check(plan.status === 'closing' && !plan.plan && !plan.next_qid, 'Up next emptied (status closing)');
    const a3 = await sp.evaluate(() => S.cur.attempt_id);
    await ans(); await sp.click('#q-check'); await sp.waitForSelector('#q-next, #q-res', { timeout: 15000 });
    if (await sp.$('#q-next')) await sp.click('#q-next');
    await sp.waitForFunction(a => !(S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && S.cur.q), a3, { timeout: 3000 }).catch(() => {});
    await sleep(1500);
    gas().fresh(); const after = X().dataRows_('Attempts').filter(x => x.session_id === sid && x.status === 'open' && !/^pre:/.test(x.device));
    check(!after.length && X().dataRows_('Teacher_Sessions').find(x => x.session_id === sid).status === 'closed', 'the student finished only that question → closed, no new question');
    await pp.waitForFunction(() => /closed/.test(document.querySelector('#tp-sub').textContent), null, { timeout: 15000 });
    check(await pp.isHidden('#tp-ending') && await pp.isHidden('#tp-end'), 'Present: the report, End and the line gone');
    check(!E.errors.length, 'no page errors ' + E.errors.join(' | '));
  } catch (e) { console.log('ERROR', e); check(false, 'exception: ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
