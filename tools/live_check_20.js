const { chromium } = require('playwright');
// Live check of #20 on the deployed app: TEA=<teacher code> S1=<TEST student> node tools/live_check_20.js
// Codes only from env (never in files or logs). The test student practises 2 questions (one right on the 2nd try, one
// right fast), opens Summary (practice summary = the result report); the teacher publishes a 2-question assignment, the
// student answers Q1 right fast / Q2 wrong, fixes Q2 (try 2), opens the result; the teacher sees the try badge in Go over
// and in the Status grid details. The assignment is closed at the end (test student left clean).
// Screenshots hold question text: PROJECT/app/shots only (private), never the repo.
const URL = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec', OUT = (process.env.SHOTS || 'tests/.work/live20') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const numOf = html => (String(html).replace(/<[^>]+>/g, ' ').match(/-?\d+(\.\d+)?/) || [''])[0];
(async () => {
  const b = await chromium.launch(), errs = [], W = { timeout: 60000 };
  const mk = async (code, vp) => { const p = await (await b.newContext({ viewport: vp || { width: 1366, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f]; };
  const S1 = process.env.S1, title = 'Live check #20 ' + new Date().toISOString().slice(11, 16), SUB = process.env.PRACTICE_SUB || 'TRIG.RT.SIDE_NUM';
  const [sp, s] = await mk(S1, { width: 1180, height: 820 }); await s.waitForSelector('#home-list .row', W);
  // practice: Q1 wrong then right (try 2), Q2 right at once
  await s.evaluate(sub => { S.scope = { subskill: sub }; openQuestion(null); }, SUB); await s.waitForSelector('#q-check', W);
  const answer = async right => {
    await s.waitForFunction(() => window.S && S.cur && S.spec && document.querySelector('#q-check'), null, W);
    const mcq = await s.evaluate(() => S.cur.q.type === 'mcq'), k = await s.evaluate(() => S.spec.k[0]);
    if (mcq) { const v = right ? k : (await s.$$eval('.ch:not([disabled])', (xs, kk) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== kk), k))[0]; await s.click(`.ch[data-l="${v}"]`); }
    else await s.fill('#q-num', right ? String(numOf(k) || k) : '1.11');
    await s.click('#q-check'); await s.waitForTimeout(500);
  };
  await s.waitForTimeout(3000); await answer(false); await answer(true); await s.waitForSelector('.fb.ok', W);
  check(true, 'practice Q1: wrong, then right (try 2)');
  await s.waitForSelector('#q-next', W); await s.click('#q-next'); await s.waitForFunction(() => S.cur && document.querySelector('#q-check'), null, W);
  await s.waitForTimeout(6000); await answer(true); await s.waitForSelector('.fb.ok', W);
  check(true, 'practice Q2: right on the first try');
  await s.click('#q-summary');                                       // at once: the summary waits for the last save (v0.7.1)
  await s.waitForSelector('#hw-main .qcells', W);
  const pt = await s.textContent('#hw-main');
  check(/Practice summary/.test(pt) && /Results by sub-skill/.test(pt) && /What to practise first/.test(pt) && (await s.$$('#hw-main .legend')).length === 1, 'live practice summary: one legend, Results by sub-skill, What to practise first');
  const pc = await s.$$eval('#hw-main .qcell', cs => cs.map(c => ({ b: (c.querySelector('.trybadge') || {}).textContent || '', t: c.querySelector('.qtime').textContent })));
  check(pc.length >= 2 && pc[pc.length - 2].b === '2' && pc[pc.length - 1].b === '' && pc.every(c => /\d/.test(c.t)), 'cells: the try-2 question has the orange "2"; times under each (' + pc.map(c => c.t).join(', ') + ')');
  await sp.screenshot({ path: OUT + 'L20_01_practice_summary_ipad.png', fullPage: true });
  const tb = await s.$('#hw-main [data-tip]');
  if (tb) { await tb.click(); const id = await tb.getAttribute('data-tip'); check(/Practise: .+ in Math Gym/.test(await s.textContent('#tipl-' + id)), 'tip → "Practise: <sub-skill> in Math Gym"' + ((await s.$('#tipl-' + id + ' details.khan')) ? ' + Learn on Khan' : ''));
    await sp.screenshot({ path: OUT + 'L20_02_tip_line_ipad.png', fullPage: true }); }
  else check(true, 'no sub-skill tip here (all right) — "Well done"');

  const [tp, t] = await mk(process.env.TEA); await t.waitForSelector('#t-refresh', W);
  const pk = await t.evaluate(st => API.hwPick(S.teacher, { target: 'st:' + st, topics: [{ code: 'TRIG.RT.ANGLE', n: 2, diffs: 'E' }] }), S1);
  const qids = pk.topics[0].picked.map(x => x.qid);
  await t.evaluate(([ti, st, q]) => API.hwPublish(S.teacher, { title: ti, target: 'st:' + st, qids: q }), [title, S1, qids]);
  const keys = {}; for (const q of qids) { const g = await t.evaluate(id => API.goQuestion(S.teacher, id), q); keys[q] = g.answer.label || numOf(g.answer.html); }
  check(qids.length === 2, 'published a 2-question assignment');
  await s.click('#hw-main [data-go="home"]'); await s.waitForSelector('[data-hwstart]', W);
  await s.click('[data-hwstart]'); await s.waitForSelector('#set-card .stem', W);
  const qs = await s.evaluate(() => H.set.questions.map(q => ({ qid: q.qid, type: q.type, letters: q.choices.map(c => c.label) })));
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i], v = i === 0 ? keys[q.qid] : (q.type === 'mcq' ? q.letters.find(l => l !== keys[q.qid]) : '1.11');
    if (q.type === 'mcq') await s.click(`#set-card .ch[data-l="${v}"]`); else await s.fill('#set-card .hwnum', String(v));
    if (i < qs.length - 1) { await s.waitForTimeout(1200); await s.click(`[data-hwnav="${i + 1}"].btn`); }
  }
  await s.waitForTimeout(1500);
  await s.click(`[data-hwnav="${qs.length}"].qn`); await s.waitForSelector('#hw-submit', W); await s.click('#hw-submit'); await s.waitForSelector('#scr-hw.on .qcells', W);
  await s.click('[data-hwfix]'); await s.waitForSelector('#fix-card .stem', W);
  const fq = qs[1]; await s.waitForFunction(q => H.keys && H.keys[q], fq.qid, W);
  if (fq.type === 'mcq') await s.click(`#fix-card .ch[data-l="${keys[fq.qid]}"]`); else await s.fill('#fix-card .hwnum', String(keys[fq.qid]));
  await s.click('#fix-check'); await s.waitForSelector('#fix-fb .fb.ok', W);
  await s.waitForFunction(() => /Best Score 2\//.test((document.querySelector('#fix-sync') || {}).textContent || ''), null, W);
  check(true, 'Q2 fixed on the 2nd try');
  await s.click('#fix-back'); await s.waitForSelector('#scr-hw.on .qcells', W);
  await s.waitForTimeout(500);
  const ht = await s.textContent('#hw-main'), hc = await s.$$eval('#hw-main .qcell', cs => cs.map(c => ({ b: (c.querySelector('.trybadge') || {}).textContent || '', p: [...c.querySelectorAll('.pbadge')].map(x => x.textContent).join(''), t: c.querySelector('.qtime').textContent })));
  check(/First Try/.test(ht) && /Results by sub-skill/.test(ht) && hc[1].b === '2' && hc[0].b === '', 'live assignment result: same report; Q2 shows the orange "2" (' + hc.map(c => c.t + (c.p ? ' ' + c.p : '')).join(' · ') + ')');
  await sp.screenshot({ path: OUT + 'L20_03_hw_result_ipad.png', fullPage: true });
  await s.click('#scr-hw.on [data-hw="history"]'); await s.waitForSelector('[data-prday]', W);
  check((await s.$$('[data-prday]')).length >= 1, 'My history: Practice days → Summary');
  await sp.screenshot({ path: OUT + 'L20_04_history_ipad.png', fullPage: true });

  await t.evaluate(ti => { TB.target = ''; T.tab = 'hw'; openTeacher(true); }, title); await t.waitForSelector('.hwrow', W);
  await t.evaluate(ti => { const a = TB.list.current.find(x => x.title === ti); TB.scope = 'a:' + a.assignment_id; T.tab = 'go'; openTeacher(true); }, title); await t.waitForSelector('[data-gorow]', W);
  const gi = await t.evaluate(q => TB.go.rows.findIndex(r => r.qid === q), fq.qid);
  await t.click(`[data-gorow="${gi}"]`); await t.waitForSelector('.gostud', W);
  check((await t.textContent('.gostud .trybadge').catch(() => '')) === '2', 'teacher Go over: the fixed answer shows "2"');
  await tp.screenshot({ path: OUT + 'L20_05_goover_badge.png', fullPage: true });
  await t.evaluate(() => { T.tab = 'grid'; openTeacher(true); }); await t.waitForSelector('[data-cell]', W);
  const cellSel = await t.evaluate(([st, sub]) => { const b = [...document.querySelectorAll('[data-cell]')].find(x => x.getAttribute('data-cell') === st + '|' + sub); return b ? '[data-cell="' + st + '|' + sub + '"]' : ''; }, [S1, SUB]);
  if (cellSel) { await t.click(cellSel); await t.waitForSelector('#t-panel table', W);
    check((await t.$$eval('#t-panel .trybadge', x => x.map(y => y.textContent))).includes('2'), 'Status grid details: the practice answer right on try 2 shows "2"');
    await tp.screenshot({ path: OUT + 'L20_06_grid_badge.png', fullPage: true }); }
  else check(false, 'Status grid cell for ' + SUB);
  await t.evaluate(ti => { T.tab = 'hw'; openTeacher(true); }, title); await t.waitForSelector('[data-hwact="close"]', W);
  await t.evaluate(ti => { const a = TB.list.current.find(x => x.title === ti); return a && API.hwSetStatus(S.teacher, a.assignment_id, 'close'); }, title);
  await t.evaluate(() => Promise.all(TB.list.current.filter(x => /^Live check #20/.test(x.title)).map(a => API.hwSetStatus(S.teacher, a.assignment_id, 'close'))));
  check(true, 'assignment(s) closed (test student left clean)');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #20: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
