// #86 browser (made-up FX1, every server call slowed like the real link) — copy of SML v0.23.0 (#126) on Math Gym's teacher
// screens: Present's Show answer at once (key loaded in the background; the "shown to the student" write runs behind the
// screen), teacher-side prefetch of the student's next question (Refresh after the student's Next = drawn from memory, the
// key ready), Control the same, Present A− / A+ zoom (remembered, ink stays on the question), one bar less (no Q bar; A− A+ ·
// Refresh · "Q<n> · updated" in the bottom bar). Shots → SHOTS (T86_*).
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const att = aid => gas().table('Attempts').find(r => String(r.attempt_id) === String(aid));
    const rpc = fn => E.st.rpcLog.filter(r => r.fn === fn);
    srv('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
    await sp.waitForFunction(() => S.cur && S.cur.attempt_id && !S.cur.pending && document.querySelector('#q-card .ch'));
    const LAT = { tsLive: 1500, tsLiveNext: 1500, tsAnswer: 1500, tsReveal: 2000 };
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await tp.addInitScript(() => { try { localStorage.removeItem('msb_present_zoom'); } catch (e) {} });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'with'); await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card .ch');
    E.st.fnLatency = Object.assign({}, LAT);
    const timed = (page, sel, cond) => page.evaluate(([sel, cond]) => new Promise(res => { const t0 = performance.now(); document.querySelector(sel).click(); const ok = new Function('return (' + cond + ')');
      const iv = setInterval(() => { let r = false; try { r = ok(); } catch (e) {} if (r) { clearInterval(iv); res(Math.round(performance.now() - t0)); } else if (performance.now() - t0 > 20000) { clearInterval(iv); res(-1); } }, 10); }), [sel, cond]);
    const keyShown = `(function(){ var k = document.getElementById('tp-key'); return k && !k.classList.contains('hidden') && /Answer/.test(k.textContent); })()`;

    console.log('1. one bar less: no "Q" bar on top; A− / A+ · Refresh · "Q<n> · updated" in the bottom bar');
    await tp.click('#tp-refresh'); await tp.waitForFunction(() => /updated/.test(document.querySelector('#tp-stamp').textContent));
    const bar = await tp.evaluate(() => ({ qbar: !!document.querySelector('#scr-tp .qbar'), foot: [...document.querySelectorAll('#scr-tp .qfoot .qf-r button')].map(b => b.textContent.trim()).join(' '), stamp: document.querySelector('#tp-stamp').textContent, top: !!document.querySelector('#scr-tp .qtop #tp-refresh') }));
    check(!bar.qbar && !bar.top && bar.foot === 'A− A+ Refresh End' && /^Q1 · updated \d\d:\d\d:\d\d$/.test(bar.stamp), 'no Q bar, no Refresh on top; bottom bar "' + bar.foot + '" + "' + bar.stamp + '"');

    console.log('2. Show answer at once (key loaded in the background); the student still gets "answer shown"');
    await tp.waitForTimeout(2200);                                    // the teacher looks at the question (the key arrives meanwhile)
    const a1 = await sp.evaluate(() => S.cur.attempt_id);
    const ms1 = await timed(tp, '#tp-ans', keyShown);
    check(ms1 >= 0 && ms1 < 150, 'Show answer → the key in ' + ms1 + ' ms (tsReveal takes 2 s in this test)');
    await tp.waitForTimeout(2600);
    check(String(att(a1).answer_shown) === 'Yes' && rpc('tsReveal').length === 1, 'behind the screen: tsReveal saved answer_shown = Yes for the student');
    await shot(tp, 'T86_01_present_show_answer_bottom_bar_ipad');
    await tp.click('#tp-ans'); check(await tp.evaluate(() => document.getElementById('tp-key').classList.contains('hidden')), 'Hide answer hides it');
    await tp.click('#tp-ans'); await tp.waitForTimeout(200); check(rpc('tsReveal').length === 1 && await tp.evaluate(() => !document.getElementById('tp-key').classList.contains('hidden')), 'Show again: from memory, no second write');

    console.log('3. prefetch: after the Refresh the student\'s next question is already on the teacher\'s screen');
    check(rpc('tsLiveNext').length >= 1, 'tsLiveNext after the Refresh (' + rpc('tsLiveNext').length + ')');
    const pre = await tp.evaluate(() => W.pres.preQid);
    E.st.fnLatency = {};
    const k1 = await sp.evaluate(() => S.spec.k[0]); await sp.click(`.ch[data-l="${k1}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-next'); await sp.click('#q-next');
    await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending, a1);
    const q2 = await sp.evaluate(() => ({ aid: S.cur.attempt_id, qid: S.cur.q.qid }));
    check(q2.qid === pre, 'the student\'s Next opened the prefetched question (' + pre + ')');
    E.st.fnLatency = Object.assign({}, LAT);
    const nAns = rpc('tsAnswer').length, nLive = rpc('tsLive').length;
    const msR = await timed(tp, '#tp-refresh', `W.pres.aid === ${JSON.stringify(q2.aid)} && document.querySelector('#tp-card .ch')`);
    const lastLive = rpc('tsLive').slice(nLive), req = JSON.parse(lastLive[0].req).args, resp = (JSON.parse(lastLive[0].res || '{}').result || {});
    check(req[3].indexOf(q2.qid) >= 0 && lastLive.length === 1, 'Refresh sends have = [' + req[3].join(', ') + '] — one call');
    check(resp.current && resp.current.same === true && resp.current.q === undefined, 'the answer is slim (live info only, no question) → drawn from memory in ' + msR + ' ms');
    const ms2 = await timed(tp, '#tp-ans', keyShown);
    check(ms2 >= 0 && ms2 < 150 && rpc('tsAnswer').length === nAns, 'Show answer on the new question: ' + ms2 + ' ms, the key came with the prefetch (no tsAnswer call)');
    await tp.click('#tp-ans');

    console.log('4. Control: Refresh slim, the key + hint from memory; the server wins after a change');
    E.st.fnLatency = {};
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 1180, height: 820 });
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await goTab(cp, 'with'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#tc-q .ch'); await cp.waitForTimeout(500);
    const cpre = await cp.evaluate(() => W.ctl.preQid);
    const a2 = q2.aid;
    await sp.evaluate(() => S.cur.attempt_id);
    const k2 = await sp.evaluate(() => S.spec.k[0]); await sp.click(`.ch[data-l="${k2}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-next'); await sp.click('#q-next');
    await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending, a2);
    const q3 = await sp.evaluate(() => ({ aid: S.cur.attempt_id, qid: S.cur.q.qid }));
    const nL = rpc('tsLive').length;
    await cp.click('#tc-refresh'); await cp.waitForFunction(a => W.ctl.d && W.ctl.d.current && W.ctl.d.current.attempt_id === a, q3.aid);
    const crl = rpc('tsLive').slice(nL);
    const cr = (JSON.parse(crl[0].res || '{}').result || {}).current || {};
    const ck = await cp.evaluate(() => ({ key: /Answer/.test(document.getElementById('tc-key').textContent), stem: !!document.querySelector('#tc-q .stem') }));
    check(q3.qid === cpre && cr.same === true && ck.key && ck.stem, 'Control Refresh after the student\'s Next: slim answer, the question + key drawn from memory (' + q3.qid + ' · prefetched ' + cpre + ' · same ' + cr.same + ' · key ' + ck.key + ')');
    await shot(cp, 'T86_02_control_after_refresh_ipad');

    console.log('5. Present zoom A− / A+ (remembered; the ink stays on the question)');
    E.st.fnLatency = {};
    await tp.click('#tp-refresh'); await tp.waitForFunction(a => W.pres.aid === a, q3.aid); await tp.waitForTimeout(300);
    const ink0 = await tp.evaluate(() => { const h = document.getElementById('tp-work').getBoundingClientRect(), l = document.querySelector('#tp-card .ch .lt').getBoundingClientRect();
      const p = [l.left + l.width / 2 - h.left, l.top + l.height / 2 - h.top]; PEN.strokes = [{ c: 'red', w: 1, pts: [p, [p[0] + 1, p[1] + 1]] }]; penDraw(); return p; });
    await tp.click('#tp-zin'); await tp.click('#tp-zin'); await tp.click('#tp-zin'); await tp.waitForTimeout(300);
    const z = await tp.evaluate(() => { const h = document.getElementById('tp-work').getBoundingClientRect(), l = document.querySelector('#tp-card .ch .lt').getBoundingClientRect();
      return { zoom: getComputedStyle(document.querySelector('#tp-work .tpq')).zoom, val: document.getElementById('tp-zval').textContent, saved: localStorage.getItem('msb_present_zoom'), lt: [l.left + l.width / 2 - h.left, l.top + l.height / 2 - h.top], ink: PEN.strokes[0].pts[0], ws: PEN.strokes[0].ws }; });
    const d = Math.hypot(z.lt[0] - z.ink[0], z.lt[1] - z.ink[1]);
    check(String(z.zoom) === '1.3' && z.val === '130%' && z.saved === '1.3', 'A+ ×3 → 130 % (saved on this device)');
    check(d < 8 && Math.abs(z.ws - 1.3) < 0.01, 'the ink drawn on choice A\'s letter is still on it (off by ' + d.toFixed(1) + ' px), lines 1.3× wider');
    await shot(tp, 'T86_03_present_zoom_130_ipad');
    for (let i = 0; i < 8; i++) await tp.click('#tp-zout').catch(() => {});
    check(await tp.evaluate(() => document.getElementById('tp-zval').textContent === '80%' && document.getElementById('tp-zout').disabled), 'A− stops at 80 %');
    await tp.click('#tp-zin'); await tp.click('#tp-zin');
    await tp.reload(); await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'with'); await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card .ch');
    check(await tp.evaluate(() => document.getElementById('tp-zval').textContent === '100%' && String(getComputedStyle(document.querySelector('#tp-work .tpq')).zoom) === '1'), 'reopened: the size this device chose (100 %)');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
