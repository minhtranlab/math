// #123 browser (made-up library_123): a small crop shows 260 px wide on a phone (tap still enlarges); an accepted decimal
// (0.25 for 1/4) is right on the page. Shot T123_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_123');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const ST = 'FX-T03';
    const begin = (qid, subs) => { const o = gas().table('Teacher_Sessions').find(x => x.student_code === ST && x.status === 'open'); if (o) srv('tsClose', TEACHER, o.session_id); srv('tsStart', TEACHER, ST, subs, 'E', '', qid, 'revise', ''); };
    const { page: qp } = await E.newPage('phone');
    await login(qp, E.url, ST); await qp.waitForSelector('#scr-home.on');
    const open = async (qid, subs) => { begin(qid, subs); await qp.evaluate(() => goHome()); await qp.waitForSelector('[data-start="teacher"]'); await qp.click('[data-start="teacher"]');
      await qp.waitForFunction(q => S.cur && S.cur.q && S.cur.q.qid === q, qid); await sleep(500); };
    await open('FX-S03', ['GEO.ANG.SYM.LR']);
    const w = await qp.$eval('#q-card .fig img', i => Math.round(i.getBoundingClientRect().width));
    check(w === 260, 'small crop (340 px, ½ = 170) shown 260 px wide on the phone (' + w + ')');
    await shot(qp, 'T123_01_small_figure_260_phone');
    await qp.click('#q-card .fig img'); await sleep(300);
    check(await qp.evaluate(() => document.getElementById('figz').classList.contains('on')), 'tap → full screen');
    await qp.keyboard.press('Escape');
    await open('FX-S01', ['PROB.BASIC.SINGLE']);
    await qp.waitForSelector('#q-card .mqans'); await sleep(300);
    await qp.evaluate(() => document.getElementById('q-num')._mf.latex('0.25'));
    await qp.click('#q-check'); await qp.waitForSelector('#q-fb .fb');
    check(await qp.$('#q-fb .fb.ok') !== null, 'FX-S01 (1/4): the accepted decimal 0.25 → ✓ Correct on the page');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ') : ''));
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(summary() ? 1 : 0);
})();
