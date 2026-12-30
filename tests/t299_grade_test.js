// #299 answer shapes: ordered lists "(5, 1)", positive exponents only, standard / point-slope line forms, a surd in simplest form
// (rational denominator), one combined inequality, simplified values in points / lists / π answers / interval bounds, a ratio kept
// as a list ("1:2"), MathQuill's "\%" and "\$". Made-up items only. Every case on the server spec and on the page's copy of the grader.
const vm = require('vm'), fs = require('fs'), path = require('path');
const c = vm.createContext({ console }); vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/Grade.gs'), 'utf8'), c);
const pg = vm.createContext({}); vm.runInContext(vm.runInContext('gradeClientJs_()', c), pg);
let P = 0, F = 0;
const T = (q, a, want) => { const sp = JSON.parse(JSON.stringify(c.answerSpec_(Object.assign({ type: 'num', answer: {} }, q)))), s = x => x.simp ? 'simp ' + x.simp : x.form ? 'form ' + (x.fm || '') : x.ok ? 'right' : 'wrong';
  const r = s(c.msbGradeX_(sp, a)), r2 = s(pg.msbGradeX_(sp, a)); if (r === want && r2 === want) P++; else { F++; console.log('  ✗ FAIL', JSON.stringify(q.answer || q.key).slice(0, 70), JSON.stringify(a), 'want', want, 'got', r, r2); } };
const ok = (n, x) => { if (x) P++; else { F++; console.log('  ✗ FAIL', n); } };

// (a) ordered lists: the textbook's brackets
const L = { key: '5, 1', stem_html: 'Solve the system.', answer: { type: 'list', ordered: true, items: [{ latex: '5' }, { latex: '1' }] } };
['5, 1', '(5, 1)', '\\left(5,1\\right)', '( 5 , 1 )'].forEach(a => T(L, a, 'right')); ['(1, 5)', '1, 5', '(5, 1', '(5, 1, 2)'].forEach(a => T(L, a, 'wrong'));
const LX = { key: '2, -3', stem_html: 'Solve.', answer: { type: 'list', item_type: 'exact', ordered: true, items: [{ latex: '2' }, { latex: '-3' }] } };
T(LX, '(2, -3)', 'right'); T(LX, '(-3, 2)', 'wrong');                          // (f) the order holds when the items carry a form
T({ key: '2, -3', stem_html: 'Solve.', answer: { type: 'list', item_type: 'exact', items: [{ latex: '2' }, { latex: '-3' }] } }, '-3, 2', 'right');   // unordered stays unordered
T({ key: '-1', stem_html: 'Find the zeros.', answer: { type: 'list', items: [{ latex: '-1' }] } }, '(-1)', 'right');

// (b) positive exponents only
const PE = { type: 'exact', key: '\\frac{p}{q}', stem_html: 'Simplify. Write with positive exponents.', answer: { type: 'exact', form: 'expression', shape: 'positive_exponents', latex: '\\frac{p}{q}', vars: ['p', 'q'] } };
T(PE, 'p/q', 'right'); T(PE, '\\frac{p}{q}', 'right'); T(PE, 'pq^{-1}', 'form positive_exponents'); T(PE, 'p q⁻¹', 'form positive_exponents'); T(PE, '\\frac{p^2}{pq}', 'form positive_exponents'); T(PE, 'q/p', 'wrong');
T({ type: 'exact', key: '\\frac{3}{x^{2}}', stem_html: 'Simplify.', answer: { type: 'exact', form: 'expression', shape: 'positive_exponents', latex: '\\frac{3}{x^{2}}', vars: ['x'] } }, '3x^{-2}', 'form positive_exponents');

