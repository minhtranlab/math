// #98 answer types "equation" (a line / curve, graded by equivalence; optional form "y=mx+c") and "coordinate" (one point or a
// list of points; each value numeric with the item's rounding or exact) — made-up items only. Every case: the server's grading
// AND the page's copy (gradeClientJs_) give the same: right · form (the right line, not the asked form: try not used) · wrong.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = require('./paths').APP;
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0; const fails = [];
const st = r => r.ok ? 'right' : r.form ? 'form' : 'wrong';
function q(answer, extra) { return Object.assign({ qid: 'T', type: 'num', stem_html: '<p>made up</p>', key: answer.latex || '', answer }, extra || {}); }
function run(item, list) {
  const spec = srv.answerSpec_(item);
  list.forEach(([ans, want]) => {
    const a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
    const okk = a === want && b === want && srv.msbGrade_(spec, ans) === (want === 'right');
    if (okk) P++; else { F++; fails.push(item.answer.type + (item.answer.form ? '/' + item.answer.form : '') + ' key ' + spec.k[0] + ' · ' + JSON.stringify(ans) + ' → server ' + a + ', page ' + b + ', want ' + want); }
  });
}
const R = 'right', FM = 'form', W = 'wrong';
const E = (latex, extra) => q(Object.assign({ type: 'equation', latex, vars: ['x', 'y'] }, extra || {}));
// ---- lines, any form
run(E('y=2x-3'), [['y=2x-3', R], ['y = 2x − 3', R], ['2x-y=3', R], ['y-2x+3=0', R], ['0=y-2x+3', R], ['-2x+y=-3', R], ['y=-3+2x', R], ['2x-3=y', R], ['4x-2y=6', R], ['y+3=2x', R],
  ['y=\\frac{4x-6}{2}', R], ['2y=4x-6', R], ['y-1=2(x-2)', R], ['y=2(x-1.5)', R], ['6x - 3y = 9', R], ['y=2x+3', W], ['y=-2x-3', W], ['y=3x-2', W], ['2x+y=3', W], ['y=2x', W],
  ['x=2y-3', W], ['2x-3', W], ['y', W], ['y=2x-3=0', W], ['', W], ['y=2z-3', W], ['y≤2x-3', W], ['0=0', W], ['y=2x−3.01', W], ['x(y-2x+3)=0', W]]);
run(E('y=-\\frac{1}{2}x+4'), [['y=-\\frac{1}{2}x+4', R], ['y=-x/2+4', R], ['y = -0.5x + 4', R], ['x+2y=8', R], ['2y=8-x', R], ['y=4-\\frac{x}{2}', R], ['x+2y-8=0', R], ['y=\\frac{8-x}{2}', R],
  ['y=-2x+4', W], ['y=0.5x+4', W], ['x+2y=4', W], ['y=-\\frac{1}{2}x-4', W]]);
run(E('y=5'), [['y=5', R], ['y-5=0', R], ['5=y', R], ['2y=10', R], ['x=5', W], ['y=-5', W], ['y=5x', W]]);
run(E('x=-3'), [['x=-3', R], ['x+3=0', R], ['-3=x', R], ['2x=-6', R], ['y=-3', W], ['x=3', W]]);
run(E('y=x'), [['y=x', R], ['x=y', R], ['y-x=0', R], ['x-y=0', R], ['y=-x', W], ['y=x+0.1', W]]);
// ---- form "y=mx+c" (the stem asks it): right line in another form = "form" (try not used)
run(E('y=2x-3', { form: 'y=mx+c' }), [['y=2x-3', R], ['y=-3+2x', R], ['y = 2x - 3', R], ['2x-y=3', FM], ['y-2x+3=0', FM], ['2y=4x-6', FM], ['y=\\frac{4x-6}{2}', FM], ['y=2(x-1.5)', FM], ['2x-3=y', FM],
  ['y+3=2x', FM], ['y=2x+3', W], ['2x+y=3', W], ['y=3x-3', W]]);
run(E('y=-\\frac{1}{2}x+4', { form: 'y=mx+c' }), [['y=-\\frac{1}{2}x+4', R], ['y=-0.5x+4', R], ['y=4-0.5x', R], ['y=-\\frac{x}{2}+4', R], ['x+2y=8', FM], ['y=\\frac{8-x}{2}', FM], ['y=0.5x+4', W]]);
run(E('y=\\frac{3}{4}x', { form: 'y=mx+c' }), [['y=\\frac{3}{4}x', R], ['y=0.75x', R], ['y=\\frac{3x}{4}', R], ['4y=3x', FM], ['3x-4y=0', FM], ['y=\\frac{4}{3}x', W]]);
// ---- curves
run(E('y=x^2-4x+3'), [['y=x^2-4x+3', R], ['y=(x-1)(x-3)', R], ['y=(x-2)^2-1', R], ['x^2-4x+3-y=0', R], ['y-x^2+4x=3', R], ['2y=2x^2-8x+6', R], ['y=x²−4x+3', R],
  ['y=x^2+4x+3', W], ['y=(x+1)(x+3)', W], ['y=(x-2)^2+1', W], ['x=y^2-4y+3', W]]);
