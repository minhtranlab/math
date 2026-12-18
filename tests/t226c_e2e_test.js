// #226c in the browser, every save slowed to 2.5 s (like the real link):
//  placement: Check (right) → Next shows the branch of the page's own outcome at once (< 0.5 s), it is the question the server
//  then records (same attempt id), it never changes; Don't know → at once; a missing branch (c) → the page waits (spinner) and
//  shows the server's; the page's band is stored. Practice with teacher: Next at once with the held question; the teacher's
//  pick before Next is shown instead; after Next the shown question stays and Control says the pick comes after it.
//  Assignments: "2 rows · 12 questions". Shots T226c_01–02. Made-up FX items only.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { goTab } = require('./h');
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
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('[data-hwastart]'); await sp.click('[data-hwastart]'); await sp.waitForSelector('#q-dk');
    const att = id => X().dataRows_('Attempts').find(a => a.attempt_id === id);
    const keyOf = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const answerRight = async () => { const q = await sp.evaluate(() => ({ qid: S.cur.q.qid, t: S.cur.q.type })), k = keyOf(q.qid); if (q.t === 'mcq') await sp.click('#q-card .ch[data-l="' + k + '"]'); else await sp.fill('#q-num', k); };
    const watch = async (ms) => { const seen = []; const t0 = Date.now(); while (Date.now() - t0 < ms) { seen.push(await sp.evaluate(() => S.cur && S.cur.q ? S.cur.q.qid + '@' + S.cur.attempt_id : '…')); await sleep(60); } return seen; };
    E.st.fnLatency = { submitTry: 2500, nextQuestion: 2500 };

    console.log('1. Check (right) → Next: the branch at once, recorded by the server as is, never changed');
    for (let k = 0; k < 2; k++) {
      await sp.waitForFunction(() => S.br && S.cur && S.br.from === S.cur.attempt_id && S.br.band, null, { timeout: 20000 });
      const before = await sp.evaluate(() => ({ aid: S.cur.attempt_id, F: S.br.b.F, N: S.br.b.N }));
      await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
      const t0 = Date.now(); await sp.click('#q-next');
      await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && S.spec, before.aid, { timeout: 15000 }); const dt = Date.now() - t0;
      const shown = await sp.evaluate(() => ({ qid: S.cur.q.qid, aid: S.cur.attempt_id }));
      check(dt < 600 && [before.F, before.N].includes(shown.qid), 'answer ' + (k + 1) + ': Next → ' + shown.qid + ' in ' + dt + ' ms (the save takes 2.5 s), the branch of the page\'s own outcome');
      const seen = await watch(3500), d = [...new Set(seen)];
      const A = att(shown.aid);
      check(d.length === 1 && A && A.qid === shown.qid && A.status === 'open', 'it stays (3.5 s) and the server recorded it with the same attempt id');
      const prev = att(before.aid);
      check(prev && ['fast', 'normal', 'slow'].includes(prev.pace) && prev.result === 'right_1', 'the page\'s band stored as the pace of the answered question: ' + prev.pace);
      if (k === 0) await shot(sp, 'T226c_01_placement_next_at_once_phone');
    }
    console.log('1b. wrong twice (two saves, each 2.5 s, one after the other) → Next: the W branch at once, it stays');
    for (let k = 0; k < 2; k++) {
      await sp.waitForFunction(() => S.br && S.cur && S.br.from === S.cur.attempt_id && S.br.band, null, { timeout: 20000 });
      const b1 = await sp.evaluate(() => ({ aid: S.cur.attempt_id, W: S.br.b.W, t: S.cur.q.type }));
      const wrong1 = async (v) => { if (b1.t === 'mcq') { const k0 = keyOf(await sp.evaluate(() => S.cur.q.qid)); await sp.click('#q-card .ch:not([data-l="' + k0 + '"]):not(.no)'); } else await sp.fill('#q-num', v); await sp.click('#q-check'); };
      await wrong1('123456'); await sleep(300); if (!(await sp.$('#q-next'))) await wrong1('654321');
      await sp.waitForSelector('#q-next'); const t0 = Date.now(); await sp.click('#q-next');
      await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && S.spec, b1.aid, { timeout: 15000 });
      const dt = Date.now() - t0, shown = await sp.evaluate(() => S.cur.q.qid);
      const seen = [...new Set(await watch(6000))];
      check(dt < 600 && shown === b1.W && seen.length === 1, 'wrong ×2 → Next → the W branch ' + shown + ' in ' + dt + ' ms; it stays while both saves come back (' + seen.join(' → ') + ')');
    }
    check(await sp.evaluate(() => (S.brSwaps || 0) === 0), 'S.brSwaps = 0');
    console.log('2. Don\'t know → at once');
    await sp.waitForFunction(() => S.br && S.cur && S.br.from === S.cur.attempt_id, null, { timeout: 20000 });
    let a0 = await sp.evaluate(() => ({ aid: S.cur.attempt_id, W: S.br.b.W }));
    let t1 = Date.now(); await sp.click('#q-dk');
    await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a, a0.aid, { timeout: 15000 });
    const dk = await sp.evaluate(() => S.cur.q.qid);
    check(Date.now() - t1 < 600 && dk === a0.W, 'Don\'t know → the W branch ' + dk + ' in ' + (Date.now() - t1) + ' ms');
    check([...new Set(await watch(3000))].length === 1, 'it stays');
    console.log('3. (c) no branch ready → the page waits for the server and shows only its question');
    await sp.waitForFunction(() => S.br && S.cur && S.br.from === S.cur.attempt_id, null, { timeout: 20000 });
    await sp.evaluate(() => { S.br = null; clearTimeout(S.brT); });
    a0 = await sp.evaluate(() => S.cur.attempt_id);
    await answerRight(); await sp.click('#q-check'); await sp.waitForSelector('#q-next'); t1 = Date.now(); await sp.click('#q-next');
    const seen3 = await watch(4000), shown3 = [...new Set(seen3.filter(x => x !== '…'))];
    check(seen3[0] === '…' && shown3.length <= 1, 'a spinner first, then one question (' + seen3.filter((x, i) => x !== seen3[i - 1]).map(x => x.split('@')[0]).join(' → ') + ')');
    check(await sp.evaluate(() => (S.brSwaps || 0) === 0), 'no question was ever replaced on screen (S.brSwaps = 0)');
    E.st.fnLatency = {};
    const notes = X().dataRows_('Attempts').filter(a => /^br≠server/.test(a.note || '')).length;
    check(notes === 0, 'disagreements logged by the server: ' + notes);

    console.log('4. Practice with teacher: Next at once; the teacher\'s pick before Next is shown; after Next the shown one stays');
    const TS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.RATIO_PYTH'];
    const tp = (await E.newPage('ipad')).page; await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard3');
    call('tsStart', TEACHER, 'FX-T01', TS, 'E', '', '', 'steady', '', 0);
    const sid = X().dataRows_('Teacher_Sessions').filter(x => x.student_code === 'FX-T01' && x.status === 'open').slice(-1)[0].session_id;
    const s2 = (await E.newPage('phone')).page; await login(s2, E.url, 'FX-T01');
    await s2.waitForSelector('[data-ts-join], #home-ts, .tsjoin', { timeout: 15000 }).catch(() => {});
    await s2.evaluate(s => { S.scope = { teacher: s }; openQuestion(); }, sid); await s2.waitForFunction(() => S.cur && S.spec, null, { timeout: 15000 });
    const ans2 = async () => { const q = await s2.evaluate(() => ({ qid: S.cur.q.qid, t: S.cur.q.type })), k = keyOf(q.qid); if (q.t === 'mcq') await s2.click('#q-card .ch[data-l="' + k + '"]'); else await s2.fill('#q-num', k); };
    await ans2(); await s2.click('#q-check'); await s2.waitForSelector('#q-next');
    let aT = await s2.evaluate(() => S.cur.attempt_id);
    await s2.waitForFunction(a => S.next && S.next.from === a, aT, { timeout: 15000 });
    E.st.fnLatency = { nextQuestion: 2500, tsHeldCheck: 300 };
    t1 = Date.now(); await s2.click('#q-next'); await s2.waitForFunction(a => S.cur && S.cur.attempt_id !== a && S.spec, aT, { timeout: 15000 });
    check(Date.now() - t1 < 600, 'Next → the question that came with the save in ' + (Date.now() - t1) + ' ms');
    // the teacher picks another Up next 1 while the student reads the feedback → shown instead
    E.st.fnLatency = {};
    await ans2(); await s2.click('#q-check'); await s2.waitForSelector('#q-next');
    aT = await s2.evaluate(() => S.cur.attempt_id); await s2.waitForFunction(a => S.next && S.next.from === a, aT, { timeout: 15000 });
    const heldQ = await s2.evaluate(() => S.next.q.qid);
    const used = X().dataRows_('Attempts').map(a => a.qid);
    const pick = X().livePool_().filter(x => TS.includes(String(x.subskill)) && !used.includes(String(x.qid)) && String(x.qid) !== heldQ && !x.group_id).map(x => String(x.qid));
    call('tsAssignNext', TEACHER, 'FX-T01', pick[0]);
    await s2.waitForFunction(q => S.next && S.next.q && S.next.q.qid === q, pick[0], { timeout: 12000 }).catch(() => {});
    await s2.click('#q-next'); await s2.waitForFunction(a => S.cur && S.cur.attempt_id !== a && S.spec, aT, { timeout: 15000 });
    check(await s2.evaluate(q => S.cur.q.qid === q, pick[0]), 'the teacher\'s pick ' + pick[0] + ' (chosen before Next) is the question shown');
    // after Next: the teacher changes Up next → the shown question stays; the pick comes after it
    await ans2(); await s2.click('#q-check'); await s2.waitForSelector('#q-next');
    aT = await s2.evaluate(() => S.cur.attempt_id); await s2.waitForFunction(a => S.next && S.next.from === a, aT, { timeout: 15000 });
    E.st.fnLatency = { nextQuestion: 1500 };
    await s2.click('#q-next'); await s2.waitForFunction(a => S.cur && S.cur.attempt_id !== a, aT, { timeout: 15000 });
    const shownT = await s2.evaluate(() => ({ qid: S.cur.q.qid, aid: S.cur.attempt_id }));
    call('tsAssignNext', TEACHER, 'FX-T01', pick[1]);
    const seenT = []; for (let i = 0; i < 40; i++) { seenT.push(await s2.evaluate(() => S.cur.q.qid)); await sleep(80); }
    E.st.fnLatency = {};
    check([...new Set(seenT)].length === 1 && seenT[0] === shownT.qid, 'Up next changed after Next: the shown ' + shownT.qid + ' stays');
    const lv = call('tsLive', TEACHER, 'FX-T01');
    check(lv.current && lv.current.attempt_id === shownT.aid && lv.upnext[0].qid === pick[1], 'Control: Now = the shown question' + (lv.current.kept ? ' (with the "comes after it" line)' : '') + ', Up next 1 = the pick ' + pick[1]);
    await tp.evaluate(c => { T.tab = 'with'; openTeacher(true); setTimeout(() => openControl && openControl(c), 300); }, 'FX-T01').catch(() => {});
    await tp.waitForSelector('#scr-tc.on', { timeout: 15000 }).catch(() => {});   // #239 Next is faster now: Control is open before the steps below
    await ans2(); await s2.click('#q-check'); await s2.waitForSelector('#q-next');
    aT = await s2.evaluate(() => S.cur.attempt_id); await s2.waitForFunction(a => S.next && S.next.from === a, aT, { timeout: 15000 });
    await s2.click('#q-next'); await s2.waitForFunction(a => S.cur && S.cur.attempt_id !== a, aT, { timeout: 15000 });
    check(await s2.evaluate(q => S.cur.q.qid === q, pick[1]), 'the next one is the teacher\'s pick ' + pick[1]);

    console.log('5. Assignments: rows instead of "start Easy"');
    call('hwPublish', TEACHER, { mode: 'adaptive', title: 'Rows test', target: 'st:FX-T01', rows: [{ type: 'sub', id: 'TRIG.RT.LABEL', n: 5, level: 'E' }, { type: 'sub', id: 'TRIG.RT.SIDE_NUM', n: 7, level: 'M' }] });
    await goTab(tp, 'hw'); await tp.waitForSelector('.hwrow');
    const rowTxt = await tp.$$eval('.hwrow', xs => xs.map(x => x.querySelector('.tbar').textContent).join(' | '));
    check(/Rows test.*2 rows · 12 questions/.test(rowTxt) && !/start Easy/.test(rowTxt), 'list: "' + (rowTxt.match(/Rows test[^|]*/) || [''])[0].trim().slice(0, 90) + '"');
    await shot(tp, 'T226c_02_assignments_rows_ipad');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 300) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
