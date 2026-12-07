// #111 (BRAIN §5 #127) grading checks for 0580 X3 — made-up items only; the server AND the page's copy agree:
//  (a) a list of equations (two lines): each by equivalence, any order unless "ordered"; a line not in y = mx + c → form
//  (b) pi_expr with a constant term ("25 + 12.5π"); a decimal when the stem says "in terms of π" → "Give your answer in terms of π."
//  (c) \tfrac inside equation keys · (d) an exact key with π and a surd, form "fraction" (a√b/3 π)
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = require('./paths').APP;
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0; const fails = [];
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const st = r => r.ok ? 'right' : r.pi ? 'pi' : r.form ? 'form' : 'wrong';
const Q = (answer, stem, key) => ({ qid: 'T', type: 'num', stem_html: '<p>' + (stem || 'Made up.') + '</p>', key: key !== undefined ? key : '', answer });
function run(item, list) {
  const spec = srv.answerSpec_(item);
  list.forEach(([ans, want]) => {
    const a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
    if (a === want && b === want && srv.msbGrade_(spec, ans) === (want === 'right')) P++;
    else { F++; fails.push((spec.y) + ' key ' + spec.k[0] + ' · ' + JSON.stringify(ans) + ' → server ' + a + ', page ' + b + ', want ' + want); }
  });
  return spec;
}
const R = 'right', FM = 'form', W = 'wrong', PI = 'pi';
console.log('(a) a list of equations');
const L2 = Q({ type: 'list', ordered: false, items: [{ type: 'equation', latex: 'y=10x-40', form: 'y=mx+c' }, { type: 'equation', latex: 'y=10x+\\tfrac{292}{27}', form: 'y=mx+c' }] }, 'Made up: find the equations of the two tangents.');
const s2 = run(L2, [['y=10x-40, y=10x+\\frac{292}{27}', R], ['y = 10x + 292/27, y = 10x − 40', R], ['y=10x-40; y=10x+\\frac{292}{27}', R], ['y=10x-40 and y=10x+292/27', R],
  ['y=10x-40, 27y=270x+292', FM], ['10x-y=40, y=10x+\\frac{292}{27}', FM], ['y=10x-40', W], ['y=10x-40, y=10x+10', W], ['y=10x-40, y=10x-40', W], ['y=10x-40, y=10x+\\frac{292}{27}, y=1', W], ['', W]]);
check(s2.y === 'eqlist' && s2.eqs.length === 2 && !s2.o, 'spec: eqlist, 2 equations, any order');
const L3 = Q({ type: 'list', items: [{ type: 'equation', latex: 'x=0' }, { type: 'equation', latex: 'y=-1' }] });
run(L3, [['x=0, y=-1', R], ['y=-1, x=0', R], ['y+1=0, x=0', R], ['x=0, y=1', W], ['x=0', W]]);
const L4 = Q({ type: 'list', ordered: true, items: [{ type: 'equation', latex: 'y=2x+1' }, { type: 'equation', latex: 'y=3' }] });
run(L4, [['y=2x+1, y=3', R], ['y=3, y=2x+1', W]]);
check(srv.formMsg_(L2) === 'Right line — now write it as y = mx + c.' && srv.formMsg_(L3) === srv.FORM_MSG_, 'message: a list of y = mx + c lines → "Right line — now write it as y = mx + c."');
const lib = {}; vm.createContext(lib); vm.runInContext(fs.readFileSync(path.join(SRC, 'Library.gs'), 'utf8'), lib);
check(lib.atypeOf_(L2) === 'eqlist' && lib.atypeOf_(Q({ type: 'list' })) === 'list', 'answer box: eqlist (keys = x y , …)');

console.log('(b) π with a constant term; a decimal for "in terms of π"');
const P1 = Q({ type: 'pi_expr', unit: 'cm²' }, 'Made up: find the area. Give your answer in the form \\(a + k\\pi\\).', '25+12.5π');
const sp1 = run(P1, [['25+12.5π', R], ['12.5π+25', R], ['25 + 12.5\\pi', R], ['25+\\frac{25}{2}\\pi', R], ['25+\\frac{25\\pi}{2}', R], ['(50+25π)/2', R], ['25+12.5pi cm²', R],
  ['64.3', PI], ['64.27', PI], ['64.270', PI], ['64', W], ['64.5', W], ['37.5π', W], ['25+12.5', W]]);
check(sp1.pt === 1, 'spec: pt (the stem asks for π)');
const P2 = Q({ type: 'pi_expr', unit: 'cm' }, 'Made up: calculate the arc length. Give your answer as a multiple of \\(\\pi\\).', '12π');
run(P2, [['12π', R], ['12\\pi', R], ['37.7', PI], ['37.70', PI], ['38', W]]);
const P3 = Q({ type: 'pi_expr', unit: 'cm³' }, 'Made up: calculate, in terms of \\(\\pi\\), the volume.', '70.2π');
run(P3, [['70.2π', R], ['220.5', PI], ['221', PI], ['220', W]]);
const P4 = Q({ type: 'pi_expr' }, 'Made up: find the volume.', '12π');
const sp4 = run(P4, [['12π', R], ['37.7', W]]);
check(!sp4.pt, 'no "in terms of π" in the stem → a decimal is just wrong (no message)');
check(srv.formMsg_(P1, { pi: true }) === 'Give your answer in terms of π.' && srv.formMsg_(P1, { form: true }) === srv.FORM_MSG_, 'formMsg_: decimal → "Give your answer in terms of π."');
const cl = fs.readFileSync(path.join(SRC, 'Client.html'), 'utf8'), fn = /function formMsgOf\(spec, gx\) \{[\s\S]*?\n\}/.exec(cl)[0];
const pg = {}; vm.createContext(pg); vm.runInContext('var FORM_MSG = "Right value — now write it in simplest form.";' + fn, pg);
check(pg.formMsgOf(sp1, cli.msbGradeX_(sp1, '64.3')) === 'Give your answer in terms of π.' && pg.formMsgOf(s2, { form: true }) === 'Right line — now write it as y = mx + c.', 'the page says the same (formMsgOf)');

console.log('(c) \\tfrac in an equation key · (d) an exact π + surd key');
run(Q({ type: 'equation', latex: 'y=\\tfrac{1}{2}x+3', vars: ['x', 'y'] }), [['y=\\frac{1}{2}x+3', R], ['y=0.5x+3', R], ['2y=x+6', R], ['y=x/2+3', R], ['y=2x+3', W]]);
const E1 = Q({ type: 'exact', latex: '\\frac{256\\sqrt{5}}{3}\\pi', form: 'fraction', shape: 'expression', value: 599.4508570488086, round: 'exact' }, 'Made up: give your answer in the form \\(\\frac{a\\sqrt{b}}{3}\\pi\\).');
run(E1, [['\\frac{256\\sqrt{5}}{3}\\pi', R], ['\\frac{256\\sqrt{5}\\pi}{3}', R], ['599.45', PI], ['\\frac{256\\sqrt{3}}{3}\\pi', W]]);
const E2 = Q({ type: 'exact', latex: '\\frac{40}{3}\\pi', form: 'expression', value: 41.8879 }, 'Made up: find the volume in terms of \\(\\pi\\).');
run(E2, [['\\frac{40}{3}\\pi', R], ['41.9', PI], ['41.89', PI], ['42', W]]);
fails.slice(0, 25).forEach(f => console.log('  ✗ ' + f));
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
