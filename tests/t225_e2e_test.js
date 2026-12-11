// #225 in the browser: teacher (iPad) → Add student → Path → Course "G9 Extended" → Save → Placement shows Units 0–4.
// A hand-made path (no units) → Placement "by topic" (never "this path has no units"). Shot T225_01.
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; };
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-addbtn');
    await tp.click('#t-addbtn'); await tp.fill('#t-addname', 'Ada Ng'); await tp.click('#t-addgo'); await tp.waitForSelector('.pfhead'); await tp.waitForSelector('#pa-copyfrom');

    console.log('1. Path → Course "G9 Extended" → Save');
    const cid = await tp.evaluate(() => PF.d.path.courses.find(c => c.label === 'G9 Extended').id);
    await tp.evaluate(() => { const d = document.querySelector('#pa-cust'); if (d) d.open = true; });
    await tp.click('[data-pacourse="' + cid + '"]');
    await tp.click('#pa-save'); await tp.click('#pa-yes'); await tp.waitForFunction(() => /Saved/.test(document.getElementById('pa-msg').textContent), null, { timeout: 20000 });
    const st = X().findStudent_('AdaNg'), pu = JSON.parse(st.path_units || '{}');
    check(Object.keys(pu.names || {}).join(',') === '0,1,2,3,4' && X().pathSubskills_('AdaNg').length > 0, 'saved: the path + Units 0–4 on the student (' + X().pathSubskills_('AdaNg').length + ' sub-skills on this test map)');

    console.log('2. Assign placement: Units 0–4');
    await tp.click('[data-pfgo="pl"]'); await tp.waitForSelector('[data-plunit]');
    const units = await tp.$$eval('[data-plunit]', xs => xs.map(x => x.textContent));
    check(units.length >= 1 && units.every(u => /^Unit [0-4] · /.test(u)) && !/no units/.test(await tp.textContent('#pl-box')), 'units: ' + units.join(' · '));
    await shot(tp, 'T225_01_course_units_placement_ipad');

    console.log('3. a hand-made path without units → by topic');
    gas().fresh(); gas().call('teacherSetPath', [TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'], true, '']);
    await tp.evaluate(() => openProfile('FX-T01', true)); await tp.waitForFunction(() => PF.d && PF.d.student.code === 'FX-T01');
    await tp.click('[data-pfgo="pl"]'); await tp.waitForSelector('#pl-assign');
    const txt = await tp.textContent('#pl-box'), tb = await tp.$$eval('[data-plunit]', xs => xs.map(x => x.textContent));
    check(/goes by topic/.test(txt) && !/This path has no units\./.test(txt) && tb.includes('Trigonometry'), 'by topic: ' + tb.join(' · ') + ', Assign placement there');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
