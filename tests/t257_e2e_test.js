// #257 in the browser (phone, made-up FX257 items next to FX1): a form the item declares — "single_power" (1/16 for 2⁻⁴ → "Right value
// — now write it as a single power.", no try used) and "surd_simplified" (3√3 + 4√3 → its own words); labels around the box
// (params.prefix "f(x) =" BEFORE, params.unit "euros" AFTER, the box graded alone); "1,5" → "Use a point for decimals" (no try);
// 8 for 8.00 (3 s.f.) → "✓ Correct — 3 s.f. = 8.00". Page grade = server grade on every try. Shots → SHOTS (T257_*).
const fs = require('fs'), path = require('path');
const WORK = require('./paths').WORK, LIB = path.join(WORK, 'lib257');
fs.rmSync(LIB, { recursive: true, force: true }); fs.mkdirSync(path.join(LIB, 'questions'), { recursive: true }); fs.mkdirSync(path.join(LIB, 'examples'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'fixtures/library/questions/FX1.json'), path.join(LIB, 'questions/FX1.json'));
fs.copyFileSync(path.join(__dirname, 'fixtures/library/examples/FXEX.json'), path.join(LIB, 'examples/FXEX.json'));
const it = (qid, type, sub, stem, key, answer, extra) => Object.assign({ qid, batch: 'FX257', source: { note: 'made-up fixture' }, type, stem_html: stem, figures: [], choices: [], key, accepted: [], answer,
  wrong_answers: [], tags: { topic: sub.split('.')[0], skill: sub.split('.').slice(0, 2).join('.'), subskill: sub, difficulty: 'E', level: 1 }, params: null, seed: null,
  hint_html: '<p>Made-up hint.</p>', hint_status: 'reviewed', solution_html: '', status: 'keep', version: 'A', version_of: null, code: qid.replace(/-/g, '') }, extra || {});
const FX257 = { batch: 'FX257', title: 'Made-up #257 fixtures', source_type: 'fixture', schema: 'msb.q/0.1', live_default: 'Yes', questions: [
  it('FX257-01', 'exact', 'NUM.IND.STD', '<p>Made-up: write \\(\\frac{1}{16}\\) as a single power of 2.</p>', '2^{-4}', { type: 'exact', form: 'single_power', latex: '2^{-4}', value: 0.0625, round: '', unit: '' }),
  it('FX257-02', 'num', 'NUM.TYPE.OPS', '<p>Made-up: a function gives 6 × 7 euros. Write its value.</p>', '42', { round: 'exact', unit: '' }, { params: { prefix: 'f(x) =', unit: 'euros' } }),
  it('FX257-03', 'exact', 'NUM.SURD.SIMP', '<p>Made-up: simplify \\(3\\sqrt{3}+4\\sqrt{3}\\).</p>', '7\\sqrt{3}', { type: 'exact', form: 'surd_simplified', latex: '7\\sqrt{3}', value: 12.12435565298214, round: '', unit: '' }),
  it('FX257-04', 'num', 'NUM.FRAC.SIMP', '<p>Made-up: work out 24 ÷ 3. Give your answer to 3 significant figures.</p>', '8.00', { round: '3sf', unit: '' }),
] };
fs.writeFileSync(path.join(LIB, 'questions/FX257.json'), JSON.stringify(FX257));
process.env.LIB_DIR = LIB;
const { setup, login, check, summary, shot } = require('./h');

