// #79 Path v2 (made-up FX1, Apps Script mock): grade presets (IDs only), teacherSetPath with On / Off (Students.path_on),
// Home = the path only when on (Continue = next not-Solid path sub-skill by rank, skipping 0-question ones) / every topic when
// off or empty (Continue = the sub-skill practised last), My skills "My path" + "All maths" (summary, not started), "?"
// samples on a topic / skill line (teacher only, from different sub-skills), the path never limits the teacher.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const subsOf = h => h.tree.reduce((a, t) => a.concat(t.skills.reduce((b, k) => b.concat(k.subs.map(u => u.id)), [])), []);

console.log('1. presets (Grade 6 … 12, IDs only, every ID in the skill map)');
g.fresh(); const PR = g.ctx.PRESETS_, idx = g.ctx.skillIdx_();
check(PR.grades.map(x => x.label).join(',') === 'Grade 6,Grade 7,Grade 8,Grade 9,Grade 10,Grade 11,Grade 12', '7 grade buttons (v' + PR.version + ')');
check(PR.grades.every(x => x.subs.every(u => idx.sub[u] !== undefined)) && !/Su\b|Tony|reasons|basis/.test(JSON.stringify(PR)), 'every preset ID is a sub-skill; no reasons / names in the app');
check(PR.courses.map(x => x.label).join(',') === 'G10 Further,AP Precalculus,SSIS G9 GSP,G9 Extended' && PR.courses.every(c => c.subs.length && c.subs.every(u => idx.sub[u] !== undefined)) && !/Kin|Rosie|_KIN|ROSIE|TONY|SU_/.test(JSON.stringify(PR.courses)), '#136 4 course presets, labels without student names, every ID a sub-skill');
check(PR.grades.find(x => x.grade === 9).subs.length === 156, 'Grade 9 = 156 sub-skills (presets v1.7.1, #164)');

