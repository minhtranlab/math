// #182 server (Brain answers to #164): a radian item shows its variant's own name from the map; teacherSetAngles (Angles switch
// in the profile); an assignment for a radians student picks radian items (a degrees one never). Made-up library_164.
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_164') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (e) { return e.message; } };
const C = g.ctx, RAD = 'FX-T03', DEG = 'FX-T01';

console.log('1. Angles switch (teacherSetAngles)');
check(call('teacherSetAngles', TEACHER, RAD, 'radians').angles === 'radians' && C.findStudent_(RAD).angles === 'radians', 'Radians → Students.angles = radians');
check(call('studentProfile', TEACHER, RAD).student.angles === 'radians', 'profile says radians');
check(/teacher/i.test(err('teacherSetAngles', 'FX-T01', RAD, 'radians')), 'a student cannot call it');
const before = g.table('Paths').length; call('teacherSetAngles', TEACHER, DEG, 'deg'); check(C.findStudent_(DEG).angles === '' && g.table('Paths').length === before, 'Degrees → "" ; the path is not touched');

console.log('2. the variant\'s own name');
const x = call('nextQuestion', RAD, { subskill: 'TRIG.UC.EXACT' });
check(x.q.variant === 'radian' && x.q.rad_name === 'Exact values on the unit circle: multiples of π/6 and π/4, no calculator', 'radian item → "' + x.q.rad_name + '"');
const y = call('nextQuestion', DEG, { subskill: 'TRIG.UC.EXACT' });
check(!y.q.variant && !y.q.rad_name && /30° and 45°/.test(y.subskill), 'degree item → the degree name');

console.log('3. assignments');
const pk = t => call('hwPick', TEACHER, { target: t, topics: [{ code: 'TRIG.UC.EXACT', n: 2, diffs: 'E,M' }] }).topics[0].picked.map(p => p.qid);
const r = pk('st:' + RAD), d = pk('st:' + DEG);
check(r.length === 2 && r.every(q => /^FX-R/.test(q)), 'radians student → radian items (' + r.join(', ') + ')');
check(d.length === 2 && d.every(q => /^FX-D/.test(q)), 'degrees student → degree items (' + d.join(', ') + ')');
const b = call('hwBuilder', TEACHER, 'st:' + RAD, true, '', '', false), u = b.tree.flatMap(t => t.skills.flatMap(k => k.subs)).find(s => s.id === 'TRIG.UC.EXACT');
check(u.count && u.count.E + u.count.M + u.count.H === 2, 'builder counts for the radians student: 2 (the radian items)');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
