// #16 "Learn on Khan" + source line (made-up FX1, skill map v1.1 in Skills.gs): home rows, the practice screen and My skills
// show ONE video + ONE exercise (or the article) for students — no button when a sub-skill has none; teacher-only links only
// on the teacher side (Assign path, Go over); "Source: Corbettmaths" under the question; Swap shows a non-ticked level.
const { setup, shot, login, check, summary, practise } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const sp = (await E.newPage()).page, tp = (await E.newPage()).page;
    const map = E.st.gas.ctx.SKILLMAP_;
    check(/TRIG v1\.7/.test(map.version) && map.rows.length === 388 && map.rows.some(r => r.subskill === 'PYTH.THM.CONVERSE'), 'Skills.gs = 14 skill maps (388 sub-skills, PYTH.THM.CONVERSE)');
    const seed = E.st.gas.table('Skills');
    check(seed.length === 388 && seed.some(r => r.subskill === 'TRIG.RT.COMPLEMENT'), 'Skills seed: 388 rows incl. TRIG.RT.COMPLEMENT');
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    const rowK = async id => sp.$eval(`#home-list [data-psub="${id}"]`, r => { const d = r.querySelector('details.khan'); return d ? [...d.querySelectorAll('a')].map(a => a.textContent.split(':')[0]) : null; }).catch(() => 'no row');
    check(JSON.stringify(await rowK('TRIG.RT.LABEL')) === '["📄 Article"]', 'home: LABEL → "Learn on Khan" with the article only (no good video/exercise)');
    const sn = await rowK('TRIG.RT.SIDE_NUM');
    check(Array.isArray(sn) && sn.length <= 2 && sn.every(x => /Video|Exercise/.test(x)), 'home: SIDE_NUM → at most one video + one exercise (' + (sn || []).join(', ') + ')');
    const none = map.rows.filter(r => !r.khan || !r.khan.s.length).map(r => r.subskill);
    const brRow = await sp.$eval('#home-list', (el, id) => { const r = el.querySelector('[data-psub="' + id + '"]'); return r ? !!r.querySelector('details.khan') : 'missing'; }, 'TRIG.BR.READ');
    check(none.includes('TRIG.BR.READ') && brRow === false, 'home: TRIG.BR.READ has no good Khan link → no button');
    const hrefs = await sp.$$eval('details.khan a', as => as.map(a => [a.href, a.target]));
    check(hrefs.length && hrefs.every(([h, t]) => /^https:\/\/www\.khanacademy\.org\//.test(h) && t === '_blank'), 'links: khanacademy.org only, open in a new tab');
    const teacherOnly = map.rows.flatMap(r => (r.khan ? r.khan.t : []).map(l => l.url));
    const studentUrls = map.rows.flatMap(r => (r.khan ? r.khan.s : []).map(l => l.url)), onlyT = teacherOnly.filter(u => !studentUrls.includes(u));
    check(onlyT.length > 0 && !(await sp.$$eval('a', as => as.map(a => a.href))).some(h => onlyT.includes(h)), 'no teacher-only link anywhere on the student page (' + onlyT.length + ' links are teacher-only)');
    await practise(sp, 'TRIG.RT.LABEL');
    check(/Learn on Khan/.test(await sp.textContent('#q-khan')), 'practice screen: "Learn on Khan" under the sub-skill name');
    await sp.click('#q-khan summary'); await shot(sp, 'T16_01_practice_khan');
    check(await sp.evaluate(() => srcLine({ source_display: 'Source: Corbettmaths' })) === '<p class="srcline">Source: Corbettmaths</p>' && await sp.evaluate(() => srcLine({ source_display: '' })) === '', 'source line: "Source: Corbettmaths" for Corbett items, nothing otherwise');
    check(E.st.gas.ctx.clientQuestion_({ qid: 'X', type: 'mcq', stem_html: '', choices: [], source_display: 'Source: Corbettmaths', source: { private: true, file: 'x' } }).source_display === 'Source: Corbettmaths' &&
          !('source' in E.st.gas.ctx.clientQuestion_({ qid: 'X', source: { private: true } })), 'server: only source_display goes to the browser, never the source record');
    await sp.click('#scr-q .qexit'); await sp.waitForSelector('#scr-home.on .ptree');
    await sp.click('[data-go="skills"].btn'); await sp.waitForSelector('#ms-list .ms9-r');
    await sp.evaluate(() => { document.querySelectorAll('.ms9-r').forEach(b => { MS.open[b.dataset.ms9] = 1; }); msDraw(); });   // #216 1D: Khan links sit in the opened rows
    check((await sp.$$('#ms-list details.khan')).length >= 2, 'My skills: "Learn on Khan" on the rows that have links');
    await shot(sp, 'T16_02_myskills_khan');
    console.log('teacher side');
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh');
    check(!(await tp.$('[data-tab="path"]')), '#71 C: no Assign path tab (its "Khan links" went with it; Go over still has them)');
    E.st.gas.call('hwPick', [TEACHER, { target: 'st:FX-T01', topics: [{ code: 'TRIG.RT.LABEL', n: 2, diffs: 'H' }] }]);
    await goTab(tp, 'hw'); await tp.waitForSelector('#hw-new'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb-to');
    await tp.selectOption('#hwb-to', 'st:FX-T01'); await tp.waitForFunction(() => /new\)/.test((document.querySelector('#hwb') || {}).textContent || ''));
    await tp.evaluate(s => { let d = document.querySelector('#hwb [data-sub="' + s + '"]'); while (d && (d = d.parentElement && d.parentElement.closest('details.bt'))) d.open = true; }, 'TRIG.RT.LABEL'); await tp.check('[data-sub="TRIG.RT.LABEL"] [data-hwtick]'); await tp.fill('[data-sub="TRIG.RT.LABEL"] .nin', '2');
    await tp.uncheck('[data-sub="TRIG.RT.LABEL"] [data-d="E"]'); await tp.uncheck('[data-sub="TRIG.RT.LABEL"] [data-d="M"]'); await tp.check('[data-sub="TRIG.RT.LABEL"] [data-d="H"]');
    await tp.click('#hwb-pick'); await tp.waitForSelector('#hwb-pub');
    check(/not a ticked level/.test(await tp.textContent('#hwb-picked')) && /only 1 Hard available/.test(await tp.textContent('#hwb-picked')), 'Pick Hard ×2 (only 1 Hard): the filled item shows "Medium — not a ticked level"');
    await shot(tp, 'T16_04_swap_level');
    check(E.errors.length === 0, 'no page errors (' + E.errors.length + ')');
  } catch (e) { console.log('  ✗ FAIL: exception ' + e.stack); check(false, 'no exception'); }
  await E.close();
  process.exit(summary() ? 1 : 0);
})();
