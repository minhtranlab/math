// #71 server side (made-up FX1, Apps Script mock): seamless Next = peekNext (the next question's CONTENT, no key, nothing
// written) for a Home set and Practise with teacher — it matches what Next then opens; the teacher's review of a student's
// question (teacherReviewQuestion: key for the teacher, also for an assignment; never for a student's assignment review);
// Status grid / profile = worked sub-skills grouped topic → skill (no path).
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const fast = { sec: 30, answer_sec: 25 };
const ST = 'FX-T01';

console.log('1. a Home set: peek = what Next opens, no key, nothing written');
const ps = call('psStart', ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 5, 'dev1');
let q = ps.first; let agree = 0, n = 0;
for (let i = 0; i < 4; i++) {
  const rows0 = T('Attempts').length, tries0 = T('Tries').length;
  const pk = call('peekNext', ST, { pset: ps.pset_id, after: q.q.qid, device: 'dev1' });
  if (i === 0) {
    check(pk.ok && pk.peek && pk.q && !('k' in pk) && pk.attempt_id === '' && !JSON.stringify(pk).includes('"key"'), 'peek: content only (no k, no attempt id, no key)');
    check(T('Attempts').length === rows0 && T('Tries').length === tries0, 'peek writes nothing (Attempts ' + rows0 + ', Tries ' + tries0 + ')');
    check(pk.n === 5 && pk.pos === 2, 'peek carries "Question 2 of 5"');
  }
  call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);
  const nx = call('nextQuestion', ST, { pset: ps.pset_id, after: q.q.qid, from: q.attempt_id, device: 'dev1' });
  n++; if (nx.ok && nx.q.qid === pk.q.qid) agree++;
  q = nx;
}
check(agree === n, 'Next opened the peeked question ' + agree + '/' + n + ' times');

console.log('2. Practise with teacher: peek after the answer = Next; the teacher\'s Assign next wins');
check(call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '').ok, 'session started');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
let t = call('nextQuestion', 'FX-T03', { teacher: sid });
let tAgree = 0, tn = 0;
for (let i = 0; i < 3; i++) {
  call('submitTry', 'FX-T03', t.attempt_id, key(t.q.qid), fast, true);
  const pk = call('peekNext', 'FX-T03', { teacher: sid, after: t.q.qid });
  const nx = call('nextQuestion', 'FX-T03', { teacher: sid, after: t.q.qid, from: t.attempt_id });
  tn++; if (pk.ok && nx.q.qid === pk.q.qid) tAgree++;
  t = nx;
}
check(tAgree === tn, 'after the answer: Next opened the peeked question ' + tAgree + '/' + tn);
const pk2 = call('peekNext', 'FX-T03', { teacher: sid, after: t.q.qid });
const other = ['FX-001', 'FX-002', 'FX-003', 'FX-004'].find(x => x !== pk2.q.qid && x !== t.q.qid);
call('tsAssignNext', TEACHER, 'FX-T03', other);
call('submitTry', 'FX-T03', t.attempt_id, key(t.q.qid), fast, true);
const nx2 = call('nextQuestion', 'FX-T03', { teacher: sid, after: t.q.qid, from: t.attempt_id });
check(nx2.q.qid === other && nx2.q.qid !== pk2.q.qid, 'the teacher\'s Assign next after the peek → Next opens the teacher\'s question (' + other + '), the page swaps');
check(err('peekNext', 'NOPE-1', { teacher: sid, after: 'x' }) !== '' || !call('peekNext', 'NOPE-1', { teacher: sid }).ok, 'unknown student → no content');

console.log('3. the teacher\'s review of a student\'s question');
const done = T('Attempts').find(a => a.student_code === 'FX-T03' && a.status === 'done');
const tr = call('teacherReviewQuestion', TEACHER, 'FX-T03', { attempt_id: done.attempt_id });
check(tr.ok && tr.q.stem_html && tr.q.tries.length >= 1 && !!tr.q.key && !!tr.name, 'practice / session question: stem + tries + key (' + (tr.name || '') + ')');
check(/LOGIN/.test(err('teacherReviewQuestion', 'wrong', 'FX-T03', { attempt_id: done.attempt_id })), 'a wrong teacher code → refused');
call('hwPublish', TEACHER, { title: 'HW', target: 'st:' + ST, qids: ['FX-001', 'FX-002'], due: '2099-01-01' });
const asg = T('Assignments').slice(-1)[0].assignment_id, set = call('hwStart', ST, asg, 'dev1');
call('hwSubmit', ST, set.set_id, { copy: set.copy, state: { ans: { 'FX-001': 'A', 'FX-002': '1' }, t: { 'FX-001': 20, 'FX-002': 20 }, at: { 'FX-001': 10, 'FX-002': 10 } } });
const sv = call('reviewQuestion', ST, { set_id: set.set_id, qid: 'FX-002' }), tv = call('teacherReviewQuestion', TEACHER, ST, { set_id: set.set_id, qid: 'FX-002' });
check(!sv.q.key && tv.q.key && tv.q.kind === 'assignment', 'an assignment question: the student never sees the key, the teacher does');
check(/not found/i.test(err('teacherReviewQuestion', TEACHER, 'FX-T03', { set_id: set.set_id, qid: 'FX-002' })), 'another student\'s set → not found');

console.log('4. Status grid + profile: worked sub-skills, topic → skill');
const grid = call('teacherGrid', TEACHER, true);
check(grid.subs.length && grid.subs.every(u => u.topic === 'Trigonometry' && grid.students.some(s => grid.cells[s.code + '|' + u.id])), 'grid: every row = a sub-skill someone worked on, with its topic');
const prof = call('studentProfile', TEACHER, ST);
check(prof.skills.length && prof.skills.every(u => u.topic && (u.n || u.mix_wrong)), 'profile Skills: only worked sub-skills, each with its topic');

console.log(`\nt71 server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
