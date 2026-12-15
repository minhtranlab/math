// #191 in the browser (made-up FX1): the teacher home = student cards; the student page = the controls + key numbers (week /
// month) + recent sets (View result with the icons) + Skills always at the bottom (vs last week / last month: the rise in
// orange, a sub-skill started in that time in the "new" colour); #207b-1 Present without skill names. iPad + phone.
// Screenshots → SHOTS (T191_*).
const { setup, login, check, summary, shot, sleep } = require('./h'); const { goTab } = require('./h');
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
    check(c3.trim() === 'Pat PathAsked', '#226 card: the name only + "Asked" (' + c3.trim() + ')');
    check(!(await tp.$('.tabs')) && !(await tp.$('details.tpart')), '#226 home: only the Students cards, no tabs');
    await shot(tp, 'T191_01_home_cards_ipad');
    const pp = (await E.newPage('phone')).page;
    await login(pp, E.url, TEACHER); await pp.waitForSelector('#t-main .tcard2');
    check(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'phone: cards, no sideways scroll');
    await shot(pp, 'T191_02_home_cards_phone');

    console.log('student page');
    await tp.click(`.tcard2[data-profile="${ST}"]`); await tp.waitForSelector('.pfhead');
    const btns = (await tp.textContent('.pfbtns')).replace(/\s+/g, ' ');
    check(/Practice with teacher.*Path.*Assign homework.*Assign placement.*What to go over.*1 asked.*Edit/.test(btns), '#230 controls on top: ' + btns.trim());
    check(/This week/.test(await tp.textContent('.pfcards')) && (await tp.$$('.pfc-col')).length === 4, '#216 2B: This week card (4 weeks) + Focus now');
    const rs = await tp.$$eval('.pfset', x => x.map(e => e.querySelector('.pfset-a b').textContent));
    check(rs.length === 5 && rs[0] === 'Homework' && rs.slice(-2).every(x => x === 'Own practice') && rs.includes('Practice with teacher') && rs.includes('Own practice'), 'Recent sets (newest first): ' + rs.join(' · '));
    await shot(tp, 'T191_03_student_page_ipad');
    await tp.click('[data-pfpage="go"]'); await tp.waitForSelector('#pf-gobox .pfgo, #pf-gobox .empty', { timeout: 15000 });
    check(/Asked\s*1/.test(await tp.textContent('#pf-gobox')), '#230 "What to go over · 1 asked" → its page, the ask on top');
    await tp.click('#pf-pback'); await tp.waitForSelector('.pfbtns');
    const own = await tp.evaluate(() => PF.d.sets.findIndex(x => x.kind === 'own'));
    await tp.click('[data-pfview="' + own + '"]'); await tp.waitForSelector('#pf-res .rgrid .rcell');   // #230 E13 a page
    const marks = await tp.$$eval('#pf-res .rcell', cs => cs.map(c => (c.querySelector('.rfast') ? 'F' : '') + (c.querySelector('.rhint') ? 'H' : '') + (c.querySelector('.ra') ? 'A' : '') + (c.querySelector('.trybadge') ? 'T' : '')));
    check(marks.some(m => /F/.test(m)) && marks.some(m => /H/.test(m) && /A/.test(m)), 'View result: the grid with icons (fast F · hint H · asked A · try badge): ' + marks.join(','));
    await tp.evaluate(() => document.querySelector('#pf-res').scrollIntoView({ block: 'start' }));
    await shot(tp, 'T191_04_view_result_ipad');
    await tp.click('#pf-res .rcell.rvable.right'); await tp.waitForSelector('#trv:not(.hidden) .rvinfo', { timeout: 8000 });
    check(true, 'tap a question → the teacher\'s review (go-over tools)'); await tp.click('#trv-x');
    await tp.click('#pf-pback'); await tp.waitForSelector('.pfbtns');

    console.log('skills vs last week / month');
    await tp.evaluate(() => document.querySelector('#pf-skills').scrollIntoView({ block: 'start' }));
    await tp.evaluate(() => { document.querySelectorAll('[data-pfsk9]').forEach(b => { PF.skOpen[b.dataset.pfsk9] = 1; }); }); await tp.click('[data-pfsk9]'); await tp.click('[data-pfsk9]');   // #216 1D: open the skill rows
    const b9 = sel => tp.$$eval(sel, rs => rs.map(r => r.getAttribute('data-sub') + ':' + [...new Set([...r.querySelectorAll('.b9 i')].map(i => i.className).filter(String))].sort().join('+')));
    const bw = await b9('#pf-skills .pf9-s[data-sub]');
    check(bw.some(x => /LABEL:f\+.*n/.test(x)) && bw.some(x => !/LABEL/.test(x) && /:(h?n\+?)+$/.test(x)), '#216 vs last week: LABEL = before (app colour) + gained (green); a sub-skill started this week = all green (' + bw.join(' | ') + ')');
    await shot(tp, 'T191_05_skills_vs_week_ipad');
    await tp.click('[data-pfvs="m"]'); await tp.waitForSelector('[data-pfvs="m"].on'); await tp.evaluate(() => document.querySelector('#pf-skills').scrollIntoView({ block: 'start' }));
    const bm = (await b9('#pf-skills .pf9-s[data-sub="TRIG.RT.LABEL"]'))[0];
    check(/^TRIG\.RT\.LABEL:(h?n\+?)+$/.test(bm), 'vs last month: LABEL started within the month → all green (' + bm + ')');
    await shot(tp, 'T191_06_skills_vs_month_ipad');
    await pp.click(`.tcard2[data-profile="${ST}"]`); await pp.waitForSelector('.pfhead');
    check(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'phone: the student page, no sideways scroll');
    await shot(pp, 'T191_07_student_page_phone');

    console.log('#207b-1 Present: no skill name');
    srv('tsStart', TEACHER, ST, ['TRIG.RT.LABEL'], 'E', '', '', 'steady', '');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]'); await sp.waitForSelector('.ch, #q-num');
    await goTab(tp, 'with'); await tp.waitForSelector(`[data-wpresent="${ST}"]`); await tp.click(`[data-wpresent="${ST}"]`); await tp.waitForSelector('#scr-tp.on #tp-card .stem');
    const pres = (await tp.textContent('#scr-tp')).replace(/\s+/g, ' ');
    check((await tp.textContent('#tp-sub')).trim() === '' && !/Label hypotenuse/.test(pres), 'Present: no topic / skill / sub-skill name on the shared screen');
    await shot(tp, 'T191_08_present_no_skill_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
