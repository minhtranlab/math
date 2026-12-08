// #102 browser (made-up library_102): the teacher's Path pack buttons stay lit and limit the items ("0580 · 46, 47"), the GCSE
// button clears them; on a phone the student answers a COLUMN VECTOR (two boxes stacked), an algebraic fraction left as two
// fractions gets the simplest-form message (try not used), a figure fits the phone and zooms. Shots T102_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_102');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    console.log('1. teacher (iPad): profile → Path → 0580 packs 46 + 47 → Save');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(c => openProfile(c), 'FX-T01'); await tp.waitForSelector('.pfhead');
    await tp.click('details.pfsec[data-pf="path"] > summary'); await tp.waitForSelector('#pa-tree');
    await tp.click('[data-papack="46"]'); await tp.click('[data-papack="47"]'); await tp.click('[data-papack="47"]'); await tp.waitForTimeout(150);
    const a = await tp.evaluate(() => ({ on: [...document.querySelectorAll('.papk.on')].map(x => x.getAttribute('data-papack')), hint: document.getElementById('pa-flhint').textContent,
      ticks: [...document.querySelectorAll('#pa-tree input[data-pasub]:checked')].map(x => x.getAttribute('data-pasub')).sort() }));
    check(a.on.join(',') === '46,47', 'pack buttons 46 + 47 lit (pressing 47 again keeps it): ' + a.on.join(', '));
    check(/0580 items of Pack 46, 47/.test(a.hint) && a.ticks.join(',') === 'STAT.CEN.GROUP,STAT.GRA.CUMFREQ,STAT.GRA.HISTFD', 'hint "' + a.hint.slice(0, 90) + '…"; 3 STAT sub-skills ticked');
    await tp.evaluate(() => { document.querySelectorAll('#pa-tree details').forEach(d => { if (d.querySelector('input[data-pasub]:checked')) d.open = true; }); document.querySelector('.pathed').scrollIntoView(); });
    await shot(tp, 'T102_01_path_packs_46_47_ipad');
    await tp.click('#pa-save'); await tp.click('#pa-yes'); await tp.waitForFunction(() => /Saved/.test(document.getElementById('pa-msg').textContent));
    const msg = await tp.textContent('#pa-msg');
    check(gas().table('Students').find(s => s.student_code === 'FX-T01').path_filter === '0580:Extended|p:46,47' && /0580 · 46, 47 only/.test(msg), 'Save → path_filter "0580:Extended|p:46,47" · "' + msg + '"');
    await tp.evaluate(c => openProfile(c), 'FX-T01'); await tp.waitForSelector('.pfhead'); await sleep(300);
    if (!(await tp.evaluate(() => document.querySelector('details.pfsec[data-pf="path"]').open))) await tp.click('details.pfsec[data-pf="path"] > summary');
    await tp.waitForSelector('#pa-tree');
    check((await tp.$$eval('.papk.on', xs => xs.map(x => x.getAttribute('data-papack')))).join(',') === '46,47' && /0580 · 46, 47 only/.test(await tp.textContent('#pa-sum')), 'opened again: 46 + 47 still lit; summary "' + await tp.textContent('#pa-sum') + '"');
    await tp.click('[data-paexam="0580:Extended"]'); await tp.waitForTimeout(100);
    check((await tp.$$('.papk.on')).length === 0 && /GCSE 0580 · Extended past-paper items/.test(await tp.textContent('#pa-flhint')), 'GCSE 0580 · Extended button → no pack lit, every 0580 item');
    console.log('2. student (phone): Home shows only the pack items');
    const { page: sp } = await E.newPage('phone');
    await login(sp, E.url, 'FX-T01'); await sp.waitForSelector('#scr-home.on');
    const home = await sp.textContent('#scr-home');
    check(/Histograms|histogram/i.test(home) || /Statistics/.test(home), 'Home: the STAT path');
    check(!/0580|GCSE|Cambridge|Pack 4/.test(home), 'no exam / pack name on the student\'s Home');
    await shot(sp, 'T102_02_home_path_phone');
    console.log('3. column vector on a phone');
    const ST = 'FX-T03';
    const begin = (qid, subs) => { const o = gas().table('Teacher_Sessions').find(x => x.student_code === ST && x.status === 'open'); if (o) srv('tsClose', TEACHER, o.session_id); srv('tsStart', TEACHER, ST, subs, 'E', '', qid, 'revise', ''); };
    const { page: qp } = await E.newPage('phone');
    await login(qp, E.url, ST); await qp.waitForSelector('#scr-home.on');
    const open = async (qid, subs) => { begin(qid, subs); await qp.evaluate(() => goHome()); await qp.waitForSelector('[data-start="teacher"]'); await qp.click('[data-start="teacher"]');
      await qp.waitForFunction(q => S.cur && S.cur.q && S.cur.q.qid === q, qid); await sleep(400); };
    await open('FX-Q07', ['VEC.COL.WRITE']);
    const cvs = await qp.$$eval('#q-card .cvec input.cv', xs => xs.map(x => { const r = x.getBoundingClientRect(); return { y: Math.round(r.top), x: Math.round(r.left), h: Math.round(r.height) }; }));
    check(cvs.length === 2 && cvs[1].y > cvs[0].y + 20 && Math.abs(cvs[1].x - cvs[0].x) < 3 && cvs.every(c => c.h >= 44), 'two boxes stacked (top / bottom, ≥ 44 px tall)');
    check(await qp.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-cv') === '0'), 'the top box has the focus');
    await qp.keyboard.type('3'); await qp.keyboard.press('Enter'); await qp.keyboard.type('-3');
    check((await qp.inputValue('#q-num')) === '(3, -3)', 'Enter moves down; the answer sent is "' + await qp.inputValue('#q-num') + '"');
    await shot(qp, 'T102_03_column_vector_phone');
    await qp.click('#q-check'); await qp.waitForSelector('#q-fb .fb.ok');
    check(true, 'Check → ✓ Correct');
    console.log('4. algebraic fraction: two fractions left → simplest-form message, the try is not used');
    await open('FX-Q08', ['ALG.FRAC.ADDALG']);
    await qp.waitForSelector('#q-card .mqans'); await sleep(300);
    await qp.evaluate(() => { const i = document.getElementById('q-num'); i._mf.latex('\\frac{2}{x-1}+\\frac{3}{x+1}'); });
    await qp.click('#q-check'); await qp.waitForSelector('#q-fb .fb.form');
    const fm = await qp.textContent('#q-fb'), tr = await qp.evaluate(() => (S.cur.tries || []).length);
    check(/Right value — now write it in simplest form\./.test(fm) && tr === 0, '"' + fm.trim() + '" (tries used: ' + tr + ')');
    await shot(qp, 'T102_04_single_fraction_form_phone');
    await qp.evaluate(() => { const i = document.getElementById('q-num'); i._mf.latex('\\frac{5x-1}{x^2-1}'); });
    await qp.click('#q-check'); await qp.waitForSelector('#q-fb .fb.ok');
    check(true, 'then (5x − 1)/(x² − 1) → ✓ Correct');
    console.log('5. a figure on the phone: fits the screen, tap = zoom');
    await open('FX-Q03', ['STAT.GRA.CUMFREQ']);
    const fw = await qp.evaluate(() => { const i = document.querySelector('#q-card .fig img'); return i ? { w: Math.round(i.getBoundingClientRect().width), vw: window.innerWidth, src: i.src.slice(0, 22) } : null; });
    check(fw && fw.w <= fw.vw && fw.w >= 200 && fw.src === 'data:image/png;base64,', 'figure ' + (fw && fw.w) + ' px wide on a ' + (fw && fw.vw) + ' px phone (PNG data URL)');
    await qp.click('#q-card .fig img'); await sleep(400);
    const z = await qp.evaluate(() => { const b = document.getElementById('figz'); return !!b && b.classList.contains('on') && /^data:image\/png/.test((document.getElementById('figz-img') || {}).src || ''); });
    check(z, 'tap on the figure → the zoom view opens');
    await shot(qp, 'T102_05_figure_zoom_phone');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ') : ''));
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(summary() ? 1 : 0);
})();
