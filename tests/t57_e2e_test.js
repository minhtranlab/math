// #57 in the browser (made-up FX1 + FX8, two-map Skills): a second topic in the Home tree, a proof_fill question on a phone
// and an iPad (drop-downs, the table scrolls sideways on a phone, wrong blanks red / right ones stay), the answer after the
// last try, the student review, Present (Show answer) and an assignment set. Shots → SHOTS (T57_*).
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_geo');
process.env.SKILLS_FILE = path.join(__dirname, 'fixtures', 'Skills_multi.gs');
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const pick = async (p, i, id) => { await p.selectOption(`#q-card select.pfsel[data-pb="${i}"]`, id); };

    console.log('student (phone): two topics + a proof');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T01'); await sp.waitForSelector('#scr-home.on .ptree');
    const tops = await sp.$$eval('.ptree > details > summary, .ptree .ptopic', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean));
    check(tops.some(t => /Trigonometry/.test(t)) && tops.some(t => /Geometry/.test(t)), 'Home tree: Trigonometry + Geometry (' + tops.length + ' topic lines)');
    await sp.evaluate(() => { S.scope = { subskill: 'GEO.ANG.PROOF.CPCTC' }; openQuestion(null); }); await sp.waitForSelector('#q-card select.pfsel');
    check(/Given:/.test(await sp.textContent('#q-card .pfgp')) && /Prove:/.test(await sp.textContent('#q-card .pfgp')) && (await sp.$$('#q-card .pftab tbody tr')).length === 5, 'Given / Prove + a 5-row Statement | Reason table');
    check((await sp.$$('#q-card select.pfsel')).length === 3 && /Choose/.test(await sp.textContent('#q-card select.pfsel')), '3 blanks = drop-downs ("Choose…")');
    const wrap = await sp.$eval('#q-card .pfwrap', w => ({ sw: w.scrollWidth, cw: w.clientWidth, ov: getComputedStyle(w).overflowX }));
    check(wrap.ov === 'auto' && wrap.sw > wrap.cw, 'phone: the table scrolls sideways (' + wrap.sw + ' > ' + wrap.cw + ' px)');
    const h44 = await sp.$$eval('#q-card select.pfsel', s => s.every(x => x.getBoundingClientRect().height >= 44));
    check(h44, 'drop-downs ≥ 44 px tall');
    await sp.click('#q-check'); check(/Fill every blank \(3 left\)/.test(await sp.textContent('#q-fb')), 'Check with blanks → "Fill every blank (3 left)."');
    await shot(sp, 'T57_01_proof_phone');
    await pick(sp, 0, 'R_VERT'); await pick(sp, 1, 'S1'); await pick(sp, 2, 'R_ISOS');
    await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.no');
    const m1 = await sp.$$eval('#q-card select.pfsel', s => s.map(x => (x.classList.contains('no') ? 'no' : x.classList.contains('ok') ? 'ok' : '-') + (x.disabled ? '🔒' : '')));
    check(m1.join() === 'no,ok🔒,no' && /1 try left/.test(await sp.textContent('#q-fb')), 'try 1: wrong blanks red, the right one stays (locked) — ' + m1.join(' '));
    await sp.evaluate(() => document.querySelector('#q-card .pfwrap').scrollIntoView({ block: 'center' }));
    await sp.screenshot({ path: path.join(require('./h').SHOTS, 'T57_02_proof_red_blanks_phone.png') });
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    await pick(sp, 0, 'R_DEF_BISECTOR');
    check(!(await sp.$eval('#q-card select.pfsel[data-pb="0"]', x => x.classList.contains('no'))), 'changing a red blank clears its red');
    await pick(sp, 2, 'R_VERT'); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    const t2 = (await sp.textContent('#q-fb')).replace(/\s+/g, ' ');
    check(/Not this time/.test(t2) && /Row 5 · Reason: Corresponding parts of congruent triangles/.test(t2), 'try 2 wrong → the answer: missing cells in words');
    check(/Corresponding parts/.test(await sp.textContent('#q-card .pfk')), 'the right option under the wrong blank');
    await shot(sp, 'T57_03_proof_answer_phone');

    console.log('student (iPad): a proof right on the first try');
    const ip = (await E.newPage()).page; await ip.setViewportSize({ width: 1180, height: 820 });
    await login(ip, E.url, 'FX-T01'); await ip.waitForSelector('#scr-home.on');
    await ip.evaluate(() => { S.scope = { subskill: 'GEO.ANG.PROOF.CONG' }; openQuestion(null); }); await ip.waitForSelector('#q-card select.pfsel');
    const wi = await ip.$eval('#q-card .pfwrap', w => w.scrollWidth <= w.clientWidth + 1);
    check(wi, 'iPad: the whole table fits (no sideways scroll)');
    await ip.selectOption('#q-card select.pfsel[data-pb="0"]', 'R_DEF_MIDPOINT');
    await shot(ip, 'T57_04_proof_ipad');
    await ip.selectOption('#q-card select.pfsel[data-pb="1"]', 'R_COMMON_SIDE'); await ip.selectOption('#q-card select.pfsel[data-pb="2"]', 'R_SAS');
    await ip.click('#q-check'); await ip.waitForSelector('#q-fb .fb.ok');
    check(await ip.$$eval('#q-card select.pfsel', s => s.every(x => x.classList.contains('ok') && x.disabled)), '✓ Correct — every blank green');

    console.log('student review');
    await sp.click('#q-next').catch(() => {});
    await sp.evaluate(() => openPracticeSummary({})); await sp.waitForSelector('.rgrid .rcell');
    await sp.click('.rcell.rvable'); await sp.waitForSelector('.rvpage .rvinfo');
    const rv = (await sp.textContent('#hw-main')).replace(/\s+/g, ' ');
    check(/Try 1/.test(rv) && /Row 2: Vertical angles are equal/.test(rv) && (await sp.$$('#hw-main select.pfsel.no')).length >= 1 && /Correct answer:/.test(rv), 'review: tries in words, the last try\'s blanks marked, the correct answer');
    await shot(sp, 'T57_05_proof_review_phone');

    console.log('Practise with teacher: Present');
    srv('tsStart', TEACHER, 'FX-T03', ['GEO.ANG.PROOF.CPCTC'], 'M', '', '');
    const st = (await E.newPage('phone')).page; await login(st, E.url, 'FX-T03'); await st.waitForSelector('[data-start="teacher"]');
    await st.click('[data-start="teacher"]'); await st.waitForSelector('#q-card select.pfsel');
    await st.selectOption('#q-card select.pfsel[data-pb="0"]', 'R_DEF_BISECTOR'); await st.waitForTimeout(1200);
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'with'); await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card select.pfsel');
    check(await tp.$eval('#tp-card select.pfsel[data-pb="0"]', x => x.value === 'R_DEF_BISECTOR' && x.disabled), 'Present: the student\'s choice shows (read only)');
    await tp.click('#tp-ans'); await tp.waitForSelector('#tp-key:not(.hidden) .pfkey');
    check(/Row 4 · Statement:/.test(await tp.textContent('#tp-key')), 'Show answer: the missing cells');
    await shot(tp, 'T57_06_present_show_answer_ipad');

    console.log('assignment set');
    srv('hwPublish', TEACHER, { title: 'Proofs', target: 'st:FX-T01', qids: ['FX-801', 'FX-803'], due: '2099-01-01' });
    await ip.click('#q-next').catch(() => {}); await ip.evaluate(() => goHome()); await ip.waitForSelector('[data-hwstart]');
    await ip.click('[data-hwstart]'); await ip.waitForFunction(() => window.H && H.set && H.set.questions && document.querySelector('#set-card .stem, #set-card .pf'));
    const pi = await ip.evaluate(() => H.set.questions.findIndex(q => q.type === 'proof'));   // the set order may differ (CI): go to the proof by its number
    if (pi !== await ip.evaluate(() => H.cur)) await ip.click(`button.qn[data-hwnav="${pi}"]`);
    await ip.waitForSelector('#set-card select.pfsel');
    await ip.selectOption('#set-card select.pfsel[data-pb="0"]', 'R_DEF_BISECTOR');
    await ip.waitForFunction(() => /Saved/.test(document.querySelector('#set-sync').textContent));
    check(gas().table('Sets').slice(-1)[0].state_json.includes('R_DEF_BISECTOR||'), 'set: a part-filled proof is saved ("R_DEF_BISECTOR||")');
    await shot(ip, 'T57_07_proof_assignment_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
