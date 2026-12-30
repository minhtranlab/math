// #299 linear inequalities join the two G9 courses right after ALG.LIN.SUBJ (presets 1.9.1), and once at the update every student
// whose path holds (nearly) the whole course gets them: Paths rows, the course's new units (or the anchor's unit), nothing else moved.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const stu = c => T('Students').find(s => s.student_code === c);
const course = l => X.PRESETS_.courses.find(c => c.label === l);
const ADD = ['ALG.INEQ.SOLVE', 'ALG.INEQ.DOUBLE', 'ALG.INEQ.FORM'];
const setUnits = (code, v) => { const sh = g.sheets[Object.keys(g.sheets).find(k => g.sheets[k].name === 'Students')], h = sh.rows[0];
  sh.rows.forEach((row, i) => { if (i && row[h.indexOf('student_code')] === code) row[h.indexOf('path_units')] = v; }); g.fresh(); };
const oldUnits = c => { const u = JSON.parse(JSON.stringify(c.units)); ADD.forEach(x => delete u.subs[x]); return u; };

console.log('1. the courses (presets 1.9.1)');
const g9 = course('G9 Extended'), su = course('SSIS G9 GSP'), kin = course('G10 Further');
[g9, su].forEach(c => { const i = c.subs.indexOf('ALG.LIN.SUBJ'), u = c.units.subs;
  check(JSON.stringify(c.subs.slice(i + 1, i + 4)) === JSON.stringify(ADD), c.label + ': the three right after ALG.LIN.SUBJ (' + c.subs.length + ' sub-skills)');
  check(ADD.every((x, k) => u[x] && u[x][0] === u['ALG.LIN.SUBJ'][0] && Math.abs(u[x][1] - u['ALG.LIN.SUBJ'][1] - (k + 1) / 10) < 1e-9), c.label + ': same unit, positions ' + ADD.map(x => u[x][1]).join(' / ')); });
check(X.PRESETS_.version === '1.9.1' && !kin.subs.some(x => ADD.includes(x)), 'G10 Further untouched');

console.log('2. paths as they were before #299');
const g9old = g9.subs.filter(x => !ADD.includes(x)), suold = su.subs.filter(x => !ADD.includes(x));
call('teacherSetPath', TEACHER, 'FX-T02', g9old, true, ''); setUnits('FX-T02', JSON.stringify(oldUnits(g9)));          // a G9 Extended student, course units
call('teacherSetPath', TEACHER, 'FX-T03', suold.concat(['STAT.DESC.SKEW']), true, ''); setUnits('FX-T03', JSON.stringify(oldUnits(su)));   // SSIS + one extra
call('teacherSetPath', TEACHER, 'FX-T01', kin.subs, true, '');                                                         // G10 Further: never touched
const kinBefore = JSON.stringify(X.pathSubskills_('FX-T01'));
check(/done before|no student/.test(X.pathAdd299_()), 'the first update already ran it (fixture students: none on these courses)');
X.PropertiesService.getScriptProperties().deleteProperty('MSB_PATH_ADD_299');           // (test only) as if it had not run yet
g.fresh(); const m = X.pathAdd299_();
console.log('   ' + m);
check(/G9 Extended 1/.test(m) && /SSIS G9 GSP 1/.test(m), 'one student per course');
check(ADD.every(x => X.pathSubskills_('FX-T02').includes(x)) && X.pathSubskills_('FX-T02').length === g9.subs.length, 'FX-T02 path = the new course (' + X.pathSubskills_('FX-T02').length + ')');
check(stu('FX-T02').path_units === JSON.stringify(g9.units), 'FX-T02 units = the course\'s new units');
check(X.pathCourse_(stu('FX-T02'), X.pathSubskills_('FX-T02')).label === 'G9 Extended', 'FX-T02 still on G9 Extended (its left-out items still apply)');
check(ADD.every(x => X.pathSubskills_('FX-T03').includes(x)) && X.pathSubskills_('FX-T03').includes('STAT.DESC.SKEW'), 'FX-T03 keeps its extra sub-skill');
check(stu('FX-T03').path_units === JSON.stringify(su.units), 'FX-T03 units = the course\'s new units');
check(JSON.stringify(X.pathSubskills_('FX-T01')) === kinBefore, 'FX-T01 (G10 Further) unchanged');
check(T('Paths').filter(r => ADD.includes(r.target_id) && r.added_by === 'update #299').length === 6, '6 Paths rows added');

console.log('3. own units + a switched-off row');
call('teacherSetPath', TEACHER, 'FX-T02', g9old.slice(2), true, '');                   // a hand change: ≥ 90 % of the course still
const own = { names: { '9': 'My unit' }, subs: { 'ALG.LIN.SUBJ': ['9', 5], 'TRIG.RT.LABEL': ['9', 6] } }; setUnits('FX-T02', JSON.stringify(own));
check(!ADD.some(x => X.pathSubskills_('FX-T02').includes(x)), 'the Save switched the three off');
g.fresh(); check(/done before/.test(X.pathAdd299_()), 'once only: a later update leaves a hand change alone');
X.PropertiesService.getScriptProperties().deleteProperty('MSB_PATH_ADD_299');           // (test only) as if it had not run yet
g.fresh(); const m2 = X.pathAdd299_(); console.log('   ' + m2);
const pu = JSON.parse(stu('FX-T02').path_units);
check(ADD.every(x => X.pathSubskills_('FX-T02').includes(x)), 'switched back on');
check(JSON.stringify(Object.keys(pu.subs)) === JSON.stringify(['ALG.LIN.SUBJ', ...ADD, 'TRIG.RT.LABEL']) && ADD.every((x, k) => pu.subs[x][0] === '9' && pu.subs[x][1] === 5 + (k + 1) / 10), 'own units: right after ALG.LIN.SUBJ in its unit (5.1 / 5.2 / 5.3)');
check(T('Paths').filter(r => ADD.includes(r.target_id) && r.student_code === 'FX-T02').length === 3, 'no second row for the same sub-skill');

console.log('4. run again: nothing');
g.fresh(); const m3 = X.pathAdd299_(); check(/done before/.test(m3), m3);
X.PropertiesService.getScriptProperties().deleteProperty('MSB_PATH_ADD_299'); g.fresh(); const m4 = X.pathAdd299_(); check(/no student/.test(m4) && /0 row/.test(m4), 'and even if asked again, nothing is missing: ' + m4);
console.log(`\nt299_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
