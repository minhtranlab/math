const { chromium } = require('playwright');
// Live check of "Learn on Khan" + skill map v1.1 (#16): TEA=<teacher code> S1=<TEST student with a path> node tools/live_check_khan.js
const URL = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec', OUT = (process.env.SHOTS || 'tests/.work/live16') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
(async () => {
  const b = await chromium.launch(), errs = [], W = { timeout: 60000 };
  const mk = async (code, vp) => { const p = await (await b.newContext({ viewport: vp || { width: 1366, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f]; };
  const [sp, s] = await mk(process.env.S1); await s.waitForSelector('#home-list .row', W);
  const rows = await s.$$eval('#home-list .row', rs => rs.map(r => ({ id: (r.querySelector('.id') || {}).textContent, k: [...r.querySelectorAll('details.khan a')].map(a => a.textContent.split(':')[0]) })));
  check(rows.length >= 12, 'home: ' + rows.length + ' sub-skill rows (path TRIG.RT incl. the v1.1 sub-skills: ' + rows.filter(r => /RATIO_PYTH|COMPLEMENT/.test(r.id)).map(r => r.id).join(', ') + ')');
  check(rows.every(r => r.k.length <= 2), 'students: at most one video + one exercise per row');
  console.log('    ' + rows.map(r => r.id + ' [' + r.k.join(' ') + ']').join(' · '));
  const lab = rows.find(r => r.id === 'TRIG.RT.LABEL'); check(lab && lab.k.length === 1 && /Article/.test(lab.k[0]), 'LABEL: article only');
  await s.click('#home-list .row details.khan summary'); await sp.screenshot({ path: OUT + 'L16_01_home_khan.png', fullPage: true });
  await s.click('#home-list [data-id="TRIG.RT.SIDE_NUM"]'); await s.waitForSelector('#q-check', W);
  check(/Learn on Khan/.test(await s.textContent('#q-khan')), 'practice screen: Learn on Khan'); await s.click('#q-khan summary'); await sp.screenshot({ path: OUT + 'L16_02_practice_khan.png' });
  await s.click('#scr-q .who [data-go="home"]'); await s.waitForSelector('#home-list .row', W); await s.click('[data-go="skills"].btn'); await s.waitForSelector('#ms-list .row', W);
  check((await s.$$('#ms-list details.khan')).length >= 5, 'My skills: Learn on Khan on the rows with links'); await sp.screenshot({ path: OUT + 'L16_03_myskills_khan.png', fullPage: true });
  const [tp, t] = await mk(process.env.TEA); await t.waitForSelector('#t-refresh', W);
  await t.click('[data-tab="path"]'); await t.waitForSelector('input[data-sub]', W);
  check((await t.$$('#t-main details.khan')).length >= 20 && !!(await t.$('input[data-sub="PYTH.THM.CONVERSE"]')), 'Assign path: Khan links (teacher) + new sub-skill PYTH.THM.CONVERSE');
  await t.click('#t-main details.khan summary'); await tp.screenshot({ path: OUT + 'L16_04_assign_path_khan.png' });
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #16 Khan: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
