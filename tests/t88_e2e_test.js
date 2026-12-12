// #88 browser (made-up FX1) — copy of SML v0.24.1 + v0.25.0 on Math Gym: Present auto-refresh (Manual / 1 / 3 / 5 min, this
// device, read only, only on the current question + visible tab), Back / Forward / Current (an earlier question as answered,
// ink kept per question, Refresh paused), pen inside a CSS-zoomed box lands under the finger, Go over "A" + date + Checked ✓
// (row, student, top bar; Undo), result grid "A" / ✓, "Practice" spelling. Shots T88_*.
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    srv('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
    await sp.waitForFunction(() => S.cur && S.cur.attempt_id && !S.cur.pending && document.querySelector('#q-card .ch'));
    const a1 = await sp.evaluate(() => S.cur.attempt_id);
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await tp.addInitScript(() => { try { localStorage.removeItem('msb_present_auto'); localStorage.removeItem('msb_present_zoom'); } catch (e) {} });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'with'); await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card .ch');
    const live = () => E.st.rpcLog.filter(r => r.fn === 'tsLive').length;

    console.log('1. Present auto-refresh');
    const o = await tp.evaluate(() => ({ opts: [...document.querySelectorAll('#tp-auto option')].map(x => x.textContent).join(','), v: document.getElementById('tp-auto').value }));
    check(o.opts === 'Manual,Every 1 min,Every 3 min,Every 5 min' && o.v === '0', 'bottom bar: Manual (default) · Every 1 / 3 / 5 min');
    const n0 = live(); await tp.waitForTimeout(2500); check(live() === n0, 'Manual: no call by itself');
    await tp.selectOption('#tp-auto', '60');
    check(await tp.evaluate(() => localStorage.getItem('msb_present_auto')) === '60', 'Every 1 min: remembered on this device');
    await tp.evaluate(() => { W.pres.lastAt = Date.now() - 61000; }); await tp.waitForTimeout(1600);
    check(live() === n0 + 1, 'a minute later: one Refresh (the same read-only call)');
    await tp.evaluate(() => { W.pres.lastAt = Date.now() - 61000; W.pres.busy = true; }); await tp.waitForTimeout(1600);
    check(live() === n0 + 1, 'a Refresh still running → not doubled');
    await tp.evaluate(() => { W.pres.busy = false; });
    await tp.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); W.pres.lastAt = Date.now() - 61000; }); await tp.waitForTimeout(1600);
    check(live() === n0 + 1, 'tab hidden → waits');
    await tp.evaluate(() => { delete document.visibilityState; });
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 1180, height: 820 });
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh'); await goTab(cp, 'with'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#tc-q .ch');
    check(!(await cp.$('#scr-tc #tp-auto:not([hidden])')) || !(await cp.isVisible('#tp-auto')), 'Control: no auto-refresh (manual)');
    await tp.selectOption('#tp-auto', '0');

    console.log('2. Back / Forward / Current (ink kept per question)');
    await tp.evaluate(() => { PEN.strokes = [{ c: 'red', w: 1, pts: [[100, 100], [140, 120]] }]; penDraw(); });
    const k1 = await sp.evaluate(() => S.spec.k[0]); await sp.click(`.ch[data-l="${k1}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-next'); await sp.click('#q-next');
    await sp.waitForFunction(a => S.cur && S.cur.attempt_id !== a && !S.cur.pending, a1);
    const a2 = await sp.evaluate(() => S.cur.attempt_id);
    await tp.click('#tp-refresh'); await tp.waitForFunction(a => W.pres.aid === a, a2);
    const nav0 = await tp.evaluate(() => ({ back: !document.getElementById('tp-prev').disabled, fwd: document.getElementById('tp-fwd').disabled, cur: document.getElementById('tp-cur').classList.contains('hidden'), ink: PEN.strokes.length, stamp: document.getElementById('tp-stamp').textContent }));
    check(nav0.back && nav0.fwd && nav0.cur && nav0.ink === 0 && /^Q2 · updated/.test(nav0.stamp), 'on Q2: Back on, Forward off, no Current; fresh ink · "' + nav0.stamp + '"');
    await tp.evaluate(() => { PEN.strokes = [{ c: 'blue', w: 1, pts: [[200, 200], [260, 220]] }]; penDraw(); });
    await tp.click('#tp-prev'); await tp.waitForFunction(() => W.pres.view && /earlier/.test(document.getElementById('tp-stamp').textContent));
    const old = await tp.evaluate(() => ({ ink: PEN.strokes.map(s => s.c).join(), rf: document.getElementById('tp-refresh').disabled, sa: document.getElementById('tp-ans').disabled, cur: !document.getElementById('tp-cur').classList.contains('hidden'), chosen: !!document.querySelector('#tp-card .ch.right, #tp-card .ch.sel, #tp-card .ch.ok'), stamp: document.getElementById('tp-stamp').textContent }));
    check(old.ink === 'red' && old.rf && old.sa && old.cur, 'Back → Q1 as answered, its own ink (red) back; Refresh + Show answer off; "Current" shown');
    check(/^Q1 of 2/.test(old.stamp), '"' + old.stamp + '"');
    await shot(tp, 'T88_01_present_back_q1_ipad');
    const nL = live(); await tp.evaluate(() => { W.pres.lastAt = Date.now() - 400000; localStorage.setItem('msb_present_auto', '60'); }); await tp.waitForTimeout(1600);
    check(live() === nL, 'on an earlier question the auto-refresh waits');
    await tp.evaluate(() => localStorage.setItem('msb_present_auto', '0'));
    await tp.click('#tp-cur'); await tp.waitForFunction(a => !W.pres.view && W.pres.shown === a, a2);
    const back = await tp.evaluate(() => ({ ink: PEN.strokes.map(s => s.c).join(), rf: document.getElementById('tp-refresh').disabled }));
    check(back.ink === 'blue', 'Current → Q2 again with its ink (blue), then a normal Refresh');

    console.log('3. pen inside a CSS-zoomed box lands under the finger');
    const pz = await tp.evaluate(() => {
      const h = document.getElementById('tp-work'); h.style.zoom = '1.5'; penSize();
      PEN.strokes = []; penSet(true);                                      // #96 the open bar makes room above the work area: measure after
      const c = PEN.cv, b = c.getBoundingClientRect(), X = b.left + 300, Y = b.top + 150;
      const ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 7, pointerType: 'pen', bubbles: true, buttons: 1 }));
      ev('pointerdown', X, Y); ev('pointermove', X + 30, Y + 10); ev('pointerup', X + 30, Y + 10);
      const p = PEN.strokes.length ? PEN.strokes[0].pts[0] : null, k = c.offsetWidth / b.width;
      const sx = p ? b.left + (p[0] + PEN.ox) / k : -1, sy = p ? b.top + p[1] / k : -1;
      penSet(false); h.style.zoom = ''; penSize();
      return { ok: !!p, dx: Math.abs(sx - X), dy: Math.abs(sy - Y), sharp: c.width / c._w };
    });
    check(pz.ok && pz.dx < 1.5 && pz.dy < 1.5, 'zoom 150 %: the stroke starts under the finger (off by ' + pz.dx.toFixed(1) + ' / ' + pz.dy.toFixed(1) + ' px)');

    console.log('4. Go over: "A", date, Checked ✓ (row, student, top bar), result grid');
    gas().fresh();
    const pub = srv('hwPublish', TEACHER, { title: 'Go over 88', target: 'st:FX-T01', topics: [], qids: ['FX-001', 'FX-007', 'FX-005'], due: '2099-01-01' });
    const set = srv('hwStart', 'FX-T01', pub.assignment_id, 'd88');
    srv('askTeacher', 'FX-T01', { set_id: set.set_id, qid: 'FX-007' }, true, 'why?');
    const wr = q => key(q) === 'A' ? 'B' : 'A';
    srv('hwSubmit', 'FX-T01', set.set_id, { copy: set.copy, state: { ans: { 'FX-001': key('FX-001'), 'FX-007': wr('FX-007'), 'FX-005': wr('FX-005') }, t: { 'FX-001': 20, 'FX-007': 20, 'FX-005': 20 }, at: {} } }); srv('homeData', 'FX-T01');
    await cp.click('#tc-back').catch(() => {}); await cp.evaluate(() => { T.tab = 'go'; openTeacher(true); }); await cp.waitForSelector('#go-scope');
    await cp.selectOption('#go-target', 'st:FX-T01'); await cp.waitForSelector('[data-gorow]');
    await cp.selectOption('#go-scope', 'a:' + pub.assignment_id); await cp.waitForFunction(() => document.querySelectorAll('[data-gock]').length >= 2);
    const gl = await cp.evaluate(() => [...document.querySelectorAll('#t-main tbody tr')].filter(tr => tr.querySelector('.amark')).map(tr => tr.innerText.replace(/\s+/g, ' ')));
    check(gl.some(t => /FX-007/.test(t) && /\d\d [A-Z][a-z]{2}/.test(t)), 'row FX-007: "A" by the student, the date ("' + (gl.find(t => /FX-007/.test(t)) || '').slice(0, 90) + '")');
    await shot(cp, 'T88_02_goover_A_date_check_ipad');
    const i7 = await cp.evaluate(() => TB.go.rows.findIndex(r => r.qid === 'FX-007'));
    await cp.click(`[data-gock="${i7}"]`); await cp.waitForFunction(i => document.querySelector(`[data-gock="${i}"]`).classList.contains('on'), i7);
    const R7 = () => gas().table('Responses').find(x => x.set_id === set.set_id && x.qid === 'FX-007');
    check(!!R7().checked_at && gas().table('Asks').find(a => a.qid === 'FX-007').status === 'resolved', 'row ✓ → checked_at saved, the Ask resolved; ✓ green');
    await cp.click(`[data-gorow="${i7}"]`); await cp.waitForSelector('#go-card .stem');
    const top = await cp.evaluate(() => ({ top: document.getElementById('go-ck').classList.contains('on'), stu: document.querySelector('[data-stuck="0"]').classList.contains('on') }));
    check(top.top && top.stu, 'question panel: ✓ in the top bar + per student, both on');
    await shot(cp, 'T88_03_goover_panel_checked_ipad');
    await cp.click('#go-ck'); await cp.waitForFunction(() => !document.getElementById('go-ck').classList.contains('on'));
    check(!R7().checked_at && gas().table('Asks').find(a => a.qid === 'FX-007').status === 'open', 'tap ✓ again = Undo (unchecked, the Ask open again)');
    check(await cp.evaluate(() => !!document.querySelector('#go-students .gostud .amark')), '#89 Undo: the student\'s "A" back at once');
    // the student's result grid: "A"
    const sp1 = (await E.newPage('phone')).page; await login(sp1, E.url, 'FX-T01'); await sp1.waitForSelector('#scr-home.on');
    await sp1.evaluate(s => hwOpenResult ? hwOpenResult(s) : null, set.set_id).catch(() => {});
    const grid = await sp1.evaluate(s => API.hwResult(S.code, s).then(r => { hwShowResult(r); return document.querySelectorAll('.rcell .ra').length; }), set.set_id).catch(e => -1);
    check(grid === 1, 'student result grid: one "A" (FX-007 asked)');
    await shot(sp1, 'T88_04_student_grid_A_phone');

    console.log('5. spelling');
    const txt = await tp.evaluate(() => document.body.innerText + [...document.querySelectorAll('[title]')].map(e => e.title).join(' '));
    check(!/Practise/.test(txt) && !/Practise/.test(await sp.evaluate(() => document.body.innerText)), 'no "Practise" on the teacher or student pages');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
