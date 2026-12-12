// #158 / #158b browser (made-up library, Apps Script mock): Practice with teacher → every topic closed (▸ name · "k of n ticked"),
// #172: nothing ticked by default ("Tick the path (N)"), one topic opens alone, "Find a skill…", Start always in view (iPad + phone) with
// "N sub-skills · Easy · Steady"; starting a practice never changes the path; the profile's Save path asks
// "Change …'s path? a → b sub-skills" first (Cancel = nothing saved). Shots T158_*.
const { setup, login, check, summary, shot, SHOTS } = require('./h'); const { goTab } = require('./h');
const view = (p, n) => p.screenshot({ path: require('path').join(SHOTS, n + '.png') });   // what the teacher sees (the bar is stuck to the bottom)
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const ST = 'FX-T03', PATH = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE', 'PYTH.THM.SIDE'], LIVE = PATH.slice(0, 3);   // PYTH.THM.SIDE: no questions in the made-up library
    srv('teacherSetPath', TEACHER, ST, PATH, true, '');
    const pathRows = () => gas().table('Paths').filter(r => r.student_code === ST).map(r => r.target_id + ':' + r.active).sort().join(',');
    const before = pathRows();
    const inView = (p) => p.evaluate(() => { const r = document.getElementById('w-start').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0; });

    for (const dev of ['ipad', 'phone']) {
      console.log('1. ' + dev + ': Practice with teacher → Assign');
      const { page: tp } = await E.newPage(dev);
      await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
      await goTab(tp, 'with'); await tp.waitForSelector(`[data-wform="${ST}"]`); await tp.click(`[data-wform="${ST}"]`); await tp.waitForSelector('#w-panel');
      const f = await tp.evaluate(() => ({ tops: document.querySelectorAll('#w-tree > details.patop').length, open: document.querySelectorAll('#w-tree details[open]').length,
        ticked: [...document.querySelectorAll('#w-tree input[data-wsub]:checked')].map(x => x.getAttribute('data-wsub')).sort(),
        cnt: [...document.querySelectorAll('#w-tree > details.patop > summary')].map(s => s.textContent.replace(/\s+/g, ' ').trim()).filter(t => /ticked/.test(t)),
        sum: document.getElementById('w-sum').textContent, note: document.querySelector('.wnote').textContent }));
      check(f.tops >= 1 && f.open === 0, dev + ': ' + f.tops + ' topic(s) of the path, all closed (#215 path only)');
      check(!!(await tp.$('[data-alltop="w"]')), dev + ': "Show all topics" is there');
      check(f.ticked.length === 0, dev + ': #172 nothing is ticked when no practice is running (' + f.ticked.length + ')');
      check(f.cnt.length === 0, dev + ': no topic row says "ticked" yet');
      check(f.sum === '0 sub-skills · Easy · Steady' && /Nothing ticked yet/.test(f.note) && /never change the path/.test(f.note), dev + ': bar "' + f.sum + '"; note "' + f.note.trim() + '"');
      await tp.click('[data-wpath]');
      check(await tp.evaluate(() => [...document.querySelectorAll('#w-tree input[data-wsub]:checked')].map(x => x.getAttribute('data-wsub')).sort().join()) === LIVE.slice().sort().join() && (await tp.textContent('#w-sum')) === '3 sub-skills · Easy · Steady', dev + ': "Tick the path (4)" → the 3 path sub-skills with questions');
      check(await inView(tp), dev + ': Start is on screen without scrolling');
      await view(tp, dev === 'ipad' ? 'T158_01_with_closed_ipad' : 'T158_03_with_closed_phone');
      await tp.click('#w-tree > details.patop:first-child > summary .pa-nm');
      const o1 = await tp.evaluate(() => ({ tops: [...document.querySelectorAll('#w-tree > details.patop')].map(d => d.open), skills: [...document.querySelectorAll('#w-tree > details.patop:first-child details.pask')].map(d => d.open) }));
      check(o1.tops[0] && o1.tops.slice(1).every(x => !x) && o1.skills.every(x => !x), dev + ': tap a topic → only it opens, its skills still closed');
      await tp.click('#w-tree > details.patop:first-child details.pask > summary .pa-nm');
      check(await tp.evaluate(() => document.querySelector('#w-tree > details.patop:first-child details.pask').open), dev + ': tap a skill → its sub-skills');
      check(await inView(tp), dev + ': Start still on screen with a topic open');
      if (dev === 'phone') await view(tp, 'T158_05_with_open_phone');
      await tp.fill('#w-find', 'hypoten');
      const fd = await tp.evaluate(() => ({ vis: [...document.querySelectorAll('#w-tree .pasub')].filter(r => !r.classList.contains('hidden')).map(r => r.querySelector('[data-wsub]').getAttribute('data-wsub')), open: document.querySelectorAll('#w-tree details[open]:not(.hidden)').length }));
      check(fd.vis.length >= 1 && fd.vis.every(u => /PYTH|TRIG/.test(u)) && fd.open >= 2, dev + ': "Find a skill…" hypoten → ' + fd.vis.join(', ') + ' (opened)');
      if (dev === 'ipad') await view(tp, 'T158_02_with_find_ipad');
      await tp.fill('#w-find', 'zzzz'); check(await tp.isVisible('#w-none'), dev + ': no match → "No skill matches."');
      await tp.fill('#w-find', ''); check(await tp.evaluate(() => document.querySelectorAll('#w-tree details[open]').length === 0 && !document.querySelector('#w-tree .hidden:not(#w-none)')), dev + ': empty → everything back, closed');
      await tp.click('[data-wnone]');
      check(await tp.evaluate(() => document.getElementById('w-start').disabled && /^0 sub-skills/.test(document.getElementById('w-sum').textContent)), dev + ': Clear → "0 sub-skills", Start off');
      await tp.click('[data-wpath]'); check(await tp.evaluate(() => document.querySelectorAll('#w-tree input[data-wsub]:checked').length === 3), dev + ': Tick the path → 3 again');
      if (dev === 'phone') {
        await tp.evaluate(() => { const x = document.querySelector('#w-tree input[data-wsub="TRIG.RT.ANGLE"]'); x.checked = false; x.dispatchEvent(new Event('change', { bubbles: true })); });
        await tp.click('[data-wlv="M"]'); await tp.click('[data-wmode="stretch"]');
        check((await tp.textContent('#w-sum')) === '2 sub-skills · Medium · Stretch', 'phone: bar follows → "' + (await tp.textContent('#w-sum')) + '"');
        await tp.click('#w-start'); await tp.waitForSelector('.okline');
        const ts = gas().table('Teacher_Sessions').filter(r => r.student_code === ST && r.status === 'open')[0];
        check(ts && String(ts.subskills || ts.subs || '').split(/[,|]/).length === 2, 'Sheet: the practice has the 2 ticked sub-skills');
        check(pathRows() === before, '#158b: the path is NOT changed by the practice (Paths rows the same)');
      }
      await tp.context().close();
    }

    console.log('2. #158b profile: Save path asks first');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(c => openProfile(c), ST); await tp.waitForSelector('.pfhead');
    await tp.click('details.pfsec[data-pf="path"] > summary'); await tp.click('#pa-cust > summary'); await tp.waitForSelector('#pa-tree');   // #215 Customize (folded)
    await tp.evaluate(() => { const x = document.querySelector('#pa-tree input[data-pasub="PYTH.THM.SIDE"]'); x.checked = false; x.dispatchEvent(new Event('change', { bubbles: true })); });
    await tp.click('#pa-save');
    const q = (await tp.textContent('#pa-msg')).replace(/\s+/g, ' ').trim();
    check(/^Change .+'s path\? 4 → 3 sub-skills/.test(q) && await tp.isDisabled('#pa-save'), 'Save path → "' + q + '"');
    await tp.evaluate(() => document.querySelector('.pasave').scrollIntoView({ block: 'center' })); await shot(tp, 'T158_04_profile_save_confirm_ipad');
    await tp.click('[data-pano]');
    check(pathRows() === before && !(await tp.isDisabled('#pa-save')) && /Not saved/.test(await tp.textContent('#pa-msg')), 'Cancel → nothing saved, "Not saved yet"');
    await tp.click('#pa-save'); await tp.click('#pa-yes'); await tp.waitForFunction(() => /Saved/.test(document.getElementById('pa-msg').textContent));
    const after = gas().table('Paths').filter(r => r.student_code === ST && r.active !== 'No').map(r => r.target_id);
    check(!after.includes('PYTH.THM.SIDE') && after.length >= 1, 'Yes, change → saved (PYTH.THM.SIDE off)');
    check(E.errors.length === 0, 'no page errors');
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
