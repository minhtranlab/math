// #45 in the browser (made-up FX1): the student's name is a link on every teacher page (Overview, Status grid, Assign path,
// Practise with teacher, Assignments, Go over, Asked) → the Student profile; sections fold; sub-skill → its answers;
// Answers log filters; summary from Activity; buttons (Assign path / Practise with teacher / New assignment for Su);
// Edit + Change code (confirm box, history kept). iPad (1180×820) + phone (390).
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    const ST = 'FX-T03', fast = { sec: 15, answer_sec: 10 };
    srv('studentEdit', TEACHER, ST, { name: 'Su' });
    // history: practice (right, wrong twice + Ask), a teacher session, an assignment
    let q = srv('nextQuestion', ST, {}); srv('submitTry', ST, q.attempt_id, key(q.q.qid), fast, false);
    q = srv('nextQuestion', ST, {}); const w = key(q.q.qid) === 'A' ? 'B' : 'A';
    srv('useHint', ST, q.attempt_id); srv('submitTry', ST, q.attempt_id, w, { sec: 3, answer_sec: 2 }, false); srv('submitTry', ST, q.attempt_id, w, fast, false);
    srv('askTeacher', ST, { attempt_id: q.attempt_id, qid: q.q.qid }, true, 'Which side?');
    srv('tsStart', TEACHER, ST, ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
    const sess = gas().table('Teacher_Sessions').slice(-1)[0].session_id;
    q = srv('nextQuestion', ST, { teacher: sess }); srv('submitTry', ST, q.attempt_id, key(q.q.qid), fast, false); srv('tsClose', TEACHER, sess);
    const pub = srv('hwPublish', TEACHER, { title: 'Su HW', target: 'st:' + ST, qids: ['FX-001', 'FX-002'], due: '2099-01-01' });
    const set = srv('hwStart', ST, pub.assignment_id, 'dev1');
    srv('hwSubmit', ST, set.set_id, { copy: set.copy, state: { ans: { 'FX-001': key('FX-001'), 'FX-002': '9' }, t: { 'FX-001': 20, 'FX-002': 20 }, at: { 'FX-001': 10, 'FX-002': 10 } } });

    console.log('iPad: "Su" is a link everywhere');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    tp.on('dialog', d => d.accept());
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    const SU = `[data-profile="${ST}"]:visible`;
    const backTo = async tab => { if (!(await tp.$('#scr-teacher.on'))) await tp.evaluate(() => openTeacher(false)); await goTab(tp, tab); await tp.waitForSelector('#t-refresh'); };
    const opens = async (where, sel) => {
      await tp.waitForSelector(sel || SU); await tp.click(sel || SU);
      await tp.waitForSelector('.pfhead'); const ok = /Su/.test(await tp.textContent('.pfhead h2'));
      check(ok, where + ': click "Su" → profile'); return ok;
    };
    await opens('Overview');
    await shot(tp, 'T45_01_profile_top_ipad');
    const secs = await tp.$$eval('details.pfsec summary .h2', xs => xs.map(x => x.childNodes[0].textContent.trim()));
    check(secs.join('|') === 'Path|Placement|What to go over|Edit|Answers log|Mistakes', 'folded sections top → bottom (#214 Placement under Path): ' + secs.join(' · ') + ' (#191: Recent sets between, Skills always at the bottom)');
    check(await tp.evaluate(() => { const r = document.querySelector('#pf-recent'), k = document.querySelector('#pf-skills'); return !!r && !!k && !k.nextElementSibling; }), '#191 Recent sets + Skills (last, always shown)');
    const meta = await tp.textContent('.pfmeta');
    check(/FX-T03/.test(meta) && /Classes/.test(meta) && /Last active \d\d \w{3}/.test(meta) && !/Path/.test(meta), 'header: code · classes · last active (#71: no path)');
    check((await tp.$$('[data-pfgo]')).length === 3 && (await tp.$$('[data-pfopen]')).length === 4 && /Assign homework.*Assign placement.*What to go over.*Asked.*Path.*Edit/.test(await tp.textContent('.pfbtns')), '#191 buttons: Practice with teacher · Assign homework · What to go over · Asked · Path / Angles · Edit');
    check(/This week/.test(await tp.textContent('.pfcards')) && /Focus now/.test(await tp.textContent('.pfcards')) && (await tp.$$('.pfc-col')).length === 4, '#216 2B key numbers: This week (4 weeks) + Focus now');
    check(await tp.$$eval('details.pfsec', ds => ds.every(d => !d.open && !d.querySelector('.pfbody').childNodes.length)), '#71 A2: every section folded and not drawn yet');
    await tp.evaluate(() => { document.querySelectorAll('[data-pfsk9]').forEach(b => { PF.skOpen[b.dataset.pfsk9] = 1; }); }); await tp.click('[data-pfsk9]'); await tp.click('[data-pfsk9]');   // #216 1D: open the skill rows
    check((await tp.$$('#pf-skills .pf9-r .b9')).length >= 1 && /\d+% 1st try/.test(await tp.textContent('#pf-skills')), '#216 Skills: 9 blocks per skill, opened → first-try %');
    const t0 = Date.now(); await tp.click('#t-refresh'); await tp.waitForFunction(() => !document.querySelector('#t-refresh').disabled && document.querySelector('.pfhead'));
    check(Date.now() - t0 < 3000, 'Refresh (one call) in ' + (Date.now() - t0) + ' ms on the mock');
    await tp.click('[data-pfcell="TRIG.RT.LABEL"]'); await tp.waitForSelector('#t-panel .panel h3');
    check(/Label/.test(await tp.textContent('#t-panel h3')) && (await tp.$$('#t-panel tbody tr')).length >= 1, 'sub-skill → its answers (Status grid panel)');
    await shot(tp, 'T45_02_skills_cell_ipad');
    const openSec = async id => { if (!(await tp.$eval('details[data-pf="' + id + '"]', d => d.open))) await tp.click('details[data-pf="' + id + '"] > summary'); await tp.waitForFunction(i => document.querySelector('[data-pfb="' + i + '"]').childNodes.length, id); };
    await openSec('go'); await openSec('log');
    const viewOf = async kind => { const i = await tp.evaluate(k => PF.d.sets.findIndex(x => x.kind === k && x.n), kind); await tp.click('[data-pfview="' + i + '"]'); await tp.waitForSelector('#pf-sum .pfsum .sm-scores'); };
    const go = await tp.textContent('details[data-pf="go"]');
    check(/What to practice first/.test(go) && /Review \(open\) · [1-9]/.test(go) && /Which side\?/.test(go), 'What to go over: tips + Review + Asks');
    await viewOf('teacher');
    check(/Practice with teacher/.test(await tp.textContent('#pf-sum')) && /1\/1/.test(await tp.textContent('#pf-sum .sm-score')), 'Recent sets: Practice with teacher → View result (1/1)');
    await tp.click('#pf-sumx'); await viewOf('own');
    check(/Own practice/.test(await tp.textContent('#pf-sum')), 'Recent sets: own practice (a day) → View result');
    await shot(tp, 'T45_03_activity_summary_ipad');
    check(/Su HW/.test(await tp.textContent('#pf-recent')) && /1\/2 right 1st try/.test(await tp.textContent('#pf-recent')), 'Recent sets: the homework, 1/2 right 1st try');
    const nAll = await tp.$$eval('#pf-log tbody tr', x => x.length);
    await tp.selectOption('#pf-fres', 'wrong'); const nW = await tp.$$eval('#pf-log tbody tr', x => x.length);
    await tp.selectOption('#pf-fsub', 'TRIG.RT.LABEL'); await tp.selectOption('#pf-fres', '');
    const subOnly = await tp.$$eval('#pf-log tbody tr td:nth-child(2)', xs => xs.every(x => /Label/i.test(x.textContent)));
    check(nAll >= 5 && nW >= 1 && nW < nAll && subOnly, 'Answers log: ' + nAll + ' answers; filter Wrong → ' + nW + '; filter sub-skill works');
    await shot(tp, 'T45_04_answers_log_mistakes_ipad');
    await tp.click('details[data-pf="log"] summary'); check(!(await tp.$eval('details[data-pf="log"]', d => d.open)), 'a section folds');
    await tp.click('#t-refresh'); await tp.waitForSelector('.pfhead'); await tp.waitForFunction(() => !document.querySelector('#t-refresh').disabled);
    check(!(await tp.$eval('details[data-pf="log"]', d => d.open)), 'fold kept after Refresh');
    await tp.click('details[data-pf="log"] summary');
    await tp.click('[data-pfq]'); await tp.waitForSelector('#scr-go.on, #go-info');
    check(true, 'question → opens it in Go over');

    await backTo('overview'); await opens('Students (home card)', `.tcard2${SU}`);
    await backTo('grid'); await opens('Status grid', `thead ${SU}`);
    await backTo('with'); await opens('Practise with teacher');
    await backTo('hw'); await opens('Assignments');
    await viewOf('homework');
    await tp.click('#pf-sum [data-pfgoover]'); await tp.waitForSelector('#t-main #go-scope');
    check(await tp.$eval('#go-target', s => s.value) === 'st:' + ST && await tp.$eval('#go-scope', s => s.value) === 'a:' + pub.assignment_id, 'Activity assignment → Go over (Su · that assignment)');
    await tp.click('#t-main [data-gorow]');
    await opens('Go over', `.gostud ${SU}`);
    await backTo('asked'); await opens('Asked');
    await tp.click('#pf-back'); await tp.waitForSelector('.tcard3');   // #226 Back = the Students home
    check(true, '‹ Back → the page it came from (Asked)');

    console.log('buttons');
    await tp.click(SU); await tp.waitForSelector('.pfhead');
    await tp.click('[data-pfgo="hw"]'); await tp.waitForSelector('#ha-to');
    check(await tp.$eval('#ha-to', s => s.value) === 'st:' + ST, 'Assign homework → New homework (#190), "To" = Su');
    await tp.click(SU); await tp.waitForSelector('.pfhead'); await tp.click('[data-pfgo="with"]'); await tp.waitForSelector('#w-panel');
    check(/Su/.test(await tp.textContent('#w-panel h3')), 'Practise with teacher → the form for Su');

    console.log('Edit + Change code');
    await tp.click(SU); await tp.waitForSelector('.pfhead'); await tp.click('details[data-pf="edit"] summary');
    await tp.fill('#pf-code', 'su-2027'); await shot(tp, 'T45_05_edit_change_code_ipad');
    await tp.click('#pf-rename'); await tp.waitForFunction(() => /Code changed/.test(document.querySelector('#pf-renamed') ? document.querySelector('#pf-renamed').textContent : ''));
    const msg = await tp.textContent('#pf-renamed');
    check(/FX-T03 → SU-2027 · \d+ rows moved/.test(msg), 'confirm box → ' + msg);
    check(/SU-2027/.test(await tp.textContent('.pfmeta')) && /Su HW/.test(await tp.textContent('#pf-recent')) && (await tp.evaluate(() => PF.d.log.length)) >= 5, 'history kept under the new code');
    await shot(tp, 'T45_06_code_changed_ipad');
    await tp.fill('#pf-code', 'FX-T01'); await tp.click('#pf-rename'); await tp.waitForFunction(() => /already used/.test(document.querySelector('#pf-renamed').textContent));
    check(true, 'a used code → "That code is already used by another student."');

    console.log('phone');
    const pp = (await E.newPage('phone')).page;
    await login(pp, E.url, TEACHER); await pp.waitForSelector('#t-refresh');
    await pp.click('[data-profile="SU-2027"]'); await pp.waitForSelector('.pfhead');
    const sw = await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    const small = await pp.$$eval('.pfbtns .btn, details.pfsec > summary', bs => bs.filter(b => b.getBoundingClientRect().height < 44).length);
    check(sw && small === 0, 'phone 390: no sideways scroll on the page; buttons + section heads ≥ 44 px');
    await shot(pp, 'T45_07_profile_phone');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
