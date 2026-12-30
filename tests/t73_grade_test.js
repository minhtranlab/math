// #73 answer types "exact" (surd / fraction / standard form / expression + shapes) and "interval" — made-up items only.
// Every case: the server's grading AND the page's copy of it (gradeClientJs_) give the same answer: right · form · wrong
// (form = right value, not the asked form → "Right value — now write it in simplest form.", the try is not used up).
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = require('./paths').APP;
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0; const fails = [];
const st = r => r.ok ? 'right' : r.form ? 'form' : 'wrong';
function q(answer, extra) { return Object.assign({ qid: 'T', type: 'exact', stem_html: '<p>made up</p>', key: answer.latex || '', answer }, extra || {}); }
function run(item, list) {
  const spec = srv.answerSpec_(item);
  list.forEach(([ans, want]) => {
    const a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
    const okk = a === want && b === want && srv.msbGrade_(spec, ans) === (want === 'right');
    if (okk) P++; else { F++; fails.push((item.answer.form || item.answer.type) + (item.answer.shape ? '/' + item.answer.shape : '') + ' key ' + spec.k[0] + ' · ' + JSON.stringify(ans) + ' → server ' + a + ', page ' + b + ' (want ' + want + ')'); }
  });
}
const R = 'right', FM = 'form', W = 'wrong';
// ---- surds
run(q({ type: 'exact', form: 'surd', latex: '4\\sqrt{3}', value: 4 * Math.sqrt(3) }), [['4\\sqrt{3}', R], ['4√3', R], ['4 sqrt 3', R], ['4sqrt(3)', R], ['4*√3', R], ['√3×4', R], ['\\sqrt{48}', FM], ['√48', FM], ['2√12', FM], ['6.928203230', W], ['6.93', W], ['4√2', W], ['3√4', W], ['', W], ['abc', W], ['4√3 cm', FM], ['x = 4√3', R], ['-4√3', W]]);
run(q({ type: 'exact', form: 'surd', latex: '2+\\sqrt{7}' }), [['2+√7', R], ['√7+2', R], ['2 + \\sqrt{7}', R], ['2+√28/2', FM], ['4.645751311', W], ['2-√7', W]]);
run(q({ type: 'exact', form: 'surd', latex: '\\frac{3\\sqrt{2}}{4}' }, { stem_html: '<p>Rationalise the denominator of 3/(2√2).</p>' }), [['\\frac{3\\sqrt{2}}{4}', R], ['3√2/4', R], ['(3√2)/4', R], ['3/(2√2)', FM], ['\\frac{3}{2\\sqrt{2}}', FM], ['6√2/8', FM], ['\\frac{6\\sqrt{2}}{8}', FM], ['√18/4', FM], ['0.75√2', FM], ['1.06066', W]]);
run(q({ type: 'exact', form: 'surd', latex: '\\frac{\\sqrt{2}}{2}' }), [['√2/2', R], ['1/√2', R], ['\\frac{1}{\\sqrt{2}}', R], ['2/√8', FM]]);
run(q({ type: 'exact', form: 'surd', latex: '\\frac{3+\\sqrt{5}}{4}' }, { stem_html: '<p>Rationalise …</p>' }), [['(3+√5)/4', R], ['\\frac{3+\\sqrt{5}}{4}', R], ['(6+2√5)/8', FM], ['(3+√5)/4.0', FM], ['3/4+√5/4', R]]);
run(q({ type: 'exact', form: 'surd', latex: '5' }), [['5', R], ['√25', FM], ['5.0', W], ['4', W]]);
// ---- fractions
// #247 (Minh 18/12): an unreduced equivalent fraction or an exact decimal is RIGHT (+ "simplify to …"); a stem asking for simplest form keeps FM (t247)
run(q({ type: 'exact', form: 'fraction', latex: '\\frac{5}{7}' }), [['\\frac{5}{7}', R], ['5/7', R], ['5 / 7', R], ['(5)/(7)', R], ['10/14', R], ['\\frac{10}{14}', R], ['0.7142857142857143', FM], ['0.714', W], ['5/8', W], ['-5/7', W], ['5:7', W], ['7/5', W]]);
run(q({ type: 'exact', form: 'fraction', latex: '-\\frac{3}{4}' }), [['-3/4', R], ['−3/4', R], ['-\\frac{3}{4}', R], ['\\frac{-3}{4}', R], ['-6/8', R], ['-0.75', R], ['3/4', W]]);
run(q({ type: 'exact', form: 'fraction', latex: '3\\frac{1}{12}' }), [['3\\frac{1}{12}', R], ['3 1/12', R], ['37/12', R], ['\\frac{37}{12}', R], ['3 2/24', FM], ['74/24', R], ['3.0833333333333335', FM], ['3 1/13', W], ['31/12', W], ['3\\frac{12}{1}', W]]);
run(q({ type: 'exact', form: 'fraction', latex: '4' }), [['4', R], ['8/2', FM], ['4.0', R], ['\\frac{4}{1}', FM], ['5', W]]);
// ---- standard form
run(q({ type: 'exact', form: 'standard_form', latex: '3\\times10^{5}' }), [['3\\times10^{5}', R], ['3×10^5', R], ['3x10^5', R], ['3 x 10^5', R], ['3*10^5', R], ['3·10⁵', R], ['3\\cdot10^{5}', R], ['300000', FM], ['300 000', FM], ['30\\times10^{4}', FM], ['0.3×10^6', FM], ['3×10^6', W], ['3e5', W]]);
run(q({ type: 'exact', form: 'standard_form', latex: '2.5\\times10^{-4}' }), [['2.5\\times10^{-4}', R], ['2.5×10^-4', R], ['2.5×10⁻⁴', R], ['2.5*10^(-4)', R], ['0.00025', FM], ['25×10^-5', FM], ['2.5×10^4', W]]);
run(q({ type: 'exact', form: 'standard_form', latex: '-1.08\\times10^{3}' }), [['-1.08×10^3', R], ['−1.08 × 10³', R], ['-1080', FM], ['1.08×10^3', W]]);
run(q({ type: 'exact', form: 'standard_form', latex: '10^{6}' }), [['10^6', R], ['1×10^6', R], ['1000000', FM]]);
// ---- expressions (equivalent at 5 points) and shapes
run(q({ type: 'exact', form: 'expression', latex: '2x^{2}-5x+3', vars: ['x'] }), [['2x^2-5x+3', R], ['3-5x+2x^2', R], ['(2x-3)(x-1)', R], ['2x²−5x+3', R], ['2x^2-5x+4', W], ['2y^2-5y+3', W], ['', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'expanded', latex: 'x^{2}+x-6', vars: ['x'] }), [['x^2+x-6', R], ['x^{2}+x-6', R], ['-6+x+x^2', R], ['x²+x−6', R], ['x^2+3x-2x-6', FM], ['(x+3)(x-2)', FM], ['x(x+1)-6', FM], ['x^2+x+6', W], ['x^2-x-6', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'expanded', latex: '15x^{2}+xy-2y^{2}', vars: ['x', 'y'] }), [['15x^2+xy-2y^2', R], ['15x^2+yx-2y^2', R], ['-2y^2+xy+15x^2', R], ['(5x+2y)(3x-y)', FM], ['15x^2+6xy-5xy-2y^2', FM], ['15x^2-xy-2y^2', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'factorised', latex: '2x(4x-1)', vars: ['x'] }), [['2x(4x-1)', R], ['2x(4x − 1)', R], ['(4x-1)2x', R], ['2\\left(4x-1\\right)x', R], ['-2x(1-4x)', R], ['x(8x-2)', FM], ['2(4x^2-x)', FM], ['8x^2-2x', FM], ['(2x)(4x-1)', FM], ['2x(4x+1)', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'factorised', latex: '(2x+5)(2x-5)', vars: ['x'] }), [['(2x+5)(2x-5)', R], ['(2x-5)(2x+5)', R], ['(4x^2-25)', FM], ['4x^2-25', FM], ['(2x+5)(2x+5)', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'factorised', latex: '2(x-6)(x+2)', vars: ['x'] }), [['2(x-6)(x+2)', R], ['2(x+2)(x-6)', R], ['(2x-12)(x+2)', FM], ['2(x^2-4x-12)', FM], ['(x-6)(2x+4)', FM]]);
run(q({ type: 'exact', form: 'expression', shape: 'factorised', latex: '(x-3)^{2}', vars: ['x'] }), [['(x-3)^2', R], ['(x-3)(x-3)', R], ['(3-x)^2', R], ['x^2-6x+9', FM]]);
run(q({ type: 'exact', form: 'expression', shape: 'factorised', latex: '3xy(3x-4y)', vars: ['x', 'y'] }), [['3xy(3x-4y)', R], ['3yx(3x-4y)', R], ['x(9xy-12y^2)', FM], ['3x(3xy-4y^2)', FM], ['9x^2y-12xy^2', FM]]);
run(q({ type: 'exact', form: 'expression', shape: 'factorised', latex: '(x+3)(y+5)', vars: ['x', 'y'] }), [['(x+3)(y+5)', R], ['(y+5)(x+3)', R], ['xy+5x+3y+15', FM], ['x(y+5)+3(y+5)', FM]]);
run(q({ type: 'exact', form: 'expression', shape: 'completed_square', latex: '(x+4)^{2}-23', vars: ['x'] }), [['(x+4)^2-23', R], ['-23+(x+4)^2', R], ['(x+4)^{2}-23', R], ['x^2+8x-7', FM], ['(x+4)(x+4)-23', FM], ['(x+4)^2-20-3', FM], ['(x-4)^2-23', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'completed_square', latex: '-2(x-2)^{2}+2', vars: ['x'] }), [['-2(x-2)^2+2', R], ['2-2(x-2)^2', R], ['-2x^2+8x-6', FM], ['-2((x-2)^2-1)', FM]]);
run(q({ type: 'exact', form: 'expression', shape: 'completed_square', latex: '(x-\\frac{5}{2})^{2}-\\frac{49}{4}', vars: ['x'] }), [['(x-5/2)^2-49/4', R], ['(x-2.5)^2-12.25', R], ['\\left(x-\\frac{5}{2}\\right)^2-\\frac{49}{4}', R], ['x^2-5x-6', FM]]);
run(q({ type: 'exact', form: 'expression', shape: 'single_term', latex: '6x^{5}y^{2}', vars: ['x', 'y'] }), [['6x^5y^2', R], ['6y^2x^5', R], ['6x⁵y²', R], ['2x^3·3x^2y^2', FM], ['6x^5yy', FM], ['3x^5y^2+3x^5y^2', FM], ['6x^4y^2', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'single_term', latex: '\\frac{a^{2}}{b^{5}}', vars: ['a', 'b'] }), [['a^2/b^5', R], ['\\frac{a^2}{b^5}', R], ['a^2b^-5', R], ['a^2/(b^5)', R], ['a·a/b^5', FM], ['a^5/(a^3b^5)', FM], ['a^2/b^4', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'single_term', latex: 'x', vars: ['x'] }), [['x', R], ['1x', FM], ['x^1', FM], ['x^2/x', FM], ['2x', W]]);
run(q({ type: 'exact', form: 'expression', shape: 'prime_factors', latex: '2^{3}\\times3^{2}\\times5' }), [['2^3×3^2×5', R], ['2³×3²×5', R], ['5×3^2×2^3', R], ['2^3*3^2*5', R], ['2^3 x 3^2 x 5', R], ['2\\times2\\times2\\times3^{2}\\times5', FM], ['8×9×5', FM], ['2^3×45', FM], ['360', W], ['2^3×3^2×7', W]]);
// ---- lists of exact roots (± allowed)
const roots = q({ type: 'list', item_type: 'exact', items: [{ form: 'surd', latex: '2+\\sqrt{3}' }, { form: 'surd', latex: '2-\\sqrt{3}' }] }, { type: 'list', key: '2+√3, 2-√3' });
run(roots, [['2+√3, 2-√3', R], ['2-√3, 2+√3', R], ['2 ± √3', R], ['2\\pm\\sqrt{3}', R], ['2+-√3', R], ['2+√12/2, 2-√3', FM], ['2+√3', W], ['2+√3, 2+√3', W], ['2+√3, 2-√3, 4', W], ['3.732, 0.268', W]]);
run(q({ type: 'list', item_type: 'exact', items: [{ form: 'surd', latex: '\\frac{7+\\sqrt{57}}{2}' }, { form: 'surd', latex: '\\frac{7-\\sqrt{57}}{2}' }] }, { type: 'list' }), [['(7+√57)/2, (7-√57)/2', R], ['\\frac{7\\pm\\sqrt{57}}{2}', R], ['(7 ± √57)/2', R], ['(14+2√57)/4, (7-√57)/2', FM]]);
// ---- intervals
const iv = (latex, set, vars) => q({ type: 'interval', latex, set, vars }, { type: 'interval' });
run(iv('(-\\infty,-2)\\cup(3,\\infty)', [['-inf', -2, 'open', 'open'], [3, 'inf', 'open', 'open']], ['x']), [
  ['(-\\infty,-2)\\cup(3,\\infty)', R], ['\\left(-\\infty,-2\\right)\\cup\\left(3,\\infty\\right)', R], ['(-inf, -2) U (3, inf)', R], ['(−∞, −2) ∪ (3, ∞)', R], ['(3,∞)∪(−∞,−2)', R],
  ['x < -2 or x > 3', R], ['x>3 or x<-2', R], ['x<-2\\text{ or }x>3', R], ['x<-2orx>3', R], ['-2 > x or 3 < x', R],
  ['x <= -2 or x > 3', W], ['(-∞,-2]∪(3,∞)', W], ['(-2, 3)', W], ['-2 < x < 3', W], ['x < -2', W], ['y < -2 or y > 3', W], ['(−∞, −2) ∪ (3, ∞) ∪ (5, 6)', R], ['(−∞, −2) ∪ (2, ∞)', W]]);
