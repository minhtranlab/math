// #73 in the browser, phone size (made-up FX73 items next to FX1): the maths answer box with its key row (√ a/b ×10ⁿ xⁿ π →,
// intervals ∞ ∪ ( [, lists ±), "Right value — now write it in simplest form." (no try used, logged), right answers in each form,
// answers shown in maths, a wrong interval shows the key in maths, picture choices (2 columns + zoom), an item "without a
// calculator" hides the Calculator. Shots → SHOTS (T73_*).
const fs = require('fs'), path = require('path');
const WORK = require('./paths').WORK, LIB = path.join(WORK, 'lib73');
fs.rmSync(LIB, { recursive: true, force: true }); fs.mkdirSync(path.join(LIB, 'questions'), { recursive: true }); fs.mkdirSync(path.join(LIB, 'examples'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'fixtures/library/questions/FX1.json'), path.join(LIB, 'questions/FX1.json'));
fs.copyFileSync(path.join(__dirname, 'fixtures/library/examples/FXEX.json'), path.join(LIB, 'examples/FXEX.json'));
const it = (qid, type, sub, stem, key, answer, extra) => Object.assign({ qid, batch: 'FX73', source: { note: 'made-up fixture' }, type, stem_html: stem, figures: [], choices: [], key, accepted: [], answer,
  wrong_answers: [], tags: { topic: sub.split('.')[0], skill: sub.split('.').slice(0, 2).join('.'), subskill: sub, difficulty: 'E', level: 1 }, params: null, seed: null,
  hint_html: '<p>Made-up hint.</p>', hint_status: 'reviewed', solution_html: '', status: 'keep', version: 'A', version_of: null, code: qid.replace(/-/g, '') }, extra || {});
const svg = (d, lab) => '<svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="' + lab + '" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="198" height="198" fill="#fff" stroke="#999"/><path d="' + d + '" fill="none" stroke="#0f766e" stroke-width="3"/></svg>';
const FX73 = { batch: 'FX73', title: 'Made-up #73 fixtures', source_type: 'fixture', schema: 'msb.q/0.1', live_default: 'Yes', questions: [
  it('FX73-01', 'exact', 'NUM.SURD.SIMP', '<p>Made-up: simplify \\(\\sqrt{48}\\).</p>', '4\\sqrt{3}', { type: 'exact', form: 'surd', latex: '4\\sqrt{3}', value: 6.928203230275509, round: '', unit: '' }),
  it('FX73-02', 'exact', 'NUM.FRAC.SIMP', '<p>Made-up: write \\(\\frac{10}{14}\\) in its simplest form.</p>', '\\frac{5}{7}', { type: 'exact', form: 'fraction', latex: '\\frac{5}{7}', value: 5 / 7, round: '', unit: '' }),
  it('FX73-03', 'exact', 'NUM.IND.STD', '<p>Made-up: write 300 000 in standard form.</p>', '3\\times10^{5}', { type: 'exact', form: 'standard_form', latex: '3\\times10^{5}', value: 300000, round: '', unit: '' }),
  it('FX73-04', 'exact', 'QUAD.EXPR.FACTA', '<p>Made-up: factorise \\(8x^2-2x\\) completely.</p>', '2x(4x-1)', { type: 'exact', form: 'expression', shape: 'factorised', latex: '2x(4x-1)', vars: ['x'], round: '', unit: '' }),
  it('FX73-05', 'interval', 'QUAD.INEQ.SOLVE', '<p>Made-up: solve \\(x^2-x-6>0\\). Use an inequality or interval notation.</p>', '(-\\infty,-2)\\cup(3,\\infty)', { type: 'interval', latex: '(-\\infty,-2)\\cup(3,\\infty)', set: [['-inf', -2, 'open', 'open'], [3, 'inf', 'open', 'open']], vars: ['x'], round: '', unit: '' }),
  it('FX73-06', 'list', 'QUAD.SOLVE.CTSSOLVE', '<p>Made-up: solve \\((x-2)^2=3\\). Exact answers.</p>', '2+√3, 2-√3', { type: 'list', item_type: 'exact', items: [{ type: 'exact', form: 'surd', latex: '2+\\sqrt{3}' }, { type: 'exact', form: 'surd', latex: '2-\\sqrt{3}' }], round: 'exact', unit: '' }),
  it('FX73-07', 'mcq', 'QUAD.GRAPH.FEAT', '<p>Made-up: which graph is \\(y=x^2\\)?</p>', 'B', { round: '', unit: '' }, { choices: [
    { label: 'A', html: svg('M10 190 L190 10', 'a straight line') }, { label: 'B', html: svg('M20 20 Q100 340 180 20', 'a U-shaped curve') },
    { label: 'C', html: svg('M20 180 Q100 -140 180 180', 'an upside-down curve') }, { label: 'D', html: svg('M10 100 L190 100', 'a flat line') }] }),
  it('FX73-08', 'num', 'NUM.TYPE.OPS', '<p>Made-up: work out \\(6\\times7\\) without a calculator.</p>', '42', { round: 'exact', unit: '' }, { calculator: 'none' }),
] };
fs.writeFileSync(path.join(LIB, 'questions/FX73.json'), JSON.stringify(FX73));
process.env.LIB_DIR = LIB;
const { setup, login, check, summary, shot } = require('./h');

