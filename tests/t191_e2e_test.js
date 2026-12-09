// #191 in the browser (made-up FX1): the teacher home = student cards; the student page = the controls + key numbers (week /
// month) + recent sets (View result with the icons) + Skills always at the bottom (vs last week / last month: the rise in
// orange, a sub-skill started in that time in the "new" colour); #207b-1 Present without skill names. iPad + phone.
// Screenshots → SHOTS (T191_*).
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => gas().ctx;
    const srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(X().answerSpec_(X().libQuestion_(qid)).k[0]); };
    const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
    const ST = 'FX-T03';
    const back = (aid, days) => { gas().fresh(); const a = X().attemptRow_(ST, aid), t = new Date(Date.now() - days * 864e5).toISOString(); X().dataUpdate_('Attempts', a._row, { started_at: t, finished_at: t }); X().progressReset_(); };

    console.log('data: older practice (10 days ago), this week\'s practice + a hint, a session, a homework');
    let q = srv('nextQuestion', ST, { subskill: 'TRIG.RT.LABEL' }); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 25, true); back(q.attempt_id, 12);
    q = srv('nextQuestion', ST, { subskill: 'TRIG.RT.LABEL' }); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 25, true); back(q.attempt_id, 11);
    q = srv('nextQuestion', ST, { subskill: 'TRIG.RT.LABEL' }); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 2, true);
    q = srv('nextQuestion', ST, { subskill: 'TRIG.RT.SIDE_NUM' }); srv('useHint', ST, q.attempt_id); srv('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 40, false); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 30, true);
    srv('askTeacher', ST, { attempt_id: q.attempt_id, qid: q.q.qid }, true, 'why?');
    srv('tsStart', TEACHER, ST, ['TRIG.RT.ANGLE'], 'E', '', '', 'steady', '');
    const sid = gas().table('Teacher_Sessions').slice(-1)[0].session_id;
    q = srv('nextQuestion', ST, { teacher: sid }); srv('submitTry', ST, q.attempt_id, key(q.q.qid), 30, true);
    srv('tsClose', TEACHER, sid, true);
    const pub = srv('hwPublish', TEACHER, { mode: 'adaptive', title: 'Week HW', target: 'st:' + ST, subs: { 'TRIG.RT.LABEL': 2 }, level: 'E' });
    const hs = srv('hwStart', ST, pub.assignment_id, 'd');
    for (let i = 0; i < 3; i++) { const h = srv('nextQuestion', ST, { hw: hs.set_id }); if (!h.ok) break; srv('submitTry', ST, h.attempt_id, key(h.q.qid), 15, true); }

    console.log('teacher home (iPad + phone)');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-main .tcard2');
    const c3 = (await tp.textContent(`.tcard2[data-profile="${ST}"]`)).replace(/\s+/g, ' ');
    check(/Pat Path/.test(c3) && /Last active/.test(c3) && /questions? this week/.test(c3) && /bars/.test(c3) && /1 asked/.test(c3), 'card: "' + c3.trim() + '"');
    check((await tp.textContent('.tabs')).includes('Students') && !(await tp.$('details.tpart')), 'home tab "Students": only the cards');
    await shot(tp, 'T191_01_home_cards_ipad');
    const pp = (await E.newPage('phone')).page;
    await login(pp, E.url, TEACHER); await pp.waitForSelector('#t-main .tcard2');
    check(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'phone: cards, no sideways scroll');
    await shot(pp, 'T191_02_home_cards_phone');

    console.log('student page');
    await tp.click(`.tcard2[data-profile="${ST}"]`); await tp.waitForSelector('.pfhead');
    const btns = (await tp.textContent('.pfbtns')).replace(/\s+/g, ' ');
    check(/Practice with teacher.*Assign homework.*What to go over.*Asked \(1\).*Path \/ Angles.*Edit/.test(btns), 'controls on top: ' + btns.trim());
    check(/This week:/.test(await tp.textContent('.pfmot')) && (await tp.$$('.pfnums tbody tr')).length === 5, 'motivation line + key numbers (5 rows · week / month)');
    const rs = await tp.$$eval('.pfset', x => x.map(e => e.querySelector('.pfset-a b').textContent));
    check(rs.length === 5 && rs[0] === 'Homework' && rs.slice(-2).every(x => x === 'Own practice') && rs.includes('Practice with teacher') && rs.includes('Own practice'), 'Recent sets (newest first): ' + rs.join(' · '));
    await shot(tp, 'T191_03_student_page_ipad');
    await tp.click('[data-pfopen="asks"]'); await sleep(600);
    check(await tp.$eval('details[data-pf="go"]', d => d.open), '"Asked" → What to go over opens at the asks');
    const own = await tp.evaluate(() => PF.d.sets.findIndex(x => x.kind === 'own'));
    await tp.click('[data-pfview="' + own + '"]'); await tp.waitForSelector('#pf-sum .rgrid .rcell');
    const marks = await tp.$$eval('#pf-sum .rcell', cs => cs.map(c => (c.querySelector('.rfast') ? 'F' : '') + (c.querySelector('.rhint') ? 'H' : '') + (c.querySelector('.ra') ? 'A' : '') + (c.querySelector('.trybadge') ? 'T' : '')));
    check(marks.some(m => /F/.test(m)) && marks.some(m => /H/.test(m) && /A/.test(m)), 'View result: the grid with icons (fast F · hint H · asked A · try badge): ' + marks.join(','));
    await tp.evaluate(() => document.querySelector('#pf-sum').scrollIntoView({ block: 'start' }));
    await shot(tp, 'T191_04_view_result_ipad');
    await tp.click('#pf-sum .rcell.rvable'); await tp.waitForSelector('#trv:not(.hidden) .rvinfo', { timeout: 8000 });
    check(true, 'tap a question → the teacher\'s review (go-over tools)'); await tp.click('#trv-x');

    console.log('skills vs last week / month');
    await tp.evaluate(() => document.querySelector('#pf-skills').scrollIntoView({ block: 'start' }));
    const bw = await tp.$$eval('#pf-skills tr[data-sub]', rs => rs.map(r => r.getAttribute('data-sub') + ':' + [...r.querySelectorAll('.pfbar i')].filter(i => parseFloat(i.style.width) > 0).map(i => i.className).join('+')));
    check(bw.some(x => /LABEL:base\+gain/.test(x)) && bw.some(x => /:new/.test(x)), 'vs last week: LABEL = before (teal) + rise (orange); a sub-skill started this week = new colour (' + bw.join(' | ') + ')');
    await shot(tp, 'T191_05_skills_vs_week_ipad');
    await tp.click('[data-pfvs="m"]'); await tp.waitForSelector('[data-pfvs="m"].on'); await tp.evaluate(() => document.querySelector('#pf-skills').scrollIntoView({ block: 'start' }));
    const bm = await tp.$$eval('#pf-skills tr[data-sub="TRIG.RT.LABEL"] .pfbar i', is => is.filter(i => parseFloat(i.style.width) > 0).map(i => i.className).join('+'));
    check(bm === 'new', 'vs last month: LABEL started within the month → new colour (' + bm + ')');
    await shot(tp, 'T191_06_skills_vs_month_ipad');
    await pp.click(`.tcard2[data-profile="${ST}"]`); await pp.waitForSelector('.pfhead');
    check(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'phone: the student page, no sideways scroll');
    await shot(pp, 'T191_07_student_page_phone');

    console.log('#207b-1 Present: no skill name');
    srv('tsStart', TEACHER, ST, ['TRIG.RT.LABEL'], 'E', '', '', 'steady', '');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch, #q-num');
    await tp.click('[data-tab="with"]'); await tp.waitForSelector(`[data-wpresent="${ST}"]`); await tp.click(`[data-wpresent="${ST}"]`); await tp.waitForSelector('#scr-tp.on #tp-card .stem');
    const pres = (await tp.textContent('#scr-tp')).replace(/\s+/g, ' ');
    check((await tp.textContent('#tp-sub')).trim() === '' && !/Label hypotenuse/.test(pres), 'Present: no topic / skill / sub-skill name on the shared screen');
    await shot(tp, 'T191_08_present_no_skill_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
