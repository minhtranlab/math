// #136 + #136b grader: log / ln / log_b / e / |x| / nth roots / domains (√(x−1), 1/(x−2), ln x), equivalent forms
// (log a + log b = log ab, 2 ln x = ln x², inverse functions), intervals with "x ≠ a", scientific notation for num,
// more units (years, g/cm³), shape "rational_expanded", column vectors — made-up items only.
// Every case: the server's grading AND the page's copy (gradeClientJs_) give the same: right · form · wrong.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = require('./paths').APP;
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0; const fails = [];
const st = r => r.ok ? 'right' : r.form ? 'form' : 'wrong';
function q(answer, extra) { return Object.assign({ qid: 'FX136', type: 'num', stem_html: '<p>made up</p>', key: answer.latex || answer.key || '', answer }, extra || {}); }
function run(item, list) {
  const spec = srv.answerSpec_(item);
  list.forEach(([ans, want]) => {
    let a, b;
    if (spec.y) { a = st(srv.msbGradeX_(spec, ans)); b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans)); }
    else { a = srv.msbGrade_(spec, ans) ? 'right' : 'wrong'; b = cli.msbGrade_(JSON.parse(JSON.stringify(spec)), ans) ? 'right' : 'wrong'; }
    const okk = a === want && b === want && srv.msbGrade_(spec, ans) === (want === 'right');
    if (okk) P++; else { F++; fails.push((item.answer.type || '') + ' key ' + spec.k[0] + ' · ' + JSON.stringify(ans) + ' → server ' + a + ', page ' + b + ', want ' + want); }
  });
}
const R = 'right', FM = 'form', W = 'wrong';
const X = (latex, extra) => q(Object.assign({ type: 'exact', form: 'expression', latex, vars: ['x'] }, extra || {}));
const V = (latex, extra) => q(Object.assign({ type: 'exact', latex }, extra || {}));

