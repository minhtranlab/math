// #306 ONE GRADER (Minh 30/12: "the same verdict for the same answer wherever it is typed") + the grader gaps 2a–2j.
// A table of typical right / wrong / unsimplified answers (made-up items only) graded through EVERY entry point:
//   practice (submitTrySave_ → gradeItem_), homework Submit (the real hwGrade_, also the Daily-goal close), the homework fix
//   (hwFixTry → gradeItem_), the review note (formOnly_) and the page copies (gradeClientJs_ + the key the page decodes).
// Each row: the same verdict everywhere (homework Submit: right only when practice says right — a "form" answer counts wrong
// there, the review says why).
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = require('./paths').APP;
const { makeGas } = require('./server');
const g = makeGas(), X = g.ctx; g.fresh();
X.console = { log() {}, warn() {}, error: console.error, info() {} };
let P = 0, F = 0; const fails = [];
const check = (c, m) => { if (c) P++; else { F++; fails.push(m); } };
const apiSrc = fs.readFileSync(path.join(APP, 'Api.html'), 'utf8');
const decSrc = /function decodeKey\(hex, salt\) \{[\s\S]*?\n  \}/.exec(apiSrc)[0];
const pc = vm.createContext({}); vm.runInContext(X.gradeClientJs_() + '\n' + decSrc, pc);
const st = r => r.ok ? 'right' : r.form ? 'form' + (r.fm ? ':' + r.fm : '') : 'wrong';

