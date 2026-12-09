// #47 in the browser (made-up FX1): Control "Up next" = 5 (sub-skill · level · stem · thumbnail; slot 1 fixed; Change /
// Swap / Unlock), Assign without "Begin at" / "First question", Overview = the Students table (the rest folded, loaded
// on open), the compact "Practise with teacher" row, the Desmos panel like SML (drag + corner resize, remembered on this
// device, phone = bottom sheet), and STUDENT REVIEW from the result page (Back → the result).
// Screenshots → SHOTS (T47_*).
const { setup, login, check, summary, shot, sleep } = require('./h');
const { wTick, wOpen } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? ['A', 'B', 'C', 'D'].find(x => x !== k) : '9.99'; };
    const ST = 'FX-T03';

    console.log('teacher: Overview + Assign');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh'); await tp.waitForSelector('#t-main .tbl');
    const parts = await tp.$$eval('details.tpart', d => d.map(x => x.getAttribute('data-tpart') + ':' + (x.open ? 'open' : 'closed')));
    check(parts.length === 3 && parts.every(p => /closed/.test(p)), 'Overview: only the Students table; ' + parts.join(', ') + ' folded');
    check(!(await tp.$('#tp-recent .tbl')), 'Recent answers not loaded until opened');
    await shot(tp, 'T47_01_overview_collapsed');
    await tp.click('details[data-tpart="recent"] > summary'); await tp.waitForFunction(() => { const b = document.querySelector('#tp-recent'); return b && b.innerHTML && !b.querySelector('.spinner'); });
    check(true, 'open "Recent answers" → it loads then');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector(`[data-wform="${ST}"]`);
    await tp.click(`[data-wform="${ST}"]`); await tp.waitForSelector('#w-panel');
    check(!(await tp.$('#w-begin')) && !(await tp.$('#w-cand')), 'Assign: no "Begin at", no "First question"');
    await wTick(tp, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE']);
    await tp.click('[data-wlv="E"]');
    await shot(tp, 'T47_02_assign_simple');
    await tp.click('#w-start'); await tp.waitForSelector('.okline');
    await tp.waitForSelector(`[data-wcontrol="${ST}"]`);
    const row = (await tp.textContent('details.wsubs > summary')).replace(/\s+/g, ' ').trim();
    check(/^3 sub-skills · Trigonometry · since \d\d:\d\d · Steady$/.test(row) && !(await tp.$eval('details.wsubs', d => d.open)), 'compact row: "' + row + '" (the list on tap)');
    check(!!(await tp.$(`[data-wpresent="${ST}"]`)) && !!(await tp.$(`[data-wcontrol="${ST}"]`)), 'row buttons: Present · Control · Change · Close');
    await shot(tp, 'T47_03_compact_row');
    await tp.click('details.wsubs > summary');
    const list = await tp.textContent('details.wsubs .wsublist');
    check(await tp.isVisible('details.wsubs .wsublist') && list.split(' · ').length >= 3, 'tap → the full sub-skill list (' + list.replace(/\s+/g, ' ').slice(0, 70) + '…)');

    console.log('teacher: Control — Up next 5');
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 390, height: 844 });
    await login(cp, E.url, 'TEACH-FX-9'); await cp.waitForSelector('#t-refresh');
    await cp.click('[data-tab="with"]'); await cp.click(`[data-wcontrol="${ST}"]`); await cp.waitForSelector('#tc-upnext .upn li');
    const rows = await cp.$$eval('#tc-upnext .upn li', l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    check(rows.length === 5, 'Up next: 5 rows');
    check(/Next · fixed/.test(rows[0]) && rows.every(r => /\b[EMH]\b/.test(r)), 'slot 1 fixed; each row: sub-skill + level code + stem');
    check(/Label|LABEL/i.test(rows[0]), 'slot 1 = the easiest sub-skill (' + rows[0].slice(0, 50) + ')');
    await shot(cp, 'T47_04_control_upnext5_phone');
    await cp.click('[data-upchg="3"]'); await cp.selectOption('#tc-upnext li[data-upi="3"] [data-upsub]', 'TRIG.RT.LABEL'); await cp.click('#tc-upnext li[data-upi="3"] [data-uplv="H"]');
    await cp.click('[data-upgo="3"]'); await cp.waitForFunction(() => /Locked by you/.test(document.querySelector('#tc-upnext li[data-upi="3"]').textContent));
    check(!!(await cp.$('[data-upunlock="3"]')), 'Change slot 4 → "Locked by you" + Unlock');
    await shot(cp, 'T47_05_control_locked_slot');
    await cp.click('[data-upunlock="3"]'); await cp.waitForFunction(() => !/Locked by you/.test(document.querySelector('#tc-upnext li[data-upi="3"]').textContent));
    check(true, 'Unlock → back to the app\'s plan');
    const small = await cp.$$eval('#tc-upnext button', bs => bs.filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).length);
    check(small === 0, 'phone: every Up next button ≥ 44 px');

    console.log('student: session question + Desmos panel');
    const sp = (await E.newPage()).page; await sp.setViewportSize({ width: 1180, height: 820 });
    await login(sp, E.url, ST); await sp.waitForSelector('#scr-home.on .ptree');
    await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch, #q-num');
    await sp.click('#scr-q [data-tool="calc"]'); await sp.waitForSelector('#calc-graph .desmos-stub');
    const b0 = await sp.$eval('#calc-panel', p => { const r = p.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    check(b0.w >= 320 && b0.h >= 260 && await sp.isVisible('#calc-rs'), `Calculator panel opens (${Math.round(b0.w)}×${Math.round(b0.h)}) with a corner handle`);
    const hd = await (await sp.$('#calc-head .ttl')).boundingBox();
    await sp.mouse.move(hd.x + 10, hd.y + 8); await sp.mouse.down(); await sp.mouse.move(hd.x - 300, hd.y + 60, { steps: 8 }); await sp.mouse.up(); await sleep(150);
    const rs = await (await sp.$('#calc-rs')).boundingBox();
    await sp.mouse.move(rs.x + 14, rs.y + 14); await sp.mouse.down(); await sp.mouse.move(rs.x - 100, rs.y - 120, { steps: 8 }); await sp.mouse.up(); await sleep(150);
    const b1 = await sp.$eval('#calc-panel', p => { const r = p.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    check(b1.x < b0.x - 200 && b1.y > b0.y + 30, `drag by the title bar → moved (${Math.round(b0.x)},${Math.round(b0.y)} → ${Math.round(b1.x)},${Math.round(b1.y)})`);
    check(b1.w < b0.w - 60 && b1.h < b0.h - 60 && b1.w >= 320 && b1.h >= 260, `corner handle → resized (${Math.round(b1.w)}×${Math.round(b1.h)}, min 320×260)`);
    const saved = await sp.evaluate(() => JSON.parse(localStorage.getItem('msb_fp_calc-panel') || 'null'));
    check(saved && saved.box && Math.abs(saved.box.w - b1.w) < 2, 'size + position saved on this device (localStorage)');
    await shot(sp, 'T47_06_desmos_resized');
    await sp.click('#calc-x'); check(!(await sp.isVisible('#calc-panel')), 'Close (×) hides it');
    await sp.reload(); await sp.waitForSelector('#scr-q.on .ch, #scr-q.on #q-num, #scr-home.on');
    if (await sp.$('#scr-home.on')) { await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch, #q-num'); }
    await sp.click('#scr-q [data-tool="calc"]'); await sp.waitForSelector('#calc-panel.on');
    const b2 = await sp.$eval('#calc-panel', p => { const r = p.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    check(Math.abs(b2.x - b1.x) < 3 && Math.abs(b2.w - b1.w) < 3 && Math.abs(b2.h - b1.h) < 3, 'after a reload: the same size + place');
    await sp.click('#calc-exp'); await sleep(100);
    const big = await sp.$eval('#calc-panel', p => p.getBoundingClientRect().width);
    check(big > b1.w + 100 && /Collapse/.test(await sp.textContent('#calc-exp')), 'Expand → big; Collapse back');
    await sp.click('#calc-exp');
    await sp.setViewportSize({ width: 390, height: 844 }); await sleep(250);
    check(await sp.$eval('#calc-panel', p => p.classList.contains('sheet') && Math.round(p.getBoundingClientRect().width) >= 380), 'phone: a bottom sheet (full width)');
    await shot(sp, 'T47_07_desmos_phone_sheet');
    await sp.click('#calc-x'); await sp.setViewportSize({ width: 1180, height: 820 });

    console.log('student: answer 3 in the session (right · wrong then right · right)');
    for (let i = 0; i < 3; i++) {
      const qid = await sp.evaluate(() => S.cur.q.qid), aid = await sp.evaluate(() => S.cur.attempt_id);
      if (i === 1) srv('submitTry', ST, aid, wrongOf(qid), { sec: 15, answer_sec: 10 }, false);
      srv('submitTry', ST, aid, key(qid), { sec: 15, answer_sec: 10 }, true);
      if (i < 2) { await sp.evaluate(q => openQuestion(q), qid); await sp.waitForFunction(q => S.cur && S.cur.q.qid !== q, qid); }
    }
    const sid = gas().table('Teacher_Sessions').slice(-1)[0].session_id;
    const tagged = gas().table('Attempts').find(a => a.session_id === sid && a.result === 'right_later');
    srv('tagMistake', TEACHER, { attempt_id: tagged.attempt_id }, 'Misread A Detail', '');

    console.log('student: result → tap a question → review → Back');
    await sp.evaluate(s => openPracticeSummary({ session: s }), sid); await sp.waitForSelector('.rgrid .rcell');
    check(/Tap a question/.test(await sp.textContent('#hw-main')) && (await sp.$$('.rcell.rvable')).length === 3, 'result page: 3 question cells you can tap');
    await sp.click('.rcell.rvable:nth-child(2)'); await sp.waitForSelector('.rvpage .rvinfo');
    const txt = (await sp.textContent('#hw-main')).replace(/\s+/g, ' ');
    check(/Question 2/.test(txt) && !!(await sp.$('.rvq .stem')) && /Try 1/.test(txt) && /Try 2/.test(txt), 'review: the question + your tries (Try 1 ✗ · Try 2 ✓)');
    check(/Right on try 2/.test(txt) && /Teacher's note/.test(txt) && /Correct answer:/.test(txt), 'review: right / wrong + the teacher\'s tag + the correct answer (session)');
    check(!/Easy|Medium|Hard/.test(txt), 'no Easy / Medium / Hard words');
    await shot(sp, 'T47_08_student_review_session');
    await sp.click('#rv-back'); await sp.waitForSelector('.rgrid .rcell');
    check(/Your Results/.test(await sp.textContent('#hw-main')), 'Back → the same result page');

    console.log('student: an assignment — no correct answer');
    srv('hwPublish', TEACHER, { title: 'Labels homework', target: 'st:' + ST, qids: ['FX-001', 'FX-005'], due: '2099-01-01' });
    const asg = gas().table('Assignments').slice(-1)[0].assignment_id;
    const set = srv('hwStart', ST, asg, 'dev1');
    srv('hwSubmit', ST, set.set_id, { copy: set.copy, state: { ans: { 'FX-001': key('FX-001'), 'FX-005': wrongOf('FX-005') }, t: { 'FX-001': 15, 'FX-005': 15 }, at: { 'FX-001': 10, 'FX-005': 10 } } });
    const res = srv('hwResult', ST, set.set_id);
    await sp.evaluate(r => hwShowResult(r), res); await sp.waitForSelector('.rgrid .rcell');
    await sp.click('.rcell.rvable:nth-child(2)'); await sp.waitForSelector('.rvpage .rvinfo');
    const t2 = (await sp.textContent('#hw-main')).replace(/\s+/g, ' ');
    check(/Not right/.test(t2) && !/Correct answer:/.test(t2) && /not shown for assignments/.test(t2) && !(await sp.$('.rvq .ch.key')), 'assignment review: your answer ✗ — "Correct answers are not shown for assignments"');
    await shot(sp, 'T47_09_student_review_assignment');
    await sp.goBack(); await sp.waitForSelector('.rgrid .rcell');
    check(true, 'browser Back → the result page');
    await sp.setViewportSize({ width: 390, height: 844 });
    await sp.click('.rcell.rvable:nth-child(1)'); await sp.waitForSelector('.rvpage .rvinfo');
    await shot(sp, 'T47_10_student_review_phone');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
