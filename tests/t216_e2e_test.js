// #216 in the browser (made-up FX1): Minh's picks — 1D skill map (student My skills + the teacher's Skills: one row per skill,
// 9 blocks, green = gained, ▸ opens the sub-skills in place, path only), 2B the student page's two cards (This week + 4-week
// columns · Focus now + level-ups; no "This week" line, no table), 3A the in-session board (‹ › look back with the answers,
// "N ▴" opens the squares by 20, ⚑ Mark). Shots T216_01–06.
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
    srv('teacherSetPath', TEACHER, ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'], true, '');

    console.log('data: answers 3 weeks ago … this week');
    const ans = (sub, right, days) => { const q = srv('nextQuestion', ST, { subskill: sub }); if (!q.ok) return; srv('submitTry', ST, q.attempt_id, right ? key(q.q.qid) : wrongOf(q.q.qid), 20, right); if (!right) srv('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 20, false); if (days) back(q.attempt_id, days); };
    for (let i = 0; i < 5; i++) ans('TRIG.RT.LABEL', i % 2 === 0, 16);
    for (let i = 0; i < 5; i++) ans('TRIG.RT.LABEL', i !== 1, 9);
    for (let i = 0; i < 6; i++) ans('TRIG.RT.LABEL', true, 0);
    for (let i = 0; i < 5; i++) ans('TRIG.RT.SIDE_NUM', i === 0, 0);

    console.log('1. 2B: the student page\'s two cards');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard3');
    await tp.click(`[data-profile="${ST}"]`); await tp.waitForSelector('.pfhead');
    check(!(await tp.$('.pfmot')) && !(await tp.$('.pfnums')), 'no "This week …" line, no table');
    const cards = await tp.$$eval('.pfcards .pfc .pfc-t', x => x.map(e => e.textContent));
    check(cards.join('|') === 'This week|Focus now', 'two cards: ' + cards.join(' · '));
    const cols = await tp.$$eval('.pfc-col b', x => x.map(e => e.textContent));
    check(cols.length === 4 && /%$/.test(cols[3]), '4 week columns: ' + cols.join(' · '));
    const hl = await tp.textContent('.pfc-hl');
    check(/^11 questions · \d+% right first try$/.test(hl.trim()), 'headline: "' + hl.trim() + '"');
    const fo = await tp.$$eval('.pfc-fo', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    check(fo.length >= 1 && /Find a side/.test(fo[0]) && /20%$/.test(fo[0]), 'Focus now: ' + fo.join(' | '));
    check(await tp.evaluate(() => { const d = JSON.parse(JSON.stringify(PF.d)); d.prog.weeks = [{ q: 3, right1: 2 }, { q: 0, right1: 0 }, { q: 6, right1: 3 }, { q: 4, right1: 4 }]; const h = pfKeyNums(d); return !/undefined|NaN/.test(h) && /3 q/.test(h) && /4 q/.test(h); }),
      'live data drops null (pct missing): "3 q" / "4 q", never "undefined%"');
    await shot(tp, 'T216_01_student_page_cards_ipad');

    console.log('2. 1D: the teacher\'s Skills = one row per skill, ▸ opens the sub-skills, ticks kept');
    await tp.evaluate(() => document.querySelector('#pf-skills').scrollIntoView({ block: 'start' }));
    const rows = await tp.$$eval('.pf9-r', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    check(rows.length === 1 && /Right-angled/.test(rows[0]) && (await tp.$$('.pf9-r .b9 i')).length === 9, 'one skill row with 9 blocks: ' + rows.join(' | '));
    check(!(await tp.$('.pf9-s')), 'sub-skills folded');
    await tp.click('.pf9-h'); await tp.waitForSelector('.pf9-s');
    const subs = await tp.$$eval('.pf9-s .pfsub', x => x.map(e => e.textContent));
    check(subs.length === 3, 'opened: ' + subs.join(' · ') + ' (the path\'s 3)');
    check(await tp.$$eval('.pf9-s .b9.sm', x => x.length) === 3 && await tp.$$eval('.pf9 .b9 i.n', x => x.length) > 0, 'each with small blocks; green (gained) blocks shown');
    await tp.check('.pf9-r input[data-pfks]'); await sleep(100);
    check(/Assign homework \(1\)/.test(await tp.textContent('#pf-skassign')), 'skill tick → "Assign homework (1)"');
    await tp.click('[data-pfvs="m"]'); await sleep(200);
    check(await tp.$eval('[data-pfvs="m"]', b => b.classList.contains('on')) && !!(await tp.$('.pf9-s')), 'vs last month (still open)');
    await tp.evaluate(() => document.querySelector('#pf-skills').scrollIntoView({ block: 'start' }));
    await shot(tp, 'T216_02_teacher_skills_map_ipad');

    console.log('3. 1D: the student\'s My skills');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('#home-list');
    await sp.evaluate(() => openSkills(true)); await sp.waitForSelector('.ms9-r');
    const mrows = await sp.$$eval('.ms9-r', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    check(mrows.length === 1 && /Right-angled/.test(mrows[0]) && /TRIG|Trig/i.test(await sp.textContent('.ms9-t')), 'topic heading + one skill row: ' + mrows.join(' | '));
    await sp.click('.ms9-r'); await sp.waitForSelector('.ms9-s');
    check((await sp.$$('.ms9-s')).length === 3 && !!(await sp.$('[data-start="skill"]')), '▸ → 3 sub-skills in place + "Practise 5 · this skill"');
    check(await sp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'phone: no sideways scroll');
    await shot(sp, 'T216_03_my_skills_phone');
    await sp.click('[data-start="skill"]'); await sp.waitForFunction(() => S.cur && S.cur.q && S.scope.pset, null, { timeout: 15000 });
    check(true, 'Practise 5 · this skill → a practice set starts');

    console.log('4. 3A: the board in a practice');
    const answerCur = async (right) => { const q = await sp.evaluate(() => ({ qid: S.cur.q.qid, t: S.cur.q.type })); const v = right ? key(q.qid) : wrongOf(q.qid);
      if (q.t === 'mcq') await sp.click('#q-card .ch[data-l="' + v + '"]'); else await sp.fill('#q-num', v); await sp.click('#q-check'); };
    for (let i = 0; i < 3; i++) {
      await answerCur(i !== 1); await sleep(200); if (!(await sp.$('#q-next'))) { await answerCur(true); }
      await sp.waitForSelector('#q-next, #q-res'); if (!(await sp.$('#q-next'))) break;
      const a0 = await sp.evaluate(() => S.cur.attempt_id); await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id !== a && S.spec, a0, { timeout: 15000 });
    }
    check(await sp.isVisible('#q-bk') && await sp.isVisible('#q-mark') && /▴/.test(await sp.textContent('#q-pos')), 'footer ‹ · "' + (await sp.textContent('#q-pos')) + '" · ›, ⚑ Mark on top');
    const curQ = await sp.evaluate(() => S.cur.q.qid);
    await sp.click('#q-mark'); await sp.waitForFunction(() => /Marked/.test(document.querySelector('#q-mark').textContent));
    await sp.click('#q-pos'); await sp.waitForSelector('.bd-grid .bd-c');
    const sq = await sp.$$eval('.bd-c', x => x.map(e => e.className.replace('bd-c ', '') + ':' + e.textContent));
    check(sq.length === 4 && /cur/.test(sq[3]) && /^right/.test(sq[0]) && /^(wrong|later)/.test(sq[1]), 'board: ' + sq.join(' · '));
    await sleep(300); await shot(sp, 'T216_04_board_phone');
    await sp.click('.bd-c[data-bdv="1"]'); await sp.waitForSelector('.bd-view .rvinfo', { timeout: 10000 });
    const vt = (await sp.textContent('.bd-view')).replace(/\s+/g, ' ');
    check(/Looking back at question 2/.test(vt) && /Your answers?:/.test(vt) && /Try 1/.test(vt), 'look back at question 2: the student\'s answers and tries');
    await sp.click('.bd-mk'); await sleep(300);
    await shot(sp, 'T216_05_look_back_phone');
    await sp.click('.bd-nav [data-bdv="0"]'); await sp.waitForFunction(() => /question 1/.test(document.querySelector('.bd-view').textContent), null, { timeout: 10000 });
    check(true, '‹ → question 1');
    await sp.click('.bd-back'); await sleep(200);
    check(await sp.evaluate(q => !document.querySelector('#qbd:not(.hidden)') && S.cur.q.qid === q, curQ), 'Back to question 4: the current question is unchanged');
    await sp.click('#q-bk'); await sp.waitForSelector('.bd-view .rvinfo', { timeout: 10000 });
    check(/Looking back at question 3/.test(await sp.textContent('.bd-view')), '‹ on the question screen → the question before (3)');
    await sp.click('.bd-back');
    await sleep(800);
    const marked = gas().table('Attempts').filter(a => a.marked === 'Yes').length;
    check(marked === 2, 'two questions marked on the server (the current one + question 2): ' + marked);
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 300) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
