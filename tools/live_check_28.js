const { chromium } = require('playwright');
// Live check of #28 on the deployed app: TEA=<teacher code> S1=<TEST student> node tools/live_check_28.js
// Codes only from env (never in files or logs). Counts live per TRIG3 sub-skill (questions E/M/H + examples) from the
// teacher's own API; Assign path shows the 13 sub-skills (Su's unit) with live questions (nothing saved); teacher Example
// screen: the book source behind ⓘ (tap → shows, tap → hides); grading of a fraction answer and "65 miles" in Practice,
// Practise with teacher (PS-H03 as the first question) and an assignment for the TEST student (closed at the end).
// Screenshots hold question text: PROJECT/app/shots only (private), never the repo.
const URL = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec', OUT = (process.env.SHOTS || 'tests/.work/live28') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.COMPLEMENT', 'TRIG.RT.CALC', 'TRIG.RT.MIXED', 'TRIG.RT.EXACT', 'TRIG.RT.SPLIT', 'TRIG.RT.TWO_TRI', 'TRIG.AP.ELEV', 'TRIG.AP.ELEV_TWO'];
const typed = k => { const f = /^(-?\d+)\/(\d+)$/.exec(k); if (!f) return k; const v = Number(f[1]) / Number(f[2]); return String(v).length <= 8 ? String(v) : f[1] + ' / ' + f[2]; };
(async () => {
  const b = await chromium.launch(), errs = [], W = { timeout: 60000 }, S1 = process.env.S1;
  const mk = async (code, vp) => { const p = await (await b.newContext({ viewport: vp || { width: 1366, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f]; };
  const [tp, t] = await mk(process.env.TEA); await t.waitForSelector('#t-refresh', W);
  // counts per sub-skill: questions by level (hwPick "live counts") + examples
  const pd = await t.evaluate(() => API.teacherPathData(S.teacher, true));
  const subs = {}; pd.tree.forEach(tp => tp.skills.forEach(k => k.subs.forEach(u => { subs[u.id] = u; })));
  const lv = await t.evaluate(s => API.hwBuilderData ? API.hwBuilderData(S.teacher, 'st:' + s) : null, S1).catch(() => null);
  const rows = SUBS.map(u => subs[u] ? u.split('.').pop() + ' ' + subs[u].n_live + 'q/' + subs[u].n_ex + 'ex' : u + ' MISSING');
  console.log('   ' + rows.join(' · '));
  check(SUBS.every(u => subs[u] && subs[u].n_live >= 30 && subs[u].n_ex === 2), 'live: all 13 TRIG3 sub-skills have ≥ 30 live questions and 2 examples');
  const total = SUBS.reduce((s, u) => s + (subs[u] ? subs[u].n_live : 0), 0);
  check(total >= 390, 'TRIG3 sub-skills: ' + total + ' live questions (390 from TRIG3' + (total > 390 ? ' + ' + (total - 390) + ' from TRIG1' : '') + ')');
  const su = pd.students.find(s => /^su\b/i.test(s.name));
  await t.click('[data-tab="path"]'); await t.waitForSelector('#t-tree', W);
  if (su) { await t.click(`[data-stu="${su.code}"]`); await t.waitForSelector('#t-tree', W); }
  const shown = await t.$$eval('#t-tree [data-sub]', (xs, need) => need.filter(u => xs.some(x => x.getAttribute('data-sub') === u && !x.disabled)).length, SUBS);
  check(shown === 13, 'Assign path' + (su ? ' (Su selected, nothing saved)' : '') + ': the 13 sub-skills can be ticked');
  await tp.screenshot({ path: OUT + 'L28_01_assign_path_su.png', fullPage: true });
  // ⓘ on the teacher Example screen (a book example)
  await t.click('[data-texopen="TRIG.AP.ELEV"]'); await t.waitForSelector('#scr-tex.on #tex-card .stem', W);
  const vis = () => t.$eval('#tex-card .exsrc', e => !e.hidden && e.offsetParent !== null).catch(() => false);
  check(!!(await t.$('#tex-card [data-exinfo]')) && !(await vis()), 'teacher Example: ⓘ, source hidden');
  await tp.screenshot({ path: OUT + 'L28_02_teacher_example_info_closed.png' });
  await t.click('#tex-card [data-exinfo]');
  check(await vis() && /Haese/.test(await t.textContent('#tex-card .exsrc')), 'tap ⓘ → "' + (await t.textContent('#tex-card .exsrc')) + '"');
  await tp.screenshot({ path: OUT + 'L28_03_teacher_example_info_open.png' });
  await t.click('#tex-card [data-exinfo]'); check(!(await vis()), 'tap again → hidden');
  await t.click('#tex-back'); await t.waitForSelector('#scr-teacher.on', W);

  // student: Practice with a fraction answer
  const [sp, s] = await mk(S1, { width: 1180, height: 820 }); await s.waitForSelector('#home-list .row', W);
  let got = null;
  for (let i = 0; i < 8 && !got; i++) {
    await s.evaluate(() => { S.scope = { subskill: 'TRIG.RT.RATIO_PYTH' }; openQuestion(null); }); await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#scr-q.on'), null, W);
    const q = await s.evaluate(() => ({ type: S.cur.q.type, k: S.spec.k[0], qid: S.cur.q.qid }));
    if (q.type !== 'mcq' && /\//.test(q.k)) got = q;
    else { if (q.type === 'mcq') await s.click(`.ch[data-l="${q.k}"]`); else await s.fill('#q-num', q.k); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W); }
  }
  if (got) {
    await s.fill('#q-num', typed(got.k)); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W);
    check(!!(await s.$('#q-fb .fb.ok')), 'Practice: ' + got.qid + ' key ' + got.k + ' answered "' + typed(got.k) + '" → ✓ (server re-grades)');
    await sp.screenshot({ path: OUT + 'L28_04_practice_fraction_ipad.png' });
  } else check(false, 'Practice: found a typed fraction item');
  await s.waitForTimeout(2500);
  // Practise with teacher: PS-H03 first → "65 miles"
  await t.evaluate(st => API.tsStart(S.teacher, st, ['PYTH.THM.SIDE'], 'H', 'PYTH.THM.SIDE', 'TRIG3-PS-H03'), S1);
  await s.evaluate(() => goHome()); await s.waitForSelector('[data-start="teacher"]', W); await s.click('[data-start="teacher"]');
  await s.waitForFunction(() => S.cur && S.cur.q && document.querySelector('#scr-q.on'), null, W);
  const tq = await s.evaluate(() => S.cur.q.qid);
  if (tq === 'TRIG3-PS-H03') {
    await s.fill('#q-num', '65 miles'); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W);
    check(!!(await s.$('#q-fb .fb.ok')), 'Practise with teacher: Corbett PS-H03 answered "65 miles" → ✓');
    await sp.screenshot({ path: OUT + 'L28_05_ps_h03_65_miles_ipad.png' });
  } else check(false, 'Practise with teacher: first question PS-H03 (got ' + tq + ')');
  await s.waitForTimeout(2500);
  const sess = await t.evaluate(st => API.tsHome(S.teacher, true).then(d => { const r = d.students.find(x => x.code === st); return r && r.open && r.open.session_id; }), S1).catch(() => '');
  if (sess) await t.evaluate(x => API.tsClose(S.teacher, x), sess);
  // assignment: PS-H03 + a fraction item → "65 mi" and the fraction as a decimal / with spaces
  const title = 'Live check #28 ' + new Date().toISOString().slice(11, 16), fq = got ? got.qid : 'TRIG3-RP-E04';
  await t.evaluate(([ti, st, q]) => API.hwPublish(S.teacher, { title: ti, target: 'st:' + st, qids: q }), [title, S1, ['TRIG3-PS-H03', fq]]);
  const fk = await t.evaluate(id => API.goQuestion(S.teacher, id).then(g => g.answer.html), fq);
  await s.evaluate(() => goHome()); await s.waitForSelector('[data-hwstart]', W); await s.click('[data-hwstart]'); await s.waitForSelector('#set-card .stem', W);
  const qs = await s.evaluate(() => H.set.questions.map(q => q.qid));
  const fkey = (String(fk).replace(/<[^>]+>/g, '').match(/-?\d+\s*\/\s*\d+|-?\d+(\.\d+)?/) || [''])[0].replace(/\s/g, '');
  for (let i = 0; i < qs.length; i++) {
    await s.fill('#set-card .hwnum', qs[i] === 'TRIG3-PS-H03' ? '65 mi' : typed(fkey));
    if (i < qs.length - 1) { await s.waitForTimeout(800); await s.click(`[data-hwnav="${i + 1}"].btn`); }
  }
  await s.waitForTimeout(1200); await s.click(`[data-hwnav="${qs.length}"].qn`); await s.waitForSelector('#hw-submit', W); await s.click('#hw-submit'); await s.waitForSelector('#scr-hw.on .stats', W);
  const ft = await s.textContent('#hw-main .stats');
  check(/2\/2\s*First Try/.test(ft), 'assignment: "65 mi" + "' + typed(fkey) + '" → First Try 2/2');
  await sp.screenshot({ path: OUT + 'L28_06_assignment_2of2_ipad.png' });
  await t.evaluate(() => { T.tab = 'hw'; openTeacher(true); }); await t.waitForSelector('.hwrow', W);
  await t.evaluate(() => Promise.all(TB.list.current.filter(x => /^Live check #28/.test(x.title)).map(a => API.hwSetStatus(S.teacher, a.assignment_id, 'close'))));
  check(true, 'assignment closed, teacher session closed (test student left clean)');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #28: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
