// #42 in the browser (made-up FX1). Practise with teacher: no Ask teacher, "try again" (no limit), Control (phone 375) Up next
// Change / Swap, Skip — key problem (tap twice), Present Show answer → the student's Check closes it, Close → Present = summary.
// Go over: fold the bar (kept), blank paper under the question, Resolve / Resolve all + Undo, "Gone over (n)" group.
const { setup, sleep, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    srv('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', 'TRIG.RT.LABEL', '');
    const sid = gas().table('Teacher_Sessions').slice(-1)[0].session_id;
    console.log('student (phone)');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
    await sp.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'));
    check(!(await sp.$('[data-ask="q"]:not(.hidden)')), 'no Ask teacher in Practise with teacher');
    const wrongL = async () => { const k = await sp.evaluate(() => S.spec.k[0]); const l = await sp.$$eval('.ch:not([disabled])', (xs, k) => xs.map(x => x.getAttribute('data-l')).filter(x => x !== k)[0], k); await sp.click(`.ch[data-l="${l}"]`); await sp.click('#q-check'); };
    await wrongL(); await sp.waitForFunction(() => /try again/.test(document.querySelector('#q-fb').textContent));
    await wrongL(); await sp.waitForFunction(() => /try again/.test(document.querySelector('#q-fb').textContent));
    check(!!(await sp.$('#q-check')) && !(await sp.$('#q-next')), '2 wrong → "Not quite — try again.", still Check, no Next');
    await shot(sp, 'T42_01_student_try_again_phone');

    console.log('Control (phone 375)');
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 375, height: 812 });
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await cp.click('[data-tab="with"]'); await cp.waitForSelector('[data-wcontrol="FX-T03"]'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#tc-upnext .upn li');
    check((await cp.$$('#tc-upnext .upn li')).length === 5, '#47 Up next: 5 questions');
    await cp.click('[data-upchg="1"]'); await cp.selectOption('#tc-upnext li[data-upi="1"] [data-upsub]', 'TRIG.RT.SIDE_NUM'); await cp.click('#tc-upnext li[data-upi="1"] [data-uplv="E"]');
    await cp.click('[data-upgo="1"]'); await cp.waitForFunction(() => /FX-002/.test(document.querySelector('#tc-upnext li[data-upi="1"]').textContent));
    check(/Locked by you/.test(await cp.textContent('#tc-upnext li[data-upi="1"]')), 'Change slot 2 → SIDE_NUM Easy = FX-002 "Locked by you"');
    const s3 = await cp.$eval('#tc-upnext li[data-upi="2"] .upstem', b => b.textContent);
    await cp.click('[data-upswap="2"]'); await cp.waitForFunction(q => { const b = document.querySelector('#tc-upnext li[data-upi="2"] .upstem'); return (b && b.textContent !== q) || /No other/.test(document.querySelector('#upn-msg').textContent); }, s3);
    check(true, 'Swap slot 3 → ' + (await cp.textContent('#tc-upnext li[data-upi="2"]')).replace(/\s+/g, ' ').slice(0, 60));
    const sw = await cp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    const small = await cp.$$eval('#tc-upnext button, #tc-skip', bs => bs.filter(b => b.getBoundingClientRect().height < 44).length);
    check(sw && small === 0, 'Control 375 px: no sideways scroll; Up next + Skip buttons ≥ 44 px');
    await shot(cp, 'T42_02_control_upnext_phone');

    console.log('Present: Show answer → the student');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector('[data-wpresent="FX-T03"]'); await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card .stem');
    await tp.click('#tp-ans'); await tp.waitForSelector('#tp-key:not(.hidden) .lab');
    await sp.click(`.ch[data-l="${await sp.evaluate(() => S.spec.k[0])}"]`); await sp.click('#q-check');
    await sp.waitForFunction(() => /teacher had shown/.test(document.querySelector('#q-fb').textContent));
    check(!!(await sp.$('#q-next')), 'after Show answer the student\'s right Check → "Right — your teacher had shown the answer, so it does not count." + Next');
    check(gas().table('Attempts').find(a => a.session_id === '' + sid + '' && a.qid === 'FX-001').result === 'right_later', 'saved as right_later (no credit)');
    await shot(sp, 'T42_03_student_teacher_showed_phone');
    const s1 = srv('tsLive', TEACHER, 'FX-T03', 'control').upnext[0].qid;
    await sp.click('#q-next'); await sp.waitForFunction(q => S.cur && S.cur.q.qid === q && document.querySelector('#q-check'), s1);
    check(true, 'Next → ' + s1 + ' (slot 1 of Up next)');

    console.log('Skip — key problem');
    await cp.click('#tc-refresh'); await cp.waitForFunction(q => document.querySelector('#tc-state').textContent.includes(q) && !document.querySelector('#tc-skip').disabled, s1);
    await cp.click('#tc-skip'); check(/Tap again/.test(await cp.textContent('#tc-skip')), 'Skip: 1st tap → "Tap again to skip"');
    await cp.click('#tc-skip'); await cp.waitForFunction(() => /Skipped — key problem/.test(document.querySelector('#tc-state').textContent));
    check(/in Asked/.test(await cp.textContent('#upn-msg')), '2nd tap → "Skipped — key problem"; "… it is in Asked to fix later"');
    if (await sp.$('.ch[data-l="B"]')) await sp.click(`.ch[data-l="B"]`); else await sp.fill('#q-num', '1'); await sp.click('#q-check'); await sp.waitForFunction(() => /skipped this question/.test(document.querySelector('#q-fb').textContent));
    check(!!(await sp.$('#q-next')), 'student Check → "Your teacher skipped this question. It does not count." + Next');
    await sp.click('#q-next'); await sp.waitForFunction(() => S.cur && S.cur.q.qid === 'FX-002' && document.querySelector('#q-check'));
    check(true, 'Next → FX-002 (the chosen slot)');

    console.log('Close (#172: finish this question) → Present = the summary');
    await cp.click('#tc-refresh'); await cp.waitForSelector('#tc-close:not([disabled])'); await cp.click('#tc-close'); await cp.click('#tc-close'); await cp.waitForSelector('#tc-closing');
    check(/waiting for .* to finish this question/i.test(await cp.textContent('#tc-closing')), '#172 Close → "Closing — waiting for … to finish this question…"');
    await sp.click('#q-num').catch(() => {}); await sp.fill('#q-num', '5'); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    await cp.waitForSelector('#tc-report', { timeout: 15000 });
    check(true, '#172 student submits → Control opens the session report by itself');
    await cp.click('#tc-back2'); await cp.waitForSelector('#scr-teacher.on');
    await tp.click('#tp-refresh'); await tp.waitForFunction(() => /summary/.test(document.querySelector('#tp-card').textContent));
    const pt = await tp.textContent('#tp-card');
    check(/right on the first try/i.test(pt) && pt.includes('Skipped (key problem): ' + s1) && !(await tp.$('#tp-key:not(.hidden)')), 'Present Refresh after Close → the summary + "Skipped (key problem): ' + s1 + '"');
    await shot(tp, 'T42_04_present_after_close_ipad');
    await sp.click('#q-next'); await sp.waitForSelector('#q-ts-sum'); await sp.click('#q-ts-sum'); await sp.waitForSelector('#hw-main .sm-scores');
    const st = await sp.textContent('#hw-main');
    check(/Skipped \(key problem\): 1 question/.test(st) && !/Right in the end/.test(st), 'student summary: "Skipped (key problem): 1 question — not counted", only "Right 1st try"');

    console.log('Go over');
    gas().fresh();
    const pub = srv('hwPublish', TEACHER, { title: 'Go over 42', target: 'st:FX-T01', topics: [], qids: ['FX-001', 'FX-007', 'FX-005'], due: '2099-01-01' });
    const set = srv('hwStart', 'FX-T01', pub.assignment_id, 'd'), ans = { 'FX-001': 'A', 'FX-007': 'B', 'FX-005': 'A' };
    srv('askTeacher', 'FX-T01', { set_id: set.set_id, qid: 'FX-001' }, true, 'opposite?'); srv('askTeacher', 'FX-T01', { set_id: set.set_id, qid: 'FX-007' }, true, '');
    srv('hwSubmit', 'FX-T01', set.set_id, { copy: set.copy, state: { ans, t: { 'FX-001': 20, 'FX-007': 20, 'FX-005': 20 }, at: {} } }); srv('homeData', 'FX-T01');
    await tp.click('#tp-back'); await tp.waitForSelector('#t-refresh'); await tp.click('[data-tab="go"]').catch(() => {}); await tp.waitForSelector('#go-scope');
    await tp.selectOption('#go-scope', 'a:' + pub.assignment_id); await tp.waitForSelector('[data-gorow]');
    await tp.click('[data-gorow="0"]'); await tp.waitForSelector('#go-card .stem');
    const paper = await tp.$eval('#go-work .gopaper', e => e.getBoundingClientRect().height), vh = await tp.evaluate(() => innerHeight);
    const cv = await tp.evaluate(() => { const c = document.querySelector('#go-work .pen-cv'); return c ? c.getBoundingClientRect().height : 0; });
    check(paper >= vh - 1 && (cv === 0 || cv >= paper), 'blank paper under the question (one screen, ' + Math.round(paper) + ' px); the pen covers it');
    check(/Asked \(1\)/.test(await tp.textContent('#go-ask')) && /Resolve all \(2\)/.test(await tp.textContent('#go-ask')), 'bar: "Asked (1)" + Resolve + "Resolve all (2)"');
    await tp.click('[data-goresolve="one"]'); await tp.waitForSelector('#go-ask [data-goundo]');
    check(gas().table('Asks').filter(a => a.status === 'resolved').length === 1, 'Resolve → 1 ask resolved · Undo');
    await tp.click('#go-ask [data-goundo]'); await tp.waitForFunction(() => /Asked \(1\)/.test(document.querySelector('#go-ask').textContent));
    check(gas().table('Asks').filter(a => a.set_id && a.status === 'open').length === 2, 'Undo → open again');
    await tp.click('[data-goresolve="all"]'); await tp.waitForSelector('#go-ask [data-goundo]');
    check(gas().table('Asks').filter(a => a.set_id && a.status === 'open').length === 0 && gas().table('Asks').filter(a => a.kind === 'key_skip' && a.status === 'open').length === 1, 'Resolve all → every ask of this Go over resolved (the key-problem ask elsewhere stays open)');
    await tp.click('#go-fold'); check(await tp.$eval('#go-bar', b => b.classList.contains('folded') && b.getBoundingClientRect().height <= 32), 'fold the bar → one thin line');
    await tp.click('#go-next'); await tp.waitForSelector('#go-card .stem');
    check(await tp.$eval('#go-bar', b => b.classList.contains('folded')) && await tp.evaluate(() => localStorage.getItem('msb_go_fold') === '1'), 'still folded on the next question (kept on this device)');
    await shot(tp, 'T42_05_goover_folded_ipad');
    await tp.click('#go-fold');
    for (let i = 0; i < 3; i++) {                                         // tag every wrong first try
      await tp.evaluate(i => openGo(i), i); await tp.waitForSelector('.gostud .msel').catch(() => {});
      const sel = await tp.$('.gostud .msel'); if (!sel) continue;
      const v = await tp.$$eval('.gostud .msel option', xs => xs.map(x => x.value).filter(Boolean)[0]); await tp.selectOption('.gostud .msel', v);
      await tp.waitForFunction(() => /Saved/.test(document.querySelector('.msaved').textContent));
    }
    await tp.click('#go-back'); await tp.waitForSelector('#go-scope'); await tp.selectOption('#go-scope', 'a:' + pub.assignment_id); await tp.waitForSelector('#go-gone, [data-gorow]');
    check(/Gone over \(\d\)/.test(await tp.textContent('#t-main')), 'list: tagged questions with no open Ask → folded "Gone over (n)" at the bottom');
    await shot(tp, 'T42_06_goover_gone_group_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
