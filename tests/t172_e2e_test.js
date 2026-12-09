// #172 in the browser (made-up FX1): the student's card in Practice with teacher has no skill name (phone); Close → "Closing
// — waiting for <name> to finish this question…" + End now; the student answers → Control shows the report by itself;
// Assign next = a numbered tree (E · M · H counts, Find, Word problems). Screenshots → SHOTS (T172_*).
const { setup, login, check, summary, shot, sleep } = require('./h');
const { wTick } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    const ST = 'FX-T03';

    console.log('teacher: start a practice (nothing ticked by default)');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector(`[data-wform="${ST}"]`); await tp.click(`[data-wform="${ST}"]`); await tp.waitForSelector('#w-panel');
    check((await tp.$$('#w-tree input[data-wsub]:checked')).length === 0, 'Start form: nothing ticked');
    await wTick(tp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE']);
    await tp.click('#w-word'); check(/word problems/.test(await tp.textContent('#w-sum')) && await tp.evaluate(() => document.querySelector('#w-tree').classList.contains('wordon')), '"Word problems only" → in the bar; the tree shows word counts');
    await tp.click('#w-word');
    await tp.click('#w-start'); await tp.waitForSelector('.okline');

    console.log('student (phone): no skill name on the card');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('#scr-home.on .ptree');
    await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch, #q-num'); await sleep(300);
    const sub = (await sp.textContent('#q-sub')).trim(), cnt = (await sp.textContent('#q-cnt')).trim(), bar = (await sp.textContent('#scr-q')).replace(/\s+/g, ' ');
    check(sub === '' && cnt === 'Practice with teacher', 'top label: "' + cnt + '" only (sub-skill line "' + sub + '")');
    check(!/Label hypotenuse|Find a side|Find an angle/.test(bar) && !(await sp.isVisible('#q-khan a')), 'no sub-skill name anywhere on the screen, no Learn on Khan');
    await shot(sp, 'T172_01_student_no_skill_phone');

    console.log('teacher Control: Close → waiting → the report by itself');
    const cp = (await E.newPage('ipad')).page;
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await cp.click('[data-tab="with"]'); await cp.click(`[data-wcontrol="${ST}"]`); await cp.waitForSelector('#tc-upnext .upn li');
    await cp.click('#tc-close'); await cp.click('#tc-close');
    await cp.waitForSelector('#tc-closing');
    const cl = (await cp.textContent('#tc-closing')).replace(/\s+/g, ' ');
    check(/Closing — waiting for Pat Path to finish this question/.test(cl) && !!(await cp.$('#tc-endnow')) && (await cp.$$('#tc-upnext .upn li')).length === 0, 'Control: "' + cl.slice(0, 70) + '…" + End now; Up next gone');
    check(gas().table('Teacher_Sessions').slice(-1)[0].status === 'closing', 'Sheet: status closing');
    await shot(cp, 'T172_02_close_waiting_ipad');
    const qid = await sp.evaluate(() => S.cur.q.qid), k = key(qid);
    if (await sp.$('.ch')) await sp.click(`.ch[data-l="${k}"]`); else await sp.fill('#q-num', k);
    await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await cp.waitForSelector('#tc-report', { timeout: 20000 });
    const rep = (await cp.textContent('#tc-report')).replace(/\s+/g, ' ');
    check(/summary/.test(rep) && /Right/.test(rep) && gas().table('Teacher_Sessions').slice(-1)[0].status === 'closed', 'the student answered → Control shows the report by itself (no Refresh); Sheet: closed');
    check(await cp.evaluate(() => { const p = document.querySelector('#tc-nextpanel'); return !p || p.classList.contains('hidden') || !p.textContent.trim(); }), 'report: the Assign next panel is closed (no Choose beside the report)');
    await shot(cp, 'T172_03_report_after_close_ipad');
    await sp.click('#q-next'); await sp.waitForFunction(() => /closed this practice/.test(document.querySelector('#q-card').textContent));
    check(true, 'student Next → "Your teacher has closed this practice."');

    console.log('Assign next: the numbered tree');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector(`[data-wform="${ST}"]`); await tp.click(`[data-wform="${ST}"]`); await tp.waitForSelector('#w-panel');
    await wTick(tp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM']); await tp.click('#w-start'); await tp.waitForSelector('.okline');
    await cp.click('#tc-back2'); await cp.waitForSelector(`[data-wcontrol="${ST}"]`); await cp.click(`[data-wcontrol="${ST}"]`); await cp.waitForSelector('#tc-upnext .upn li');
    await cp.click('#tc-next'); await cp.waitForSelector('#nx-tree .nxrow'); await cp.waitForSelector('#nx-list .cand, #nx-list .empty');
    const mine = await cp.$$eval('#nx-tree .nxgrp .nxrow', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    check(mine.length === 2 && mine.every(t => /^\d+\.\d+\.\d+/.test(t) && /E \d+ · M \d+ · H \d+/.test(t)), '"In this practice": numbered rows with E · M · H counts (' + mine.join(' | ') + ')');
    check((await cp.$$('#nx-tree details.nxt')).length >= 1 && (await cp.$$('#nx-tree details.nxt[open]')).length === 0, 'all topics below, closed (▸)');
    await cp.click('[data-nxlv=""]'); await cp.waitForSelector('#nx-list .cand');
    const lv = await cp.$$eval('#nx-list .cand .lvcode', l => [...new Set(l.map(x => x.textContent))]);
    check(lv.length >= 2, '"Any level" → questions of every level (' + lv.join(', ') + ')');
    await cp.fill('#nx-find', 'angle'); await sleep(200);
    check(await cp.$$eval('#nx-tree details.nxt[open] .nxrow', r => r.length >= 1 && r.every(x => /angle/i.test(x.textContent))), 'Find a skill… "angle" → matches only, topics open');
    await cp.fill('#nx-find', '');
    await cp.click('#nx-word'); await sleep(200);
    check(/word problems/.test(await cp.textContent('#nx-sel')), '"Word problems" → the list asks for word problems only');
    await cp.click('#nx-word');
    await cp.click('[data-nxlv=""]'); await cp.waitForSelector('#nx-list .cand');
    check(await cp.evaluate(() => { const c = document.querySelector('#nx-list .cand'), q = c.querySelector('.cq'), b = c.querySelector('.btn'); return q.getBoundingClientRect().width > c.getBoundingClientRect().width * 0.8 && b.getBoundingClientRect().bottom <= q.getBoundingClientRect().top + 2; }), 'Assign next card: thumbnail + Choose on top, question text full width (narrow side column)');
    await cp.evaluate(() => document.querySelector('#tc-nextpanel').scrollIntoView({ block: 'start' }));
    await shot(cp, 'T172_04_assign_next_tree_ipad');
    const pp = (await E.newPage('phone')).page;
    await login(pp, E.url, TEACHER); await pp.waitForSelector('#t-refresh');
    await pp.click('[data-tab="with"]'); await pp.click(`[data-wcontrol="${ST}"]`); await pp.waitForSelector('#tc-upnext .upn li');
    await pp.click('#tc-next'); await pp.waitForSelector('#nx-tree .nxrow');
    await pp.evaluate(() => document.querySelector('#tc-nextpanel').scrollIntoView({ block: 'start' }));
    await shot(pp, 'T172_05_assign_next_tree_phone');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