// (c) line forms
const SF = { key: '2x+3y=6', stem_html: 'Write in standard form.', answer: { type: 'equation', latex: '2x+3y=6', vars: ['x', 'y'], form: 'Ax+By=C' } };
['2x+3y=6', '3y+2x=6', '2x + 3y = 6'].forEach(a => T(SF, a, 'right'));
['y=-\\frac{2}{3}x+2', '4x+6y=12', '-2x-3y=-6', '2x+3y-6=0', '2(x+1)+3y=8', '2x=6-3y'].forEach(a => T(SF, a, 'form line_standard'));
T(SF, '2x+3y=7', 'wrong');
T({ key: 'x-2y=-4', stem_html: 'x', answer: { type: 'equation', latex: 'x-2y=-4', vars: ['x', 'y'], form: 'standard' } }, 'x-2y=-4', 'right');
T({ key: 'x=3', stem_html: 'x', answer: { type: 'equation', latex: 'x=3', vars: ['x', 'y'], form: 'Ax+By=C' } }, 'x=3', 'right');
const PS = { key: 'y-3=2(x-1)', stem_html: 'Write in point-slope form.', answer: { type: 'equation', latex: 'y-3=2(x-1)', vars: ['x', 'y'], form: 'y-y1=m(x-x1)' } };
['y-3=2(x-1)', 'y-5=2(x-2)', 'y+1=2(x+1)', 'y-3=2\\left(x-1\\right)'].forEach(a => T(PS, a, 'right'));
['y=2x+1', 'y-3=2x-2', '2x-y=-1', 'y-3=(2x-2)'].forEach(a => T(PS, a, 'form line_point_slope'));
T(PS, 'y-3=3(x-1)', 'wrong');
T({ key: 'y-4=-\\frac{1}{2}(x+6)', stem_html: 'x', answer: { type: 'equation', latex: 'y-4=-\\frac{1}{2}(x+6)', vars: ['x', 'y'], form: 'point_slope' } }, 'y-4=-\\frac{1}{2}(x+6)', 'right');
T({ key: 'y=2x+1', stem_html: 'x', answer: { type: 'equation', latex: 'y=2x+1', vars: ['x', 'y'], form: 'y=mx+c' } }, 'y-3=2(x-1)', 'form ');   // y = mx + c as before (its own words on the page)

// (d) a surd asked in simplest form: rational denominator (unless the book's key keeps the root under the bar)
const SD = { type: 'exact', key: '\\frac{\\sqrt{2}}{2}', stem_html: 'Simplify fully.', answer: { type: 'exact', form: 'surd', latex: '\\frac{\\sqrt{2}}{2}' } };
T(SD, '\\frac{\\sqrt{2}}{2}', 'right'); T(SD, '\\frac{1}{\\sqrt{2}}', 'form '); T(SD, '\\frac{2}{2\\sqrt{2}}', 'form ');
T(Object.assign({}, SD, { stem_html: 'Find the exact value.' }), '\\frac{1}{\\sqrt{2}}', 'right');   // not asked: by value (BRAIN #269)
T({ type: 'exact', key: '\\frac{1}{\\sqrt{10}}', stem_html: 'Simplify.', answer: { type: 'exact', form: 'surd_simplified', latex: '\\frac{1}{\\sqrt{10}}' } }, '\\frac{1}{\\sqrt{10}}', 'right');

// (e) one combined inequality
const IV = (latex, set, x) => Object.assign({ key: latex, stem_html: 'Solve.', answer: { type: 'interval', latex: latex, set: set, vars: ['z', 'v', 'x'], form: 'single_inequality' } }, x || {});
const IVP = (latex, set) => ({ key: latex, stem_html: 'Solve.', answer: { type: 'interval', latex: latex, set: set, vars: ['z', 'v', 'x'] } });   // no form: as before #299
T(IVP('z<4', [['-inf', 4, 'open', 'open']]), 'z<4 or z\\le1', 'right'); T(IVP('1<x<5', [[1, 5, 'open', 'open']]), 'x>1 and x<5', 'right');   // only the items that ask for one inequality are checked
T(IV('z<4', [['-inf', 4, 'open', 'open']]), 'z<4', 'right'); T(IV('z<4', [['-inf', 4, 'open', 'open']]), 'z<4 or z\\le1', 'form one_inequality');
T(IV('z<4', [['-inf', 4, 'open', 'open']]), 'z<4\\text{ or }z\\le1', 'form one_inequality'); T(IV('z<4', [['-inf', 4, 'open', 'open']]), '(-∞, 4) ∪ (-∞, 1]', 'form one_inequality');
T(IV('v\\ge1', [[1, 'inf', 'closed', 'open']]), 'v\\ge-2 and v\\ge1', 'form one_inequality'); T(IV('v\\ge1', [[1, 'inf', 'closed', 'open']]), 'v\\ge1', 'right');
const D = IV('1<x<5', [[1, 5, 'open', 'open']]);
T(D, '1<x<5', 'right'); T(D, 'x>1 and x<5', 'form one_inequality'); T(D, 'x>1 and x<5 and x<7', 'form one_inequality');
T(IV('1<x<5', [[1, 5, 'open', 'open']], { answer: { type: 'interval', latex: '1<x<5', set: [[1, 5, 'open', 'open']], vars: ['x'], form: 'single_inequality' } }), 'x>1 and x<5', 'form one_inequality');
T(IV('x<-2 \\text{ or } x>3', [['-inf', -2, 'open', 'open'], [3, 'inf', 'open', 'open']]), 'x<-2 or x>3', 'right');
T(IV('x>1, x\\ne3', [[1, 3, 'open', 'open'], [3, 'inf', 'open', 'open']]), 'x>1 and x\\ne3', 'right');
// (h) interval bounds simplified
T(IV('x<3', [['-inf', 3, 'open', 'open']]), 'x<\\frac{6}{2}', 'form '); T(IV('x<3', [['-inf', 3, 'open', 'open']]), 'x<11-8', 'form ');
T(IV('x\\ge\\frac{3}{2}', [[1.5, 'inf', 'closed', 'open']]), 'x\\ge1.5', 'right'); T(IV('x\\ge\\frac{3}{2}', [[1.5, 'inf', 'closed', 'open']]), 'x\\ge\\frac{3}{2}', 'right');
T(IV('x\\ge\\frac{3}{2}', [[1.5, 'inf', 'closed', 'open']]), 'x\\ge\\frac{6}{4}', 'form ');

