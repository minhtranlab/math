// #51 in the browser (made-up FX1 + FX6): Mixed sub-skills in the Home tree (a "Mixed" tag, tickable — no lock, §5 #80), the
// teacher ticking a Mixed sub-skill + Mode Revise / Master, Control in Master ("Sub-skill 1 of 4" + Next sub-skill, Up next
// follows the mode), a multi-part question ("Part 1 of 3"), Assignments builder taking whole problems. Shots → SHOTS (T51_*).
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_mix');
const { setup, login, check, summary, shot } = require('./h');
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

    console.log('teacher: assign with a Mixed sub-skill + Master');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector('[data-wform="FX-T03"]'); await tp.click('[data-wform="FX-T03"]'); await tp.waitForSelector('#w-panel');
    for (const u of ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE', 'TRIG.MIX.RT']) await tp.check(`input[data-wsub="${u}"]`);
    check(!(await tp.$eval('input[data-wsub="TRIG.MIX.RT"]', x => x.disabled)), 'teacher: the Mixed sub-skill can be ticked');
    check(await tp.$eval('[data-wmode="revise"]', b => b.classList.contains('on')), 'Mode: Revise is the default');
    await tp.click('[data-wmode="master"]');
    check(/Master: one sub-skill at a time/.test(await tp.textContent('#w-modehint')), 'Master → its one-line explanation');
    await tp.evaluate(() => document.querySelector('#w-mode').scrollIntoView({ block: 'center' }));
    await tp.screenshot({ path: require('path').join(require('./h').SHOTS, 'T51_03_assign_mixed_master_ipad.png') });
    await tp.click('#w-start'); await tp.waitForSelector('.okline');
    check(/· Master$/.test((await tp.textContent('details.wsubs > summary')).trim()), 'compact row ends "· Master"');
    check(gas().table('Teacher_Sessions').slice(-1)[0].mode === 'master', 'Sheet: mode = master');

    console.log('Control (phone): Master');
    const cp = (await E.newPage('phone')).page;
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await cp.click('[data-tab="with"]'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#tc-master');
    const ml = (await cp.textContent('#tc-master')).replace(/\s+/g, ' ');
    check(/Master\s*Sub-skill 1 of 4: Label/.test(ml), 'Control: "' + ml.trim() + '"');
    const subs = await cp.$$eval('#tc-upnext .upn li b', b => b.map(x => x.textContent));
    check(subs.length >= 1 && subs.every(x => /Label/.test(x)), 'Up next follows the mode: all Label (' + subs.length + ')');
    await shot(cp, 'T51_04_control_master_phone');
    await cp.click('#tc-mnext'); await cp.waitForFunction(() => /Sub-skill 2 of 4/.test(document.querySelector('#tc-master').textContent));
    check(/Find a side — unknown on top/.test(await cp.textContent('#tc-master')) && /Find a side/.test(await cp.textContent('#tc-upnext li[data-upi="0"]')), 'Next sub-skill → "Sub-skill 2 of 4" + Up next slot 1 in it');
    await shot(cp, 'T51_05_control_master_next_phone');

    console.log('Assignments: whole problems');
    await tp.click('[data-tab="hw"]'); await tp.waitForSelector('#hw-new'); await tp.click('#hw-new'); await tp.waitForSelector('#hwb');
    await tp.selectOption('#hwb-to', 'st:FX-T03'); await tp.waitForFunction(() => document.querySelector('#hwb-to') && document.querySelector('#hwb-to').value === 'st:FX-T03' && /new/.test((document.querySelector('#hwb') || {}).textContent || ''));
    await tp.fill('#hwb-title', 'Mixed problems');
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
