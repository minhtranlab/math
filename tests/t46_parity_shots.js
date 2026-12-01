// #46 parity screenshots (not in CI): the Math Gym screens Minh compares with SML, at SML's sizes (laptop 1280×800,
// iPad 1180×820 for Present, phone 390 for Control). Run with FONTS=1 SHOTS=<dir> for the real web fonts.
const { setup, login, practise, homeOpen } = require('./h');
const { TEACHER } = require('./server');
const path = require('path'), DIR = process.env.SHOTS || path.join(__dirname, '.work', 'parity');
require('fs').mkdirSync(DIR, { recursive: true });
const snap = (p, n, full) => p.screenshot({ path: path.join(DIR, n + '.png'), fullPage: !!full });
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    srv('hwPublish', TEACHER, { title: 'Labels homework', target: 'st:FX-T03', qids: ['FX-001', 'FX-007'], due: '2099-01-01' });
    const sp = (await E.newPage()).page; await sp.setViewportSize({ width: 1280, height: 800 });
    await sp.goto(E.url); await sp.waitForSelector('#login-code'); await sp.waitForTimeout(800); await snap(sp, 'mg_01_signin');
    await login(sp, E.url, 'FX-T03'); await homeOpen(sp, 'TRIG.RT.LABEL'); await sp.waitForTimeout(500); await snap(sp, 'mg_02_home');
    await practise(sp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 5);
    for (let i = 1; i <= 5; i++) {
      await sp.waitForFunction(() => S.cur && S.spec && !S.busy && document.querySelector('#q-check'));
      const mcq = await sp.evaluate(() => S.cur.q.type === 'mcq'), k = await sp.evaluate(() => String(S.spec.k[0]));
      if (i === 1) { await sp.waitForTimeout(400); await snap(sp, 'mg_03_question'); }
      if (mcq) await sp.click(`.ch[data-l="${i === 2 ? (k === 'A' ? 'B' : 'A') : k}"]`); else await sp.fill('#q-num', i === 2 ? '9.99' : k);
      await sp.click('#q-check');
      if (i === 2) { await sp.waitForFunction(() => /try left/.test(document.querySelector('#q-fb').textContent)); if (mcq) await sp.click(`.ch[data-l="${k}"]`); else await sp.fill('#q-num', k); await sp.click('#q-check'); }
      await sp.waitForSelector(i === 5 ? '#q-res' : '#q-next'); if (i < 5) await sp.click('#q-next');
    }
    await sp.click('#q-res'); await sp.waitForSelector('#hw-main .sm-scores'); await sp.waitForTimeout(400); await snap(sp, 'mg_04_result');
    await sp.click('#scr-hw [data-hw="history"]'); await sp.waitForSelector('.sm-hist'); await snap(sp, 'mg_06_history');
    await sp.evaluate(() => openSkills()); await sp.waitForSelector('#ms-list .lad'); await snap(sp, 'mg_05_myskills', true);
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1280, height: 800 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh'); await tp.waitForTimeout(400); await snap(tp, 'mg_07_teacher_home');
    await tp.click('[data-tab="hw"]'); await tp.waitForSelector('#hw-new'); await tp.click('#hw-new'); await tp.waitForSelector('#hwb-to');
    await tp.selectOption('#hwb-to', 'st:FX-T01'); await tp.waitForSelector('#hwb [data-preview]'); await snap(tp, 'mg_11_builder');
    // go over: an assignment answered by FX-T03
    const set = srv('hwStart', 'FX-T03', gas().table('Assignments')[0].assignment_id, 'dev');
    srv('hwSubmit', 'FX-T03', set.set_id, { copy: set.copy, state: { ans: { 'FX-001': 'A', 'FX-007': key('FX-007') }, t: { 'FX-001': 20, 'FX-007': 20 }, at: { 'FX-001': 10, 'FX-007': 10 } } });
    await tp.evaluate(a => { TB.target = ''; TB.scope = 'a:' + a; T.tab = 'go'; openTeacher(true); }, gas().table('Assignments')[0].assignment_id); await tp.waitForSelector('#t-main [data-gorow]'); await tp.click('#t-main [data-gorow]'); await tp.waitForSelector('#scr-go.on #go-card .stem'); await tp.waitForTimeout(400); await snap(tp, 'mg_08_goover');
    srv('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
    srv('nextQuestion', 'FX-T01', { teacher: gas().table('Teacher_Sessions').slice(-1)[0].session_id });
    const ip = (await E.newPage()).page; await ip.setViewportSize({ width: 1180, height: 820 });
    await login(ip, E.url, TEACHER); await ip.waitForSelector('#t-refresh');
    await ip.click('[data-tab="with"]'); await ip.waitForSelector('[data-wpresent="FX-T01"]'); await ip.click('[data-wpresent="FX-T01"]'); await ip.waitForSelector('#scr-tp.on #tp-card .stem');
    await ip.waitForTimeout(400); await snap(ip, 'mg_09_present');
    const cp = (await E.newPage('phone')).page;
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await cp.click('[data-tab="with"]'); await cp.waitForSelector('[data-wcontrol="FX-T01"]'); await cp.click('[data-wcontrol="FX-T01"]'); await cp.waitForSelector('#tc-upnext .upn li');
    await cp.waitForTimeout(400); await snap(cp, 'mg_10_control');
  } catch (e) { console.error(e); } finally { await E.close(); }
})();
