// #226 + #226b (Đợt App E): placement "Don't know"; a skill with no in-unit prerequisite never starts at H; the next question
// prepared for EACH outcome (the save says which one, by qid — a shown question never changes); homework rows (a skill spread
// over its sub-skills, each row its own count + level); the student's levels for the rows; Close an assignment (answers
// kept); the answers log "Load more"; the profile's open assignments + skill ids; a grade 9 course sets Angles = Radians.
// Apps Script mock + made-up FX items only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const ST = 'FX-T03';

console.log('1. A3: a skill with no in-unit prerequisite starts at min(running level, M) — never H');
let t = 0; const row = (sub, lv, res, pace) => ({ status: 'done', subskill: sub, difficulty: lv, result: res, pace: pace || 'fast', finished_at: new Date(Date.UTC(2026, 11, 12, 0, 0, ++t)).toISOString(), _row: t, qid: 'q' + t });
function play(spec, answer) {
  const rows = []; let st;
  for (let n = 0; n < 60; n++) { st = X.plState_(spec, rows, null); if (st.done) break; rows.push(row(st.next.sub, st.next.level, answer(st.next) ? 'right_1' : 'wrong_2')); }
  return { rows, st };
}
const firstLv = (rows, sub) => (rows.find(r => r.subskill === sub) || {}).difficulty;
let pr = play({ skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b' }, { skill: 'C', rep: 'c' }] }, () => true);
check(firstLv(pr.rows, 'b') === 'M' && firstLv(pr.rows, 'c') === 'M', 'all right, no prerequisites: B and C start at M (the running level is H) · ' + pr.rows.map(r => r.subskill + ':' + r.difficulty).join(' '));
pr = play({ skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b', prereq: ['A'] }] }, () => true);
check(firstLv(pr.rows, 'b') === 'H', 'a skill WITH a prerequisite still starts at the running level (H here)');
pr = play({ skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b' }] }, () => false);
check(firstLv(pr.rows, 'b') === 'E', 'all wrong: the running level E is lower than M → E');

console.log('2. A1: "Don\'t know" (placement only) = wrong, no second try, shown as don\'t know');
const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.SIDE_NUM', 'TRIG.AP.ELEV', 'TRIG.BR.READ', 'TRIG.BR.SCALE', 'TRIG.BR.BACK'];
call('teacherSetPath', TEACHER, ST, SUBS, true, '');
const units = { names: { '1': 'Pythagoras', '2': 'Trigonometry' }, subs: {} };
SUBS.forEach((u, i) => { units.subs[u] = [/^PYTH/.test(u) ? '1' : '2', i + 1]; });
g.fresh(); X.dataUpdate_(X.TAB.STUDENTS, X.findStudent_(ST)._row, { path_units: JSON.stringify(units) });
const su = call('plSetup', TEACHER, ST), pa = call('plAssign', TEACHER, ST, su.units[1].unit, '');
const stt = call('hwStart', ST, pa.assignment_id, 'test');
let q = call('nextQuestion', ST, { hw: stt.set_id });
let r = call('submitTry', ST, q.attempt_id, 'anything', { n: 1, sec: 9 }, null, { hw: stt.set_id, device: 't', dont_know: true });
let A = T('Attempts').find(a => a.attempt_id === q.attempt_id);
const tries = T('Tries').filter(x => x.attempt_id === q.attempt_id);
check(r.ok && r.finished && !r.correct && A.status === 'done' && A.result === 'dont_know' && tries.length === 1 && tries[0].answer === "(don't know)", 'one tap: finished, result dont_know, one try "(don\'t know)"');
check(X.plAns_(A) === 'W', 'the ladder reads it as wrong (W)');
check(r.next && r.next.from === q.attempt_id && r.next.ok, 'the next question comes with the save');
const plv = call('plResult', TEACHER, stt.set_id);
check(JSON.stringify(plv).indexOf('dont_know') >= 0, 'the teacher\'s result table has it (result dont_know → shown "don\'t know")');

console.log('3. #226b the next question for EACH outcome; the save names the server\'s choice');
q = call('nextQuestion', ST, { hw: stt.set_id });
const br = call('nextBranches', ST, { hw: stt.set_id, after: q.q.qid, device: 't' });
check(br.ok && ['F', 'N', 'S', 'R2', 'W'].every(c => c in br.b) && br.list.length >= 2 && br.list.every(p => p.k && /^A/.test(p.attempt_id) && p.branch && p.q && p.q.qid), '#226c branches: F / N / S / R2 / W, each with its key + attempt id: ' + JSON.stringify(br.b));
const nAtt = T('Attempts').length;
check(T('Attempts').length === nAtt && T('Attempts').filter(a => a.status === 'open' && a.scope === 'hw:' + stt.set_id).length === 1, 'nothing written by the branches');
const wantW = br.b.W;
r = call('submitTry', ST, q.attempt_id, '999', { n: 1, sec: 20 }, false, { hw: stt.set_id, device: 't', have: br.list.map(p => p.q.qid) });
r = call('submitTry', ST, q.attempt_id, '998', { n: 2, sec: 20 }, false, { hw: stt.set_id, device: 't', have: br.list.map(p => p.q.qid) });
check(r.finished && r.next && r.next.slim === wantW && !r.next.q && r.next.k && r.next.attempt_id, 'wrong twice → the save\'s next is the W branch (' + wantW + '): only its qid + key + attempt (the page has the content) · got ' + JSON.stringify(r.next && { slim: r.next.slim, q: r.next.q && r.next.q.qid, ok: r.next.ok, msg: r.next.msg }));
q = call('nextQuestion', ST, { hw: stt.set_id, from: q.attempt_id });
check(q.ok && q.q.qid === wantW && q.attempt_id === r.next.attempt_id, 'Next opens exactly that question');
const br2 = call('nextBranches', ST, { hw: stt.set_id, after: q.q.qid });
r = call('submitTry', ST, q.attempt_id, key(q.q.qid), { n: 1, sec: 8 }, true, { hw: stt.set_id, device: 't', have: [] });
if (r.hw && r.hw.set_done) check(br2.b.F === '' && br2.b.N === '', 'right → the placement ends: the right branches said so (no question)');
else check(r.next && r.next.q && !r.next.slim && [br2.b.F, br2.b.N].indexOf(r.next.q.qid) >= 0, 'right fast, no branch held → the full question (one of the right branches: ' + (r.next && r.next.q && r.next.q.qid) + ' · ' + JSON.stringify(br2.b) + ')');
check(!call('nextBranches', ST, { teacher: 'x', after: 'y' }).ok && !call('nextBranches', ST, { pset: 'x' }).ok, 'never for Practice with teacher, never without the open question (#265: own practice has branches too)');

console.log('4. D9: homework rows — a skill = n spread over its sub-skills; a sub-skill = its own row; each its own level');
const tree = call('hwBuilder', TEACHER, 'st:' + ST, true, '', '', false);
check(tree.levels && typeof tree.levels === 'object' && 'path_filter' in tree, 'builder: the student\'s levels + path filter (' + JSON.stringify(tree.levels) + ')');
const sk = tree.tree2.flatMap(t => t.skills).find(k => k.subs.filter(u => u.n_live).length >= 2);
const liveSubs = sk.subs.filter(u => u.n_live).map(u => u.id);
const other = tree.tree2.flatMap(t => t.skills).find(k => k.id !== sk.id && k.subs.some(u => u.n_live)).subs.find(u => u.n_live).id;
const pub = call('hwPublish', TEACHER, { mode: 'adaptive', title: 'Rows', target: 'st:' + ST, rows: [{ type: 'skill', id: sk.id, n: 5, level: 'M' }, { type: 'sub', id: other, n: 3, level: 'H' }] });
const AS = T('Assignments').find(a => a.assignment_id === pub.assignment_id), spec = JSON.parse(AS.spec);
const inSkill = liveSubs.reduce((s, u) => s + (spec.subs[u] || 0), 0);
check(pub.n === 8 && inSkill === 5 && spec.subs[other] === 3, 'total 8: the skill row\'s 5 spread over its ' + liveSubs.length + ' sub-skills (' + liveSubs.map(u => spec.subs[u] || 0).join('+') + '), the sub-skill row 3');
check(Math.max(...liveSubs.map(u => spec.subs[u] || 0)) - Math.min(...liveSubs.slice(0, 5).map(u => spec.subs[u] || 0)) <= 1, 'spread evenly (differ by at most 1)');
check(liveSubs.every(u => spec.lv[u] === 'M') && spec.lv[other] === 'H' && spec.rows.length === 2, 'levels per row: the skill\'s sub-skills M, the sub-skill H; rows kept');
const sp = X.hwaSpec_(AS);
check(sp.subs.find(u => u.id === other).level === 'H' && sp.subs.find(u => u.id === liveSubs[0]).level === 'M', 'the adaptive rule starts each sub-skill at its row\'s level');
const pub1 = call('hwPublish', TEACHER, { mode: 'adaptive', target: 'st:' + ST, rows: [{ type: 'skill', id: sk.id, n: 1, level: 'E' }] });
check(pub1.n === 1 && Object.keys(JSON.parse(T('Assignments').find(a => a.assignment_id === pub1.assignment_id).spec).subs).length === 1, 'fewer questions than sub-skills: the first ones get one each');

console.log('5. D11: Close — the student no longer sees it, the answers are kept');
const hs = call('hwStart', ST, pub.assignment_id, 't'); let hq = call('nextQuestion', ST, { hw: hs.set_id });
call('submitTry', ST, hq.attempt_id, key(hq.q.qid), { n: 1, sec: 10 }, true, null);
let prof = call('studentProfile', TEACHER, ST, true);
check(prof.asg_open.some(a => a.assignment_id === pub.assignment_id && a.started), 'the student page lists it as open (started)');
call('hwSetStatus', TEACHER, pub.assignment_id, 'close');
check(!call('homeData', ST).assigned.some(h => h.assignment_id === pub.assignment_id), 'closed → not on the student\'s Home');
check(T('Attempts').some(a => a.attempt_id === hq.attempt_id && a.status === 'done'), 'the answers are kept');
prof = call('studentProfile', TEACHER, ST, true);
check(!prof.asg_open.some(a => a.assignment_id === pub.assignment_id) && call('hwList', TEACHER, true).past.some(a => a.assignment_id === pub.assignment_id), 'gone from the open list; in the list\'s past (Reopen there)');
check(prof.skills.length && prof.skills.every(u => 'skill_id' in u) && prof.skills.some(u => u.skill_id), 'profile skills carry skill_id (for the Skills box ticks)');

console.log('6. C8: answers log "Load more"');
const lm = call('studentLogMore', TEACHER, ST, 0);
check(lm.ok && Array.isArray(lm.log) && lm.log.length === Math.min(prof.log_total, 200) && typeof lm.more === 'boolean', 'studentLogMore(offset 0) → ' + lm.log.length + ' rows (log_total ' + prof.log_total + ')');
check(call('studentLogMore', TEACHER, ST, prof.log_total).log.length === 0, 'past the end → none');

console.log('7. #226b a grade 9 course sets Angles = Radians (still editable)');
const course = l => X.PRESETS_.courses.find(c => c.label === l);
['G9 Extended', 'SSIS G9 GSP'].forEach((l, i) => {
  const c = 'FX-T0' + (i + 1); call('teacherSetAngles', TEACHER, c, 'degrees');
  const rr = call('teacherSetPath', TEACHER, c, course(l).subs.slice(0, 5), true, '', course(l).id);
  check(rr.angles === 'radians' && T('Students').find(s => s.student_code === c).angles === 'radians', l + ' → Angles radians');
});
const g10 = call('teacherSetPath', TEACHER, 'FX-T02', course('G10 Further').subs.slice(0, 5), true, '', course('G10 Further').id);
check(g10.angles === 'radians', 'another course leaves Angles as it is (radians stays)');
call('teacherSetAngles', TEACHER, 'FX-T02', 'degrees');
const ap = call('teacherSetPath', TEACHER, 'FX-T02', course('AP Precalculus').subs.slice(0, 5), true, '', course('AP Precalculus').id);
check(ap.angles === '' && T('Students').find(s => s.student_code === 'FX-T02').angles === '', 'a non-G9 course does not set radians (degrees stays)');

console.log(`\nt226_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