console.log('2. teacher profile: the Path section data; Save with On / Off');
const pf = call('studentProfile', TEACHER, 'FX-T03');
check(pf.path.on === true && pf.path.subs.includes('TRIG.RT.LABEL') && pf.path.tree.length >= 3 && pf.path.presets.length === 7 && pf.path.courses.length === 4, 'profile.path: on, ticks, the whole tree, 7 presets + 4 courses (#136)');
check(/LOGIN/.test(err('studentProfile', 'FX-T01', 'FX-T03')), 'a student cannot read it');
let r = call('teacherSetPath', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.BR.READ', 'NOPE.X'], true);
check(r.ok && r.on === true && r.path.join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM,TRIG.BR.READ', 'Save (On): 3 sub-skills (unknown dropped)');
check(/LOGIN/.test(err('teacherSetPath', 'FX-T01', 'FX-T01', [], true)), 'a student cannot save a path');

console.log('3. student Home, path ON: only the path; Continue = next not-Solid path sub-skill by rank');
let h = call('homeData', 'FX-T01');
check(h.path_on === true && subsOf(h).sort().join(',') === 'TRIG.BR.READ,TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'Home tree = the 3 path sub-skills only (' + subsOf(h).join(', ') + ')');
const rk = idx.rank, firstByRank = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'].sort((a, b) => (rk[a] || 999) - (rk[b] || 999))[0];
check(h.cont && h.cont.why === 'path' && h.cont.id === firstByRank && h.cont.id !== 'TRIG.BR.READ', 'Continue = ' + h.cont.id + ' (lowest rank; TRIG.BR.READ has no questions → skipped)');
// make LABEL solid → Continue moves on
g.fresh(); g.ctx.dataAppend_('Level_Overrides', [{ student_code: 'FX-T01', subskill: firstByRank, set_to: 'solid', set_by: 'teacher', set_at: '2026-12-04', note: 'test' }]);
h = call('homeData', 'FX-T01');
const other = firstByRank === 'TRIG.RT.LABEL' ? 'TRIG.RT.SIDE_NUM' : 'TRIG.RT.LABEL';
check(h.path.find(p => p.id === firstByRank).solid && h.cont.id === other, 'a Solid sub-skill is skipped (' + firstByRank + ' solid → ' + h.cont.id + ')');
g.fresh(); g.ctx.dataAppend_('Level_Overrides', [{ student_code: 'FX-T01', subskill: other, set_to: 'solid', set_by: 'teacher', set_at: '2026-12-04', note: 'test' }]);
h = call('homeData', 'FX-T01');
check(h.cont && h.cont.all_solid && !h.cont.id, 'all path sub-skills solid → "Every sub-skill on your path is solid"');
g.fresh(); g.ctx.dataAppend_('Level_Overrides', [{ student_code: 'FX-T01', subskill: firstByRank, set_to: 'E', set_by: 'teacher', set_at: '2026-12-04', note: 'undo' }, { student_code: 'FX-T01', subskill: other, set_to: 'E', set_by: 'teacher', set_at: '2026-12-04', note: 'undo' }]);

console.log('4. path OFF: every topic; Continue = the sub-skill practised last');
r = call('teacherSetPath', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.BR.READ'], false);
check(r.on === false && T('Students').find(s => s.student_code === 'FX-T01').path_on === 'No' && r.path.length === 3, 'Save (Off): Students.path_on = No, the ticks kept');
const q = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.ANGLE' }); call('submitTry', 'FX-T01', q.attempt_id, key(q.q.qid), { sec: 20, answer_sec: 15 }, true);
h = call('homeData', 'FX-T01');
check(h.path_on === false && subsOf(h).includes('TRIG.RT.ANGLE') && !subsOf(h).includes('TRIG.BR.READ'), 'Home = every topic with questions (as before)');
check(h.cont && h.cont.why === 'last' && h.cont.id === 'TRIG.RT.ANGLE', 'Continue = last practised (TRIG.RT.ANGLE)');
call('teacherSetPath', TEACHER, 'FX-T01', [], true);
h = call('homeData', 'FX-T01');
check(h.path_on === false && h.cont.why === 'last', 'On but nothing ticked → like Off');

console.log('5. My skills: "My path" + "All maths"');
call('teacherSetPath', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], true);
let ms = call('mySkills', 'FX-T01');
const pathIds = ms.path.skills.reduce((a, k) => a.concat(k.subs.map(u => u.id)), []);
check(ms.path_on && pathIds.sort().join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM' && ms.path.n === 2, 'My path = the 2 path sub-skills');
check(ms.all === null, '#215 a path: My skills shows only the path (no "All maths")');
call('teacherSetPath', TEACHER, 'FX-T01', [], true); ms = call('mySkills', 'FX-T01');   // no path: "All maths" as before
const allIds = ms.all.topics.reduce((a, t) => a.concat(t.skills.reduce((b, k) => b.concat(k.subs.map(u => u.id)), [])), []);
const flat = ms.all.topics.reduce((a, t) => a.concat(t.skills.reduce((b, k) => b.concat(k.subs), [])), []), den = flat.find(u => u.id === 'TRIG.RT.ANGLE'), ang = flat.find(u => !u.started && u.n_live);
check(den && den.started === true && flat.every(u => u.started === !!(u.n || u.started)), 'All maths (no path): every sub-skill with questions; practised = started; never practised → "Not started" (still practisable): ' + (ang && ang.id));
check(Array.isArray(ms.all.summary.strong) && ms.all.summary.n_started >= 1 && Array.isArray(ms.all.summary.not_started), 'summary: strongest ' + JSON.stringify(ms.all.summary.strong) + ' · weakest ' + JSON.stringify(ms.all.summary.weak) + ' · not started ' + JSON.stringify(ms.all.summary.not_started));
check(!/"(k|key|answer|student_code)"\s*:/.test(JSON.stringify(ms)), 'no keys / codes in the payload');
const st = call('psStart', 'FX-T01', ['TRIG.RT.ANGLE'], 5, 'dev79');
check(st.ok !== false, 'the student can practise a sub-skill off the path (from All maths)');

console.log('6. "?" on a topic / skill line (teacher only)');
const pv = call('teacherPreview', TEACHER, 'TRIG.RT', '', []);
const its = pv.levels.map(l => l.item).filter(Boolean);
check(pv.group && pv.name && its.length === 3 && new Set(its.map(i => i.sub_name)).size >= 2 && its.every(i => i.sub_name), 'skill TRIG.RT: 3 samples (E/M/H) from ' + new Set(its.map(i => i.sub_name)).size + ' sub-skills, each named');
const pt = call('teacherPreview', TEACHER, 'TRIG', '', []);
check(pt.group && pt.levels.filter(l => l.item).length >= 2, 'topic TRIG: samples');
const nx = call('teacherPreview', TEACHER, 'TRIG.RT', 'E', [its[0].qid]);
check(nx.item && nx.item.qid !== its[0].qid, 'Next sample (E) → another one');
check(/LOGIN/.test(err('teacherPreview', 'FX-T01', 'TRIG.RT', '', [])), 'a student cannot open samples');

console.log('7. the path never limits the teacher');
check(call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.ANGLE'], 'E', '', '').ok, 'Practise with teacher on a sub-skill outside the path');
check(call('hwPublish', TEACHER, { title: 'x', target: 'st:FX-T01', qids: ['FX-006'], due: '2099-01-01' }).ok !== false, 'an assignment with any question');
console.log('\n' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