// (f) simplified values: points, column vectors, number / π lists, π answers, single fraction
const C = { key: '(-3, 38)', stem_html: 'Find the point.', answer: { type: 'coordinate', points: [['-3', '38']] } };
T(C, '(-3, 38)', 'right'); T(C, '(-3, 11+27)', 'form '); T(C, '(-6/2, 38)', 'form '); T(C, '(-3, 39)', 'wrong');
const C2 = { key: '(3/2, -20)', stem_html: 'Find the point.', answer: { type: 'coordinate', points: [['3/2', '-20']] } };
T(C2, '(\\frac{3}{2}, -20)', 'right'); T(C2, '(1.5, -20)', 'right'); T(C2, '(\\frac{6}{4}, -20)', 'form '); T(C2, '(1\\frac{1}{2}, -20)', 'right');
const CV = { key: '(8, 14)', stem_html: 'Find 2a − b.', answer: { type: 'coordinate', display: 'column', points: [['8', '14']] } };
T(CV, '(8, 14)', 'right'); T(CV, '(2*6-4, 2*3+8)', 'form ');
T({ key: '(1, 2)', stem_html: 'x', answer: { type: 'coordinate', points: [['1', '2']] } }, '(\\sqrt{1}, 2)', 'form ');
T({ key: '(2\\sqrt{3}, 1)', stem_html: 'x', answer: { type: 'coordinate', points: [['2\\sqrt{3}', '1']] } }, '(\\sqrt{12}, 1)', 'right');   // #269 surds by value …
T({ key: '(2\\sqrt{3}, 1)', stem_html: 'Give the point in simplest form.', answer: { type: 'coordinate', points: [['2\\sqrt{3}', '1']] } }, '(\\sqrt{12}, 1)', 'form ');   // … unless the stem asks for simplest form
T({ key: '2\\sqrt{3}, 1', stem_html: 'x', answer: { type: 'list', items: ['2\\sqrt{3}', '1'] } }, '\\sqrt{12}, 1', 'right');
T({ key: '(2+\\sqrt{3}, 1)', stem_html: 'x', answer: { type: 'coordinate', points: [['2+\\sqrt{3}', '1']] } }, '(\\sqrt{3}+2, 1)', 'right');
const NL = { key: '81915', stem_html: 'Find the sum.', answer: { type: 'list', items: [{ latex: '81915' }] } };
T({ key: '81915, 3', stem_html: 'x', answer: { type: 'list', items: [{ latex: '81915' }, { latex: '3' }] } }, '5(2^{14}-1), 3', 'form ');
T({ key: '81915, 3', stem_html: 'x', answer: { type: 'list', items: [{ latex: '81915' }, { latex: '3' }] } }, '81915, 3', 'right');
T({ key: '\\frac{8\\pi}{3}, 2', stem_html: 'Find the periods.', answer: { type: 'list', items: [{ latex: '\\frac{8\\pi}{3}' }, { latex: '2' }] } }, '\\frac{2\\pi}{3/4}, 2', 'form ');
const PL = { key: 'π/6, 5π/6', stem_html: 'Solve for 0 ≤ θ < 2π.', answer: { type: 'pi_list' } };
T(PL, 'π/6, 5π/6', 'right'); T(PL, '\\frac{\\pi}{6}, \\frac{5\\pi}{6}', 'right'); T(PL, '2π/12, 5π/6', 'form '); T(PL, '(1/6)π, 5π/6', 'right'); T(PL, 'π/6, π', 'wrong');
const PX = { key: '4π/3', stem_html: 'Find the area in terms of π.', answer: { type: 'pi_expr' } };
T(PX, '4π/3', 'right'); T(PX, '\\frac{4\\pi}{3}', 'right'); T(PX, '\\frac{8\\pi}{6}', 'form ');
const SF2 = { type: 'exact', key: '\\frac{31}{12v}', stem_html: 'Simplify.', answer: { type: 'exact', form: 'expression', shape: 'single_fraction', latex: '\\frac{31}{12v}', vars: ['v'] } };
T(SF2, '\\frac{31}{12v}', 'right'); T(SF2, '\\frac{10+21}{12v}', 'form '); T(SF2, '\\frac{10v+21v}{12v^{2}}', 'form ');
T({ type: 'exact', key: '\\frac{-8d+20}{(d-4)(d+4)(d-2)}', stem_html: 'x', answer: { type: 'exact', form: 'expression', shape: 'single_fraction', latex: '\\frac{-8d+20}{(d-4)(d+4)(d-2)}', vars: ['d'], value_at: { d: 7 } } }, '\\frac{20-8d}{(d-4)(d+4)(d-2)}', 'right');
// the predicate itself
[['3', 1], ['-0.25', 1], ['1/2', 1], ['3 1/4', 1], ['\\frac{\\sqrt{2}}{2}', 1], ['24+10\\pi', 1], ['\\frac{6+\\sqrt{5}}{4}', 1], ['\\ln 5', 1], ['∞', 1],
 ['11+27', 0], ['6/4', 0], ['\\frac{2\\pi}{12}', 0], ['\\frac{1}{\\sqrt{2}}', 0], ['\\frac{\\sqrt{12}}{4}', 0], ['2^{10}', 0], ['5(2^{14}-1)', 0], ['\\frac{6+2\\sqrt{5}}{4}', 0], ['3/1', 0], ['2×3', 0]]
  .forEach(([x, w]) => ok('simple ' + x, !!c.msbSimpleVal_(x) === !!w && !!pg.msbSimpleVal_(x) === !!w));