(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const tries = aid => gas().table('Tries').filter(r => String(r.attempt_id) === String(aid));
    const att = aid => gas().table('Attempts').find(r => String(r.attempt_id) === String(aid));
    const p = (await E.newPage('phone')).page;
    await login(p, E.url, 'FX-T01'); await p.waitForSelector('#scr-home.on');
    const open = async sub => { await p.evaluate(s => { S.scope = { subskill: s }; openQuestion(null); }, sub); await p.waitForSelector('#q-check:not([disabled])'); await p.waitForSelector('.numrow .mqans', { timeout: 15000 }); await p.waitForTimeout(150); };
    const setTex = async t => { await p.evaluate(x => { const i = document.getElementById('q-num'); i._mf.latex(x); }, t); await p.waitForTimeout(80); };
    const fb = () => p.evaluate(() => (document.querySelector('#q-fb') || {}).innerText || '');
    const checkNow = async () => { await p.evaluate(() => { document.querySelector('#q-fb').innerHTML = ''; }); await p.click('#q-check'); await p.waitForFunction(() => (document.querySelector('#q-fb') || {}).innerText, null, { timeout: 15000 }); await p.waitForTimeout(150); };
    const saved = () => p.waitForFunction(() => !S.pendSave && !S.busy || /Saved/.test((document.getElementById('q-sync') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    const qid = () => p.evaluate(() => S.cur.q.qid), aidOf = () => p.evaluate(() => S.cur.attempt_id);

    console.log('1. single_power: the question typed back = right value, not the form (no try); then 2⁻⁴ right on try 1');
    await open('NUM.IND.STD'); check(await qid() === 'FX257-01', 'FX257-01 open');
    let aid = await aidOf();
    await setTex('\\frac{1}{16}'); await checkNow(); await shot(p, 'T257_01_single_power_form');
    check(/Right value — now write it as a single power\./.test(await fb()) && !(await p.$('#q-next')), '"' + (await fb()).trim() + '" — still on the question');
    await p.waitForTimeout(1500);
    check(tries(aid).length === 0 && Number(att(aid).n_form_retry) === 1, 'no try used (Tries 0), the server logged it (n_form_retry 1)');
    await setTex('2^{-4}'); await checkNow(); await saved(); await p.waitForTimeout(1200);
    check(/Correct/.test(await fb()) && tries(aid).length === 1 && String(tries(aid)[0].correct) === 'Yes' && att(aid).result === 'right_1', '2^{-4} → ✓ Correct, right on the first try (server too)');

    console.log('2. labels: "f(x) =" before the box, "euros" after it; "1,5" → use a point (no try); 42 right; "f(x) = 42" typed too');
    await open('NUM.TYPE.OPS'); check(await qid() === 'FX257-02', 'FX257-02 open'); aid = await aidOf();
    const L = await p.evaluate(() => { const r = e => e && e.getBoundingClientRect(); const pre = document.querySelector('.numrow .aprefix'), box = document.querySelector('.numrow .mqans'), u = document.querySelector('.numrow .unit');
      return { pre: pre && pre.textContent, unit: u && u.textContent, order: !!(pre && box && u && r(pre).right <= r(box).left + 1 && r(u).left >= r(box).right - 1), sw: document.documentElement.scrollWidth, vw: innerWidth }; });
    check(L.pre === 'f(x) =' && L.unit === 'euros' && L.order && L.sw <= L.vw, 'prefix "f(x) =" left of the box, unit "euros" right of it, no sideways scroll (' + JSON.stringify(L) + ')');
    await shot(p, 'T257_02_labels_phone');
    await setTex('1,5'); await checkNow();
    check(/Use a point for decimals/.test(await fb()), '"1,5" → "' + (await fb()).trim() + '"');
    await p.waitForTimeout(1200); check(tries(aid).length === 0, '"1,5": no try used');
    await setTex('42'); await checkNow(); await saved(); await p.waitForTimeout(1200);
    check(/Correct/.test(await fb()) && tries(aid).length === 1 && String(tries(aid)[0].correct) === 'Yes' && String(tries(aid)[0].client_said) === 'Yes', '42 → ✓ (page) = ✓ (server)');
    const ans = await p.evaluate(() => (document.querySelector('#q-fb') || {}).innerHTML || '');
    await p.evaluate(() => { S.scope = { subskill: 'NUM.TYPE.OPS' }; openQuestion(null); }); await p.waitForSelector('#q-check:not([disabled])'); await p.waitForTimeout(300);
    if (await qid() === 'FX257-02') { aid = await aidOf(); await setTex('f(x)=42'); await checkNow(); await saved(); await p.waitForTimeout(1000); check(/Correct/.test(await fb()) && String((tries(aid)[0] || {}).correct) === 'Yes', '"f(x)=42" typed with the label → still right (the label is dropped)'); }
    else check(true, '(the next question is another item: the label-typed case runs in t257_grade_test)');

    console.log('3. surd_simplified: 3√3 + 4√3 typed back → its own words (no try); 7√3 right');
    await open('NUM.SURD.SIMP'); check(await qid() === 'FX257-03', 'FX257-03 open'); aid = await aidOf();
    await setTex('3\\sqrt{3}+4\\sqrt{3}'); await checkNow();
    check(/Right value — now simplify it fully: collect like surds/.test(await fb()), '"' + (await fb()).trim() + '"');
    await shot(p, 'T257_03_surd_form');
    await setTex('7\\sqrt{3}'); await checkNow(); await saved(); await p.waitForTimeout(1200);
    check(/Correct/.test(await fb()) && tries(aid).length === 1 && att(aid).result === 'right_1', '7√3 → ✓ right on the first try');

    console.log('4. s.f.: 8 for 8.00 (3 s.f.) → ✓ Correct — 3 s.f. = 8.00');
    await open('NUM.FRAC.SIMP'); check(await qid() === 'FX257-04', 'FX257-04 open'); aid = await aidOf();
    await setTex('8'); await checkNow(); await saved(); await p.waitForTimeout(1200);
    check(/Correct\s*— 3 s\.f\. = 8\.00/.test(await fb()) && String((tries(aid)[0] || {}).correct) === 'Yes', '"' + (await fb()).trim() + '" (server: right)');
    await shot(p, 'T257_04_sf_note');
    check(!gas().table('Tries').some(t => /^FX257/.test(String(t.qid)) && t.client_said !== '' && String(t.client_said) !== String(t.correct)), 'page = server on every FX257 try (0 mismatches)');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
