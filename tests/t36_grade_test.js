// #36 new answer types (BRAIN §5 #62, #67) + more unit words — made-up cases (the real TRIG4/5 cases ran outside the repo:
// 1425/1425 list/π cases + 4159/4159 item cases + every key / wrong form, see Bao_cao/36).
const vm = require('vm'), fs = require('fs'), path = require('path');
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'Grade.gs'), 'utf8'), ctx);
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
const g = (y, k, a, r) => ctx.msbGrade_({ t: 'num', k: [].concat(k), r: r || 'exact', u: '', y }, a);
const T = (y, k, list, want, r) => { const bad = list.filter(a => g(y, k, a, r) !== want); check(!bad.length, `${y || 'num'} ${k}: ${want ? 'right' : 'wrong'} — ${list.join(' | ')}` + (bad.length ? '  ✗ ' + bad.join(' | ') : '')); };
T('list', '30, 150', ['30, 150', '30,150', '150, 30', '30°, 150°', '150°,30°', ' 30 ,150 ', '30.0, 150'], true, 'int');
T('list', '30, 150', ['30', '30, 150, 30', '30, 210', '30 150', '30,,150', '', '30; 150', '30, 150, 270'], false, 'int');
T('list', '41.8, 138.2', ['41.8, 138.2', '138.2,41.8', '41.81, 138.19'], true, '1dp');
T('list', '41.8, 138.2', ['42, 138', '41.8'], false, '1dp');
T('pi_expr', '4π/3', ['4π/3', '(4/3)π', '4/3π', '4pi/3', '4 π / 3', '(4)/(3)π', '4*π/3', '4·π/3'], true);
check(ctx.msbGradeX_({ t: 'num', k: ['4π/3'], r: 'exact', u: '', y: 'pi_expr' }, '8π/6').form === true, '#306 (msbGrade_ = msbGradeX_.ok) 8π/6 for 4π/3: right value, simplest-form nudge (#299 4f)');
T('pi_expr', '4π/3', ['3π/4', '4.19', '240π', '4π', 'π/3', '4π/3π', '4π²/3', 'pie', ''], false);
T('pi_expr', '10π + 24', ['10π + 24', '24 + 10π', '10pi+24'], true);
check(ctx.msbGradeX_({ t: 'num', k: ['10π + 24'], r: 'exact', u: '', y: 'pi_expr' }, '2(5π + 12)').form === true, '#306 2(5π + 12) for 10π + 24: simplest-form nudge (#299 4f)');
T('pi_expr', '10π + 24', ['10π', '34π', '24'], false);
T('pi_expr', '2π', ['2π', '2π cm', '2 pi', '(2)π'], true);
T('pi_list', 'π/3, π/2, 3π/2, 5π/3', ['π/3, π/2, 3π/2, 5π/3', '5π/3,3π/2,π/2,π/3', 'pi/3, pi/2, 3pi/2, 5pi/3', '(1/3)π, (1/2)π, (3/2)π, (5/3)π', '(π)/(3), π/2, 3π/2, 5π/3'], true);
T('pi_list', 'π/3, π/2, 3π/2, 5π/3', ['π/2, 3π/2', 'π/3, π/2, 3π/2', '60, 90, 270, 300', '1.05, 1.57, 4.71, 5.24', 'π/3, π/2, 3π/2, 5π/3, π/3'], false);
T('', '90', ['90 cm³', '90cm³', '90 m³', '90 mm³', '90 cm^3', '90 cm3'], true);
T('', '2.5', ['2.5 hours', '2.5 hour', '2.5 h', '2.5 hrs'], true);
T('', '40', ['40 minutes', '40 min', '40 mins', '40 seconds', '40 s', '40s'], true);
T('', '40', ['40 apples', '40 x', '40 sec x'], false);
// the client gets the same functions as text (GRADE_SHARED_)
const js = ctx.gradeClientJs_(); const c2 = {}; vm.createContext(c2); vm.runInContext(js, c2);
check(c2.msbGrade_({ t: 'num', k: ['π/6, 5π/6'], y: 'pi_list' }, '5pi/6, pi/6') === true && /msbPiVal_/.test(js), 'the browser gets msbPiVal_ / msbListMatch_ (instant ✓ / ✗)');
check(JSON.stringify(ctx.answerSpec_({ type: 'num', key: '4π/3', answer: { type: 'pi_expr', unit: '' } })) === JSON.stringify({ t: 'num', k: ['4π/3'], r: 'exact', u: '', y: 'pi_expr', uu: [] }), 'answerSpec_: y = the answer type (#306 uu = the item\'s units)');
console.log(`\nt36_grade: ${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
