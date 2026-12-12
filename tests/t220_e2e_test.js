// #220 B7 in the browser (made-up FX1 + FX215): New homework → "To" shows the real students only; "Show test students"
// adds the hidden (test) students for a live check and a test student can be chosen; switching it off clears that choice.
// The fixed-set builder has the same toggle. Shot T220_01.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_215');
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const st = gas().sheets[Object.keys(gas().sheets).find(k => gas().sheets[k].name === 'Students')];
    const h = st.rows[0], ih = h.indexOf('hidden'), ic = h.indexOf('student_code');
    st.rows.forEach((r, i) => { if (i && r[ic] === 'FX-T01') r[ih] = 'Yes'; });   // FX-T01 = the hidden (test) student

    console.log('1. New homework: the "To" list');
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'hw'); await tp.waitForSelector('#hw-new');
    await tp.click('#hw-new'); await tp.waitForSelector('#hwa');
    const opts = () => tp.$$eval('#ha-to option', o => o.map(x => x.value));
    let v = await opts();
    check(v.includes('st:FX-T03') && !v.includes('st:FX-T01'), 'real students listed, the test student not (' + v.filter(String).join(', ') + ')');
    check(!!(await tp.$('[data-hwtest="ha-to"]')) && !(await tp.$eval('[data-hwtest="ha-to"]', x => x.checked)), '"Show test students" is there, off');
    await tp.check('[data-hwtest="ha-to"]');
    v = await opts();
    check(v.includes('st:FX-T01') && (await tp.$$eval('#ha-to optgroup', g => g.map(x => x.label))).includes('Test students'), 'on: the test student appears under "Test students"');
    await tp.selectOption('#ha-to', 'st:FX-T01'); await tp.waitForTimeout(1500); await tp.waitForSelector('#ha-to');
    check(await tp.$eval('#ha-to', s => s.value) === 'st:FX-T01', 'a test student can be chosen (for a live check)');
    await shot(tp, 'T220_01_to_test_students_ipad');
    await tp.uncheck('[data-hwtest="ha-to"]');
    await tp.waitForFunction(() => document.querySelector('#ha-to') && document.querySelector('#ha-to').value === '');
    v = await opts();
    check(!v.includes('st:FX-T01'), 'off again: the test student is gone and the choice cleared');

    console.log('2. the fixed-set builder: the same toggle');
    await goTab(tp, 'hw'); await tp.waitForSelector('#hw-newfix');
    await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb-to');
    v = await tp.$$eval('#hwb-to option', o => o.map(x => x.value));
    check(!v.includes('st:FX-T01') && !!(await tp.$('[data-hwtest="hwb-to"]')), 'fixed set: test student hidden, toggle there');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 200) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
