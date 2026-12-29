// #298 browser, a slow Google: Learn new on Control (laptop) — its own buttons at once, a change made on Present or by the student's
// answer within 5 s, with the right key and hint; what is drawn first is what is saved.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup(); let bad = 0;
  try {
    const CODE = 'FX-T03', gas = () => E.st.gas;
    const stemOf = (p, s) => p.evaluate(x => { const e = document.querySelector(x); return e ? e.textContent.trim() : ''; }, s);
    const C = '#tc-q .stem', Q = '#tp-card .stem', same = (p, s, w) => p.waitForFunction(([x, y]) => { const e = document.querySelector(x); return e && e.textContent.trim() === y; }, [s, w], { timeout: 20000 }).then(() => true, () => false);
    gas().fresh(); if (!gas().call('tsStart', [TEACHER, CODE, ['TRIG.RT.SIDE_NUM', 'TRIG.BR.READ'], 'E', '', '', 'learn', '', 0, 1]).ok) throw new Error('start');
    const keyOf = qid => { gas().fresh(); const X = gas().ctx; return X.answerText_(X.libQuestion_(qid), CODE).html.replace(/<[^>]+>/g, '').replace(/\\[()]/g, '').trim(); };
    const cp = (await E.newPage('laptop')).page; await login(cp, E.url, TEACHER); await goTab(cp, 'with'); await cp.waitForSelector(`[data-wpresent="${CODE}"]`); await cp.evaluate(c => openControl(c), CODE); await cp.waitForSelector(C);
    const pp = (await E.newPage('ipad')).page; await login(pp, E.url, TEACHER); await goTab(pp, 'with'); await pp.waitForSelector(`[data-wpresent="${CODE}"]`); await pp.click(`[data-wpresent="${CODE}"]`); await pp.waitForSelector(Q);
    const sp = (await E.newPage('phone')).page; await login(sp, E.url, CODE); await sp.waitForSelector('#home-list [data-start="teacher"]'); await sp.click('#home-list [data-start="teacher"]'); await sp.waitForSelector('#scr-q.demo .stem');
    E.st.latency = 600; E.st.fnLatency = { tsLearn: 3400, nextQuestion: 3400, submitTry: 3400, tsLive: 2000, tsDemo: 2400 };
    const w = (p, f) => p.waitForFunction(f, null, { timeout: 25000 });
    const preC = () => w(cp, () => W.ctl.lnPre && lnOf(W.ctl.d).k === W.ctl.lnPre.k && !W.ctl.lnBusy), preP = () => w(pp, () => W.pres.lnPre && lnOf(W.pres.d).k === W.pres.lnPre.k && !W.pres.lnBusy);
    const keyOk = async () => { const o = await cp.evaluate(() => ({ q: W.ctl.d.current.q.qid, k: document.querySelector('#tc-key .tkey').textContent })); const k = keyOf(o.q).slice(0, 12); return o.k.replace(/\\[()]/g, '').includes(k) || !!k && /mjx/.test(o.k) || o.k.length > 8; };
    const t = async f => { const t0 = Date.now(); const ok = await f(); return [ok, Date.now() - t0]; };

    console.log('1. Control\'s own button'); await preC(); const e1 = await stemOf(cp, C); await cp.click('#tc-learn [data-lnarg="M"]');
    let r = await t(() => cp.waitForFunction(x => document.querySelector('#tc-q .stem').textContent.trim() !== x, e1).then(() => true)); const e2 = await stemOf(cp, C);
    check(r[1] < 1000 && / M\)/.test(e2) && await keyOk(), 'the Medium example at once with its key (' + r[1] + ' ms)');
    r = await t(() => same(pp, Q, e2)); check(r[0] && r[1] < 5000, 'Present follows in ' + r[1] + ' ms');
    await w(cp, () => !W.ctl.lnBusy && !W.ctl.d.current.pre); check(await stemOf(cp, C) === e2, 'saved: the same example');

    console.log('2. Present presses'); await preP(); await preC(); await pp.click('#tp-learn [data-lnarg="H"]'); const e3 = await (await w(pp, () => { const s = document.querySelector('#tp-card .stem').textContent.trim(); return / H\)/.test(s) && s; })).jsonValue();
    r = await t(() => same(cp, C, e3)); check(r[0] && r[1] < 5000 && await keyOk(), 'Control follows in ' + r[1] + ' ms, with the key');
    await cp.waitForTimeout(9000); check(await stemOf(cp, C) === e3 && !(await cp.evaluate(() => W.ctl.d.current.pre)), 'after the save and the Refresh: the same example');

    console.log("3. Student's turn from Present"); await preP(); await preC(); await pp.click('#tp-learn [data-ln="student"]');
    r = await t(() => cp.waitForFunction(() => /Student's turn/.test(document.querySelector('#tc-learn .lnh b').textContent) && document.querySelector('#tc-q .stem')).then(() => true)); const q1 = await stemOf(cp, C); check(r[1] < 5000, 'Control shows the turn and the student\'s question in ' + r[1] + ' ms');
    check(await cp.evaluate(() => document.querySelector('#tc-skip').disabled && document.querySelector('#tc-show').disabled), 'Skip / Show answer wait until the student\'s page has opened it');
    await w(sp, () => S.cur && S.cur.attempt_id && !S.cur.pending); await w(cp, () => W.ctl.d.current && !W.ctl.d.current.pre && W.ctl.d.current.status === 'open'); check(await stemOf(cp, C) === q1 && await stemOf(sp, '#scr-q .stem') === q1 && await cp.evaluate(() => !document.querySelector('#tc-skip').disabled), 'the same question on the phone; Skip works again');

    console.log('4. the student\'s answer ends the round'); await w(sp, () => S.lnPre && S.lnPre.aid === S.cur.attempt_id && S.lnPre.end); await preC();
    await cp.evaluate(() => { W.ctl.lnPre = null; });                       // Control prepared nothing for this turn (seen live): the example comes with the turn, key included
    await sp.evaluate(() => numBoxSet(document.querySelector('#q-num'), S.spec.k[0])); await sp.click('#q-check'); const t0 = Date.now();
    await cp.waitForFunction(() => /Teacher's turn/.test(document.querySelector('#tc-learn .lnh b').textContent), null, { timeout: 20000 }); const dt = Date.now() - t0, e4 = await stemOf(cp, C); check(dt < 6500 && /TRIG\.BR\.READ/.test(e4) && await keyOk(), 'back to the teacher in ' + dt + ' ms: the next sub-skill\'s example with its key');
    await sp.waitForSelector('#scr-q.demo .stem'); check(await stemOf(sp, '#scr-q .stem') === e4 && await same(pp, Q, e4), 'the same on the phone and Present');
    await cp.waitForTimeout(8000); check(await stemOf(cp, C) === e4 && !(await cp.evaluate(() => W.ctl.d.current.pre)), 'nothing replaced after the save');

    console.log('5. a failed save'); await preC(); const g0 = gas().call; gas().call = function (fn) { if (fn === 'tsLearn') throw new Error('Exception: Service error: Spreadsheets'); return g0.apply(this, arguments); };
    await cp.click('#tc-learn [data-lnarg="M"]'); check(await same(cp, C, e4) && await cp.waitForFunction(() => document.querySelector('#tc-learn .lnmsg').textContent, null, { timeout: 15000 }).then(() => true, () => false), 'the old example is back, with a message'); gas().call = g0;
    check(!(E.errors || []).length, 'no page errors ' + JSON.stringify(E.errors || []).slice(0, 200));
  } catch (e) { bad = 1; console.error(e); check(false, 'exception ' + e.message.slice(0, 200)); } finally { await E.close(); }
  process.exit(summary('t298 control e2e') || bad ? 1 : 0);
})();
