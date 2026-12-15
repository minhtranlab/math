// #36 in the browser (made-up FX2 + FX1): "list" box (commas), "pi_expr" / "pi_list" box = MathQuill + π button (typing "pi"
// works, "/" makes a fraction, a comma ends it), more unit words, the answer shown as text to the teacher, an assignment with
// π answers, and "See example" closing by itself on the next question.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_types');
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const sp = (await E.newPage()).page; await sp.setViewportSize({ width: 1180, height: 820 });
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#home-list');
    const open = async sub => { await sp.evaluate(u => { S.scope = { subskill: u }; openQuestion(null); }, sub); await sp.waitForFunction(u => S.cur && S.cur.sub_id === u && document.querySelector('#q-check'), sub); };
    const fb = () => sp.waitForSelector('#q-fb .fb').then(() => sp.$eval('#q-fb', e => e.innerText));
    console.log('list');
    await open('TRIG.GR.EQ');
    check(await sp.$eval('#q-num', i => i.placeholder === 'e.g. 30, 150' && i.inputMode === 'text') && /separated by commas/.test(await sp.textContent('.ahelp')), 'list box: "e.g. 30, 150", text keyboard, help line');
    await sp.fill('#q-num', '30'); await sp.click('#q-check'); check(/Not quite/.test(await fb()), '"30" (one missing) → wrong');
    await sp.fill('#q-num', '150°,30'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    check(true, '"150°,30" (any order, degree sign optional) → ✓');
    console.log('pi_expr (MathQuill + π button)');
    await open('TRIG.RAD.CONVERT'); await sp.waitForSelector('#q-card .mqans');
    check(await sp.$eval('#q-num', i => i.classList.contains('mqhide') && getComputedStyle(i).opacity === '0') && !!(await sp.$('.pibtn')), 'π box: MathQuill field + π button (the plain box hidden)');
    await sp.click('#q-card .mqans'); await sp.keyboard.type('4'); await sp.click('.pibtn'); await sp.keyboard.type('/3');
    check(await sp.$eval('#q-num', i => i.value) === '4π/3' && !!(await sp.$('#q-card .mqans .mq-fraction')), '4 + π button + "/3" → a fraction 4π/3 (the box sends "4π/3")');
    await shot(sp, 'T36_01_pi_box_ipad');
    await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok'); check(true, '→ ✓ (graded by value with π as a symbol)');
    console.log('pi_list (typing pi, commas)');
    await open('TRIG.GR.EQ_QUAD'); await sp.waitForSelector('#q-card .mqans'); await sp.click('#q-card .mqans');
    await sp.keyboard.type('pi/2, 3pi/2, pi/3, 5pi/3', { delay: 10 });
    const v = await sp.$eval('#q-num', i => i.value);
    check(/^π\/2, ?3π\/2, ?π\/3, ?5π\/3$/.test(v), 'typed "pi/2, 3pi/2, pi/3, 5pi/3": pi → π, "/" → fraction, a comma ends it (sends "' + v + '")');
    await shot(sp, 'T36_02_pi_list_ipad');
    await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok'); check(true, 'any order → ✓');
    console.log('unit words');
    await open('TRIG.CS.SECTOR'); await sp.fill('#q-num', '90 cm³'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok'); check(true, '"90 cm³" → ✓');
    console.log('teacher sees the typed text');
    srv('tsStart', TEACHER, 'FX-T01', ['TRIG.RAD.CONVERT'], 'E', '', '');
    const s2 = (await E.newPage()).page; await login(s2, E.url, 'FX-T01'); await s2.waitForSelector('[data-start="teacher"]'); await s2.click('[data-start="teacher"]');
    await s2.waitForSelector('#q-card .mqans'); await s2.click('#q-card .mqans'); await s2.keyboard.type('4/3'); await s2.click('.pibtn[data-rt]'); await s2.click('.pibtn:not([data-rt])'); await s2.waitForTimeout(1200);   // #44: the → button (no arrow keys on a soft keyboard)
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 375, height: 812 }); await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await goTab(cp, 'with'); await cp.waitForSelector('[data-wcontrol="FX-T01"]'); await cp.click('[data-wcontrol="FX-T01"]'); await cp.waitForSelector('#scr-tc.on .clines');
    check(/Now typed: \(4\/3\)π|Now typed: 4\/3π/.test(await cp.textContent('#tc-state')), 'Control: "Now typed: ' + ((await cp.textContent('#tc-state')).match(/Now typed: (\S+)/) || [])[1] + '"');
    await s2.click('#q-check'); await s2.waitForSelector('#q-fb .fb.ok'); await cp.click('#tc-refresh'); await cp.waitForFunction(() => /✓/.test(document.querySelector('#tc-state').textContent));
    check(/✓ \(4\/3\)π|✓ 4\/3π/.test(await cp.textContent('#tc-state')), 'Control tries: the student\'s π answer as text');
    console.log('assignment with π answers');
    const pub = srv('hwPublish', TEACHER, { title: 'Pi HW', target: 'st:FX-T03', topics: [], qids: ['FX-102', 'FX-101'], due: '2099-01-01' });
    await sp.reload(); await login(sp, E.url, 'FX-T03').catch(() => {}); await sp.waitForSelector('[data-hwstart]'); await sp.click('[data-hwstart]'); await sp.waitForSelector('#set-card .stem');
    for (let i = 0; i < 2; i++) {
      const pi = !!(await sp.$('#set-card .numrow[data-atype="pi_expr"]'));
      if (pi) { await sp.waitForSelector('#set-card .mqans'); await sp.click('#set-card .mqans'); await sp.keyboard.type('4pi/3'); } else await sp.fill('#set-card .hwnum', '150, 30');
      if (i === 0) await sp.click('[data-hwnav="1"].btn');
    }
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#set-sync').textContent));
    await sp.click('[data-hwnav="2"].qn'); await sp.waitForSelector('.chkgrid'); await sp.click('#hw-submit'); await sp.waitForSelector('#hw-main .sm-scores');
    check(/2\/2/.test(await sp.textContent('#hw-main .sm-scores')), 'Submit → First Try 2/2 (π typed in the set + list)');
    console.log('See example closes on the next question');
    const ex = await sp.evaluate(() => 1);
    await sp.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await sp.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'));
    const k = await sp.evaluate(() => S.spec.k[0]), w = await sp.$$eval('.ch', (xs, k) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== k)[0], k);
    await sp.click(`.ch[data-l="${w}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .seeex'); await sp.click('#q-fb .seeex'); await sp.waitForSelector('#ex-panel:not(.hidden)');
    await sp.click(`.ch[data-l="${k}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-next'); await sp.click('#q-next');
    await sp.waitForFunction(() => S.cur && document.querySelector('#q-check'));
    check(await sp.$eval('#ex-panel', p => p.classList.contains('hidden')), 'See example open → Next → the panel closes by itself');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