// ---- 1. functions: ln, log (base 10), log_b, e, |x|
run(X('\\ln x'), [['ln x', R], ['ln(x)', R], ['\\ln x', R], ['\\ln(x)', R], ['log x', W], ['ln(2x)', W], ['x', W], ['e^x', W]]);
run(X('\\log x'), [['log x', R], ['log(x)', R], ['\\log_{10}x', R], ['log_10(x)', R], ['ln x/ln 10', R], ['ln x', W], ['log_2 x', W]]);
run(X('\\log_{2}x'), [['log_2 x', R], ['log_2(x)', R], ['log₂x', R], ['log₂(x)', R], ['\\log_{2}x', R], ['\\log_2 x', R], ['ln x/ln 2', R], ['log x/log 2', R], ['log_3 x', W], ['log x', W], ['2^x', W]]);
run(X('\\log_{3}(x+1)'), [['log_3(x+1)', R], ['log₃(x+1)', R], ['log_3(1+x)', R], ['log_3 x+1', W], ['log_3(x)+log_3(1)', W]]);
run(X('e^{x}'), [['e^x', R], ['e^{x}', R], ['exp(x)', R], ['\\exp(x)', R], ['2.718^x', W], ['x^e', W], ['e^(x+1)', W]]);
run(X('e^{2x}-1'), [['e^(2x)-1', R], ['(e^x)^2-1', R], ['-1+e^{2x}', R], ['e^2x-1', W]]);
run(X('|x|'), [['|x|', R], ['\\left|x\\right|', R], ['|-x|', R], ['√(x^2)', R], ['x', W], ['-x', W]]);
run(X('|x-2|'), [['|x-2|', R], ['|2-x|', R], ['\\left|x-2\\right|', R], ['x-2', W], ['|x+2|', W]]);
run(X('2|x|+1'), [['2|x|+1', R], ['1+2|x|', R], ['|2x|+1', R], ['2x+1', W]]);
run(V('\\ln e'), [['1', R], ['ln e', R]]);
run(V('\\log_{2}8'), [['3', R], ['log_2 8', R], ['log₂8', R], ['2', W]]);
// ---- 2. domains: a right answer is never marked wrong when a test point is outside the domain
run(X('\\sqrt{x-1}'), [['√(x-1)', R], ['\\sqrt{x-1}', R], ['(x-1)^(1/2)', R], ['sqrt(x-1)', R], ['√x-1', W], ['√(x+1)', W], ['x-1', W]]);
run(X('\\frac{1}{x-2}'), [['1/(x-2)', R], ['\\frac{1}{x-2}', R], ['(x-2)^(-1)', R], ['-1/(2-x)', R], ['1/(x+2)', W], ['1/x-2', W]]);
run(X('\\ln(x-3)'), [['ln(x-3)', R], ['\\ln(x-3)', R], ['ln(x)-ln(3)', W], ['ln(x+3)', W]]);
run(X('\\sqrt{4-x}+\\ln x'), [['√(4-x)+ln x', R], ['ln(x)+√(4-x)', R], ['√(4-x)-ln x', W]]);
// ---- 3. equivalent forms
run(q({ type: 'exact', form: 'expression', latex: '\\log a+\\log b', vars: ['a', 'b'] }), [['log(ab)', R], ['log a + log b', R], ['log(a×b)', R], ['log(a+b)', W], ['log a × log b', W]]);
run(X('2\\ln x'), [['ln(x^2)', R], ['ln x^2', R], ['2ln x', R], ['ln x + ln x', R], ['ln(2x)', W], ['(ln x)^2', W]]);
run(X('\\ln x^{2}'), [['2ln x', R], ['2\\ln x', R], ['ln(x²)', R]]);
run(X('\\frac{x-3}{2}'), [['(x-3)/2', R], ['x/2-3/2', R], ['\\frac{x}{2}-\\frac{3}{2}', R], ['0.5x-1.5', R], ['x/2-3', W], ['(x+3)/2', W]]);
run(X('\\log_{2}\\left(\\frac{x+4}{3}\\right)-1'), [['log_2((x+4)/3)-1', R], ['log₂(x+4)-log₂3-1', R], ['log_2((x+4)/6)', R], ['log_2((x-4)/3)-1', W]]);
run(X('\\frac{\\ln(x)}{2}'), [['ln(√x)', R], ['0.5ln x', R], ['ln(x/2)', W]]);
// ---- 4. nth roots keep their index (#136b a)
run(X('\\sqrt[3]{x}'), [['∛x', R], ['\\sqrt[3]{x}', R], ['x^(1/3)', R], ['√x', W], ['∜x', W], ['\\sqrt{x}', W]]);
run(X('\\sqrt[6]{x}'), [['\\sqrt[6]{x}', R], ['x^{1/6}', R], ['√(∛x)', R], ['\\sqrt[3]{x}', W]]);
run(X('15\\left(\\sqrt[6]{\\frac{1}{5}}\\right)^{x-4}'), [['15(\\sqrt[6]{1/5})^{x-4}', R], ['15(1/5)^((x-4)/6)', R], ['15(\\sqrt[6]{5})^{x-4}', W], ['15(1/5)^(x-4)', W]]);
run(V('-2'), [['∛(-8)', FM], ['\\sqrt[3]{-8}', FM], ['-2', R], ['2', W]]);   // #306 (2h, 2j) the root typed back: a calculation, not the number
run(q({ type: 'exact', form: 'surd', latex: '3\\sqrt[3]{2}' }), [['3∛2', R], ['3\\sqrt[3]{2}', R], ['∛54', FM], ['\\sqrt[3]{54}', FM], ['3√2', W], ['3.78', W]]);
run(q({ type: 'exact', form: 'surd', latex: '2\\sqrt[5]{2}' }), [['2\\sqrt[5]{2}', R], ['\\sqrt[5]{64}', FM], ['2∛2', W]]);
// ---- 5. intervals: unions, open / closed, x ≠ a (#136b c)
const IV = (set, latex) => q({ type: 'interval', set, latex, vars: ['x'] });
run(IV([['-inf', 2, 'open', 'open'], [2, 'inf', 'open', 'open']], 'x\\neq 2'), [['x ≠ 2', R], ['x\\neq 2', R], ['x\\ne 2', R], ['(-∞,2)∪(2,∞)', R], ['x<2 or x>2', R], ['ℝ, x ≠ 2', R], ['x ≠ -2', W], ['x>2', W], ['(-∞,2]∪(2,∞)', W]]);
run(IV([['-inf', -3, 'open', 'open'], [-3, 3, 'open', 'open'], [3, 'inf', 'open', 'open']], 'x\\neq\\pm3'), [['x ≠ 3, x ≠ -3', R], ['x ≠ ±3', R], ['x≠3 and x≠-3', R], ['(-∞,-3)∪(-3,3)∪(3,∞)', R], ['x ≠ 3', W]]);
run(IV([[1, 3, 'open', 'open'], [3, 'inf', 'open', 'open']], 'x>1, x\\neq3'), [['x > 1, x ≠ 3', R], ['x>1 and x≠3', R], ['(1,3)∪(3,∞)', R], ['x > 1', W], ['x ≥ 1, x ≠ 3', W]]);
run(IV([['-inf', -1, 'open', 'closed'], [2, 'inf', 'open', 'open']], 'x\\le -1 \\text{ or } x>2'), [['x ≤ -1 or x > 2', R], ['(-∞,-1]∪(2,∞)', R], ['x<=-1 or x>2', R], ['x < -1 or x > 2', W], ['x ≤ -1 or x ≥ 2', W]]);
run(IV([[-2, 2, 'closed', 'closed']], '|x|\\le 2'), [['-2 ≤ x ≤ 2', R], ['[-2,2]', R], ['(-2,2)', W]]);
run(IV([[-1, 0, 'open', 'open'], [0, 2, 'open', 'open']], '-1<x<2, x\\neq0'), [['-1 < x < 2, x ≠ 0', R], ['(-1,0)∪(0,2)', R], ['-1 < x < 2', W]]);
// ---- 6. scientific notation for num (#136b d) + units
const N = (key, round, unit) => q({ type: 'num', round: round || 'exact', unit: unit || '' }, { key });
run(N('7780000'), [['7.78×10⁶', R], ['7.78 × 10^6', R], ['7.78x10^6', R], ['7.78*10^6', R], ['7.78 \\times 10^{6}', R], ['7.78e6', R], ['7780000', R], ['7.78×10⁵', W], ['7.78', W]]);
run(N('0.065'), [['6.5×10^-2', R], ['6.5×10⁻²', R], ['6.5e-2', R], ['6.5×10^2', W]]);
run(N('7780000', '3sf'), [['7.78×10^6', R], ['7780000', R], ['7.8×10^6', W]]);
run(N('12.5', 'exact', 'years'), [['12.5', R], ['12.5 years', R], ['12.5years', R], ['12.5 yrs', R], ['12.5 apples', W]]);
run(N('7.9', 'exact', 'g/cm³'), [['7.9', R], ['7.9 g/cm³', R], ['7.9 g/cm^3', R], ['7.9g/cm3', R]]);
run(V('\\sqrt{29}', { form: 'surd', unit: 'km' }), [['√29', R], ['√29 km', R], ['√29 KM', R], ['\\sqrt{29}km', R], ['5.39', W]]);
// ---- 7. shape "rational_expanded" (#136b e)
run(X('\\frac{3x^2-15x}{x^2+2x-3}', { shape: 'rational_expanded' }), [['(3x^2-15x)/(x^2+2x-3)', R], ['\\frac{3x^{2}-15x}{x^{2}+2x-3}', R], ['(-15x+3x²)/(x²+2x-3)', R],
  ['3x(x-5)/((x+3)(x-1))', FM], ['(3x^2-15x)/((x+3)(x-1))', FM], ['3x/(x+3)', W], ['(3x^2+15x)/(x^2+2x-3)', W]]);
// ---- 8. column vectors as coordinates
const C = (pts) => q({ type: 'coordinate', points: pts, latex: '' });
run(C([['4', '-1']]), [['\\begin{pmatrix}4\\\\-1\\end{pmatrix}', R], ['(4, -1)', R], ['4, -1', R], ['\\begin{pmatrix}-1\\\\4\\end{pmatrix}', W]]);

console.log(`t136_grader: ${P} passed, ${F} failed`);
fails.forEach(f => console.log('  FAIL ' + f));
process.exit(F ? 1 : 0);