// (g) a ratio kept as a list
const RL = { key: '1, 2', stem_html: 'Find the ratio AN : NB.', answer: { type: 'list', items: [{ latex: '1' }, { latex: '2' }] } };
['1:2', '1 : 2', '1, 2', '1\\colon 2'].forEach(a => T(RL, a, 'right')); ['2:1', '1:3', '1:2:3'].forEach(a => T(RL, a, 'wrong'));
T({ key: '1, 2', stem_html: 'Find the two numbers.', answer: { type: 'list', items: [{ latex: '1' }, { latex: '2' }] } }, '1:2', 'wrong');   // not a ratio question

// (h) MathQuill's \% and \$
T({ key: '50', stem_html: 'Find the percentage.' }, '50\\%', 'right'); T({ key: '50', stem_html: 'x %' }, '50%', 'right'); T({ key: '12', stem_html: 'Find the cost in $.' }, '\\$12', 'right');   // #306 (2e) the item's own unit (in the stem)
T({ key: '50', stem_html: 'x' }, '50%', 'form no_unit'); T({ key: '12', stem_html: 'Find the cost.' }, '\\$12', 'form no_unit');   // #306 (2i) a unit on an item with no unit: "type the number only"
T({ key: '12.5', stem_html: 'x ($)' }, '\\$12.50', 'right'); T({ key: '50', stem_html: 'x' }, '51\\%', 'wrong');

// the page knows every new form's words
['line_standard', 'line_point_slope', 'one_inequality', 'positive_exponents'].forEach(f => ok('words ' + f, c.msbFormText_(f) === pg.msbFormText_(f) && !/simplest form/.test(c.msbFormText_(f))));
console.log(`t299 grading: ${P} passed, ${F} failed (each case = server + page copy)`); process.exit(F ? 1 : 0);