(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const att = aid => gas().table('Attempts').find(r => String(r.attempt_id) === String(aid));
    const tries = aid => gas().table('Tries').filter(r => String(r.attempt_id) === String(aid));
    const p = (await E.newPage('phone')).page;
    await login(p, E.url, 'FX-T01'); await p.waitForSelector('#scr-home.on');
    const open = async sub => { await p.evaluate(s => { S.scope = { subskill: s }; openQuestion(null); }, sub); await p.waitForSelector('#q-check:not([disabled])'); await p.waitForTimeout(150); };
    const mq = async () => { await p.waitForSelector('.numrow .mqans', { timeout: 15000 }); };
    const clear = async () => { await p.evaluate(() => { const i = document.getElementById('q-num'); if (i._mf) i._mf.latex(''); i.value = ''; }); await p.click('.numrow .mqans'); };
    const type = async t => { await p.keyboard.type(t, { delay: 15 }); };
    const KP = { lpar: '(', lbrk: '[', eq: '=', vx: 'x', vy: 'y', comma: ',', pair: '(' };
    const key = async k => { const kk = KP[k] || k; if (await p.$('#mkpad:not(.hidden) [data-kp="' + kk + '"]')) await p.click('#mkpad [data-kp="' + kk + '"]'); else await p.click('.mqkeys [data-mk="' + k + '"]'); };   // #228 a phone: the keypad (the key row under the box when a hardware key was typed)
    const latex = () => p.evaluate(() => document.getElementById('q-num').value);
    const fbText = () => p.evaluate(() => (document.querySelector('#q-fb') || {}).innerText || '');
    const checkNow = async () => { await p.click('#q-check'); await p.waitForFunction(() => (document.querySelector('#q-fb') || {}).innerText, null, { timeout: 15000 }); await p.waitForTimeout(120); };
    const saved = () => p.waitForFunction(() => /Saved/.test((document.getElementById('q-sync') || {}).textContent || ''), null, { timeout: 15000 });

    console.log('1. surd: the key row, "simplest form" (no try used), then right on the FIRST try');
    await open('NUM.SURD.SIMP'); await mq();
    const keys = await p.$$eval('#mkpad [data-kp]', bs => bs.map(b => b.getAttribute('data-kp')));
    const w = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth, kh: Math.min(...[...document.querySelectorAll('#mkpad .mkk')].map(b => b.getBoundingClientRect().height)) }));
    check(['sqrt', 'frac', 'pow', 'pi', 'right', 'minus'].every(k => keys.includes(k)) && w.sw <= w.vw && w.kh >= 44, '#228 the keypad: √ a/b xⁿ π → − … (' + keys.length + ' keys), keys ≥ 44 px, no sideways scroll on a phone');
    let aid = await p.evaluate(() => S.cur.attempt_id);
    await clear(); await key('sqrt'); await type('48');
    check(await latex() === '\\sqrt{48}', '√ key → \\sqrt{48} in the box');
    await checkNow(); await shot(p, 'T73_01_simplest_form_phone');
    const f1 = await fbText();
    check(/Right value — now write it in simplest form/.test(f1) && !(await p.$('#q-next')), '"' + f1.trim() + '" — still on the question');
    await p.waitForTimeout(600);
    check(tries(aid).length === 0 && String(att(aid).n_form_retry) === '1' && att(aid).status === 'open', 'no try used: Tries 0, Attempts n_form_retry 1, still open');
    await clear(); await type('4'); await key('sqrt'); await type('3');
    await checkNow(); await saved();
    check(/Correct/.test(await fbText()) && tries(aid).length === 1 && att(aid).result === 'right_1', '4√3 → ✓ Correct, saved as right on the FIRST try (right_1)');

    console.log('2. fraction 10/14 → simplest form; 5/7 → right');
    await open('NUM.FRAC.SIMP'); await mq(); aid = await p.evaluate(() => S.cur.attempt_id);
    await clear(); await type('10/14'); check(await latex() === '\\frac{10}{14}', 'typing 10/14 makes a fraction (' + await latex() + ')');
    await checkNow(); check(/simplest form/.test(await fbText()), '10/14 → simplest form');
    await clear(); await key('frac'); await type('5'); await p.keyboard.press('ArrowDown'); await type('7');
    check(await latex() === '\\frac{5}{7}', 'a/b key → \\frac{5}{7}');
    await checkNow(); await saved(); check(/Correct/.test(await fbText()) && att(aid).result === 'right_1', '5/7 → ✓ right_1');

    console.log('3. standard form with the ×10ⁿ key');
    await open('NUM.IND.STD'); await mq(); aid = await p.evaluate(() => S.cur.attempt_id);
    await clear(); await type('300000'); await checkNow(); check(/standard form/.test(await fbText()), '300000 → "now write it in standard form" (#257 words)');
    await clear(); await type('3'); await key('sf'); await type('5'); const sfx = await latex();
    await checkNow(); await saved(); check(/Correct/.test(await fbText()) && att(aid).result === 'right_1', '3 ×10ⁿ 5 → ' + sfx + ' ✓ right_1');

    console.log('4. factorise completely: x(8x−2) → simplest form; 2x(4x−1) → right');
    await open('QUAD.EXPR.FACTA'); await mq(); aid = await p.evaluate(() => S.cur.attempt_id);
    await clear(); await type('x(8x-2)'); await checkNow(); check(/factorise it fully/.test(await fbText()), 'x(8x−2) → "now factorise it fully" (#257 words)');
    await clear(); await type('2x(4x-1)'); await checkNow(); await saved(); check(/Correct/.test(await fbText()) && att(aid).result === 'right_1', '2x(4x−1) → ✓ right_1');

    console.log('5. interval: the ∞ ∪ ( [ keys; a wrong answer twice → the key in maths');
    await open('QUAD.INEQ.SOLVE'); await mq(); aid = await p.evaluate(() => S.cur.attempt_id);
    const ivk = await p.$$eval('.mqkeys .mqk', bs => bs.map(b => b.getAttribute('data-mk')).join(' '));
    check(/inf cup lpar lbrk le ge$/.test(ivk), 'interval items add ∞ ∪ ( [ ≤ ≥ (' + ivk + ')');
    await clear(); await type('x'); await key('le'); await type('2'); const lx1 = await latex(); await clear(); await type('x'); await key('ge'); await type('2'); const lx2 = await latex();
    check(/x\\le\s*2/.test(lx1) && /x\\ge\s*2/.test(lx2), '#85 the ≤ ≥ keys write ≤ ≥ in the box (' + lx1 + ' · ' + lx2 + ')');
    await clear(); await type('x<-2'); await checkNow();
    check(/Not quite/.test(await fbText()), 'x < −2 alone → ✗ Not quite (1 try left)');
    await p.waitForTimeout(300); await saved().catch(() => {});
    const prev = await p.evaluate(() => !!document.querySelector('#q-prev mjx-container, #q-prev .MathJax'));
    check(prev, '"Your answer" shows the tried answer in maths');
    await clear(); await type('x<=-2'); await checkNow(); await saved();
    const ans = await p.evaluate(() => ({ t: document.querySelector('#q-fb').innerText, m: !!document.querySelector('#q-fb .fb.ans mjx-container, #q-fb .fb.ans .MathJax') }));
    await shot(p, 'T73_02_interval_answer_in_maths_phone');
    check(/Answer/.test(ans.t) && ans.m && att(aid).result === 'wrong_2', 'after the 2nd wrong try: "Answer:" in maths (wrong_2)');
    await open('QUAD.INEQ.SOLVE'); await mq(); aid = await p.evaluate(() => S.cur.attempt_id);
    await clear(); await key('lpar'); await type('-'); await key('inf'); await type(',-2'); await key('right'); await key('cup'); await key('lpar'); await type('3,'); await key('inf');
    const ivx = await latex();
    await checkNow(); await saved();
    check(/Correct/.test(await fbText()), 'keys ( − ∞ , −2 → ∪ ( 3 , ∞ → ' + ivx + ' ✓');
    await open('QUAD.INEQ.SOLVE'); await mq();
    await clear(); await type('x<-2 or x>3'); const ivt = await latex(); await checkNow(); await saved();
    check(/Correct/.test(await fbText()), 'typed "x<-2 or x>3" → ' + ivt + ' ✓');

    console.log('6. exact roots with ±');
    await open('QUAD.SOLVE.CTSSOLVE'); await mq(); aid = await p.evaluate(() => S.cur.attempt_id);
    check(await p.$('.mqkeys [data-mk="pm"]') !== null, 'lists of exact roots add a ± key');
    await clear(); await type('2'); await key('pm'); await key('sqrt'); await type('3'); const pmx = await latex();
    await checkNow(); await saved(); check(/Correct/.test(await fbText()) && att(aid).result === 'right_1', '2 ± √3 → ' + pmx + ' ✓ right_1');
    await shot(p, 'T73_03_pm_roots_phone');

    console.log('7. picture choices: 2 columns, zoom, choose');
    await open('QUAD.GRAPH.FEAT');
    const g = await p.evaluate(() => { const c = document.querySelector('#q-choices'), bs = [...c.querySelectorAll('.ch')].map(b => b.getBoundingClientRect()); return { grid: c.classList.contains('svgch'), cols: new Set(bs.map(b => Math.round(b.left))).size, w: Math.round(bs[0].width), sw: document.documentElement.scrollWidth, vw: innerWidth, z: c.querySelectorAll('.chz').length }; });
    check(g.grid && g.cols === 2 && g.z === 4 && g.sw <= g.vw, 'picture choices in 2 columns (' + g.w + ' px each), a zoom button on each, no sideways scroll');
    await shot(p, 'T73_04_picture_choices_phone');
    await p.click('.ch[data-l="C"] .chz'); await p.waitForSelector('#figz.on');
    check(!(await p.$('.ch.sel')), 'zoom opens the picture full screen, the choice is NOT chosen');
    await p.click('#figz-x');
    await p.click('.ch[data-l="B"]'); await p.click('#q-check'); await p.waitForSelector('#q-fb .fb.ok');
    check(true, 'choose B → ✓');

    console.log('8. an item "without a calculator" hides the Calculator');
    await open('NUM.TYPE.OPS');
    const hid = await p.evaluate(() => [...document.querySelectorAll('[data-tool="calc"]')].every(b => b.hidden || !b.offsetParent));
    await open('NUM.SURD.SIMP');
    const back = await p.evaluate(() => [...document.querySelectorAll('[data-host="q-work"] [data-tool="calc"]')].some(b => !b.hidden));
    check(hid && back, 'Calculator hidden on that item, back on the next one');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
