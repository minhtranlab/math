// #215 in the browser (made-up FX1 + FX215): the teacher (iPad) — the Students list prefetches the student pages, a page seen
// before opens from the browser copy (no wait), Back is instant; the path panel = Course · Suggestions · Customize (no 0580
// pack row); the Practice with teacher picker shows only the path ("Show all topics" for the rest) + Length 5; the student
// (phone) — Refresh at the top, the hint at once, "k / 5" on the bar, the summary opens by itself after the 5th. Shots T215_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_215');
const { setup, login, check, summary, shot, sleep } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; };
    const key = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const ST = 'FX-T03';
    gas().fresh(); gas().call('teacherSetPath', [TEACHER, ST, ['TRIG.RT.CALC', 'TRIG.RT.LABEL'], true, '']);

    console.log('1. teacher (iPad): Students → a student page → Back → the same page again');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard2');
    await tp.waitForFunction(c => SWR.get('t|studentProfile|' + c), ST, { timeout: 20000 });
    check(true, 'the Students list fetched the student pages in the background (prefetch)');
    E.st.latency = 1500;                                                     // a slow Google from here on
    let t0 = Date.now(); await tp.click(`[data-profile="${ST}"]`); await tp.waitForSelector('.pfhead'); let ms = Date.now() - t0;
    check(ms < 1000, 'a prefetched student page opens at once (' + ms + ' ms, server 1.5 s)');
    check(/Updating…/.test(await tp.textContent('#t-refresh')), 'meanwhile it asks the server again ("Updating…")');
    await tp.waitForFunction(() => /^Refresh$/.test(document.getElementById('t-refresh').textContent), null, { timeout: 15000 });
    t0 = Date.now(); await tp.click('#pf-back'); await tp.waitForSelector('.tcard2'); ms = Date.now() - t0;
    check(ms < 1000, 'Back to Students: at once from the copy (' + ms + ' ms)');
    E.st.latency = 0;
    await tp.click(`[data-profile="${ST}"]`); await tp.waitForSelector('.pfhead');

    console.log('2. the path panel: Course · Suggestions · Customize');
    await tp.evaluate(() => { const d = document.querySelector('details.pfsec[data-pf="path"]'); if (d && !d.open) d.querySelector('summary').click(); });
    await tp.waitForSelector('#pa-cust');
    const parts = await tp.$$eval('.pathed .papart', xs => xs.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    check(parts.length === 3 && /^1 · Course/.test(parts[0]) && /^2 · Suggestions/.test(parts[1]) && /^3 · Customize/.test(parts[2]), 'three parts: ' + parts.join(' | '));
    check(!(await tp.$('#pa-pkrow')) && !(await tp.$('[data-papack]')), 'no "0580 packs" row in the path panel');
    check(!(await tp.$eval('#pa-cust', d => d.open)), 'Customize (the tree) is folded');
    await shot(tp, 'T215_01_path_panel_ipad', '#pa-cust');
    await tp.click('#pa-cust > summary'); await tp.waitForSelector('#pa-tree');
    check(await tp.$eval('#pa-cust', d => d.open), 'tap Customize → the tree');

    console.log('3. Practice with teacher: path only + Length');
    await goTab(tp, 'with'); await tp.waitForSelector(`[data-wform="${ST}"]`); await tp.click(`[data-wform="${ST}"]`); await tp.waitForSelector('#w-tree');
    let subs = await tp.$$eval('#w-tree input[data-wsub]', xs => xs.map(x => x.getAttribute('data-wsub')));
    check(subs.slice().sort().join(',') === 'TRIG.RT.CALC,TRIG.RT.LABEL', 'the picker shows only the path: ' + subs.join(', '));
    await tp.click('[data-alltop="w"]'); await tp.waitForSelector('#w-tree');
    subs = await tp.$$eval('#w-tree input[data-wsub]', xs => xs.map(x => x.getAttribute('data-wsub')));
    check(subs.length > 5, '"Show all topics" → every sub-skill of the map (' + subs.length + ')');
    await tp.click('[data-alltop="w"]'); await tp.waitForSelector('#w-tree');
    await tp.evaluate(() => { const x = document.querySelector('#w-tree input[data-wsub="TRIG.RT.CALC"]'); x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); tickSync(document.getElementById('w-panel')); wSum(); });
    await tp.click('[data-wlen="5"]');
    check(/5 questions/.test(await tp.textContent('#w-sum')), 'Length 5 → the Start bar: "' + (await tp.textContent('#w-sum')).trim() + '"');
    await shot(tp, 'T215_02_picker_path_only_ipad', '#w-panel');
    await tp.click('#w-start'); await tp.waitForSelector(`[data-wpresent="${ST}"]`);
    check(Number(gas().table('Teacher_Sessions').filter(r => r.student_code === ST && r.status === 'open')[0].n_max) === 5, 'started with n_max 5');

    console.log('4. the student (phone): Refresh · k / 5 · the hint at once · the summary by itself');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('[data-start="teacher"]');
    check(!!(await sp.$('#scr-home .srefresh')), 'Home: a Refresh button at the top');
    await sp.click('#scr-home .srefresh'); await sp.waitForSelector('[data-start="teacher"]');
    await sp.click('[data-start="teacher"]'); await sp.waitForFunction(() => S.cur && !S.cur.pending && document.querySelector('#q-stem'));
    check((await sp.textContent('#q-pos')).trim() === '1 / 5 ▴', 'the bar: "' + (await sp.textContent('#q-pos')).trim() + '"');
    E.st.latency = 2000;
    t0 = Date.now(); await sp.click('#q-hint'); await sp.waitForSelector('#q-hintbox .hint'); ms = Date.now() - t0;
    check(ms < 800, 'Hint shows at once (' + ms + ' ms, server 2 s)');
    await sp.waitForFunction(() => true); await sleep(2600);
    E.st.latency = 0;
    check(gas().table('Hints').length === 1, 'the press is still logged (Hints: ' + gas().table('Hints').length + ')');
    await shot(sp, 'T215_03_student_hint_phone');
    for (let i = 1; i <= 5; i++) {
      await sp.waitForFunction(() => S.cur && !S.cur.pending && S.spec, null, { timeout: 20000 });
      const qid = await sp.evaluate(() => S.cur.q.qid);
      await sp.evaluate(k => numBoxSet(document.getElementById('q-num'), k), key(qid));
      await sp.click('#q-check');
      if (i < 5) { await sp.waitForSelector('#q-next'); await sp.click('#q-next'); await sp.waitForFunction(q => S.cur && S.cur.q.qid !== q && !S.cur.pending, qid, { timeout: 20000 }); check((await sp.textContent('#q-pos')).trim() === (i + 1) + ' / 5 ▴', 'question ' + (i + 1) + ': "' + (await sp.textContent('#q-pos')).trim() + '"'); }
    }
    await sp.waitForSelector('#q-res'); check(true, 'the 5th: "See results"');
    await sp.waitForSelector('#scr-hw.on #hw-main .rpage, #scr-hw.on #hw-main table', { timeout: 15000 });
    check(true, 'the summary opens by itself after the 5th question');
    await shot(sp, 'T215_04_student_summary_phone');
    check(gas().table('Teacher_Sessions').filter(r => r.student_code === ST && r.n_max === 5)[0].status === 'closed', 'the practice is closed');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
