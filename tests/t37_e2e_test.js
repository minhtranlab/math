// #37 in the browser (made-up FX1): "✋ Finger draws" is OFF on a fresh phone / iPad / laptop (Pencil + mouse draw, a
// finger scrolls), the user's choice is kept on the device; THE RACE with slow saves: the teacher presses Assign next +
// Refresh on Control while the student's Check is still saving → the answer is saved, Next waits for the save and gives the
// assigned question; a stale Check (another tab moved on) → box "This question has changed" + OK → the current question.
const { setup, sleep, shot, login, check, summary, practise } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    console.log('Finger draws: OFF by default');
    const ph = (await E.newPage('phone')).page;
    await login(ph, E.url, 'FX-T03'); await ph.waitForSelector('#scr-home.on .ptree');
    await practise(ph, 'TRIG.RT.LABEL');
    await ph.click('[data-host="q-work"] [data-tool="pen"]'); await ph.waitForSelector('#pen-bar:not([hidden])');
    const st0 = await ph.evaluate(() => ({ saved: localStorage.getItem('msb_finger_draws'), on: document.querySelector('#pen-bar [data-pt="finger"]').getAttribute('aria-pressed'), scrolls: PEN.host.classList.contains('finger-scrolls') }));
    check(st0.saved === null && st0.on === 'false' && st0.scrolls, 'fresh phone: nothing saved → "✋ Finger draws" OFF (finger scrolls)');
    const n0 = await ph.evaluate(() => PEN.strokes.length), bx = await ph.$eval('#q-work', e => { const r = e.getBoundingClientRect(); return { x: r.left + 60, y: r.top + 80 }; });
    await ph.touchscreen.tap(bx.x, bx.y);
    await ph.evaluate(({ x, y }) => { const c = PEN.cv; ['pointerdown', 'pointermove', 'pointerup'].forEach((t, i) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: x + i * 30, clientY: y + i * 10, button: 0, buttons: t === 'pointerup' ? 0 : 1 }))); }, bx);
    check(await ph.evaluate(() => PEN.strokes.length) === n0, 'a finger on the canvas draws nothing');
    await ph.evaluate(({ x, y }) => { const c = PEN.cv; ['pointerdown', 'pointermove', 'pointerup'].forEach((t, i) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'pen', isPrimary: true, clientX: x + i * 30, clientY: y + i * 10, button: 0, buttons: t === 'pointerup' ? 0 : 1 }))); }, bx);
    check(await ph.evaluate(() => PEN.strokes.length) === n0 + 1 && await ph.$eval('#pen-bar [data-pt="finger"]', b => b.getAttribute('aria-pressed')) === 'false', 'Apple Pencil (pointerType pen) draws; Finger draws stays OFF after a Pencil');
    await shot(ph, 'T37_01_phone_finger_off');
    await ph.click('#pen-bar [data-pt="finger"]');
    check(await ph.evaluate(() => localStorage.getItem('msb_finger_draws')) === 'on' && await ph.$eval('#pen-bar [data-pt="finger"]', b => b.getAttribute('aria-pressed')) === 'true', 'tap "✋ Finger draws" → ON, saved on this device');
    await ph.reload(); await ph.waitForFunction(() => typeof penFingerDraws === 'function');
    const kept = await ph.evaluate(() => localStorage.getItem('msb_finger_draws'));
    check(kept === 'on' && await ph.evaluate(() => penFingerDraws()) === true, 'after a reload the choice is kept (ON)');
    const lp = (await E.newPage()).page;
    await login(lp, E.url, TEACHER); await lp.waitForSelector('#t-refresh');
    check(await lp.evaluate(() => localStorage.getItem('msb_finger_draws') === null && penFingerDraws() === false), 'fresh laptop (teacher): OFF too (the mouse still draws)');

    console.log('THE RACE: Assign next + Refresh while the Check is saving');
    const H = srv('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE'], 'E', 'TRIG.RT.LABEL', 'FX-001');
    const sp = (await E.newPage()).page, cp = (await E.newPage()).page; await cp.setViewportSize({ width: 375, height: 812 });
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch');
    check(await sp.evaluate(() => S.cur.q.qid) === 'FX-001', 'student on FX-001');
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await goTab(cp, 'with'); await cp.waitForSelector('[data-wcontrol="FX-T03"]'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#scr-tc.on .clines');
    await cp.click('#tc-next'); await cp.waitForSelector('#nx-list .cands, #nx-list .empty');
    await cp.click('[data-nxlv="H"]'); await cp.waitForSelector('[data-nxpick="FX-006"]');
    const aid1 = await sp.evaluate(() => S.cur.attempt_id);
    E.st.latency = 1500;                                                    // slow link: every reply takes 1.5 s
    await sp.click('.ch[data-l="B"]'); await sp.click('#q-check');         // the Check is on its way …
    await sleep(100);
    await cp.click('[data-nxpick="FX-006"]'); await cp.click('#tc-refresh').catch(() => {});   // … teacher: Assign next + Refresh
    await sp.waitForSelector('#q-next'); await sp.click('#q-next');        // the student presses Next at once (before "Saved")
    await sp.waitForFunction(() => S.cur && S.cur.q.qid !== 'FX-001' && S.spec, null, { timeout: 20000 });   // #226c the question that came with the save, at once
    const shown37 = await sp.evaluate(() => S.cur.q.qid); await sleep(3500);
    E.st.latency = 0;
    const tr = gas().table('Tries').filter(t => t.attempt_id === aid1);
    check(tr.length === 1 && tr[0].correct === 'Yes' && gas().table('Attempts').find(a => a.attempt_id === aid1).status === 'done', 'the student\'s answer is saved (1 try, right, done)');
    const sess = gas().table('Teacher_Sessions').find(x => x.session_id === H.students.find(s => s.code === 'FX-T03').open.session_id);
    check(await sp.evaluate(q => S.cur.q.qid === q, shown37) && (shown37 === 'FX-006' || sess.next_qid === 'FX-006' || /FX-006/.test(sess.plan)), '#226c the question on screen (' + shown37 + ') stays; the teacher\'s FX-006 is ' + (shown37 === 'FX-006' ? 'it' : 'still next (it comes after this one)'));
    const rl = E.st.rpcLog.map(r => r.fn), iT = rl.lastIndexOf('submitTry'), iN = rl.lastIndexOf('nextQuestion');
    check(iT >= 0 && iN > iT, 'order on the server: submitTry before nextQuestion');
    await cp.click('#tc-refresh'); await cp.waitForFunction(() => /FX-006/.test(document.querySelector('#scr-tc').textContent), null, { timeout: 10000 });
    check(/FX-006/.test(await cp.textContent('#scr-tc')), 'Control Refresh → FX-006 shows (Now or Up next 1)');
    const bx221 = await sp.$('#msgbox:not(.hidden)') ? await sp.textContent('#mb-p') : '';
    check(!bx221 || /Your teacher chose a different question/.test(bx221), 'no box, or (#221) "Your teacher chose a different question" (the teacher assigned it while the answer was saving)');
    if (bx221) await sp.click('#mb-ok');

    console.log('a stale Check (another tab moved on) → "This question has changed"');
    const aid2 = await sp.evaluate(() => S.cur.attempt_id);
    const q37 = await sp.evaluate(() => S.cur.q.qid); gas().fresh(); const k37 = String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(q37)).k[0]);
    srv('submitTry', 'FX-T03', aid2, k37, { sec: 10, answer_sec: 8 }, true);      // the other tab answers it (right) …
    const cur = srv('nextQuestion', 'FX-T03', { teacher: H.students.find(s => s.code === 'FX-T03').open.session_id });   // … and goes on
    const nTr = gas().table('Tries').length;
    if (await sp.$('.ch[data-l="A"]')) await sp.click('.ch[data-l="A"]'); else await sp.fill('#q-num', '1'); await sp.click('#q-check');
    await sp.waitForSelector('#msgbox:not(.hidden)');
    check(await sp.textContent('#mb-t') === 'Open on another device' && !/not saved/.test(await sp.textContent('#mb-p')) && /Here is your current question/.test(await sp.textContent('#mb-p')), '#229 box: "Open on another device" — "… Here is your current question." + OK (never blames the student)');
    const ok = await sp.$eval('#mb-ok', b => { const r = b.getBoundingClientRect(); return r.height >= 44 && b.textContent === 'OK'; });
    check(ok, 'OK button ≥ 44 px');
    await shot(sp, 'T37_02_question_changed_box');
    await sp.click('#mb-ok'); await sp.waitForFunction(id => S.cur && S.cur.attempt_id === id, cur.attempt_id);
    check(await sp.$eval('#msgbox', e => e.classList.contains('hidden')) && await sp.evaluate(() => S.cur.q.qid) === cur.q.qid, 'OK → the current question (' + cur.q.qid + ')');
    check(gas().table('Tries').length === nTr, 'nothing saved for the old question');
    check(E.errors.length === 0, 'no page errors (' + E.errors.length + ')');
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
