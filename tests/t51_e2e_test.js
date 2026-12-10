// #51 in the browser (made-up FX1 + FX6): Mixed sub-skills in the Home tree (a "Mixed" tag, tickable — no lock, §5 #80), the
// teacher ticking a Mixed sub-skill + Mode Revise / Master, Control in Master ("Sub-skill 1 of 4" + Next sub-skill, Up next
// follows the mode), a multi-part question ("Part 1 of 3"), Assignments builder taking whole problems. Shots → SHOTS (T51_*).
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_mix');
const { setup, login, check, summary, shot } = require('./h');
const { wTick, wOpen } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };

    console.log('student: Mixed rows in the tree');
    srv('teacherSetPath', require('./server').TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], false);   // #79: path off → Home shows every topic
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    await sp.evaluate(() => { const r = document.querySelector('[data-psub="TRIG.MIX.RT"]'); let d = r && r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } });
    check(!!(await sp.$('[data-pstick="TRIG.MIX.RT"]')) && !!(await sp.$('[data-pstick="TRIG.MIX.NR"]')) && /Mixed/.test(await sp.textContent('[data-psub="TRIG.MIX.RT"] .mixtag')), 'Mixed rows: a "Mixed" tag + a tick box (no lock)');
    check(!(await sp.$('[data-pstick="TRIG.MIX.ALL"]')) && /No questions yet/.test(await sp.textContent('[data-psub="TRIG.MIX.ALL"]').catch(() => 'No questions yet')), 'MIX.ALL without questions: no tick (like any sub-skill)');
    await sp.evaluate(() => document.querySelector('[data-psub="TRIG.MIX.RT"]').scrollIntoView({ block: 'center' }));
    await sp.screenshot({ path: require('path').join(require('./h').SHOTS, 'T51_01_mixed_rows_phone.png') });

    console.log('student: a multi-part question');
    const s1 = (await E.newPage('phone')).page;
    await login(s1, E.url, 'FX-T01'); await s1.waitForSelector('#scr-home.on .ptree');
    await s1.evaluate(() => { const r = document.querySelector('[data-psub="TRIG.MIX.RT"]'); let d = r && r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } });
    await s1.evaluate(() => { S.scope = { subskill: 'TRIG.MIX.RT' }; openQuestion(null); }); await s1.waitForSelector('#q-check');
    let qid = await s1.evaluate(() => S.cur.q.qid);
    if (qid === 'FX-606') { await s1.fill('#q-num', '12 m'); await s1.click('#q-check'); await s1.waitForSelector('#q-next'); await s1.click('#q-next'); await s1.waitForFunction(() => S.cur.q.qid !== 'FX-606' && document.querySelector('#q-check')); }
    check(/Part 1 of 3/.test(await s1.textContent('#q-card .partline')) && (await s1.textContent('#q-card')).split('Part 1 of 3').length === 2, '"Part 1 of 3" shown once (from the group, not the stem)');
    await shot(s1, 'T51_02_multipart_part1_phone');
    await s1.fill('#q-num', '4 m'); await s1.click('#q-check'); await s1.waitForSelector('#q-next'); await s1.click('#q-next');
    await s1.waitForFunction(() => S.cur && S.cur.q.qid === 'FX-602' && document.querySelector('#q-check'));
    check(/Part 2 of 3/.test(await s1.textContent('#q-card .partline')), 'Next → Part 2 of 3 (the same problem)');

    console.log('teacher: assign with a Mixed sub-skill + Stretch (#189)');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector('[data-wform="FX-T03"]'); await tp.click('[data-wform="FX-T03"]'); await tp.waitForSelector('#w-panel');
    if (await tp.$('[data-alltop="w"]')) { await tp.click('[data-alltop="w"]'); await tp.waitForSelector('#w-tree'); }   // #215 the picker shows the path only; Mixed is not on it
    await wTick(tp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE', 'TRIG.MIX.RT']);
    check(!(await tp.$eval('input[data-wsub="TRIG.MIX.RT"]', x => x.disabled)), 'teacher: the Mixed sub-skill can be ticked');
    check(await tp.$eval('[data-wmode="steady"]', b => b.classList.contains('on')) && !(await tp.$('[data-wmode="master"]')), '#189 Mode: Steady is the default; no Master button');
    await tp.click('[data-wmode="stretch"]');
    check(/Stretch: every sub-skill starts at the level it has reached/.test(await tp.textContent('#w-modehint')) && /· Stretch/.test(await tp.textContent('#w-sum')), 'Stretch → its explanation + "· Stretch" in the Start bar');
    await tp.evaluate(() => document.querySelector('#w-mode').scrollIntoView({ block: 'center' }));
    await tp.screenshot({ path: require('path').join(require('./h').SHOTS, 'T189_01_start_steady_stretch_ipad.png') });
    await tp.click('#w-start'); await tp.waitForSelector('.okline');
    check(/· Stretch$/.test((await tp.textContent('details.wsubs > summary')).trim()), 'compact row ends "· Stretch"');
    check(gas().table('Teacher_Sessions').slice(-1)[0].mode === 'stretch', 'Sheet: mode = stretch');

    console.log('Control (phone): Stretch + the scores');
    const cp = (await E.newPage('phone')).page;
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await cp.click('[data-tab="with"]'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#tc-scores');
    const ml = (await cp.textContent('.mline')).replace(/\s+/g, ' ');
    check(/Stretch/.test(ml) && !(await cp.$('#tc-mnext')), 'Control: "' + ml.trim() + '" — no Next sub-skill');
    await cp.click('#tc-scores summary');
    const rowsS = await cp.$$eval('#tc-scores .scrow', r => r.map(x => x.textContent.replace(/\s+/g, ' ')));
    check(rowsS.length === 4 && rowsS.every(x => /\/ 9/.test(x)), 'Scores: the 4 ticked sub-skills with their 0–9 score (' + rowsS.length + ')');
    await shot(cp, 'T189_02_control_scores_phone');

    console.log('Assignments: whole problems');
    await tp.click('[data-tab="hw"]'); await tp.waitForSelector('#hw-new'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb');
    await tp.selectOption('#hwb-to', 'st:FX-T03'); await tp.waitForFunction(() => document.querySelector('#hwb-to') && document.querySelector('#hwb-to').value === 'st:FX-T03' && /new/.test((document.querySelector('#hwb') || {}).textContent || ''));
    await tp.fill('#hwb-title', 'Mixed problems');
    if (await tp.$('[data-alltop="hwb"]')) { await tp.click('[data-alltop="hwb"]'); await tp.waitForSelector('#hwb [data-sub="TRIG.MIX.RT"]', { state: 'attached' }); await tp.fill('#hwb-title', 'Mixed problems'); }   // #215 the picker shows the path only
    await tp.evaluate(s => { let d = document.querySelector('#hwb [data-sub="' + s + '"]'); while (d && (d = d.parentElement && d.parentElement.closest('details.bt'))) d.open = true; }, 'TRIG.MIX.RT'); await tp.check('[data-sub="TRIG.MIX.RT"] [data-hwtick]'); await tp.fill('[data-sub="TRIG.MIX.RT"] .nin', '2');
    for (const d of ['E', 'M', 'H']) { const b = await tp.$(`[data-sub="TRIG.MIX.RT"] [data-d="${d}"]`); if (b) { if (d === 'H') await b.check(); else await b.uncheck(); } }
    await tp.click('#hwb-pick'); await tp.waitForSelector('#hwb-pub');
    const pk = (await tp.textContent('#hwb-picked')).replace(/\s+/g, ' ');
    check(/Part 1 of 2/.test(pk) && /Part 2 of 2/.test(pk) && /problems \(\d+ parts\)/.test(pk), 'builder: "… problems (n parts)", Part 1 of 2 · Part 2 of 2 (no Swap on parts)');
    await shot(tp, 'T51_06_builder_whole_problems_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
