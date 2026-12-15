// #182 browser (made-up library_164): the profile's "Angles: Degrees / Radians" switch saves at once; a student in radians
// practising TRIG.UC.EXACT sees the radian variant's own name at the top. Shots T182_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_164');
const { setup, login, check, summary, shot, practise } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, ST = 'FX-T03';
    console.log('1. teacher: profile → Path → Angles');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(c => openProfile(c), ST); await tp.waitForSelector('.pfhead');
    await tp.click('[data-pfpage="path"]'); await tp.click('[data-ppmode="ang"]'); await tp.waitForSelector('#pa-angrow');   // #230 Path page → Angles
    check(await tp.evaluate(() => document.querySelector('[data-paang="deg"]').classList.contains('on')), 'starts on Degrees');
    await tp.click('[data-paang="rad"]'); await tp.waitForFunction(() => /Saved/.test((document.getElementById('pa-angmsg') || {}).textContent || ''));
    check(gas().table('Students').find(s => s.student_code === ST).angles === 'radians' && await tp.evaluate(() => document.querySelector('[data-paang="rad"]').classList.contains('on')), 'Radians → saved at once (Students.angles), button on');
    check(/radian questions, only those/.test(await tp.textContent('#pa-anghint')) && !(await tp.evaluate(() => PF.pa.dirty)), 'hint follows; the path itself is not "Not saved yet"');
    await tp.evaluate(() => document.getElementById('pa-angrow').scrollIntoView({ block: 'center' })); await shot(tp, 'T182_01_profile_angles_ipad');
    console.log('2. student in radians');
    gas().fresh(); gas().call('teacherSetPath', [TEACHER, ST, ['TRIG.UC.EXACT', 'TRIG.UC.ANY'], true, '']);
    const { page: sp } = await E.newPage('phone');
    await login(sp, E.url, ST); await practise(sp, 'TRIG.UC.EXACT', 5);
    const t = await sp.textContent('#q-sub'), qid = await sp.evaluate(() => S.cur.q.qid);
    check(/^FX-R/.test(qid) && t === 'Exact values on the unit circle: multiples of π/6 and π/4, no calculator', 'radian item ' + qid + ' → "' + t + '"');
    await shot(sp, 'T182_02_radian_name_phone');
    check(E.errors.length === 0, 'no page errors');
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
