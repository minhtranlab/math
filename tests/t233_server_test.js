// #233 (#232b) a course may carry a list of items it leaves out ("exclude"): never served to a student whose path is that
// course (practice, practice sets, homework — Fixed list, adaptive / Fixed rows — placement, Mixed). Made-up FX items + a
// made-up course; the real G9 Extended course carries 24 left-out IDs (IDs only in the repo).
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const done = (q, o) => { for (let n = 1; n <= 2; n++) call('submitTry', 'FX-T03', q.attempt_id, '98765', { sec: 20, n }, false, Object.assign({ device: 'd' }, o || {})); };
const ST = 'FX-T03', OTHER = 'FX-T01', SUB = 'PYTH.THM.SIDE', SUB2 = 'TRIG.RT.SIDE_NUM';

console.log('1. the real presets: G9 Extended leaves out 24 items (IDs only); other courses none');
const g9 = X.PRESETS_.courses.find(c => c.label === 'G9 Extended');
check(g9 && g9.subs.length === 142 && (g9.exclude || []).length === 24 && g9.exclude.every(q => /^(NUM1-MIX(CORE|ALL)-[EMH]\d\d|X0580-\d\d-\d{3})$/.test(q)), 'G9 Extended: 142 sub-skills (#271 + Probability v2 + #299 ALG.INEQ ×3), 24 left-out NUM.MIX items');
check(X.PRESETS_.courses.filter(c => c !== g9).every(c => !c.exclude), 'no other course leaves anything out');
check(g9.subs.includes('GEO2.MIX.ALL') && !!X.skillIdx_().sub['GEO2.MIX.ALL'], 'the new Mixed GEO2.MIX.ALL is a sub-skill and in the course');

console.log('2. a made-up course with left-out items');
g.fresh();
const all = X.livePool_().filter(r => r.subskill === SUB || r.subskill === SUB2);
const E5 = all.filter(r => r.subskill === SUB && r.difficulty === 'E').map(r => r.qid), out = E5.slice(0, 4).concat(all.filter(r => r.subskill === SUB2).map(r => r.qid).slice(0, 6));
X.PRESETS_.courses.push({ id: 'c99', label: 'Test course', subs: [SUB, SUB2], exclude: out });
call('teacherSetPath', TEACHER, ST, [SUB, SUB2], true, null, '');
g.fresh();
check(X.pathName_(X.findStudent_(ST), X.pathSubskills_(ST)) === 'Test course', 'the student\'s path = the course (name "Test course")');
const pool = () => { g.fresh(); return X.withStu_(ST, null, X.livePool_).map(r => r.qid); };
const p1 = pool(), p0 = (() => { g.fresh(); return X.withStu_(OTHER, null, X.livePool_).map(r => r.qid); })();
check(out.every(q => !p1.includes(q)) && p1.length > 0, 'the student\'s pool: none of the ' + out.length + ' left-out items (' + p1.length + ' left)');
check(out.every(q => p0.includes(q)), 'another student (not on the course): every item, the left-out ones too');

console.log('3. served: practice, practice set, homework (Fixed list, Fixed + Adaptive rows), placement pool');
const served = [];
for (let i = 0; i < 8; i++) { const q = call('nextQuestion', ST, { sub: SUB, device: 'd' }); if (q && q.q) { served.push(q.q.qid); done(q); } }
check(served.length && served.every(q => !out.includes(q)), 'practice (' + served.length + ' questions): no left-out item');
const ps = call('psStart', ST, [SUB, SUB2], 5, 'd'), psq = [];
for (let i = 0; i < 5; i++) { const q = call('nextQuestion', ST, { ps: ps.set_id, device: 'd' }); if (!q || !q.q) break; psq.push(q.q.qid); done(q, { ps: ps.set_id }); }
check(psq.length && psq.every(q => !out.includes(q)), 'practice set (' + psq.length + '): no left-out item');
const b = call('hwBuilder', TEACHER, 'st:' + ST, true, '', '', false), sub1 = b.tree.flatMap(t => t.skills.flatMap(k => k.subs)).find(s => s.id === SUB);
const b0 = call('hwBuilder', TEACHER, 'st:' + OTHER, true, '', '', false), sub0 = b0.tree.flatMap(t => t.skills.flatMap(k => k.subs)).find(s => s.id === SUB);
check(sub1 && sub0 && sub0.count.E === 5 && sub1.count.E === 1, 'homework builder (Fixed list): Easy items offered for the student ' + (sub1 && sub1.count.E) + ' (4 left out), for another student ' + (sub0 && sub0.count.E));
const hw = call('hwPublish', TEACHER, { mode: 'adaptive', how: 'fixed', title: 'T233', target: 'st:' + ST, rows: [{ type: 'sub', id: SUB, n: 4, levels: ['E'] }] });
const s = call('hwStart', ST, hw.assignment_id, 'd'), hq = [];
for (let i = 0; i < 4; i++) { const q = call('nextQuestion', ST, { hw: s.set_id, device: 'd' }); if (!q || !q.q) break; hq.push(q.q.qid); done(q, { hw: s.set_id }); }
check(hq.length && hq.every(q => !out.includes(q)), 'homework (Fixed rows, E only — 1 E item left): ' + hq.join(', '));
const hwa = call('hwPublish', TEACHER, { mode: 'adaptive', how: 'adaptive', title: 'T233 a', target: 'st:' + ST, rows: [{ type: 'sub', id: SUB2, n: 5, levels: ['E', 'M', 'H'] }] });
const s2 = call('hwStart', ST, hwa.assignment_id, 'd'), aq = [];
for (let i = 0; i < 5; i++) { const q = call('nextQuestion', ST, { hw: s2.set_id, device: 'd' }); if (!q || !q.q) break; aq.push(q.q.qid); done(q, { hw: s2.set_id }); }
check(aq.length && aq.every(q => !out.includes(q)), 'homework (Adaptive, ' + aq.length + '): no left-out item');
g.fresh(); const plPool = X.withStu_(ST, null, () => X.livePool_().filter(r => X.startable_(r))).map(r => r.qid);
check(out.every(q => !plPool.includes(q)), 'placement pool (as plPick_ reads it): no left-out item');

console.log('4. path off → every item again; a customized path of the course → still left out');
call('teacherSetPath', TEACHER, ST, [SUB, SUB2], false, null, ''); g.fresh();
check(out.every(q => pool().includes(q)), 'path off: the left-out items are back (no course in force)');
X.PRESETS_.courses[X.PRESETS_.courses.length - 1].units = { names: { '0': 'U' }, subs: { [SUB]: ['0', 1], [SUB2]: ['0', 2] } };
call('teacherSetPath', TEACHER, ST, [SUB], true, null, 'c99'); g.fresh();
check(/Test course \(customized\)/.test(X.pathName_(X.findStudent_(ST), X.pathSubskills_(ST))) && E5.slice(0, 4).every(q => !pool().includes(q)), 'customized from the course (its units): "Test course (customized)", the left-out items stay out');

console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
