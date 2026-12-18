// #250 (Minh 18/12) My skills follows the units of the student's path: Unit 1 · name, Unit 2 … in path order, each sub-skill once;
// sub-skills practised off the path → "Other skills" (last); a path with no units / no path → as before (no units).
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const course = l => X.PRESETS_.courses.find(c => c.label === l);
const subsOf = U => { const o = []; U.skills.forEach(k => k.subs.forEach(x => o.push(x.id))); return o; };

[['AP Precalculus', 'FX-T03'], ['G9 Extended', 'FX-T01']].forEach(([label, ST]) => {
  console.log(label + ' (' + ST + ')');
  const co = course(label);
  call('teacherSetPath', TEACHER, ST, co.subs, true, '', co.id);
  const off = 'TRIG.RT.LABEL', offIn = co.subs.indexOf(off) >= 0;
  if (!offIn) { const q = call('nextQuestion', ST, { subskill: off }); if (q.ok) call('submitTry', ST, q.attempt_id, String(X.answerSpec_(X.libQuestion_(q.q.qid)).k[0]), 20, true); }
  const d = call('mySkills', ST), U = d.path.units;
  check(d.ok && U && U.units.length > 0, 'units: ' + (U ? U.units.map(u => 'Unit ' + u.unit + (u.name ? ' · ' + u.name : '')).join(' | ') : 'none'));
  const want = X.plUnits_(ST).filter(u => U.units.some(x => x.unit === u.unit)).map(u => u.unit);
  check(JSON.stringify(U.units.map(u => u.unit)) === JSON.stringify(want), 'unit order = the path\'s (' + want.join(', ') + ')');
  check(U.units.every(u => u.name === (co.units.names[u.unit] || '')), 'unit names = the Path page\'s');
  const all = [].concat(...U.units.map(subsOf), U.loose ? subsOf(U.loose) : [], U.other ? subsOf(U.other) : []);
  check(all.length === new Set(all).size, 'each sub-skill once (' + all.length + ')');
  const ok = U.units.every(u => { const ord = X.plUnits_(ST).find(x => x.unit === u.unit).subs; const mine = subsOf(u); return mine.every(id => ord.indexOf(id) >= 0); });
  check(ok, 'every sub-skill sits in its own unit');
  check(d.path.n === all.length - (U.other ? subsOf(U.other).length : 0), '"x of y solid" counts the path (' + d.path.n_solid + ' of ' + d.path.n + ')');
  if (!offIn) check(U.other && subsOf(U.other).indexOf(off) >= 0 && U.units.every(u => subsOf(u).indexOf(off) < 0), 'practised off the path (' + off + ') → Other skills only');
  const x0 = U.units[0].skills[0].subs[0];
  check(['level', 'position', 'solid', 'status', 'started'].every(k => k in x0), 'status per sub-skill as today');
});

console.log('no units / no path → as before');
call('teacherSetPath', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], true, ''); X.dataUpdate_('Students', X.findStudent_('FX-T01')._row, { path_units: '' });
check(call('mySkills', 'FX-T01').path.units === null, 'a hand-made path with no units: path.units null (topic headings as before)');
call('teacherSetPath', TEACHER, 'FX-T03', [], true, '');
{ const d4 = call('mySkills', 'FX-T03'); check(!d4.path_on && d4.path.units === null, 'no path: unchanged (path.units null)'); }
console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
