// Grading rules (Grade.gs): numeric rounding / precision, units, MCQ; the browser gets the very same functions.
const { makeGas } = require('./server');
const g = makeGas();
const G = g.ctx;
let fails = 0, n = 0;
function t(spec, ans, want) { n++; const got = G.msbGrade_(spec, ans); if (got !== want) { fails++; console.log('  ✗ FAIL', JSON.stringify(spec), JSON.stringify(ans), '→', got, 'want', want); } }
const sf3 = { t: 'num', k: ['6.88'], r: '3sf' }, dp1 = { t: 'num', k: ['29.7'], r: '1dp' }, ex = { t: 'num', k: ['7'], r: 'exact' };
[['6.88', true], ['6.883', true], ['6.8829', true], ['6.88 cm', true], ['x = 6.88', true], ['6,88', false], [' 6.88 ', true],
 ['6.9', false], ['6.89', false], ['6.875', true], ['6.8849', true], ['6.885', false], ['7', false], ['', false], ['abc', false], ['6.88 kg', true], ['6.88 apples', false], ['£6.88', true], ['6.88 °C', true], ['6.88cm', true]]   // #68 statistics units + money
  .forEach(([a, w]) => t(sf3, a, w));
[['29.7', true], ['29.74', false], ['29.7448', false], ['29.7°', true], ['29.7 degrees', true], ['30', false], ['29.8', false], ['29.65', false], ['29.64', false]]   // #306 msbGrade_ = msbGradeX_(…).ok: 29.74 for 1 d.p. = "now round it" (form, not right) — practice and homework alike
  .forEach(([a, w]) => t(dp1, a, w));
[['7', true], ['7.0', true], ['7.00001', false], ['14/2', true], ['-7', false]].forEach(([a, w]) => t(ex, a, w));
t({ t: 'num', k: ['5.00'], r: '3sf' }, '5', true);          // exactly the key value counts even with fewer figures
t({ t: 'num', k: ['5.00'], r: '3sf' }, '5.0', true);
t({ t: 'num', k: ['5.00'], r: '3sf' }, '5.01', false);
t({ t: 'num', k: ['0.0456'], r: '3sf' }, '0.04563', true);
t({ t: 'num', k: ['1200'], r: '3sf' }, '1203', true);
t({ t: 'num', k: ['-5.14'], r: '3sf' }, '−5.14', true);
t({ t: 'num', k: ['12'], r: 'int' }, '12.4', false);   // #306 unrounded = form (not right), as in practice
n++; if (!(G.msbGradeX_({ t: 'num', k: ['12'], r: 'int' }, '12.4').form === true && G.msbGradeX_({ t: 'num', k: ['29.7'], r: '1dp' }, '29.74').fm === 'round_1dp')) { fails++; console.log('  ✗ FAIL #306 unrounded → form'); }
t({ t: 'num', k: ['12'], r: 'int' }, '12.6', false);
t({ t: 'mcq', k: ['B'] }, 'b', true); t({ t: 'mcq', k: ['B'] }, 'A', false); t({ t: 'mcq', k: ['B'] }, '', false);
// #28 fractions by VALUE (BRAIN §5 #52): 3/4 = 0.75 ✓; a rounded value of a non-terminating fraction ✗ (exact rule)
const fr = { t: 'num', k: ['3/4'], r: 'exact' }, fr3 = { t: 'num', k: ['2/3'], r: 'exact' }, fr12 = { t: 'num', k: ['12/13'], r: 'exact' };
[['3/4', true], ['0.75', true], ['6/8', true], ['3 / 4', true], ['-3/4', false], ['0.7', false], ['3/5', false], ['.75', true], ['3/0', false]].forEach(([a, w]) => t(fr, a, w));
[['2/3', true], ['4/6', true], ['0.667', false], ['0.6667', false], ['0.67', false]].forEach(([a, w]) => t(fr3, a, w));
[['12/13', true], ['24/26', true], ['0.923', false], ['13/12', false]].forEach(([a, w]) => t(fr12, a, w));
t({ t: 'num', k: ['0.7'], r: 'exact' }, '7/10', true); t({ t: 'num', k: ['36'], r: 'exact' }, '36°', true);
// #28 units (BRAIN §5 #52): one trailing unit word is ignored for every item — "65 miles" = 65; nothing else is stripped
const mi = { t: 'num', k: ['65.0'], r: '3sf', u: 'miles' };
[['65', true], ['65 miles', true], ['65miles', true], ['65 Miles', true], ['65 MILES', true], ['65 mi', true], ['65.0 mi', true], ['65 ft', true], ['65 km', true],
 ['65 m', true], ['65 cm', true], ['65 mm', true], ['65 m²', true], ['65 cm²', true], ['65°', true], ['65 °', true], ['65 degrees', true], ['65 Degrees', true],
 ['65 apples', false], ['65 x', false], ['65 miles away', false], ['65 mile', false], ['65 m m', false], ['miles 65', false], ['85 miles', false], ['64.9 miles', false]]
  .forEach(([a, w]) => t(mi, a, w));
// the page gets the same text
const js = G.gradeClientJs_();
['msbParseNum_', 'msbRoundSf_', 'msbRoundDp_', 'msbNumMatch_', 'msbGrade_'].forEach(f => { n++; if (!js.includes('function ' + f + '(')) { fails++; console.log('  ✗ FAIL page misses', f); } });
const vm = require('vm'), box = {}; vm.createContext(box); vm.runInContext(js, box);
n++; if (box.msbGrade_(sf3, '6.883') !== true || box.msbGrade_(sf3, '6.9') !== false) { fails++; console.log('  ✗ FAIL browser copy differs'); }
console.log(`grade_test: ${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