run(iv('6.5\\le h<7.5', [[6.5, 7.5, 'closed', 'open']], ['h']), [['6.5 ≤ h < 7.5', R], ['6.5 <= h < 7.5', R], ['6.5\\le h<7.5', R], ['[6.5, 7.5)', R], ['6.5 m ≤ h < 7.5 m', R], ['h ≥ 6.5 and h < 7.5', R], ['7.5 > h ≥ 6.5', R],
  ['6.5 < h ≤ 7.5', W], ['6.5 ≤ h ≤ 7.5', W], ['[6.5, 7.5]', W], ['6.5 ≤ x < 7.5', W], ['6.4 ≤ h < 7.5', W]]);
run(iv('3950\\le p\\le 4049', [[3950, 4049, 'closed', 'closed']], ['p']), [['3950 ≤ p ≤ 4049', R], ['3950<=p<=4049', R], ['[3950, 4049]', R], ['3950 ≤ p < 4050', W]]);
run(iv('y\\ge 6', [[6, 'inf', 'closed', 'open']], ['y', 'f(x)']), [['y ≥ 6', R], ['y>=6', R], ['f(x) ≥ 6', R], ['f(x)\\ge6', R], ['[6, ∞)', R], ['\\left[6,\\infty\\right)', R], ['6 ≤ y', R], ['y > 6', W], ['(6, ∞)', W], ['x ≥ 6', W]]);
run(iv('-\\frac{4}{3}\\le x\\le\\frac{4}{3}', [[-4 / 3, 4 / 3, 'closed', 'closed']], ['x']), [['-4/3 ≤ x ≤ 4/3', R], ['-\\frac{4}{3}\\le x\\le\\frac{4}{3}', R], ['[-4/3, 4/3]', R], ['-1 1/3 ≤ x ≤ 1 1/3', FM], ['-1.33 ≤ x ≤ 1.33', W]]);
run(iv('x<1', [['-inf', 1, 'open', 'open']], ['x']), [['x < 1', R], ['1 > x', R], ['(-∞, 1)', R], ['x ≤ 1', W], ['x > 1', W]]);

console.log(`t73 grading: ${P} passed, ${F} failed (each case = server + page copy)`);
fails.forEach(x => console.log('  ✗ ' + x));
process.exit(F ? 1 : 0);
