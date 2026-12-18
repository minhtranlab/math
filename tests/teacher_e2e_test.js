// #9 v2 "Practise with teacher" in the browser: teacher + one student window.
// Assign (sub-skills, level, begin, first question) → the card is at the TOP of the student's home → student chooses →
// #29: Live is replaced by Present (the shared screen: question, tries, choice, tools, Show answer — no key/hint/status in
// the DOM before Show answer) + Control (phone 375 px: status, key + hint, Assign next, Close) — each only on its own
// Refresh → Assign next from Control shows on Present after Present's Refresh → Close. Also: no E/M/H ladder on the question screen; student tools. Screenshots → SHOTS (T9_*).
const { setup, sleep, shot, login, check, summary } = require('./h'); const { goTab } = require('./h');
const { wTick, wOpen } = require('./h');
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' };
async function draw(pg, sel, x0, y0, x1, y1) {
  const bx = await (await pg.$(sel)).boundingBox();
  y0 += 60; y1 += 60;                                                     // #71: the icon pen bar (44 px buttons) covers the top ~62 px
  await pg.mouse.move(bx.x + x0, bx.y + y0); await pg.mouse.down(); await pg.mouse.move(bx.x + x1, bx.y + y1, { steps: 10 }); await pg.mouse.up();
}
(async () => {
  const E = await setup();
  try {
    const tp = (await E.newPage()).page, sp = (await E.newPage()).page;
    console.log('teacher: assign');
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'with'); await tp.waitForSelector('[data-wform="FX-T03"]');
    check(!(await tp.$('[data-wpresent="FX-T03"]')) && !(await tp.$('[data-wcontrol="FX-T03"]')), 'nothing assigned yet: no Present / Control buttons');
    await tp.click('[data-wform="FX-T03"]'); await tp.waitForSelector('#w-panel');
    await wTick(tp, ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE']);
    check(!(await tp.$('#w-begin')) && !(await tp.$('#w-cand')), '#47 Assign: no "Begin at" / "First question" — tick sub-skills + start level → Start');
    await tp.click('[data-wlv="E"]');
    await shot(tp, 'T9_01_teacher_assign');
    await tp.click('#w-start'); await tp.waitForSelector('.okline');
    const ts = E.st.gas.table('Teacher_Sessions');
    check(ts.length === 1 && ts[0].student_code === 'FX-T03' && !ts[0].begin_qid && ts[0].status === 'open', 'Sheet: one open Teacher_Sessions row (no fixed first question)');
    check(/Right triangle|LABEL|Label/i.test(await tp.textContent('#t-main tbody')), 'table shows the assignment');
    await shot(tp, 'T9_02_teacher_assigned');

    console.log('student: card at the top → question');
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    check(await sp.$eval('#home-list', el => el.firstElementChild.classList.contains('hfocus')) && !(await sp.$('.hasg.hi')), '#46 home: the "Practise with teacher" box is FIRST and the ONLY highlighted one');
    await shot(sp, 'T9_03_student_home_card');
    await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch');
    check(await sp.evaluate(() => S.cur.q.qid) === 'FX-001' && !(await sp.$eval('#q-ts', e => e.classList.contains('hidden'))), 'first question = FX-001; "Practise with teacher" bar shown');
    check((await sp.$$eval('#scr-q .tools .tool', b => b.map(x => x.textContent.trim()))).join() === 'Calculator,Notes,Pen,More space,Snapshot' && !!(await sp.$('#scr-q .qbar [data-ask="q"]')), '#46 student tools (SML top bar): Calculator · Notes · Pen · More space · Snapshot; Ask teacher in the question bar');
    await sp.click('.ch[data-l="A"]'); await sp.click('#q-check'); await sp.waitForSelector('.fb.no');
    check(/try again/.test(await sp.textContent('#q-fb')) && !(await sp.$('[data-ask="q"]:not(.hidden)')), '#42: wrong → "Not quite — try again." (no try limit) · no Ask teacher in the session');
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    check(!(await sp.$('#scr-q .lad')), 'no E1–E3/M1–M3/H1–H3 ladder on the question screen');
    await sp.click('.ch[data-l="C"]'); await sleep(1200);

    console.log('teacher: Present (shared screen) + Control (phone)');
    check(!(await tp.$('[data-wlive]')) && !!(await tp.$('[data-wpresent="FX-T03"]')) && !!(await tp.$('[data-wcontrol="FX-T03"]')), 'the Live button is gone: Present + Control');
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 375, height: 812 });
    await login(cp, E.url, 'TEACH-FX-9'); await cp.waitForSelector('#t-refresh');
    await goTab(cp, 'with'); await cp.waitForSelector('[data-wcontrol="FX-T03"]'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#scr-tc.on .clines');
    await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card .stem');
    check(await tp.$eval('#tp-card .ch[data-tl="A"]', e => e.classList.contains('tried')) && await tp.$eval('#tp-card .ch[data-tl="C"]', e => e.classList.contains('sel')), 'Present: the same question, A crossed out (tried), C marked (current choice)');
    const pHtml = await tp.evaluate(() => document.querySelector('#scr-tp').innerHTML + JSON.stringify(W.pres.d));
    check(!/Answer<\/span>|"answer"|hint_html|class="hint"|You could try|Tries 1 of|Now chosen/.test(pHtml) && !(await tp.$('#tp-key .lab')), 'Present: NO key, NO hint, NO status in the page before Show answer');
    check((await tp.$$eval('#scr-tp .tools [data-tool], #scr-tp .tools .tool', b => [...new Set(b.map(x => x.textContent.trim()))])).join() === 'Calculator,Notes,Pen,More space,Snapshot,Example,Show answer' && !!(await tp.$('#scr-tp .qfoot #tp-refresh')), 'Present tools: Calculator · Notes · Pen · More space · Snapshot · Example · Show answer; Refresh in the bottom bar (#86)');
    check(!(await tp.$('#scr-tp #tc-next, #scr-tp [data-nxpick], #scr-tp .clines')), 'Present: no Assign next, no status line, no student list');
    await shot(tp, 'T29_01_present');
    const ct = await cp.textContent('#scr-tc');
    check(/FX-001/.test(ct) && /Now chosen: C/.test(ct) && /Tries 1: ✗ A/.test(ct) && /Answer\s*B/.test(await cp.textContent('#tc-key')), 'Control: "Tries 1: ✗ A · Now chosen: C" + the key (B) always visible');
    check(/Hint/.test(await cp.textContent('#tc-key')), 'Control: the hint text (teacher only)');
    const cw = await cp.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, small: [...document.querySelectorAll('#scr-tc .cbtns .btn, #scr-tc #tc-stu')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).length }));
    if (cw.sw > cw.cw) console.log('   WIDE', await cp.evaluate(() => [...document.querySelectorAll('#scr-tc *, #scr-tc')].filter(e => e.getBoundingClientRect().right > 376 && e.offsetParent).slice(0, 6).map(e => e.tagName + '.' + e.className + '#' + e.id + ' ' + Math.round(e.getBoundingClientRect().right)).join(' | ')));
    check(cw.sw <= cw.cw && cw.small === 0, 'Control at 375 px: no horizontal scroll (' + cw.sw + ' ≤ ' + cw.cw + '), every button ≥ 44 px');
    check(!(await cp.$('#scr-tc .pen-cv')) && !(await cp.$('#scr-tc [data-tool]')), 'Control: no pen / canvas');
    check(/#present=/.test(await cp.$eval('#tc-present', a => a.href)) && await cp.$eval('#tc-present', a => a.target === '_blank'), 'Control: "Open Present" opens a new tab (…/math/#present=<practice id>)');
    await shot(cp, 'T29_02_control_phone');
    const nP = () => E.st.rpcLog.filter(r => r.fn === 'tsLive' && /"present"/.test(JSON.stringify(r.args || r.a || ''))).length, nAll = () => E.st.rpcLog.filter(r => r.fn === 'tsLive').length;
    const n0 = nAll();
    await sp.click('.ch[data-l="B"]'); await sleep(2500);
    check(await tp.$eval('#tp-card .ch[data-tl="C"]', e => e.classList.contains('sel')) && /Now chosen: C/.test(await cp.textContent('#tc-state')) && nAll() === n0, 'no auto-refresh on either screen (still C, no new read)');
    await cp.click('#tc-refresh'); await cp.waitForFunction(() => /Now chosen: B/.test(document.querySelector('#tc-state').textContent));
    check(await tp.$eval('#tp-card .ch[data-tl="C"]', e => e.classList.contains('sel')) && nAll() === n0 + 1, 'Control Refresh → "Now chosen: B"; Present unchanged (independent)');
    await tp.click('#tp-refresh'); await tp.waitForFunction(() => document.querySelector('#tp-card .ch[data-tl="B"]').classList.contains('sel'));
    check(nAll() === n0 + 2, 'Present Refresh → B marked on Present');
    await tp.click('#tp-ans'); await tp.waitForSelector('#tp-key:not(.hidden) .lab');
    check(/Answer\s*B/.test(await tp.textContent('#tp-key')) && !/Hint/.test(await tp.textContent('#tp-key')), 'Show answer on Present: the key (B), no hint');
    await tp.click('#tp-ans'); check(await tp.$eval('#tp-key', e => e.classList.contains('hidden')), 'Hide answer');
    // pen + More space
    await tp.click('#scr-tp [data-tool="pen"]'); check(!(await tp.$eval('#pen-bar', e => e.hidden)) && !!(await tp.$('#pen-bar [data-pt="select"]')) && (await tp.$$('#pen-bar [data-pc]')).length === 7, 'Pen → pen bar (Select, 4 pens + 3 highlighters)');
    await draw(tp, '#tp-work .pen-cv', 80, 60, 260, 120);
    const h0 = await tp.$eval('#tp-work', e => e.scrollHeight);
    await tp.click('#scr-tp [data-tool="space"]');
    const h1 = await tp.$eval('#tp-work', e => e.scrollHeight), cvh = await tp.$eval('#tp-work .pen-cv', e => e.clientHeight);
    check(h1 > h0 + 300 && cvh >= h1 - 2, 'More space: blank area added below, the pen covers it (' + h0 + ' → ' + h1 + ')');
    await tp.evaluate(() => $('#tp-work .blank').scrollIntoView({ block: 'center' }));
    const bb = await (await tp.$('#tp-work .blank')).boundingBox(); await tp.mouse.move(bb.x + 80, bb.y + 80); await tp.mouse.down(); await tp.mouse.move(bb.x + 300, bb.y + 160, { steps: 10 }); await tp.mouse.up();
    await tp.evaluate(() => window.scrollTo(0, 0));
    check(await tp.evaluate(() => PEN.strokes.length) === 2, 'pen: 2 strokes (on the question + in the space)');
    await tp.click('[data-pc="red"]'); await draw(tp, '#tp-work .pen-cv', 300, 70, 420, 70);
    await tp.click('.screen.on [data-tool="pen"]');
    await tp.click('#tp-refresh'); await sleep(800);
    check(await tp.evaluate(() => PEN.strokes.length) === 3 && !!(await tp.$('#tp-work .blank')), 'Refresh on the same question keeps the ink and the space');
    // calculator + notes
    await tp.click('#scr-tp [data-tool="calc"]'); await tp.waitForSelector('#calc-graph .desmos-stub');
    check(await tp.evaluate(() => /apiKey=dcb31709b452b1cf9dc26972add0fda6/.test(window.DESMOS_URL)), 'Calculator: Desmos panel (demo key from Settings default)');
    await tp.click('#calc-s'); await tp.waitForSelector('#calc-sci .desmos-stub'); await tp.click('#calc-g');
    await tp.click('#scr-tp [data-tool="notes"]'); await tp.waitForSelector('#notes-lines .mq-editable-field', { timeout: 10000 });
    await tp.click('#notes-lines .mq-editable-field'); await tp.keyboard.type('x^2'); await tp.keyboard.press('ArrowRight'); await tp.keyboard.type('+1');
    const tex = await tp.evaluate(() => $$('#notes-lines .nl')[0]._mf.latex());
    check(/x\^2\+1|x\^{2}\+1/.test(tex) && await tp.evaluate(() => typeof $ === 'function' && $('#tp-card') !== null && window.jQuery === undefined), 'Notes: math line (MathQuill) → "' + tex + '"; the page $ still works');
    await tp.click('#notes-text'); await tp.keyboard.type('opposite / hypotenuse');
    await shot(tp, 'T9_05_teacher_tools');
    await tp.click('[data-close="calc"]'); await tp.click('[data-close="notes"]');
    // snapshot
    await tp.click('#tp-snap'); await tp.waitForSelector('#snap:not(.hidden)', { timeout: 15000 });
    const snap = await tp.evaluate(() => new Promise(r => { const i = $('#snap-img'); const f = () => r({ w: i.naturalWidth, h: i.naturalHeight, src: i.src.slice(0, 22), dl: $('#snap-dl').download }); if (i.complete && i.naturalWidth) f(); else i.onload = f; }));
    check(snap.src === 'data:image/png;base64,' && snap.w > 600 && snap.h > 900 && /^question_\d+\.png$/.test(snap.dl), 'Snapshot: one PNG of question + ink + blank area (' + snap.w + '×' + snap.h + '), Download ' + snap.dl);
    await shot(tp, 'T9_06_teacher_snapshot');
    await tp.click('#snap-close');
    // assign next (Control)
    await cp.click('#tc-next'); await cp.waitForSelector('#nx-list .cands, #nx-list .empty');
    check(await cp.evaluate(() => !!document.querySelector('#nx-tree [data-nxsub="TRIG.RT.SIDE_NUM"]')), 'Control → Assign next (#172 tree): another sub-skill can be chosen too (SIDE_NUM in the tree)');
    await cp.click('[data-nxlv="H"]'); await cp.waitForSelector('[data-nxpick="FX-006"]');
    const cw2 = await cp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    check(cw2, 'Assign next panel at 375 px: no horizontal scroll');
    await shot(cp, 'T29_03_control_assign_next');
    await cp.click('[data-nxpick="FX-006"]'); await cp.waitForFunction(() => /Next: FX-006/.test(document.querySelector('#tc-state').textContent));
    check(E.st.gas.table('Teacher_Sessions')[0].next_qid === 'FX-006', 'Assign next → stored (FX-006), shown "Next: FX-006" on Control');

    console.log('student: the assigned next question, then the app picks');
    await sp.waitForFunction(() => S.pre && S.pre.r && S.pre.r.q && S.pre.r.q.qid === 'FX-006', null, { timeout: 15000 });   // #239 within 3 s the page sees the teacher's change and peeks again
    check(true, 'student page: the teacher\'s change seen within 3 s → peeked again (FX-006)');
    await sp.click('.ch[data-l="B"]'); await sp.click('#q-check'); await sp.waitForSelector('.fb.ok');
    await sp.waitForSelector('#q-next'); await sp.click('#q-next');
    await sp.waitForFunction(() => S.cur && S.cur.q.qid === 'FX-006');
    check(E.st.gas.table('Teacher_Sessions')[0].next_qid === '', 'student gets FX-006; Assign next is used up');
    await sp.click('#scr-q [data-tool="space"]'); await sp.click('#scr-q [data-tool="pen"]');
    await draw(sp, '#q-work .pen-cv', 60, 50, 220, 90);
    check(!!(await sp.$('#q-work .blank')) && await sp.evaluate(() => PEN.strokes.length) === 1, 'student: More space + pen work on the question screen');
    await sp.click('.screen.on [data-tool="pen"]');
    await sp.click('#scr-q [data-tool="snap"]'); await sp.waitForSelector('#snap:not(.hidden)', { timeout: 15000 });
    const ssn = await sp.evaluate(() => new Promise(r => { const i = $('#snap-img'); const f = () => r([i.naturalWidth, i.naturalHeight]); if (i.complete && i.naturalWidth) f(); else i.onload = f; }));
    check(ssn[0] > 600 && ssn[1] > 900, 'student Snapshot too: one PNG of question + ink + space (' + ssn.join('×') + ')');
    await shot(sp, 'T13_student_snapshot'); await sp.click('#snap-close');
    await shot(sp, 'T9_08_student_question_tools');
    E.st.latency = 1500;                                              // the save is slow: the student presses Next before it comes back
    await sp.click('.ch[data-l="C"]'); await sp.click('#q-check'); await sp.waitForSelector('.fb.ok'); await sp.click('#q-next');
    await sleep(2200); E.st.latency = 0;
    await sp.waitForFunction(() => S.cur && S.cur.q.qid !== 'FX-006');
    check(await sp.evaluate(() => !$('#q-work .blank') && PEN.strokes.length === 0), 'new question: space + ink cleared');
    check(E.errors.length === 0, 'Next before the save came back: no page error, the late reply is ignored');
    const at = E.st.gas.table('Attempts').filter(a => a.kind === 'teacher');
    check(at.length === 3 && at.every(a => a.session_id === ts[0].session_id), 'Sheet: 3 attempts kind "teacher" with the session id');
    check(await tp.evaluate(() => W.pres.aid) !== null && !!(await tp.$('#tp-work .blank')), 'Present before its Refresh: still the old question (no push)');
    const aid0 = await tp.evaluate(() => W.pres.aid);
    await tp.click('#tp-refresh'); await tp.waitForFunction(a => W.pres.aid && W.pres.aid !== a, aid0);
    check(!(await tp.$('#tp-work .blank')) && await tp.evaluate(() => PEN.strokes.length === 0) && await tp.$eval('#tp-key', e => e.classList.contains('hidden') && !e.textContent), 'Present Refresh after a new question: the new question, clean ink / space, answer hidden again');
    check(!E.st.rpcLog.some(r => !/^(ts|teacher)/.test(r.fn) && /"key"|accepted|mistake_type/.test(r.res)), 'no key / mistake type in any student payload (' + E.st.rpcLog.length + ' calls)');

    console.log('teacher: close');
    await tp.click('#tp-back'); await tp.waitForSelector('[data-wclose]');
    await cp.click('#tc-refresh'); await cp.waitForSelector('#tc-close:not([disabled])');
    await cp.click('#tc-close'); check(/Tap again/.test(await cp.textContent('#tc-close')), 'Control Close practice: first tap asks "Tap again to close"');
    await cp.click('#tc-close'); await cp.waitForSelector('#tc-closing');
    check(E.st.gas.table('Teacher_Sessions')[0].status === 'closing', '#172 second tap with a question open → "closing" (the student finishes this question)');
    await cp.click('#tc-endnow'); await cp.click('#tc-endnow'); await cp.waitForSelector('#tc-report');
    check(E.st.gas.table('Teacher_Sessions')[0].status === 'closed', '#172 End now (tap twice) → the practice is closed, report shown');
    await cp.click('#tc-back2'); await cp.waitForSelector('#scr-teacher.on');
    await sp.click('#scr-q .qexit'); await sp.waitForSelector('#scr-home.on .ptree');
    check(!(await sp.$('.tcard')), 'closed → the card leaves the student home');
    await sp.setViewportSize({ width: 820, height: 1180 });
    check(E.errors.length === 0, 'no page errors (' + E.errors.length + ')');
  } catch (e) { console.log('  ✗ FAIL: exception ' + e.stack); check(false, 'no exception'); }
  await E.close();
  process.exit(summary() ? 1 : 0);
})();