run(E('x^2+y^2=25'), [['x^2+y^2=25', R], ['y^2+x^2=25', R], ['x^2+y^2-25=0', R], ['2x^2+2y^2=50', R], ['x^2+y^2=5', W], ['x^2-y^2=25', W], ['(x-1)^2+y^2=25', W]]);
run(E('y=\\frac{6}{x}'), [['y=\\frac{6}{x}', R], ['y=6/x', R], ['y=6x^{-1}', R], ['y=\\frac{x}{6}', W], ['y=6x', W]]);
run(E('y=2^{x}'), [['y=2^x', R], ['y=2^{x}', R], ['2^x=y', R], ['y=x^2', W]]);
run(E('y=3x+c', { vars: ['x', 'y', 'c'] }), [['y=3x+c', R], ['y-3x=c', R], ['y=3x-c', W]]);
// ---- coordinate: one point
const C = (points, extra) => q(Object.assign({ type: 'coordinate', points }, extra || {}), { key: '' });
run(C([['3', '-2']]), [['(3, -2)', R], ['(3,-2)', R], ['( 3 , −2 )', R], ['3, -2', R], ['3,-2', R], ['\\left(3,-2\\right)', R], ['(3.0, -2)', R], ['(3, -2.0)', R], ['(+3, -2)', R],
  ['(-2, 3)', W], ['(3, 2)', W], ['(-3, -2)', W], ['3', W], ['(3)', W], ['(3, -2, 0)', W], ['(3, -2), (1, 4)', W], ['(3; -2)', W], ['', W], ['(3, -2', W], ['3 -2', W], ['x=3, y=-2', W]]);
run(C([['\\frac{1}{2}', '4']]), [['(\\frac{1}{2}, 4)', R], ['(1/2, 4)', R], ['(0.5, 4)', R], ['(0.5,4)', R], ['(\\frac{2}{4}, 4)', FM]   /* #299 4(f): right value, not simplified */, ['(2, 4)', W], ['(0.4, 4)', W]]);
run(C([['1.5', '-0.25']]), [['(1.5, -0.25)', R], ['(\\frac{3}{2}, -\\frac{1}{4})', R], ['(3/2, -1/4)', R], ['(1.5, 0.25)', W]]);
run(C([['2\\sqrt{3}', '0']]), [['(2\\sqrt{3}, 0)', R], ['(√12, 0)', R], ['(2√3, 0)', R], ['(3.46, 0)', W]]);
// ---- coordinate: rounding from the item
run(C([['2.65', '1.41']], { round: '3sf' }), [['(2.65, 1.41)', R], ['(2.646, 1.414)', R], ['(2.6458, 1.4142)', R], ['(2.6, 1.4)', W], ['(2.64, 1.41)', W], ['(2.65, 1.42)', W]]);
run(C([['-1.3', '0.7']], { round: '1dp' }), [['(-1.3, 0.7)', R], ['(-1.27, 0.68)', R], ['(-1.3, 0.70)', R], ['(-1.2, 0.7)', W]]);
// ---- coordinate: several points (any order unless ordered)
run(C([['3', '-2'], ['1', '4']]), [['(3, -2), (1, 4)', R], ['(1, 4), (3, -2)', R], ['(3,-2),(1,4)', R], ['(3, -2) and (1, 4)', R], ['(3, -2); (1, 4)', R], ['(1,4) , (3,-2)', R],
  ['(3, -2)', W], ['(3, -2), (1, 4), (0, 0)', W], ['(3, -2), (4, 1)', W], ['3, -2, 1, 4', W], ['(3, -2) (1, 4)', R], ['(3, -2), (3, -2)', W]]);
run(C([['3', '-2'], ['1', '4']], { ordered: true }), [['(3, -2), (1, 4)', R], ['(1, 4), (3, -2)', W]]);
run(C([['-1', '0'], ['5', '0']]), [['(-1, 0), (5, 0)', R], ['(5,0),(-1,0)', R], ['(-1, 0)', W], ['-1, 5', W]]);
// ---- the key written as text (no "points")
run(q({ type: 'coordinate' }, { key: '(2, 7)' }), [['(2, 7)', R], ['2,7', R], ['(7, 2)', W]]);
run(q({ type: 'coordinate' }, { key: '(0, -3), (6, 0)' }), [['(6, 0), (0, -3)', R], ['(0, -3)', W]]);
// ---- what the student sees as the answer
const at = srv.answerText_(E('y=2x-3')), ac = srv.answerText_(C([['3', '-2'], ['1', '4']]));
const t1 = at.html === '\\(y=2x-3\\)' && ac.html === '\\((3, -2), (1, 4)\\)';
if (t1) P++; else { F++; fails.push('answerText_: ' + at.html + ' · ' + ac.html); }
fails.forEach(f => console.log('  ✗ FAIL: ' + f));
console.log('\nt98 grading: ' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
