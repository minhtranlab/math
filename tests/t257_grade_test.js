// #257 answer forms the item declares (answer.form): single_power · surd_simplified · plain_number / integer · simplest_fraction ·
// standard_form · expanded / factorised — the key passes, the question typed back is "right value, not the form" (no try used),
// with the item's own words (page = server). Box labels (params.prefix before, params.unit after): a label typed again is dropped.
// Commas (§5 #257): "1,500" = 1500, "1,5" → "Use a point for decimals" (no try). s.f. (§5 #258): 8 for 8.00 → right + "3 s.f. = 8.00".
// (−2)^(n−1), "3 1/4", ¼ in lists, "- 3". Made-up items only. Every case runs on the server AND on the page's copy (gradeClientJs_).
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '..', 'src');
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0;
const st = g => g.ok ? 'right' + (g.sfn ? ' ' + g.sfn : '') : g.form ? 'form' + (g.fm ? ':' + g.fm : '') : 'wrong';
function t(q, ans, want) {
  const spec = srv.answerSpec_(q), a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
  if (a === want && b === want) P++; else { F++; console.log('  ✗', q.qid, JSON.stringify(ans), 'server', a, 'page', b, 'want', want); }
}
const ex = (qid, latex, form, extra) => Object.assign({ qid, type: 'exact', key: latex, stem_html: '<p>made-up</p>', answer: Object.assign({ type: 'exact', form, latex }, extra || {}) });
const num = (qid, key, extra, params) => ({ qid, type: 'num', key, stem_html: '<p>made-up</p>', answer: Object.assign({ type: 'num', round: 'exact' }, extra || {}), params });

// single_power
const p1 = ex('FX-P1', '2^{-4}', 'single_power');
[['2^{-4}', 'right'], ['2^-4', 'right'], ['2^(-4)', 'right'], ['\\frac{1}{16}', 'form:single_power'], ['\\frac{1}{2^{4}}', 'form:single_power'], ['4^{-2}', 'form:single_power'],
 ['2^{-8/2}', 'form:single_power'], ['2\\times2^{-5}', 'form:single_power'], ['2^{4}', 'wrong'], ['0.0625', 'form:single_power']].forEach(([a, w]) => t(p1, a, w));
const p2 = ex('FX-P2', 'a^{n+5}', 'single_power', { vars: ['a', 'n'] });
[['a^{n+5}', 'right'], ['a^{5+n}', 'right'], ['a^{n}\\times a^{5}', 'form:single_power'], ['a^n a^5', 'form:single_power'], ['a^{n+4}', 'wrong']].forEach(([a, w]) => t(p2, a, w));
const p3 = ex('FX-P3', '2^{\\frac{4}{3}}', 'single_power');
[['2^{\\frac{4}{3}}', 'right'], ['2^{4/3}', 'right'], ['\\sqrt[3]{16}', 'form:single_power'], ['16^{\\frac{1}{3}}', 'form:single_power'], ['2^{\\frac{8}{6}}', 'form:single_power']].forEach(([a, w]) => t(p3, a, w));
const p4 = ex('FX-P4', '3^{-\\frac{2}{3}}', 'single_power'); [['3^{-\\frac{2}{3}}', 'right'], ['\\frac{1}{\\sqrt[3]{9}}', 'form:single_power']].forEach(([a, w]) => t(p4, a, w));
const p5 = ex('FX-P5', '7^{1}', 'single_power'); [['7', 'right'], ['7^1', 'right'], ['\\frac{7^{3}}{7^{2}}', 'form:single_power']].forEach(([a, w]) => t(p5, a, w));
// surd_simplified
const s1 = ex('FX-S1', '39-12\\sqrt{3}', 'surd_simplified');
[['39-12\\sqrt{3}', 'right'], ['-12√3+39', 'right'], ['39-12√(3)', 'right'], ['(6-\\sqrt{3})^{2}', 'form:surd_simplified'], ['36-12√3+3', 'form:surd_simplified'],
 ['39-6√3-6√3', 'form:surd_simplified'], ['39+12√3', 'wrong'], ['10.215', 'wrong']].forEach(([a, w]) => t(s1, a, w));
