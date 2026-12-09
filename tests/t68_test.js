// #68 (made-up FX1 + FX9 statistics fixture, real 5-map Skills.gs): topics seeded (Number / Quadratics with no questions stay
// hidden from students), new mistake labels, units + money in answers, the eye panel has Example (n) + Khan, tick a whole
// topic / skill ("x of y ticked") in the builder, Practise with teacher and the student home, tap a figure → full-screen zoom.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_stat');
const { setup, login, check, summary, shot } = require('./h');
const { wTick, wOpen } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    console.log('server');
    gas().fresh(); const M = gas().ctx.SKILLMAP_;
    const tops = {}; M.rows.forEach(r => { tops[r.topic_name] = (tops[r.topic_name] || 0) + 1; });
    check(M.rows.length === 387 && tops.Statistics === 33 && tops.Number === 26 && tops.Quadratics === 23, 'Skills: 387 sub-skills — ' + Object.keys(tops).map(k => k + ' ' + tops[k]).join(' · '));
    check(M.rows.filter(r => /^STAT\./.test(r.subskill) && r.calc === 'stats').length >= 2, 'statistics: calculator "stats" on the SD / stats sub-skills');
    check(/^[A-Z][a-z]/.test(M.mistakes.forgot_sqrt || '') && Object.keys(M.mistakes).length >= 250, 'mistake labels = the plain-English set (#69): "' + M.mistakes.forgot_sqrt + '" (' + Object.keys(M.mistakes).length + ')');
    const home = srv('homeData', 'FX-T01'), names = home.tree.map(t => t.name || t.topic_name);
    check(names.includes('Statistics') && !names.includes('Number') && !names.includes('Quadratics'), 'student Home tree: Statistics shows; Number / Quadratics (0 questions) hidden — ' + names.join(' · '));
    const pv = srv('teacherPreview', TEACHER, 'TRIG.RT.LABEL', '', []);
    check(pv.ok && typeof pv.n_ex === 'number' && 'khan' in pv, 'eye panel data: n_ex ' + pv.n_ex + ' + khan links');

    console.log('teacher (iPad): builder topic tick, Practise with teacher topic tick, eye → Example + Khan');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(() => { T.tab = 'hw'; openTeacher(true); }); await tp.waitForSelector('#hw-new'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb-to');
    await tp.selectOption('#hwb-to', 'st:FX-T01'); await tp.waitForSelector('#hwb details.bt-t');
    const stat = await tp.evaluateHandle(() => [...document.querySelectorAll('#hwb details.bt-t')].find(d => /Statistics/.test(d.querySelector('summary').textContent)));
    const nOn = await stat.evaluate(d => d.querySelectorAll('input.tt-sub:not([disabled])').length);
    await (await stat.$('summary input.tt-all')).click();
    const st1 = await stat.evaluate(d => ({ open: d.open, n: d.querySelectorAll('input.tt-sub:checked').length, opts: d.querySelectorAll('.hwopts:not(.hidden)').length, cnt: d.querySelector('summary .tt-cnt').textContent }));
    check(nOn >= 3 && st1.n === nOn && st1.opts === nOn && st1.cnt === nOn + ' of ' + nOn + ' ticked' && !st1.open, 'builder: the Statistics topic tick ticks its ' + nOn + ' sub-skills with questions (options shown), "' + st1.cnt + '", the topic stays folded');
    const sk = await stat.evaluateHandle(d => [...d.querySelectorAll('details.bt-k')].find(k => k.querySelector('input.tt-sub:not([disabled])')));
    await stat.evaluate((d, k) => { d.open = true; k.open = true; }, sk);
    await (await sk.$('summary input.tt-all')).click();
    const st2 = await stat.evaluate(d => ({ all: d.querySelector('summary input.tt-all').indeterminate, cnt: d.querySelector('summary .tt-cnt').textContent }));
    check(st2.all && /of \d+ ticked/.test(st2.cnt), 'un-tick one skill → the topic tick is half-ticked, "' + st2.cnt + '"');
    await shot(tp, 'T68_01_builder_topic_tick_ipad');
    await tp.evaluate(() => { T.tab = 'with'; openTeacher(true); }); await tp.waitForSelector('[data-wform]'); await tp.click('[data-wform="FX-T01"]'); await tp.waitForSelector('#w-panel .tt-grp'); await tp.click('[data-wnone]');
    const wg = await tp.evaluateHandle(() => [...document.querySelectorAll('#w-panel details.tt-grp')].find(g => /Statistics/.test(g.querySelector('summary').textContent)));
    await (await wg.$(':scope > summary input.tt-all')).click();
    const w1 = await wg.evaluate(g => ({ n: g.querySelectorAll('input[data-wsub]:checked').length, y: g.querySelectorAll('input[data-wsub]:not([disabled])').length, sk: [...g.querySelectorAll('details.ts-grp > summary input.tt-all')].filter(x => x.checked).length, closed: !g.open, cnt: g.querySelector('.tt-cnt').textContent }));
    check(w1.n === w1.y && w1.n >= 3 && w1.sk >= 1 && w1.closed && /of \d+ ticked/.test(w1.cnt), 'Practise with teacher → Assign: the topic tick ticks ' + w1.n + ' sub-skills, the skill ticks follow, "' + w1.cnt + '"');
    await wOpen(tp, 'STAT.CEN.LIST'); await tp.click('#w-panel [data-preview="STAT.CEN.LIST"]'); await tp.waitForSelector('#pv-modal:not(.hidden) .pvlinks');
    check(/Example \(\d+\)|No examples yet/.test(await tp.textContent('.pvlinks')), 'eye panel: "' + (await tp.textContent('.pvlinks')).replace(/\s+/g, ' ').trim().slice(0, 60) + '"');
    await shot(tp, 'T68_02_eye_panel_example_khan_ipad');
    await tp.click('#pv-x');

    console.log('student (phone): home topic tick + tap-to-zoom');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T01'); await sp.waitForSelector('#scr-home.on .ptree');
    const tg = await sp.evaluateHandle(() => [...document.querySelectorAll('#home-list details.ptopic')].find(d => /Trigonometry/.test(d.querySelector('summary').textContent)));
    await (await tg.$('summary input.tt-all')).click();
    const h1 = await tg.evaluate(d => ({ n: d.querySelectorAll('input.pstick:checked').length, y: d.querySelectorAll('input.pstick').length, cnt: d.querySelector('summary .tt-cnt').textContent }));
    check(h1.n === h1.y && h1.y >= 2 && new RegExp(h1.n + ' ticked').test(await sp.textContent('#ps-bar')), 'Home: the Trigonometry topic tick ticks ' + h1.n + ' sub-skills, the bar says "' + (await sp.textContent('#ps-bar')).replace(/\s+/g, ' ').trim().slice(0, 40) + '"');
    await shot(sp, 'T68_03_home_topic_tick_phone');
    await sp.click('#ps-clear').catch(() => {});
    await sp.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await sp.waitForSelector('#q-check');
    const hasFig = await sp.$('#q-card .fig img');
    if (!hasFig) await sp.evaluate(() => { const d = document.createElement('div'); d.className = 'fig'; d.innerHTML = '<img alt="grid" src="data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#fff" stroke="#000"/><path d="M0 100H300M150 0V200" stroke="#888"/></svg>') + '">'; document.querySelector('#q-card .stem').after(d); });
    await sp.click('#q-card .fig img'); await sp.waitForSelector('#figz.on #figz-img');
    check(await sp.evaluate(() => getComputedStyle(document.getElementById('figz')).position === 'fixed' && document.getElementById('figz').getBoundingClientRect().width >= innerWidth - 1), 'tap a figure → full screen');
    const bx = await (await sp.$('#figz .figz-st')).boundingBox(), cx = bx.x + bx.width / 2, cy = bx.y + bx.height / 2;
    await sp.touchscreen.tap(cx, cy); await sp.waitForTimeout(120); await sp.touchscreen.tap(cx, cy); await sp.waitForTimeout(200);
    check(await sp.evaluate(() => FZ.s > 2), 'double-tap → zoom ×' + (await sp.evaluate(() => FZ.s)));
    await sp.evaluate(() => { FZ.s = 4; figZoomApply(); });
    await shot(sp, 'T68_04_figure_zoom_phone');
    await sp.click('#figz-x'); check(!(await sp.$('#figz.on')) && !!(await sp.$('#q-check')), '× closes, back on the question');
    await sp.click('[data-host="q-work"] [data-tool="pen"]'); await sp.waitForSelector('#pen-bar:not([hidden])');
    const fb = await (await sp.$('#q-card .fig img')).boundingBox(); await sp.mouse.click(fb.x + 20, fb.y + 20);
    check(!(await sp.$('#figz.on')), 'with the pen on, a tap on the figure draws (no zoom)');
    await sp.evaluate(() => penSet(false));
    await sp.evaluate(() => { const st = document.querySelector('#q-card .stem'); st.insertAdjacentHTML('beforeend', '<svg id="t77svg" viewBox="0 0 420 310" width="420" height="310" role="img" aria-label="cumulative frequency curve" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="10" width="400" height="290" fill="#fff" stroke="#000"/><path d="M20 290 L400 20" stroke="#0f766e"/></svg>'); });
    await sp.click('#t77svg'); await sp.waitForSelector('#figz.on #figz-img');
    const zs = await sp.evaluate(() => new Promise(ok => { const im = document.getElementById('figz-img'); const go = () => ok([im.src.slice(0, 18), im.naturalWidth, im.alt]); im.complete && im.naturalWidth ? go() : im.onload = go; }));
    check(zs[0] === 'data:image/svg+xml' && zs[1] === 840 && /cumulative/.test(zs[2]), '#77: a chart drawn in the question (inline SVG, Statistics) zooms too (' + zs.join(' · ') + ')');
    await sp.click('#figz-x');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
