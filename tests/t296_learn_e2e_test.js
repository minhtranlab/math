// #296 browser, a slow Google (Sheet calls 4 s, cache calls 0.6 s): Learn new switches on Present, Control's laptop and the phone — the
// other screen within 5 s, the question shown first is the one saved (never replaced), the key arrives, Show answer works.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup(); let bad = 0;
  try {
    const CODE = 'FX-T03', gas = () => E.st.gas, T = n => gas().table(n);
    const stem = p => p.evaluate(() => { const e = [...document.querySelectorAll('.screen.on .stem')][0]; return e ? e.textContent.trim() : ''; });
    const same = (p, w) => p.waitForFunction(x => { const e = document.querySelector('.screen.on .stem'); return e && e.textContent.trim() === x; }, w, { timeout: 20000 }).then(() => true, () => false);
    gas().fresh(); const g = gas().call('tsStart', [TEACHER, CODE, ['TRIG.RT.SIDE_NUM', 'TRIG.BR.READ'], 'E', '', '', 'learn', '', 0, 1]); if (!g.ok) throw new Error('start');
    const pp = (await E.newPage('ipad')).page; await login(pp, E.url, TEACHER); await goTab(pp, 'with'); await pp.waitForSelector('[data-wpresent="' + CODE + '"]'); await pp.click('[data-wpresent="' + CODE + '"]'); await pp.waitForSelector('#tp-learn .lnt'); await pp.waitForSelector('#tp-card .stem');
    const sp = (await E.newPage('phone')).page; await login(sp, E.url, CODE); await sp.waitForSelector('#home-list [data-start="teacher"]'); await sp.click('#home-list [data-start="teacher"]'); await sp.waitForSelector('#scr-q.demo .stem');
    E.st.latency = 600; E.st.fnLatency = { tsLearn: 3400, nextQuestion: 3400, submitTry: 3400, tsLive: 2000, tsDemo: 2400 };
    const ready = (p, f) => p.waitForFunction(f, null, { timeout: 15000 });
    const preP = () => ready(pp, () => W.pres.lnPre && W.pres.d.session.learn.k === W.pres.lnPre.k && !W.pres.lnBusy), preS = () => ready(sp, () => S.lnPre && ((S.demo && S.lnPre.k === S.demo.k) || (S.cur && S.lnPre.aid === S.cur.attempt_id)));
    const t = async f => { const t0 = Date.now(); const ok = await f(); return [ok, Date.now() - t0]; };

    E.st.fail = null; let nf = 0; const g0 = gas().call; gas().call = function (fn, a) { if (fn === 'lnPre' && nf < 3) { nf++; throw new Error('Exception: Service error: Spreadsheets'); } return g0.apply(this, arguments); };   // a Google hiccup on the first asks
    console.log('1. a level'); await pp.evaluate(() => { W.pres.lnPre = null; W.pres.lnAsk = ''; lnPreGet(W.pres); }); await preP(); check(nf === 3, 'the preparation failed 3 times and was asked again'); const e1 = await stem(pp); await pp.click('#tp-learn [data-lnarg="M"]');
    let r = await t(() => pp.waitForFunction(w => document.querySelector('#tp-card .stem').textContent.trim() !== w, e1).then(() => true)); const e2 = await stem(pp);
    check(r[1] < 1000 && / M\)/.test(e2), 'Present: the Medium example at once (' + r[1] + ' ms)');
    r = await t(() => same(sp, e2)); check(r[0] && r[1] < 5000, 'the phone follows in ' + r[1] + ' ms');
    await ready(pp, () => !W.pres.lnBusy && !document.querySelector('#tp-ans').disabled); check(await stem(pp) === e2, 'saved: the same example stays');
    await pp.click('#tp-ans'); await pp.waitForSelector('#tp-key:not(.hidden)'); check((await pp.evaluate(() => document.querySelector('#tp-key').textContent)).length > 6, 'Show answer works after the save');

    console.log("2. Student's turn"); await preP(); await preS(); await pp.click('#tp-learn [data-ln="student"]');
    r = await t(() => sp.waitForSelector('#q-check').then(() => true)); const q1 = await stem(sp); check(r[1] < 5000, 'the phone has its question in ' + r[1] + ' ms');
    r = await t(() => same(pp, q1)); check(r[0] && r[1] < 1000, 'Present shows the same question already (' + r[1] + ' ms)');
    await ready(sp, () => S.cur && S.cur.attempt_id && !S.cur.pending); check(await stem(sp) === q1, 'opened by the server: the same question');
    await ready(pp, () => !W.pres.lnBusy && W.pres.d.current && !W.pres.d.current.pre && W.pres.d.current.status === 'open'); check(await stem(pp) === q1, 'Present: the real one, unchanged');

    console.log('3. the right answer that ends the round'); await preS(); check(await sp.evaluate(() => S.lnPre.end && !!S.lnPre.nxt), 'the next example is on the phone already');
    await sp.evaluate(() => numBoxSet(document.querySelector('#q-num'), S.spec.k[0])); await sp.click('#q-check'); let t0 = Date.now();
    await sp.waitForSelector('#scr-q.demo .stem'); const e3 = await stem(sp), ts = Date.now() - t0; check(ts < 5000 && /TRIG\.BR\.READ/.test(e3), 'the phone goes to the next sub-skill\'s example in ' + ts + ' ms (2 s of feedback)');
    r = await same(pp, e3); check(r && Date.now() - t0 < 6500, 'Present too (' + (Date.now() - t0) + ' ms)');
    await sp.waitForTimeout(7000); check(await stem(sp) === e3 && await stem(pp) === e3, 'after the save nothing changed on both');
    const a = T('Attempts').filter(x => x.kind === 'teacher'); check(a.length === 1 && a[0].status === 'done' && /^right_/.test(a[0].result), 'one question, saved right');

    console.log("4. straight back: Student's turn, then Teacher's turn, then Finish"); await preP(); await pp.click('#tp-learn [data-ln="student"]'); await sp.waitForSelector('#q-check'); await ready(sp, () => S.cur && !S.cur.pending && S.cur.attempt_id);
    const q2 = await stem(sp); await ready(pp, () => !W.pres.lnBusy); await preP(); await pp.click('#tp-learn [data-ln="teacher"]');
    r = await t(() => sp.waitForSelector('#scr-q.demo .stem').then(() => true)); const e4 = await stem(sp); check(r[1] < 5000 && e4 !== q2, 'back to the teacher in ' + r[1] + ' ms'); check(await same(pp, e4), 'the same example on Present');
    await ready(pp, () => !W.pres.lnBusy); await pp.click('#tp-learn [data-ln="next"]');
    check(await pp.waitForFunction(() => /summary/.test(document.querySelector('#tp-card').textContent), null, { timeout: 20000 }).then(() => true, () => false), 'Finish → the summary');
    check(await sp.evaluate(() => !S.peekSwaps && !S.brSwaps), 'no question was replaced on the phone');
    check(!(E.errors || []).length, 'no page errors ' + JSON.stringify(E.errors || []).slice(0, 200));
  } catch (e) { bad = 1; console.error(e); check(false, 'exception ' + e.message.slice(0, 200)); } finally { await E.close(); }
  process.exit(summary('t296 learn e2e') || bad ? 1 : 0);
})();