const s2 = ex('FX-S2', '40\\sqrt{3}', 'surd_simplified');
[['40√3', 'right'], ['40\\times\\sqrt{3}', 'right'], ['(2\\sqrt{3})^{3}\\times\\frac{5}{3}', 'form:surd_simplified'], ['20×2√3', 'form:surd_simplified'], ['√4800', 'form:surd_simplified']].forEach(([a, w]) => t(s2, a, w));
const s3 = ex('FX-S3', '\\sqrt{35}', 'surd_simplified'); [['√35', 'right'], ['√5×√7', 'form:surd_simplified'], ['\\sqrt{5}\\sqrt{7}', 'form:surd_simplified']].forEach(([a, w]) => t(s3, a, w));
const s4 = ex('FX-S4', '\\frac{1}{\\sqrt{6}}', 'surd_simplified'); [['\\frac{1}{\\sqrt{6}}', 'right'], ['\\frac{\\sqrt{6}}{6}', 'right'], ['\\frac{\\sqrt{2}}{\\sqrt{12}}', 'form:surd_simplified']].forEach(([a, w]) => t(s4, a, w));
const s5 = ex('FX-S5', '\\frac{5+\\sqrt{7}}{3}', 'surd_simplified'); [['\\frac{5+\\sqrt{7}}{3}', 'right'], ['(5+√7)/3', 'right'], ['\\frac{10+2\\sqrt{7}}{6}', 'form:surd_simplified']].forEach(([a, w]) => t(s5, a, w));
const s6 = ex('FX-S6', '-4+\\sqrt{11}', 'surd_simplified'); [['\\sqrt{11}-4', 'right'], ['-(4-\\sqrt{11})', 'form:surd_simplified'], ['\\sqrt{11}(1)-4', 'form:surd_simplified']].forEach(([a, w]) => t(s6, a, w));
const s7 = ex('FX-S7', '39-12\\sqrt{3}', 'surd'); t(s7, '(6-\\sqrt{3})^{2}', 'right');   // the old "surd" form is unchanged (live items)
// plain_number / integer (number items)
const n1 = num('FX-N1', '470', { form: 'plain_number' });
[['470', 'right'], ['470 m', 'form:no_unit'], ['4.7\\times10^{2}', 'form:plain_number'], ['4.7*10^2', 'form:plain_number'], ['4.7×10²', 'form:plain_number'], ['47*10', 'form:plain_number'], ['471', 'wrong']].forEach(([a, w]) => t(n1, a, w));
const n2 = num('FX-N2', '0.00063', { form: 'plain_number' }); [['0.00063', 'right'], ['.00063', 'right'], ['6.3×10^-4', 'form:plain_number'], ['0.0063', 'wrong']].forEach(([a, w]) => t(n2, a, w));
const n3 = num('FX-N3', '13500', { form: 'integer' }); [['13500', 'right'], ['13 500', 'right'], ['13,500', 'right'], ['2^2*3^3*5^3', 'form:integer'], ['13500.0', 'form:integer']].forEach(([a, w]) => t(n3, a, w));
const n4 = num('FX-N4', '-15625', { form: 'plain_number' }); [['-15625', 'right'], ['-15 625', 'right'], ['(-5)^{6}', 'wrong'], ['(-5)^5', 'wrong'], ['-(5^6)', 'form:plain_number'], ['-5^6', 'form:plain_number']].forEach(([a, w]) => t(n4, a, w));
// simplest_fraction · standard_form · expanded · factorised
const f1 = ex('FX-F1', '-\\frac{2}{7}', 'simplest_fraction'); [['-2/7', 'right'], ['\\frac{-2}{7}', 'right'], ['-6/21', 'form:simplest_fraction'], ['-0.2857', 'wrong']].forEach(([a, w]) => t(f1, a, w));
const f2 = ex('FX-F2', '\\frac{3}{4}', 'simplest_fraction'); [['3/4', 'right'], ['0.75', 'form:simplest_fraction'], ['9/12', 'form:simplest_fraction']].forEach(([a, w]) => t(f2, a, w));
const sf = ex('FX-SF', '4.7\\times10^{5}', 'standard_form'); [['4.7\\times10^{5}', 'right'], ['470000', 'form:standard_form'], ['47\\times10^{4}', 'form:standard_form']].forEach(([a, w]) => t(sf, a, w));
const e1 = ex('FX-E1', 'x^{2}+5x+6', 'expanded', { vars: ['x'] }); [['x^2+5x+6', 'right'], ['(x+2)(x+3)', 'form:expanded'], ['x^2+2x+3x+6', 'form:expanded']].forEach(([a, w]) => t(e1, a, w));
const e2 = ex('FX-E2', '(x+2)(x+3)', 'factorised', { vars: ['x'] }); [['(x+3)(x+2)', 'right'], ['x^2+5x+6', 'form:factorised']].forEach(([a, w]) => t(e2, a, w));
// commas · s.f. note · "- 3" · mixed numbers · ¼ · negative base
const c1 = num('FX-C1', '1500'); [['1,500', 'right'], ['1 500', 'right'], ['1500', 'right'], ['1,5', 'form:decimal_comma'], ['1.5', 'wrong'], ['1,50', 'form:decimal_comma']].forEach(([a, w]) => t(c1, a, w));
const c2 = num('FX-C2', '2.75'); [['2,75', 'form:decimal_comma'], ['2.75', 'right']].forEach(([a, w]) => t(c2, a, w));
const c3 = num('FX-C3', '12500000'); [['12,500,000', 'right'], ['12 500 000', 'right'], ['12,500,000.0', 'right']].forEach(([a, w]) => t(c3, a, w));
const r3 = num('FX-R3', '6.00', { round: '3sf' }); [['6', 'right 3 s.f. = 6.00'], ['6.0', 'right 3 s.f. = 6.00'], ['6.00', 'right'], ['6.002', 'right'], ['6.1', 'wrong']].forEach(([a, w]) => t(r3, a, w));
const r2 = num('FX-R2', '0.40', { round: '2dp' }); [['0.4', 'right 2 d.p. = 0.40'], ['0.40', 'right']].forEach(([a, w]) => t(r2, a, w));
t(num('FX-M1', '-7'), '- 7', 'right'); t(num('FX-M1', '-7'), '-  7', 'right');
const mx = num('FX-MX', '4.75'); [['4 3/4', 'right'], ['4¾', 'right'], ['19/4', 'right'], ['4 1/4', 'wrong']].forEach(([a, w]) => t(mx, a, w));
const ls = { qid: 'FX-L1', type: 'num', key: '1/4, 3/4', answer: { type: 'list', round: 'exact' }, stem_html: '' }; [['¼, ¾', 'right'], ['0.25, 0.75', 'right'], ['¼, ½', 'wrong']].forEach(([a, w]) => t(ls, a, w));
const ng = ex('FX-NG', '3(-2)^{n-1}', 'expression', { vars: ['n'] }); [['3(-2)^{n-1}', 'right'], ['3\\times(-2)^{n-1}', 'right'], ['3(2)^{n-1}', 'wrong'], ['-3(-2)^{n-1}', 'wrong']].forEach(([a, w]) => t(ng, a, w));
// labels (§5 #259): params.prefix before the box, params.unit after it — the box alone is graded; a label typed again is dropped
const lb = num('FX-LB1', '42', {}, { prefix: 'f(x) =', unit: 'euros' });
[['42', 'right'], ['f(x) = 42', 'right'], ['f\\left(x\\right)=42', 'right'], ['42 euros', 'right'], ['f(x)=42\\ \\text{euros}', 'right'], ['43', 'wrong'], ['g(x) = 42', 'wrong']].forEach(([a, w]) => t(lb, a, w));
const lb2 = ex('FX-LB2', '5n-2', 'expression', { vars: ['n'] }); lb2.params = { prefix: 'uₙ =' };
[['5n-2', 'right'], ['u_{n}=5n-2', 'right'], ['u_n = 5n-2', 'right'], ['5n+2', 'wrong']].forEach(([a, w]) => t(lb2, a, w));
const lb3 = num('FX-LB3', '26000', {}, { prefix: '€' }); [['26 000', 'right'], ['€26 000', 'right'], ['€ 26,000', 'right']].forEach(([a, w]) => t(lb3, a, w));
const sp = srv.answerSpec_(lb); if (sp.pp !== 'f(x) =' || sp.pu !== 'euros' || sp.u !== 'euros') { F++; console.log('  ✗ spec labels', JSON.stringify(sp)); } else P++;
if (!/^f\(x\) = 42/.test(srv.answerText_(lb).html) || !/euros$/.test(srv.answerText_(lb).html)) { F++; console.log('  ✗ answer text', srv.answerText_(lb).html); } else P++;
// the words (page = server)
['single_power', 'surd_simplified', 'plain_number', 'integer', 'simplest_fraction', 'standard_form', 'expanded', 'factorised', 'decimal_comma'].forEach(fm => {
  const a = srv.formMsg_({}, { form: true, fm }), b = cli.msbFormText_(fm);
  if (a === b && a.length > 10 && (fm === 'decimal_comma' ? /point for decimals/.test(a) : /^Right value — /.test(a))) P++; else { F++; console.log('  ✗ words', fm, a, b); }
});
console.log(`t257 grading: ${P} passed, ${F} failed (each case = server + page copy)`);
process.exit(F ? 1 : 0);
