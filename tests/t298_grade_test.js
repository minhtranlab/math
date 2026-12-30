// #298 number boxes take a fraction / expression equal to the key; an unsimplified fraction on an exact item gets "simplify to …";
// "find the ratio" with the key 1/2 takes 1:2. Every case on the server spec and on the page's copy of the grader.
const vm = require('vm'), fs = require('fs'), path = require('path');
const c = vm.createContext({ console }); vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/Grade.gs'), 'utf8'), c);
const pg = vm.createContext({}); vm.runInContext(vm.runInContext('gradeClientJs_()', c), pg);
let P = 0, F = 0;
const T = (q, a, want) => { const sp = JSON.parse(JSON.stringify(c.answerSpec_(Object.assign({ type: 'num', answer: {} }, q)))), s = x => x.simp ? 'simp ' + x.simp : x.form ? 'form ' + (x.fm || '') : x.ok ? 'right' : 'wrong';
  const r = s(c.msbGradeX_(sp, a)), r2 = s(pg.msbGradeX_(sp, a)); if (r === want && r2 === want) P++; else { F++; console.log('  ✗ FAIL', q.key, JSON.stringify(q.stem_html).slice(0, 60), JSON.stringify(a), 'want', want, 'got', r, r2); } };
const n = { key: '5.5', stem_html: '<p>Find x.</p>' };
['11/2', '\\frac{11}{2}', '\\dfrac{11}{2}', '\\left(\\frac{11}{2}\\right)', '(11)/(2)', '11÷2', '5\\frac{1}{2}', '5 1/2', '5.5', '5.50'].forEach(a => T(n, a, 'right'));
['22/4', '\\frac{22}{4}'].forEach(a => T(n, a, 'form '));
['5+0.5', '3\\cdot\\frac{11}{6}', '\\sqrt{30.25}'].forEach(a => T(n, a, 'form plain_number'));   // #306 (2h) a typed calculation / unsimplified fraction for a number: right value, nudge
['\\frac{11}{3}', '\\frac{2}{11}', '-\\frac{11}{2}', '5+0.6', '5.5x', '\\frac{11}{0}', 'x', '5,6'].forEach(a => T(n, a, a === '5,6' ? 'form decimal_comma' : 'wrong'));
T({ key: '-0.75', stem_html: 'Find m.' }, '-\\frac{3}{4}', 'right'); T({ key: '-0.75', stem_html: 'Find m.' }, '\\frac{-3}{4}', 'right');
// a decimal or a rounding is asked: as before
T({ key: '5.5', stem_html: 'Write 5 1/2 as a decimal.' }, '\\frac{11}{2}', 'form decimal'); T({ key: '3.33', stem_html: 'Give your answer correct to 2 decimal places.', answer: { round: '2dp' } }, '\\frac{10}{3}', 'form round_2dp');
T({ key: '3.33', stem_html: 'Give your answer correct to 2 decimal places.', answer: { round: '2dp' } }, '3+0.33', 'wrong'); T({ key: '6', stem_html: 'Give your answer to the nearest whole number.' }, '2+4', 'wrong');
// the question typed back is not the answer (the try is kept)
T({ key: '8', stem_html: 'Work out \\(2^{3}\\).' }, '2^{3}', 'form plain_number'); T({ key: '8', stem_html: 'What is \\(2^{3}\\)?' }, '2^3', 'form plain_number'); T({ key: '8', stem_html: 'Work out \\(2^{3}\\).' }, '8', 'right'); T({ key: '8', stem_html: 'Work out \\(2^{3}\\).' }, '2^{4}', 'wrong');
T({ key: '10', stem_html: 'Find \\(12\\div 6+8\\).' }, '12\\div 6+8', 'form plain_number'); T({ key: '0.7', stem_html: 'Change \\(\\frac{7}{10}\\) into a decimal.' }, '7/10', 'form decimal');
T({ key: '0.5', stem_html: 'Find sin 30°.' }, '\\sin(30)', 'wrong'); T({ key: '3', stem_html: 'Find x.' }, '\\log_{2}8', 'wrong');
// exact: 20/6
const e = (f, s) => ({ type: 'exact', key: '\\frac{10}{3}', stem_html: s || 'Find the exact value.', answer: { type: 'exact', form: f, latex: '\\frac{10}{3}' } });
[undefined, 'expression', 'fraction'].forEach(f => { T(e(f), '\\frac{20}{6}', 'simp 10/3'); T(e(f), '20/6', 'simp 10/3'); T(e(f), '\\frac{10}{3}', 'right'); T(e(f), '3\\frac{1}{3}', 'right'); T(e(f), '\\frac{20}{7}', 'wrong'); });
T(e('fraction', 'Give your answer in its simplest form.'), '20/6', 'form simplest_fraction');
T({ type: 'exact', key: '\\frac{x}{2}', stem_html: 'Simplify.', answer: { type: 'exact', form: 'expression', latex: '\\frac{x}{2}', vars: ['x'] } }, '\\frac{2x}{4}', 'right');
T({ type: 'exact', key: '2\\sqrt{3}', stem_html: 'Find x.', answer: { type: 'exact', form: 'expression', latex: '2\\sqrt{3}' } }, '\\sqrt{12}', 'right');
// accepted alternatives as before
T({ key: '1.5', accepted: ['\\frac{3}{2}'], stem_html: 'Give your answer as a decimal.' }, '3/2', 'right');
T({ type: 'exact', key: '\\sqrt{2}', accepted: ['\\frac{3}{2}'], stem_html: 'x', answer: { type: 'exact', latex: '\\sqrt{2}' } }, '3/2', 'right');
// ratio
const R = { key: '1/2', stem_html: '<p>N lies on AB. Find the ratio AN : NB.</p>' }, R2 = { type: 'exact', key: '\\frac{25}{169}', stem_html: 'What is the ratio of the area of A to the area of B?', answer: { type: 'exact', form: 'fraction', latex: '\\frac{25}{169}' } };
['1:2', '1 : 2', '2:4', '0.5:1', '1/2', '\\frac{1}{2}'].forEach(a => T(R, a, 'right')); ['2:1', '1:3', '1:0', ':2', '1:2:3'].forEach(a => T(R, a, 'wrong'));
T(R2, '25:169', 'right'); T(R2, '169:25', 'wrong');
[{ stem_html: 'Find the common ratio.' }, { stem_html: 'The shares are in the ratio 1 : 2. Find x.' }, { stem_html: 'Find the ratio of A to B. Give your answer as a fraction.' }].forEach(x => T(Object.assign({ key: '1/2' }, x), '1:2', 'wrong'));
// proof: the current reason name on a given row, the two new reasons in the bank
{ const G = require('./server').makeGas().ctx, q = { qid: 'X', type: 'proof_fill', proof: { given: [], prove: '', statements: ['a', 'b', 'c'], reasons: [{ id: 'R_VERT', text: 'Vertical angles are equal' }, { id: 'R_GIVEN', text: 'Given (own words)' }, null], blanks: [{ row: 3, col: 'reason', key: 'R_SSS' }], options: { reason: [{ id: 'R_SSS', text: 'SSS' }] } } };
  const r = G.proofClient_(q).rows, ok = (n, x) => { if (x) P++; else { F++; console.log('FAIL', n); } };
  ok('new name', r[0].r === 'Vertical angles (vertically opposite angles) are equal'); ok('own words kept', r[1].r === 'Given (own words)');
  ok('rhombus', G.reasonText_('R_RHOMBUS_DIAG') === 'The diagonals of a rhombus bisect each other'); ok('square', G.reasonText_('R_SQUARE_ANG') === 'Each angle of a square is 90°'); }
console.log(`t298 grading: ${P} passed, ${F} failed (each case = server + page copy)`); process.exit(F ? 1 : 0);
