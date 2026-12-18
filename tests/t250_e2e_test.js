// #250 in the browser (phone 360 px): My skills of a student whose path has units (AP Precalculus: Units 1–3) shows
// "Unit 1 · …", "Unit 2 · …", "Unit 3 · …" in path order with the skill rows inside; a sub-skill practised off the path sits in
// "Other skills" (closed, ▸ opens); a path with no units shows the topic headings as before. Shots T250_01–02.
const { setup, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => gas().ctx, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const co = X().PRESETS_.courses.find(c => c.label === 'AP Precalculus'), ST = 'FX-T03';
    srv('teacherSetPath', TEACHER, ST, co.subs, true, '', co.id);
    const q = srv('nextQuestion', ST, { subskill: 'TRIG.RT.LABEL' }); srv('submitTry', ST, q.attempt_id, String(X().answerSpec_(X().libQuestion_(q.q.qid)).k[0]), 20, true);
    const pg = (await E.newPage('phone')).page; await pg.setViewportSize({ width: 360, height: 780 });
    await login(pg, E.url, ST); await pg.waitForSelector('#scr-home.on', { timeout: 15000 });
    await pg.evaluate(() => openSkills()); await pg.waitForSelector('#ms-list .ms9-u', { timeout: 15000 });
    const heads = await pg.$$eval('#ms-list .ms9-u > span:first-child', a => a.map(x => x.textContent));
    check(heads.length === 3 && /^Unit 1 · Polynomial/.test(heads[0]) && /^Unit 2 · Exponential/.test(heads[1]) && /^Unit 3 · Trigonometric/.test(heads[2]), 'unit headings in path order: ' + heads.join(' | '));
    check(!(await pg.$('#ms-list .ms9-t:not(.ms9-u):not(.ms9-o)')), 'no topic headings when the path has units');
    check(await pg.isVisible('.ms9-o') && !(await pg.$('[data-ms9^="o|"]')), '"Other skills" last, closed');
    await pg.click('.ms9-o'); await pg.waitForSelector('[data-ms9^="o|"]');
    check((await pg.textContent('[data-ms9^="o|"]')).length > 0, '▸ Other skills opens: ' + (await pg.textContent('[data-ms9^="o|"] .nm')));
    await pg.click('.ms9-o');
    await pg.click('#ms-list .ms9-r'); await pg.waitForSelector('.ms9-subs .ms9-s');
    check(true, 'a skill row opens its sub-skills');
    check(await pg.evaluate(() => document.documentElement.scrollWidth <= 360), 'no sideways scroll at 360 px');
    await shot(pg, 'T250_01_myskills_units_phone');
    srv('teacherSetPath', TEACHER, ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], true, ''); gas().fresh(); X().dataUpdate_('Students', X().findStudent_(ST)._row, { path_units: '' });
    await pg.evaluate(() => openSkills(true)); await pg.waitForFunction(() => document.querySelector('#ms-list .ms9-t') && !document.querySelector('#ms-list .ms9-u'), null, { timeout: 15000 });
    check(true, 'a path with no units: topic headings as before (' + (await pg.textContent('#ms-list .ms9-t span')) + ')');
    await shot(pg, 'T250_02_myskills_no_units_phone');
    check(!E.errors.length, 'no page errors ' + E.errors.join(' | '));
  } catch (e) { console.log('ERROR', e); check(false, 'exception: ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
