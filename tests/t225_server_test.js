// #225 units come with every Course: the course presets carry their units; Path → Course → Save sets the student's units;
// a student whose path is exactly a course gets its units once at the update; a path with no units → placement by topic.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const stu = c => T('Students').find(s => s.student_code === c);
const course = l => X.PRESETS_.courses.find(c => c.label === l);

console.log('1. every course has its units');
['G9 Extended', 'SSIS G9 GSP', 'G10 Further', 'AP Precalculus'].forEach(l => {
  const c = course(l), u = c && c.units, n = u ? Object.keys(u.subs).length : 0;
  check(u && n > 0 && Object.values(u.subs).every(v => u.names[v[0]] !== undefined), l + ': ' + Object.keys(u.names).map(k => k + ' ' + u.names[k]).join(' · ') + ' (' + n + '/' + c.subs.length + ' sub-skills)');
});
const g9 = course('G9 Extended');
check(JSON.stringify(Object.keys(g9.units.names)) === JSON.stringify(['0', '1', '2', '3', '4']) && Object.keys(g9.units.subs).length === g9.subs.length, 'G9 Extended: Units 0–4, every sub-skill has one');

console.log('2. Path → Course → Save sets the units');
const r = call('teacherSetPath', TEACHER, 'FX-T02', g9.subs, true, '', g9.id);
const pu = JSON.parse(stu('FX-T02').path_units || '{}');
check(r.ok && JSON.stringify(pu) === JSON.stringify(g9.units), 'Students.path_units = the course units');
const ps = call('plSetup', TEACHER, 'FX-T02');
check(ps.by === 'unit' && ps.units.map(u => u.unit).join(',') === ps.units.map(u => u.unit).filter(u => /^[0-4]$/.test(u)).join(',') && ps.units.length >= 1, 'Assign placement: units ' + ps.units.map(u => u.unit + ' ' + u.name).join(' · '));
call('teacherSetPath', TEACHER, 'FX-T02', g9.subs.slice(0, 20), true, '');
check(stu('FX-T02').path_units === JSON.stringify(g9.units), 'a later Save without a course keeps the units (only the path\'s sub-skills count)');

console.log('3. a hand-made path with no units → placement by topic');
call('teacherSetPath', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE', 'PYTH.THM.SIDE'], true, '');
const pt = call('plSetup', TEACHER, 'FX-T01');
check(pt.by === 'topic' && pt.units.length >= 1 && pt.units.every(u => /^T:/.test(u.unit) && u.name), 'by topic: ' + pt.units.map(u => u.name + ' (' + u.n_subs + ')').join(' · '));
const tu = pt.units.find(u => u.skills.some(k => k.rep)); const as = call('plAssign', TEACHER, 'FX-T01', tu.unit, '');
check(as && as.ok, 'a topic placement can be assigned (' + (as && as.title || '') + ')');

console.log('4. once at the update: a path that equals a course gets its units');
const kin = course('G10 Further');
call('teacherSetPath', TEACHER, 'FX-T03', kin.subs, true, '');
const st3 = g.sheets[Object.keys(g.sheets).find(k => g.sheets[k].name === 'Students')], h = st3.rows[0];
st3.rows.forEach((row, i) => { if (i && row[h.indexOf('student_code')] === 'FX-T03') row[h.indexOf('path_units')] = ''; });
g.fresh(); const m = X.pathUnitsFill_();
check(/FX-T03 = G10 Further/.test(m) && stu('FX-T03').path_units === JSON.stringify(kin.units), m);
g.fresh(); check(/none to fill/.test(X.pathUnitsFill_()), 'run again: nothing to fill');
check(stu('FX-T01').path_units === '' || stu('FX-T01').path_units === undefined, 'a hand-made path is left without units');

console.log(`\nt225_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
