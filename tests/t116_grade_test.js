// #116 prime factors compared EXACTLY (not by float): a made-up key 7 × 101^60 (≈ 1.8 × 10^121) — server and page agree.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = require('./paths').APP;
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
let P = 0, F = 0; const fails = [];
const st = r => r.ok ? 'right' : r.form ? 'form' : 'wrong';
const Q = (latex) => ({ qid: 'T', type: 'num', stem_html: '<p>Made up: write it as a product of its prime factors.</p>', key: latex, answer: { type: 'exact', form: 'expression', shape: 'prime_factors', latex } });
function run(item, list) { const sp = srv.answerSpec_(item); list.forEach(([a, w]) => { const x = st(srv.msbGradeX_(sp, a)), y = st(cli.msbGradeX_(JSON.parse(JSON.stringify(sp)), a)); if (x === w && y === w) P++; else { F++; fails.push(sp.k[0] + ' · ' + a + ' → ' + x + ' / ' + y + ', want ' + w); } }); }
console.log('prime factors, huge numbers');
run(Q('7\\times101^{60}'), [['7\\times101^{60}', 'right'], ['101^{60}\\times7', 'right'], ['7×101^60', 'right'], ['7 \\times 101^{60}', 'right'],
  ['7×101^59', 'wrong'], ['7×101^61', 'wrong'], ['7×101^60+1', 'wrong'], ['7×101^60-1', 'wrong'], ['7.0000000001×101^60', 'wrong'], ['8×101^60', 'wrong'], ['7×103^60', 'wrong'],
  ['707×101^59', 'form'], ['7×101×101^59', 'form'], ['7^1×101^60', 'form'], ['7×101^60×1', 'form']]);
console.log('prime factors, small numbers (unchanged)');
run(Q('2^{3}\\times3^{2}\\times5'), [['2^3×3^2×5', 'right'], ['5×3^2×2^3', 'right'], ['360', 'wrong'], ['8×45', 'form'], ['2^3×45', 'form'], ['2^3×3^2×7', 'wrong'], ['359+1', 'form']]);
check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const m = srv.msbPfMap_(srv.msbParse_(srv.msbMathNorm_('995\\times199^{56}', true), true));
check(m && m[5] === 1 && m[199] === 57 && Object.keys(m).length === 2, 'msbPfMap_: 995 × 199^56 → {5: 1, 199: 57} (exact)');
fails.forEach(f => console.log('  ✗ ' + f));
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
