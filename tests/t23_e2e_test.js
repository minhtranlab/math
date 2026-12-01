// #23 in the browser (made-up FXEX examples): student Example screen from the Home row (Basic / Harder, one step at a
// time, then the answer + common mistake, Show all, pen + Notes), the Example box at the top of the practice screen and
// "See example" after a wrong try (panel, the question stays), nothing in assignments; teacher view from Assign path and
// from Live: the same example with NO steps and NO answer + the book source + pen with Select. Screenshots → T23_*.
const { setup, sleep, shot, login, check, summary, practise, homeOpen } = require('./h');
const { TEACHER } = require('./server');
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' };
(async () => {
  const E = await setup();
  try {
    const gas = E.st.gas, sp = (await E.newPage()).page, tp = (await E.newPage()).page;
    console.log('student: Example screen');
    await login(sp, E.url, 'FX-T03'); await homeOpen(sp, 'TRIG.RT.LABEL');
    check(!!(await sp.$('#home-list [data-exopen="TRIG.RT.LABEL"]')) && !(await sp.$('#home-list [data-exopen="TRIG.RT.SIDE_NUM"]')), 'Home: "Example" button only on sub-skills that have examples');
    await sp.click('#home-list [data-exopen="TRIG.RT.LABEL"]'); await sp.waitForSelector('#scr-ex.on #ex-card .stem');
    const tabs = await sp.$$eval('#ex-tabs [data-extab]', b => b.map(x => x.textContent));
    check(tabs.join() === 'Basic,Harder' && /Basic made-up example/.test(await sp.textContent('#ex-card .stem')) && !!(await sp.$('#ex-card .fig img[src^="data:image/svg+xml"]')), 'Basic / Harder tabs; the question + figure');
    check((await sp.$$('#ex-card .exstep')).length === 0 && !(await sp.$('#ex-card .exans')) && /0 of 3 steps/.test(await sp.textContent('#ex-card')), 'nothing shown yet: "First step" (0 of 3)');
    await shot(sp, 'T23_01_example_start');
    await sp.click('[data-exnext]');
    check((await sp.$$('#ex-card .exstep')).length === 1 && /Step 1 · Look from the angle/.test(await sp.textContent('#ex-card .exstep')), '"First step" → step 1 (title + working)');
    await sp.click('[data-exnext]'); await sp.click('[data-exnext]');
    check((await sp.$$('#ex-card .exstep')).length === 3 && !(await sp.$('#ex-card .exans')) && /Show the answer/.test(await sp.textContent('[data-exnext]')), '"Next step" one at a time → 3 steps, then "Show the answer"');
    await sp.click('[data-exnext]');
    check(/Answer: \(a\) OPP = BC/.test(await sp.textContent('#ex-card .exans')) && /Common mistake: Choosing the side next to the angle/.test(await sp.textContent('#ex-card .exmis')) && !(await sp.$('[data-exnext]')), 'then the answer (parts a/b) + the common mistake line');
    await shot(sp, 'T23_02_example_all_steps');
    check(!/Made-up Book|FX-BOOK/.test(await sp.textContent('#scr-ex')), 'students never see the book source');
    await sp.click('[data-extab="1"]');
    check(/Harder made-up example/.test(await sp.textContent('#ex-card .stem')) && (await sp.$$('#ex-card .exstep')).length === 0, 'Harder tab: a new example, steps hidden again');
    await sp.click('[data-exall]');
    check((await sp.$$('#ex-card .exstep')).length === 2 && !!(await sp.$('#ex-card .exans')), '"Show all" → every step + the answer');
    await sp.click('[data-host="ex-work"] [data-tool="pen"]'); await sp.waitForSelector('#pen-bar:not([hidden])');
    check(await sp.evaluate(() => PEN.on && PEN.host && PEN.host.id === 'ex-work'), 'Pen works on the example');
    await sp.click('#pen-bar [data-pt="off"]');
    await sp.click('[data-host="ex-work"] [data-tool="notes"]'); await sp.waitForSelector('#notes-panel:not(.hidden)');
    check(true, 'Notes open on the example'); await sp.click('[data-close="notes"]');
    await sp.click('#ex-back'); await sp.waitForSelector('#scr-home.on');
    check(true, 'Back → Home');

    console.log('student: practice — Example box + "See example" after a wrong try');
    await practise(sp, 'TRIG.RT.LABEL');
    check(!!(await sp.$('#q-ex .exlink[data-exopen="TRIG.RT.LABEL"]')) && await sp.$eval('#q-ex', x => x.compareDocumentPosition(document.querySelector('#q-work')) & 4), '#46 practice screen: "Example" in the question bar, above the question');
    const aid = await sp.evaluate(() => S.cur.attempt_id), qid = await sp.evaluate(() => S.cur.q.qid);
    const wrong = await sp.evaluate(k => S.cur.q.choices.map(c => c.label).find(l => l !== k), KEY[qid]);
    await sp.click(`#q-card .ch[data-l="${wrong}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .seeex');
    check(/See example/.test(await sp.textContent('#q-fb')), 'wrong try → "See example"');
    await sp.click('#q-fb .seeex'); await sp.waitForSelector('#ex-panel:not(.hidden) #ex-pbody .stem');
    check(await sp.evaluate(a => S.cur && S.cur.attempt_id === a && document.querySelector('#scr-q').classList.contains('on') && !!document.querySelector('#q-check'), aid), 'the example opens in a panel; the question is still there (same attempt)');
    await sp.click('#ex-panel [data-exnext]');
    check((await sp.$$('#ex-pbody .exstep')).length === 1, 'step view in the panel');
    await shot(sp, 'T23_03_see_example_panel');
    await sp.click('#ex-pclose'); check(await sp.$eval('#ex-panel', p => p.classList.contains('hidden')), 'close the panel → back to the question');
    const right = KEY[qid]; await sp.click(`#q-card .ch[data-l="${right}"]`); await sp.click('#q-check'); await sp.waitForSelector('.fb.ok');
    check(true, 'the student answers on (try 2 right)');

    console.log('assignments: no example');
    const ha = gas.call('hwPublish', [TEACHER, { title: 'HW', target: 'st:FX-T03', qids: ['FX-001', 'FX-005'] }]).assignment_id;
    await sp.click('#scr-q .qexit'); await sp.waitForSelector(`[data-hwstart]`); await sp.click('[data-hwstart]'); await sp.waitForSelector('#set-card .stem');
    check(!(await sp.$('#scr-set [data-exopen]')) && !(await sp.$('#scr-set .exbox')), 'the assignment set has no Example box / "See example"');

    console.log('teacher: same example, no working');
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh');
    await tp.click('[data-tab="path"]'); await tp.waitForSelector('[data-texopen="TRIG.RT.LABEL"]');
    check(/Example \(2\)/.test(await tp.textContent('[data-texopen="TRIG.RT.LABEL"]')), 'Assign path: "Example (2)" on the sub-skill');
    await tp.click('[data-texopen="TRIG.RT.LABEL"]'); await tp.waitForSelector('#scr-tex.on #tex-card .stem');
    const tt = await tp.textContent('#scr-tex');
    check(/Basic made-up example/.test(tt) && !!(await tp.$('#tex-card .fig img')) && !(await tp.$('#scr-tex .exstep')) && !(await tp.$('#scr-tex [data-exnext]')) && !/OPP = BC|Look from the angle|Common mistake/.test(tt), 'teacher view: question + figure only — NO steps, NO answer');
    const vis = () => tp.$eval('#tex-card .exsrc', e => !e.hidden && e.offsetParent !== null);
    check(!(await vis()) && !/Made-up Book/.test(await tp.evaluate(() => document.querySelector('#scr-tex').innerText)) && !!(await tp.$('#tex-card [data-exinfo]')), '#28: the book source is hidden behind ⓘ');
    await tp.click('#tex-card [data-exinfo]');
    check(await vis() && /Made-up Book, p\.12, Example 3/.test(await tp.textContent('#tex-card .exsrc')), 'tap ⓘ → the book source shows');
    await shot(tp, 'T28_01_teacher_source_open');
    await tp.click('#tex-card [data-exinfo]');
    check(!(await vis()), 'tap ⓘ again → hidden');
    await tp.click('[data-textab="1"]'); await tp.waitForFunction(() => /Harder made-up/.test(document.querySelector('#tex-card').textContent));
    check(!(await tp.$('#tex-card [data-exinfo]')), 'an MSB-written example has no ⓘ');
    await tp.click('[data-textab="0"]'); await tp.waitForSelector('#tex-card [data-exinfo]');
    const tools = await tp.$$eval('[data-host="tex-work"] [data-tool]', b => b.map(x => x.getAttribute('data-tool')).join());
    check(tools === 'notes,pen,space,snap', 'explaining tools: Notes · Pen · More space · Snapshot');
    await tp.click('[data-host="tex-work"] [data-tool="pen"]'); await tp.waitForSelector('#pen-bar:not([hidden]) [data-pt="select"]');
    check(true, 'pen with Select (lasso)');
    await shot(tp, 'T23_04_teacher_example');
    await tp.click('#pen-bar [data-pt="off"]'); await tp.click('#tex-back'); await tp.waitForSelector('#scr-teacher.on');
    gas.call('tsStart', [TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '']);
    gas.call('nextQuestion', ['FX-T01', { teacher: gas.table('Teacher_Sessions').slice(-1)[0].session_id }]);
    await tp.click('[data-tab="with"]'); await tp.waitForSelector('[data-wpresent="FX-T01"]'); await tp.click('[data-wpresent="FX-T01"]'); await tp.waitForSelector('#scr-tp.on #tp-card .stem');
    check(!(await tp.$eval('#tp-ex', b => b.classList.contains('hidden'))), 'Present (was Live): an "Example" button for the student\'s sub-skill');
    await tp.click('#scr-tp [data-tool="pen"]'); await tp.click('#scr-tp [data-tool="space"]');
    { const bx = await (await tp.$('#tp-work .pen-cv')).boundingBox(); await tp.mouse.move(bx.x + 60, bx.y + 60); await tp.mouse.down(); await tp.mouse.move(bx.x + 240, bx.y + 120, { steps: 6 }); await tp.mouse.up(); }
    await tp.click('#pen-bar [data-pt="off"]');
    await tp.click('#tp-ex'); await tp.waitForSelector('#scr-tp.on #tp-expanel:not(.hidden) .stem');
    check(!(await tp.$('#tp-expanel .exstep')) && (await tp.$$('#tp-extabs [data-tpx]')).length === 2, '#46 D14: Example opens as a panel at the top of Present (teacher view, no working; Basic / Harder tabs)');
    check(await tp.evaluate(() => document.querySelector('#tp-expanel').compareDocumentPosition(document.querySelector('#tp-work')) & 4) && !!(await tp.$('#scr-tp.on #tp-card .stem')), 'the student\'s question stays below the panel (same screen)');
    await tp.click('#tp-exx');
    check(await tp.evaluate(() => PEN.strokes.length === 1 && document.querySelectorAll('#tp-work .spaces .blank').length === 1 && document.querySelector('#tp-expanel').classList.contains('hidden')), '× closes it: the ink + More space are kept (same question)');
    console.log('logo (#24 → app)');
    const fs = require('fs'), path = require('path'), site = path.join(__dirname, '..', 'site');
    const dim = f => { const b = fs.readFileSync(path.join(site, f)); return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]]; };
    check(dim('icon-32.png').join() === '32,32,6' && dim('icon-180.png').join() === '180,180,2' && dim('icon-192.png').slice(0, 2).join() === '192,192' && dim('icon-512.png').slice(0, 2).join() === '512,512' && dim('icon-512-maskable.png').slice(0, 2).join() === '512,512',
          'site icons: 32 / 180 (no alpha) / 192 / 512 / 512 maskable');
    const man = JSON.parse(fs.readFileSync(path.join(site, 'manifest.webmanifest'), 'utf8'));
    check(man.icons.some(i => i.src === 'icon-512-maskable.png' && i.purpose === 'maskable') && /Math Gym|kettlebell|<svg/i.test(fs.readFileSync(path.join(site, 'icon.svg'), 'utf8')), 'manifest: icon-512-maskable.png "purpose": "maskable"');
    await sp.evaluate(() => goHome()); await sp.waitForSelector('#scr-home.on .ptree');   // #46: the question screens show Exit, not the logo (SML)
    const mk = await sp.evaluate(() => { const i = document.querySelector('.screen.on .wm i') || document.querySelector('.wm i'); const r = i.getBoundingClientRect(), cs = getComputedStyle(i); return { h: r.height, bg: cs.backgroundImage, txt: i.parentNode.textContent.trim(), fw: getComputedStyle(i.parentNode).fontWeight }; });
    check(mk.h >= 26 && mk.h <= 32 && /M32 21/.test(decodeURIComponent(mk.bg)) && /0f766e/.test(decodeURIComponent(mk.bg)) && mk.txt === 'Math Gym' && Number(mk.fw) >= 700, 'header: the kettlebell + π mark (' + mk.h + ' px) next to bold "Math Gym" (not the tile)');
    await shot(sp, 'T23_05_header_logo');
    check(E.errors.length === 0, 'no page errors (' + E.errors.join(' | ') + ')');
  } catch (e) { console.log('  ✗ FAIL: exception ' + e.stack); check(false, 'no exception'); }
  await E.close();
  process.exit(summary() ? 1 : 0);
})();
