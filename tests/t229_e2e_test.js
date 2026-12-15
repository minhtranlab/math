// #229 in the browser: the same placement on two devices (phone A, laptop B — two browsers = two device ids).
//  A answers 2 questions → B opens the placement: the SAME question (not replaced) → A comes back (focus): the cover
//  "This is open on another device." + "Use here" (A's typed answer stays under it) → Use here on A → the cover goes,
//  the typed answer is still there → B comes back: B gets the cover → a Check from covered B on the same question is saved
//  (no "not saved" box). 0 skipped rows, 0 replaced shown questions. Next speed (save 0 ms) reported. Shots T229_01–02.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, sleep } = require('./h');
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
    const keyOf = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const rows = () => X().dataRows_('Attempts').filter(a => /^hw:/.test(a.scope) && a.student_code === ST);
    const boxes = [];
    const watchBox = p => p.on('console', () => {}) && p.exposeFunction && 0;
    const A = (await E.newPage('phone')).page, B = (await E.newPage()).page;
    for (const p of [A, B]) await p.addInitScript(() => { window.__boxes = []; const o = window.alert; });
    await login(A, E.url, ST); await A.waitForSelector('[data-hwastart]'); await A.click('[data-hwastart]'); await A.waitForSelector('#q-dk');
    const answer = async (p, right) => { const q = await p.evaluate(() => ({ qid: S.cur.q.qid, t: S.cur.q.type })), k = keyOf(q.qid);
      if (q.t === 'mcq') await p.click('#q-card .ch[data-l="' + (right ? k : (k === 'A' ? 'B' : 'A')) + '"]'); else await p.fill('#q-num', right ? k : '98765'); };
    const nextMs = [];
    for (let i = 0; i < 2; i++) {
      await answer(A, true); await A.click('#q-check'); await A.waitForSelector('#q-next');
      const a0 = await A.evaluate(() => S.cur.attempt_id), t0 = Date.now(); await A.click('#q-next');
      await A.waitForFunction(a => S.cur && S.cur.attempt_id !== a && S.spec, a0, { timeout: 15000 }); nextMs.push(Date.now() - t0);
    }
    await A.waitForTimeout(800);
    const onA = await A.evaluate(() => ({ qid: S.cur.q.qid, aid: S.cur.attempt_id, t: S.cur.q.type }));
    const typed = onA.t === 'mcq' ? 'A' : '12345';
    if (onA.t === 'mcq') await A.click('#q-card .ch[data-l="A"]'); else await A.fill('#q-num', typed);

    console.log('1. B (laptop) opens the same placement → the same question, A\'s question is not replaced');
    await login(B, E.url, ST); await B.waitForSelector('[data-hwastart]'); await B.click('[data-hwastart]'); await B.waitForFunction(() => S.cur && S.spec, null, { timeout: 15000 });
    const onB = await B.evaluate(() => ({ qid: S.cur.q.qid, aid: S.cur.attempt_id }));
    check(onB.aid === onA.aid && onB.qid === onA.qid, 'B shows ' + onB.qid + ' = A\'s question (same attempt)');
    check(rows().filter(a => a.status === 'skipped').length === 0, '0 skipped rows');

    console.log('2. A comes back (focus) → the cover; the typed answer stays under it');
    await A.evaluate(() => { PLACE_AT = 0; window.dispatchEvent(new Event('focus')); }); await A.waitForSelector('#qplace:not(.hidden)', { timeout: 8000 });
    const cv = await A.textContent('#qplace'); check(/This is open on another device\./.test(cv) && /Use here/.test(cv), 'A: "This is open on another device." + Use here');
    check(await A.evaluate(() => S.cur.q.type === 'mcq' ? S.sel : document.querySelector('#q-num').value) === typed, 'A\'s typed answer is still in the box (' + typed + ')');
    await shot(A, 'T229_01_cover_phone');
    await A.click('#qplace-use'); await A.waitForSelector('#qplace.hidden', { state: 'attached', timeout: 8000 });
    check(await A.evaluate(a => S.cur.attempt_id === a && (S.cur.q.type === 'mcq' ? S.sel : document.querySelector('#q-num').value), onA.aid) === typed, 'Use here on A → the cover goes, same question, typed answer kept');
    await B.evaluate(() => { PLACE_AT = 0; window.dispatchEvent(new Event('focus')); }); await B.waitForSelector('#qplace:not(.hidden)', { timeout: 8000 });
    check(true, 'B comes back → B gets the cover');
    await shot(B, 'T229_02_cover_laptop');

    console.log('3. a Check that still comes from covered B (same question) → saved, no "not saved" box');
    await B.evaluate(() => { document.querySelector('#qplace').classList.add('hidden'); });   // (as if a Check was pressed just before the cover)
    await answer(B, true); await B.click('#q-check'); await B.waitForSelector('#q-next', { timeout: 15000 }); await B.waitForTimeout(1500);
    const mb = await B.evaluate(() => !document.querySelector('#msgbox').classList.contains('hidden') ? document.querySelector('#msgbox').textContent : '');
    check(!/not saved/i.test(mb), 'no "Your answer was not saved" box' + (mb ? ' (box: ' + mb.trim().slice(0, 60) + ')' : ''));
    const r = rows().find(a => a.attempt_id === onA.aid);
    check(r && r.status === 'done' && r.result === 'right_1', 'B\'s Check counted on the shown question (' + (r && r.result) + ')');
    check(await B.isVisible('#qplace'), 'B: the cover again after the feedback (A holds it)');
    check(rows().filter(a => a.status === 'skipped').length === 0, '0 skipped rows, 0 replaced shown questions');
    console.log('   Next (A, saves at mock speed): ' + nextMs.join(' / ') + ' ms');
    check(Math.max(...nextMs) < 1500, 'Next stays quick: ' + nextMs.join(' / ') + ' ms');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 300) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
