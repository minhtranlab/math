// #190 in the browser (made-up FX1): Assignments → New homework = the Practice-with-teacher tree (topics closed, Find, Tick
// the path, Word problems) + start level + questions per sub-skill (topic number, own number) + the total → Assign; the
// student's Home card "About n questions" → one question at a time ("Homework", no skill name) → the result; the teacher's
// list shows per sub-skill the score before → after. iPad + phone. Screenshots → SHOTS (T190_*).
const { setup, login, check, summary, shot, sleep } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    const ST = 'FX-T03';

    console.log('teacher (iPad): New homework');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'hw'); await tp.waitForSelector('#hw-new');
    await tp.click('#hw-new'); await tp.waitForSelector('#hwa');
    check((await tp.$$('#ha-tree details.patop[open]')).length === 0 && (await tp.$$('#ha-tree input[data-hasub]:checked')).length === 0, 'the tree: topics closed, nothing ticked');
    await tp.selectOption('#ha-to', 'st:' + ST); await tp.waitForSelector('[data-hapath]');
    const pathTxt = await tp.textContent('[data-hapath]');
    await tp.click('[data-hapath]');
    const nRow = (await tp.$$('[data-haset]')).length;   // #230 the settings right under each ticked line
    check(nRow > 0 && /Tick the path \(\d+\)/.test(pathTxt), '"' + pathTxt + '" → ' + nRow + ' rows (#226: a whole skill on the path = one skill row)');
    check(new RegExp('^' + nRow * 5 + ' questions · ' + nRow + ' rows?').test((await tp.textContent('#ha-sum')).trim()), 'the bar: "' + (await tp.textContent('#ha-sum')).trim() + '" (5 a row by default)');
    await tp.click('[data-hanone]');
    await tp.fill('#ha-find', 'label'); await sleep(150);
    check(await tp.evaluate(() => [...document.querySelectorAll('#ha-tree .pasub:not(.hidden)')].every(r => /label/i.test(r.textContent))), 'Find a skill… "label" → only matches');
    await tp.fill('#ha-find', '');
    await tp.evaluate(() => { for (const id of ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM']) { const x = document.querySelector('#ha-tree input[data-hasub="' + id + '"]'); x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); } });
    await sleep(100);
    await tp.fill('[data-harn="s:TRIG.RT.LABEL"]', '3'); await tp.dispatchEvent('[data-harn="s:TRIG.RT.LABEL"]', 'change');
    await tp.fill('[data-harn="s:TRIG.RT.SIDE_NUM"]', '2'); await tp.dispatchEvent('[data-harn="s:TRIG.RT.SIDE_NUM"]', 'change'); await sleep(100);
    for (const u of ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM']) { await tp.click('[data-harl="s:' + u + '|M"]'); await tp.click('[data-harl="s:' + u + '|E"]'); }   // #230 chips: Medium on, Easy off
    await tp.click('#ha-word'); await tp.click('#ha-word');
    const sum = (await tp.textContent('#ha-sum')).replace(/\s+/g, ' ');
    check(/^5 questions · 2 rows/.test(sum.trim()), 'two sub-skill rows: LABEL 3, SIDE_NUM 2, both Medium → "' + sum.trim() + '"');
    check(!/Start level|Questions per sub-skill/.test(await tp.textContent('#hwa')), '#226 no "Start level", no "Questions per sub-skill"');
    await tp.fill('#ha-title', 'Trig HW');
    await shot(tp, 'T190_01_new_homework_ipad');
    await tp.click('#ha-go'); await tp.waitForSelector('.okline');
    check(/Assigned "Trig HW" · about 5 questions/.test(await tp.textContent('.okline')), 'Assign → "' + (await tp.textContent('.okline')) + '"');
    const A = gas().table('Assignments').slice(-1)[0], SP = JSON.parse(A.spec);
    check(A.mode === 'adaptive' && SP.subs['TRIG.RT.LABEL'] === 3 && SP.subs['TRIG.RT.SIDE_NUM'] === 2 && SP.lv['TRIG.RT.LABEL'] === 'M' && SP.lv['TRIG.RT.SIDE_NUM'] === 'M', 'Sheet: adaptive · LABEL 3, SIDE_NUM 2 · both M');

    console.log('teacher (phone): the same form at 390 px');
    const pp = (await E.newPage('phone')).page;
    await login(pp, E.url, TEACHER); await pp.waitForSelector('#t-refresh');
    await goTab(pp, 'hw'); await pp.waitForSelector('#hw-new'); await pp.click('#hw-new'); await pp.waitForSelector('#hwa');
    await pp.selectOption('#ha-to', 'st:' + ST); await pp.waitForSelector('[data-hapath]'); await pp.click('[data-hapath]');
    check(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'phone: no sideways scroll');
    await shot(pp, 'T190_02_new_homework_phone');

    console.log('student (phone): Home card → questions one at a time');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('[data-hwastart]');
    check(/About 5 questions/.test(await sp.textContent('.hasg')), 'Home card: "About 5 questions"');
    await shot(sp, 'T190_03_student_home_phone');
    await sp.click('[data-hwastart]'); await sp.waitForSelector('.ch, #q-num'); await sleep(300);
    check((await sp.textContent('#q-cnt')).trim() === 'Homework' && (await sp.textContent('#q-sub')).trim() === '' && !(await sp.isVisible('#q-hint')), 'question bar: "Homework", no sub-skill name, no Hint');
    await shot(sp, 'T190_04_student_question_phone');
    let n = 0;
    for (; n < 8; n++) {
      if (await sp.$('#hw-main .sm-scores')) break;
      const qid = await sp.evaluate(() => S.cur && S.cur.q.qid); if (!qid) break;
      const k = key(qid);
      if (await sp.$('.ch')) await sp.click(`.ch[data-l="${k}"]`); else await sp.fill('#q-num', k);
      await sp.click('#q-check'); await sp.waitForSelector('#q-next, #q-res');
      await sleep(400);
      await sp.click('#q-next, #q-res');
      await sp.waitForFunction(q => (S.cur && S.cur.q.qid !== q) || document.querySelector('#hw-main .sm-scores'), qid);
    }
    await sp.waitForSelector('#hw-main .sm-scores');
    const res = (await sp.textContent('#hw-main')).replace(/\s+/g, ' ');
    check(/Results by sub-skill/.test(res) && /Label hypotenuse/.test(res), 'the end → the result page with the sub-skill names (' + n + ' questions)');
    await shot(sp, 'T190_05_student_result_phone');

    console.log('teacher: the list — per sub-skill score before → after');
    await tp.click('#t-refresh'); await tp.waitForSelector('.hasub');
    const row = (await tp.textContent('.hasubs')).replace(/\s+/g, ' ');
    check(/Label hypotenuse.*3\/3.*0 → /.test(row) && /reached/.test(row), 'Assignments: "' + row.slice(0, 120) + '…"');
    await tp.evaluate(() => document.querySelector('.hasubs').scrollIntoView({ block: 'center' }));
    await shot(tp, 'T190_06_teacher_list_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
