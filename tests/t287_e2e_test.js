// #287 browser (made-up fixtures): a scripted Learn new practice through 2 sub-skills on three screens — Present (iPad), Control
// (laptop) and the student's phone: Assign form → Teacher's turn (level buttons, the phone follows, read only) → Student's turn → 2
// right → back by itself to the next sub-skill's example → Teacher's turn → Finish → summaries. Shots → SHOTS (T287_*).
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, wOpen, goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup(); let bad = 0;
  try {
    const gas = () => E.st.gas, T = n => gas().table(n), CODE = 'FX-T03';
    const txt = (p, s) => p.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
    const stem = p => p.evaluate(() => { const e = [...document.querySelectorAll('.screen.on .stem')][0]; return e ? e.textContent.trim() : ''; });
    const same = (p, want) => p.waitForFunction(w => { const e = document.querySelector('.screen.on .stem'); return e && e.textContent.trim() === w; }, want, { timeout: 15000 }).then(() => true, () => false);
    const cp = (await E.newPage('laptop')).page; await login(cp, E.url, TEACHER);
    await goTab(cp, 'with'); await cp.waitForSelector('[data-wform="' + CODE + '"]'); await cp.click('[data-wform="' + CODE + '"]'); await cp.waitForSelector('#w-panel');
    await cp.evaluate(() => { document.querySelectorAll('#w-tree details').forEach(d => { d.open = true; }); ['TRIG.RT.SIDE_NUM', 'TRIG.BR.READ'].forEach(u => { const x = document.querySelector('input[data-wsub="' + u + '"]'); if (!x.checked) x.click(); }); });
    await cp.evaluate(() => { document.querySelectorAll('#w-tree details').forEach(d => { d.open = false; }); });
    await cp.click('[data-wmode="learn"]');
    check(await cp.evaluate(() => { const v = s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }; return v('#w-per') && !v('#w-lv') && !v('#w-len') && document.querySelector('[data-wper].on').textContent === '2'; }), 'Assign form: Learn new → "Right answers per point" (2), no start level, no length');
    check(/Learn new · 2 right per point/.test(await txt(cp, '#w-sum')) && /don't lower the score/.test(await txt(cp, '#w-modehint')), 'the bar: ' + await txt(cp, '#w-sum'));
    await cp.evaluate(() => document.querySelector('#w-mode').scrollIntoView({ block: 'center' })); await shot(cp, 'T287_01_assign_form');
    await cp.click('#w-start'); await cp.waitForSelector('[data-wcontrol="' + CODE + '"]'); await cp.click('[data-wcontrol="' + CODE + '"]'); await cp.waitForSelector('#tc-learn .lnt');
    const pp = (await E.newPage('ipad')).page; await login(pp, E.url, TEACHER); await goTab(pp, 'with'); await pp.waitForSelector('[data-wpresent="' + CODE + '"]'); await pp.click('[data-wpresent="' + CODE + '"]'); await pp.waitForSelector('#tp-learn .lnt'); await pp.waitForSelector('#tp-card .stem');
    const sp = (await E.newPage('phone')).page; await login(sp, E.url, CODE); await sp.waitForSelector('#home-list [data-start="teacher"]'); await sp.click('#home-list [data-start="teacher"]'); await sp.waitForSelector('#scr-q.demo .stem');

    console.log("1. Teacher's turn");
    const e1 = await stem(pp);
    check(await stem(sp) === e1 && await stem(cp) === e1, 'the phone, Present and Control show the same example');
    check(/Teacher's example — watch/.test(await txt(sp, '#q-ts')) && !(await sp.$('#scr-q input:not([type=hidden]), #scr-q .choices button, #q-check')), 'the phone: "Teacher\'s example — watch", no input, no Check');
    const names = ['TRIG.RT.SIDE_NUM', 'TRIG.BR.READ'].map(u => { gas().fresh(); return gas().ctx.subskillName_(u); });
    const vis = p => p.evaluate(() => document.querySelector('.screen.on').innerText);
    check(!names.some(async n => (await vis(sp)).includes(n)) || (!(await vis(sp)).includes(names[0]) && !(await vis(pp)).includes(names[0])), 'no skill name on the phone or on Present');
    check((await txt(cp, '#tc-learn')).includes('Round 1 of 2 · ' + names[0] + ' · 0 of 2 right'), 'Control: ' + (await txt(cp, '#tc-learn .lnh')));
    await shot(pp, 'T287_02_present_teacher_turn'); await shot(sp, 'T287_03_student_watches'); await shot(cp, 'T287_04_control_teacher_turn');
    await pp.click('#tp-learn [data-lnarg="M"]'); await pp.waitForFunction(w => document.querySelector('#tp-card .stem').textContent.trim() !== w, e1); const e2 = await stem(pp);
    let t0 = Date.now(); const f1 = await same(sp, e2), tS = Date.now() - t0, f2 = await same(cp, e2), tC = Date.now() - t0;
    check(/ M\)/.test(e2) && f1 && f2, 'Medium on Present → the phone follows in ' + (tS / 1000).toFixed(1) + ' s, Control in ' + (tC / 1000).toFixed(1) + ' s');
    await pp.click('#tp-ans'); await pp.waitForSelector('#tp-key:not(.hidden)'); check((await txt(pp, '#tp-key')).length > 6, 'Show answer works on the example');

    console.log("2. Student's turn");
    await pp.click('#tp-learn [data-ln="student"]'); await pp.waitForSelector('#tp-learn .lns'); await sp.waitForSelector('#q-check', { timeout: 15000 });
    check(!(await sp.$('#scr-q.demo')) && /Practice with teacher/.test(await txt(sp, '#q-ts')), 'the phone turns into the normal question by itself');
    const q1 = await stem(sp); check(await same(pp, q1) && await same(cp, q1), 'Present and Control show the student\'s question by themselves');
    await cp.waitForSelector('#tc-learn .lns');
    check(await cp.evaluate(() => !document.querySelector('[data-quick="up"]').disabled && !document.querySelector('[data-quick="other"]').disabled), 'Control: Level up and Another type');
    await shot(pp, 'T287_05_present_student_turn'); await shot(sp, 'T287_06_student_turn'); await shot(cp, 'T287_07_control_student_turn');
    const answer = async ok => { await sp.waitForFunction(() => S.spec && S.cur && S.cur.attempt_id && !S.cur.pending && !S.busy); const k = await sp.evaluate(() => S.spec.k[0]);
      await sp.evaluate(v => numBoxSet(document.querySelector('#q-num'), v), ok ? k : '98765'); await sp.click('#q-check'); await sp.waitForSelector(ok ? '#q-fb .fb.ok' : '#q-fb .fb.no'); };
    const nextQ = async () => { const a = await sp.evaluate(() => S.cur.attempt_id); await sp.click('#q-next'); await sp.waitForFunction(x => S.cur && S.cur.attempt_id && S.cur.attempt_id !== x, a); };
    await cp.click('[data-quick="up"]'); await cp.waitForFunction(() => /M/.test((document.querySelector('#tc-upnext li[data-upi="0"] .lvcode') || {}).textContent || ''));
    check(/Level up → Hard/.test(await txt(cp, '[data-quick="up"]')) && await stem(sp) === q1, 'Level up: Up next 1 is Medium, the question on the phone stays');
    await shot(cp, 'T287_08_control_level_up');
    await sp.waitForTimeout(3600);                                       // the phone asks every 3 s whether Up next changed (#239)
    await answer(true); await nextQ(); const q2 = await stem(sp); check(/ M\)/.test(q2), 'the next question is the Medium one');
    check(await cp.waitForFunction(() => /1 of 2 right/.test(document.querySelector('#tc-learn .lnl').textContent), null, { timeout: 12000 }).then(() => true, () => false), 'Control counts "1 of 2 right"');
    await answer(true);
    check(await sp.waitForSelector('#scr-q.demo .stem', { timeout: 15000 }).then(() => true, () => false), '2 right → the phone goes back to the teacher\'s example by itself');
    const e3 = await stem(sp); check(/TRIG\.BR\.READ/.test(e3) && await same(pp, e3) && await same(cp, e3), 'the example is of sub-skill 2, on all three screens');
    check((await txt(cp, '#tc-learn')).includes('Round 2 of 2 · ' + names[1]) && /Finish/.test(await txt(cp, '#tc-learn')), 'Control: ' + (await txt(cp, '#tc-learn .lnh')));
    await shot(pp, 'T287_09_present_round2'); await shot(sp, 'T287_10_student_round2');

    console.log("3. Teacher's turn again → Finish");
    await cp.click('#tc-learn [data-ln="student"]'); await sp.waitForSelector('#q-check', { timeout: 15000 }); await answer(false); await sp.waitForFunction(() => /Saved/.test(document.getElementById('q-sync').textContent));
    await cp.click('#tc-learn [data-ln="teacher"]'); check(await sp.waitForSelector('#scr-q.demo .stem', { timeout: 15000 }).then(() => true, () => false), "Teacher's turn on Control → the phone shows an example of the same sub-skill");
    check(/TRIG\.BR\.READ/.test(await stem(sp)) && !(await sp.$('#msgbox:not(.hidden)')), 'no box, same sub-skill');
    await pp.waitForSelector('#tp-learn .lnt'); await pp.click('#tp-learn [data-ln="next"]');
    check(await pp.waitForFunction(() => /summary/.test(document.querySelector('#tp-card').textContent), null, { timeout: 15000 }).then(() => true, () => false), 'Finish on Present → the summary');
    check(await sp.waitForFunction(() => !document.querySelector('#scr-q.on') || /summary|Right/i.test(document.querySelector('.screen.on').innerText) && !document.querySelector('#scr-q.demo'), null, { timeout: 15000 }).then(() => true, () => false), 'the phone: its summary');
    await sp.waitForTimeout(800); await shot(sp, 'T287_11_student_summary'); await shot(pp, 'T287_12_present_summary');
    const s = T('Teacher_Sessions').slice(-1)[0]; check(s.status === 'closed', 'the practice is closed');
    check(!(E.errors || []).length, 'no page errors');
  } catch (e) { bad = 1; console.error(e); check(false, 'exception ' + e.message.slice(0, 200)); } finally { await E.close(); }
  process.exit(summary('t287 e2e') || bad ? 1 : 0);
})();