// 1. every grading call in the code goes through the one grader
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const all = fs.readdirSync(APP).filter(f => /\.(gs|html)$/.test(f));
const direct = all.filter(f => f !== 'Grade.gs' && /msbGrade_\s*\(/.test(src(f)));
check(direct.length === 0, 'no file calls msbGrade_ directly (found in: ' + direct.join(', ') + ')');
check(/function msbGrade_\(spec, answer\) \{ return msbGradeX_\(spec, answer\)\.ok; \}/.test(src('Grade.gs')), 'msbGrade_ is only a wrapper of msbGradeX_');
check((src('Grade.gs').match(/msbGradeCore_\(/g) || []).length === 3, 'the value matcher msbGradeCore_ is called by msbGradeX_ / msbPiForm_ only');
check(/gradeItem_\(q, answer\)/.test(src('Practice.gs')) && !/msbGradeX_\(/.test(src('Practice.gs')), 'practice (submitTrySave_: every mode) → gradeItem_');
check(/ok = ans \? gradeItem_\(q, ans\)\.ok/.test(src('Homework.gs')) && /var gx = gradeItem_\(q, a\)/.test(src('Homework.gs')) && !/msbGradeX_\(/.test(src('Homework.gs')), 'homework Submit (hwGrade_) and fix (hwFixTry) → gradeItem_');
check(/function formOnly_\(q, ans\) \{ try \{ return !!\(q && ans && gradeItem_\(q, ans\)\.form\)/.test(src('Grade.gs')), 'review note (formOnly_) → gradeItem_');
check(/msbGradeX_\(S\.spec, ans\)/.test(src('Client.html')) && /msbGradeX_\(spec, a\)/.test(src('HomeworkPage.html')), 'page copies: Client.html + HomeworkPage.html → msbGradeX_');

// 2. the table
const N = (qid, key, stem, answer, extra) => Object.assign({ qid, type: 'num', key, stem_html: '<p>' + stem + '</p>', answer: Object.assign({ type: 'num', round: 'exact', unit: '' }, answer || {}) }, extra || {});
const E = (qid, latex, form, stem, more) => N(qid, latex, stem, Object.assign({ type: 'exact', form, latex }, more || {}));
const IV = (qid, latex, set, stem, more) => N(qid, latex, stem, Object.assign({ type: 'interval', latex, set, vars: ['x'] }, more || {}));
const R = 'right', W = 'wrong';
const rows = [
  // 2h typed calculations for a number · 2i a unit on an item with no unit · 2d letters in front
  [N('FX306-01', '20', 'How many marbles are in the bag?'), [['20', R], ['40/2', 'form'], ['\\frac{80}{4}', 'form'], ['5+15', 'form:plain_number'], ['\\sqrt{400}', 'form:plain_number'], ['20%', 'form:no_unit'], ['20 cm', 'form:no_unit'], ['21', W], ['21%', W], ['2×10^1', R]]],
  [N('FX306-02', '20', 'Solve \\(3x - 4 = 56\\).'), [['x = 20', R], ['X=20', R], ['20', R], ['y = 20', W], ['t=20', W], ['x = 21', W]]],
  [N('FX306-03', '5.5', 'Find the value of \\(k\\).'), [['5.5', R], ['11/2', R], ['5 1/2', R], ['22/4', 'form'], ['5+0.5', 'form:plain_number'], ['k = 5.5', R], ['m = 5.5', W]]],
  // 2e one unit rule: the item's own unit optional, another unit wrong
  [N('FX306-04', '12.5', 'A rod is 25 cm long. Find half of its length.'), [['12.5', R], ['12.5 cm', R], ['12.5cm', R], ['12.5\\ \\text{cm}', R], ['12.5 centimetres', R], ['12.5 m', W], ['12.5 kg', W], ['12.5%', W], ['25/2', R]]],
  [N('FX306-05', '35', 'Find the size of angle \\(x\\).'), [['35', R], ['35°', R], ['35^{\\circ}', R], ['35 degrees', R], ['x = 35', R], ['35 cm', W], ['y = 35', W]]],
  [N('FX306-06', '470', 'Write \\(4.7\\times10^2\\) as an ordinary number.', { form: 'plain_number' }, { params: { unit: 'm' } }), [['470', R], ['470 m', R], ['470 cm', W], ['4.7×10^2', 'form:plain_number']]],
  [N('FX306-07', '0.026', 'Find the probability.'), [['0.026', R], ['0.026%', 'form:no_unit'], ['0.026\\%', 'form:no_unit'], ['2.6%', W]]],
  [N('FX306-08', '50', 'Give the answer as a percentage.'), [['50', R], ['50%', R], ['50\\%', R], ['50 kg', W]]],
  [N('FX306-09', '12.5', 'Find the cost in $.'), [['12.5', R], ['$12.50', R], ['\\$12.50', R], ['£12.50', W]]],
  // 2f the rounding rule = the single-answer rule (Submit included)
  [N('FX306-10', '29.7', 'Give your answer correct to 1 decimal place.', { round: '1dp' }), [['29.7', R], ['29.74', 'form:round_1dp'], ['29.8', W], ['30', W]]],
  [N('FX306-11', '6.88', 'Give your answer correct to 3 significant figures.', { round: '3sf' }), [['6.88', R], ['6.883', R], ['6.9', W]]],
  // 2j exact answers: collected · 2h 40/2 for a whole-number exact key
  [E('FX306-12', '96\\pi', 'expression', 'Find the exact area.'), [['96\\pi', R], ['96π', R], ['18\\pi+78\\pi', 'form'], ['18π + 78π', 'form'], ['301.6', W]]],
  [E('FX306-13', '20', 'expression', 'Find the exact value.'), [['20', R], ['40/2', 'form'], ['20.0', R], ['19', W]]],
  [E('FX306-14', '\\frac{10}{3}', 'expression', 'Find the exact value.'), [['10/3', R], ['20/6', 'simp'], ['3 1/3', R]]],
  // 2c surd_simplified: no root left under the bar
  [E('FX306-15', '\\sqrt{26}', 'surd_simplified', 'Write in simplest surd form.'), [['\\sqrt{26}', R], ['√26', R], ['26/√26', 'form:surd_simplified'], ['\\frac{26}{\\sqrt{26}}', 'form:surd_simplified'], ['\\sqrt{27}', W]]],
  [E('FX306-16', '\\frac{\\sqrt{2}}{2}', 'surd_simplified', 'Simplify.'), [['\\frac{\\sqrt{2}}{2}', R], ['\\frac{1}{\\sqrt{2}}', 'form:surd_simplified']]],
  // 2b set-builder · 2a interval forms (bounds by value + bracket types) · 2g mixed numbers at the ends
  [IV('FX306-17', 'x\\ge 0', [['0', 'inf', 'closed', 'open']], 'State the domain.'), [['x \\ge 0', R], ['{x | x ≥ 0}', R], ['\\{x\\mid x\\ge 0\\}', R], ['\\left\\{x\\mid x\\ge 0\\right\\}', R], ['{x : x >= 0}', R], ['\\{x\\in\\mathbb{R}\\mid x\\ge 0\\}', R], ['[0, ∞)', R], ['{y | y ≥ 0}', W], ['x > 0', W], ['{x | x > 0}', W]]],
  [IV('FX306-18', '[2, 5)', [['2', '5', 'closed', 'open']], 'Write the set in interval notation.', { form: 'interval_notation' }), [['[2, 5)', R], ['[2,5)', R], ['2 ≤ x < 5', 'form:interval_notation'], ['{x | 2 ≤ x < 5}', 'form:interval_notation'], ['[2, 5]', W], ['(2, 5)', W]]],
  [IV('FX306-19', '2\\le x<5', [['2', '5', 'closed', 'open']], 'Write the set as an inequality.', { form: 'inequality' }), [['2 ≤ x < 5', R], ['{x | 2 ≤ x < 5}', R], ['[2, 5)', 'form:inequality'], ['2 < x < 5', W]]],
  [IV('FX306-20', 'x<\\frac{7}{2}', [['-inf', '3.5', 'open', 'open']], 'Solve.'), [['x < 7/2', R], ['x < 3.5', R], ['x < 3 1/2', 'form:mixed_bounds'], ['x < 3\\frac{1}{2}', 'form:mixed_bounds'], ['x < 1.5', W], ['x ≤ 3.5', W], ['x < 14/4', 'form']]],
  [IV('FX306-21', 'x<\\frac{7}{2}', [['-inf', '3.5', 'open', 'open']], 'Solve.', null), [['x < 3 1/2', R], ['x<3\\frac{1}{2}', R]], { accepted: ['x<3\\frac{1}{2}'] }],
  [IV('FX306-22', '-2<x<3', [['-2', '3', 'open', 'open']], 'Write as one inequality.', { form: 'single_inequality' }), [['-2 < x < 3', R], ['x > -2 and x < 3', 'form:one_inequality'], ['-2 ≤ x < 3', W]]],
  // v0.62.0 forms: π lists, points, lines, ordered lists, positive exponents
  [N('FX306-23', 'π/6, 5π/6', 'Solve for \\(\\theta\\).', { type: 'pi_list' }), [['π/6, 5π/6', R], ['\\frac{\\pi}{6}, \\frac{5\\pi}{6}', R], ['2π/12, 5π/6', 'form'], ['π/6', W], ['θ = π/6, θ = 5π/6', R], ['x = π/6, x = 5π/6', W]]],
  [N('FX306-24', '(-3, 38)', 'Find the coordinates of the vertex.', { type: 'coordinate', points: [['-3', '38']] }), [['(-3, 38)', R], ['(−3, 11+27)', 'form'], ['(-3, 39)', W]]],
  [N('FX306-25', 'y=2x+1', 'Find the equation of the line in the form y = mx + c.', { type: 'equation', latex: 'y=2x+1', vars: ['x', 'y'], form: 'y=mx+c' }), [['y = 2x + 1', R], ['2x - y = -1', 'form'], ['y = 2x - 1', W]]],
  [N('FX306-26', '5, 1', 'Solve the system of equations for \\(x\\) and \\(y\\).', { type: 'list', ordered: true }), [['5, 1', R], ['(5, 1)', R], ['x = 5, y = 1', R], ['1, 5', W], ['a = 5, b = 1', W]]],
  [E('FX306-27', '\\frac{p}{q}', 'expression', 'Simplify. Write with positive exponents only.', { vars: ['p', 'q'], shape: 'positive_exponents' }), [['\\frac{p}{q}', R], ['pq^{-1}', 'form:positive_exponents'], ['\\frac{q}{p}', W]]],
  // "<number>pi" typed (the maths box did not load) reads like "<number>π" everywhere
  [IV('FX306-29', '0\\le x<\\frac{2\\pi}{3}', [['0', String(2 * Math.PI / 3), 'closed', 'open']], 'Solve for \\(0 \\le x < 2\\pi\\).'), [['0 ≤ x < 2pi/3', R], ['0 <= x < 2pi/3', R], ['[0, 2pi/3)', R], ['0 ≤ x < 2π/3', R], ['0 ≤ x < 2PI/3', R], ['0 ≤ x < 3pi/2', W], ['0 ≤ x ≤ 2pi/3', W]]],
  [E('FX306-30', '\\frac{2\\pi}{3}', 'expression', 'Find the exact angle in radians.'), [['2pi/3', R], ['2π/3', R], ['(2pi)/3', R], ['4pi/6', 'form'], ['3pi/2', W]]],
  [N('FX306-31', '2π/3', 'Give your answer in terms of π.', { type: 'pi_expr' }), [['2pi/3', R], ['2π/3', R], ['4pi/6', 'form']]],
  [N('FX306-28', '2, 5', 'Solve \\(x^2 - 7x + 10 = 0\\).', { type: 'list' }), [['2, 5', R], ['5, 2', R], ['x = 2, x = 5', R], ['y = 2, y = 5', W], ['4/2, 5', 'form'], ['2 cm, 5', 'form:no_unit']]],
];
let nRows = 0;
rows.forEach(([q0, list, extra]) => {
  const q = Object.assign({}, q0, extra || {});
  const spec = X.answerSpec_(q), salt = 'T306|' + q.qid, pspec = pc.decodeKey(X.encKey_(spec, salt), salt);
  check(JSON.stringify(pspec) === JSON.stringify(spec), q.qid + ': the page decodes the same spec');
  X.hwQ_ = () => [q]; X.questionRow_ = () => ({}); X.dataAppend_ = () => {}; X.dataUpdate_ = () => {}; X.groupPrior_ = () => ({});
  list.forEach(([a, want]) => {
    nRows++;
    const prac = st(X.gradeItem_(q, a)), page = st(pc.msbGradeX_(pspec, a));
    const hw = X.hwGrade_({ set_id: 'S306', student_code: 'FX-T01', _row: 2 }, { ans: { [q.qid]: a } }, 'Submitted').resp[0];
    const wantS = want === 'simp' ? 'right' : want;
    const pracOk = prac === wantS || (want === 'simp' && X.gradeItem_(q, a).simp);
    check(pracOk, `${q.qid} "${a}": practice ${prac}, want ${want}`);
    check(page === prac, `${q.qid} "${a}": page ${page} = practice ${prac}`);
    check(Number(hw.try1_correct) === (X.gradeItem_(q, a).ok ? 1 : 0) && Number(hw.best_correct) === (X.gradeItem_(q, a).ok ? 1 : 0), `${q.qid} "${a}": homework Submit ${hw.try1_correct} = practice ${prac}`);
    check(X.formOnly_(q, a) === !!X.gradeItem_(q, a).form, `${q.qid} "${a}": review note (form) = practice`);
    check(X.msbGrade_(spec, a) === X.gradeItem_(q, a).ok, `${q.qid} "${a}": msbGrade_ wrapper = msbGradeX_`);
  });
});
fails.forEach(m => console.log('  ✗ FAIL ' + m));
console.log(`t306 one grader: ${rows.length} items, ${nRows} answers, ${P} passed, ${F} failed (practice = homework Submit = fix = review note = page copy)`);
process.exit(F ? 1 : 0);
