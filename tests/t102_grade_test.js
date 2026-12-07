// #102 (BRAIN §5 #127) grading additions — made-up items only. Every case: the server's grading AND the page's copy
// (gradeClientJs_) give the same: right · form (right value, not the asked form: the try is not used) · wrong.
//  (a) coordinate "display": "column" (a column vector, graded as an ordered pair) · (b) exact shape "single_fraction"
//  (c) class intervals "1.5 < h ≤ 1.6" (interval with the stem's letter, #73) · (3f-4) "Right line — now write it as y = mx + c."
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = require('./paths').APP;
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0; const fails = [];
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const st = r => r.ok ? 'right' : r.form ? 'form' : 'wrong';
function q(answer, key) { return { qid: 'T', type: 'num', stem_html: '<p>made up</p>', key: key !== undefined ? key : answer.latex || '', answer }; }
function run(item, list) {
  const spec = srv.answerSpec_(item); let n = 0;
  list.forEach(([ans, want]) => {
    const a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
    if (a === want && b === want && srv.msbGrade_(spec, ans) === (want === 'right')) { P++; n++; }
    else { F++; fails.push((item.answer.shape || item.answer.type) + ' key ' + spec.k[0] + ' · ' + JSON.stringify(ans) + ' → server ' + a + ', page ' + b + ', want ' + want); }
  });
  return n;
}
const R = 'right', FM = 'form', W = 'wrong';

console.log('(a) column vector: coordinate + "display": "column"');
const cv = q({ type: 'coordinate', points: [['3', '-3']], display: 'column' }, '(3, -3)'), cs = srv.answerSpec_(cv);
check(cs.y === 'coord' && cs.d === 'column' && cs.o === 1 && cs.k[0] === '(3, -3)', 'spec: coord, d = column, ordered, key "(3, -3)"');
run(cv, [['(3, -3)', R], ['(3,-3)', R], ['3, -3', R], ['(3, −3)', R], ['(-3, 3)', W], ['(3, 3)', W], ['(3)', W], ['(3, -3), (1, 1)', W], ['', W]]);
const cv2 = q({ type: 'coordinate', points: [['1/2', '-4']], display: 'column' }, '(1/2, -4)');
run(cv2, [['(0.5, -4)', R], ['(1/2, -4)', R], ['(\\frac{1}{2}, -4)', R], ['(-4, 0.5)', W]]);
const at = srv.answerText_(cv);
check(at.tex === '\\begin{pmatrix}3\\\\-3\\end{pmatrix}', 'the correct answer is shown as a column: ' + at.tex);
const lib = {}; vm.createContext(lib); vm.runInContext(fs.readFileSync(path.join(SRC, 'Library.gs'), 'utf8'), lib);
check(lib.atypeOf_(cv) === 'colvec' && lib.atypeOf_(q({ type: 'coordinate', points: [['4', '5']] })) === 'coordinate', 'answer box: "colvec" (two boxes stacked); a plain coordinate keeps one box');

console.log('(b) algebraic fractions: shape "single_fraction"');
const SF = (latex) => q({ type: 'exact', latex, form: 'expression', shape: 'single_fraction', vars: ['x'] });
run(SF('\\frac{5x-1}{(x-1)(x+1)}'), [['\\frac{5x-1}{(x-1)(x+1)}', R], ['(5x-1)/((x-1)(x+1))', R], ['\\frac{5x-1}{x^2-1}', R], ['(5x-1)/(x^2-1)', R], ['\\frac{1-5x}{1-x^2}', R],
  ['-\\frac{1-5x}{x^2-1}', R], ['\\frac{-5x+1}{(1-x)(x+1)}', R],
  ['\\frac{2}{x-1}+\\frac{3}{x+1}', FM], ['\\frac{10x-2}{2(x^2-1)}', FM], ['\\frac{(5x-1)(x+2)}{(x^2-1)(x+2)}', FM], ['\\frac{5x^2+4x-1}{(x-1)(x+1)^2}', FM], ['\\frac{5x-1}{x^2-1}\\cdot 1', FM],
  ['\\frac{5x+1}{x^2-1}', W], ['\\frac{5x-1}{x^2+1}', W], ['5x-1', W], ['', W]]);
run(SF('\\frac{x+3}{x-2}'), [['\\frac{x+3}{x-2}', R], ['(x+3)/(x-2)', R], ['\\frac{-x-3}{2-x}', R], ['\\frac{x^2+5x+6}{x^2-4}·1', FM], ['\\frac{x^2+5x+6}{x^2-4}', FM],
  ['\\frac{(x+3)(x+2)}{(x-2)(x+2)}', FM], ['\\frac{x^2+5x+6}{(x-2)(x+2)}', FM], ['\\frac{2x+6}{2x-4}', FM], ['1+\\frac{5}{x-2}', FM], ['\\frac{x+3}{x-2}+0', FM]]);
run(SF('\\frac{2x}{3}'), [['\\frac{2x}{3}', R], ['2x/3', R], ['\\frac{4x}{6}', FM], ['\\frac{2}{3}x', FM], ['\\frac{x}{1.5}', FM]]);
run(SF('\\frac{3}{x(x+2)}'), [['\\frac{3}{x(x+2)}', R], ['\\frac{3}{x^2+2x}', R], ['\\frac{3x}{x^2(x+2)}', FM], ['\\frac{1}{x}-\\frac{1}{x+2}', W], ['\\frac{1.5}{x}-\\frac{1.5}{x+2}', FM]]);
run(SF('x+1'), [['x+1', R], ['\\frac{x^2-1}{x-1}', FM], ['\\frac{2x+2}{2}', FM]]);

console.log('(c) class intervals: interval items with the stem\'s letter (#73)');
const IV = q({ type: 'interval', latex: '1.5<h\\le 1.6', set: [[1.5, 1.6, 'open', 'closed']], vars: ['h'] });
run(IV, [['1.5 < h ≤ 1.6', R], ['1.5<h\\le 1.6', R], ['1.5 < h <= 1.6', R], ['(1.5, 1.6]', R], ['h > 1.5 and h ≤ 1.6', R], ['1.6 ≥ h > 1.5', R],
  ['1.5 ≤ h < 1.6', W], ['1.5 < h < 1.6', W], ['1.6 < h ≤ 1.7', W], ['1.5 < x ≤ 1.6', W], ['1.55', W], ['', W]]);

console.log('(3f-4) the message for "form": "y=mx+c"');
const LN = q({ type: 'equation', latex: 'y=2x-1', vars: ['x', 'y'], form: 'y=mx+c' }), LN0 = q({ type: 'equation', latex: 'y=2x-1', vars: ['x', 'y'] });
run(LN, [['y=2x-1', R], ['2x-y=1', FM], ['y=2x+1', W]]);
check(srv.formMsg_(LN) === 'Right line — now write it as y = mx + c.' && srv.formMsg_(LN0) === srv.FORM_MSG_ && srv.formMsg_(SF('x+1')) === 'Right value — now write it in simplest form.', 'formMsg_: y = mx + c items → "Right line — now write it as y = mx + c."; other forms keep the general message');
const cl = fs.readFileSync(path.join(SRC, 'Client.html'), 'utf8'), fn = /function formMsgOf\(spec, gx\) \{[\s\S]*?\n\}/.exec(cl)[0];   // #111 two lines now
const pg = {}; vm.createContext(pg); vm.runInContext('var FORM_MSG = "Right value — now write it in simplest form.";' + fn, pg);
check(pg.formMsgOf(srv.answerSpec_(LN)) === srv.formMsg_(LN) && pg.formMsgOf(srv.answerSpec_(SF('x+1'))) === srv.FORM_MSG_, 'the page says the same (formMsgOf)');

fails.slice(0, 25).forEach(f => console.log('  ✗ ' + f));
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
