// #86 server side (made-up FX1, Apps Script mock) — copy of SML v0.23.0 (#126): the teacher-side prefetch tsLiveNext (teacher
// only, read only, = what the student's Next opens: Assign next first, else Up next #1; key + hint for the teacher), Refresh
// with `have` (the student on a question the screen holds → live info only: no question, no key, no hint; else the full
// question = the server wins), "Q<n>" on Present, Present payload still without key / level / code.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const writes = ev => ev.filter(e => e.t === 'write' || e.t === 'clear');
const fast = { sec: 30, answer_sec: 25 }, ST = 'FX-T01';

console.log('1. tsLiveNext = the question the student\'s Next opens (read only, teacher only)');
check(call('tsStart', TEACHER, ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '').ok, 'session started');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
let q = call('nextQuestion', ST, { teacher: sid });
let agree = 0;
for (let i = 0; i < 4; i++) {
  const ev = g.record(), rows0 = T('Attempts').length;
  const pn = call('tsLiveNext', TEACHER, ST, q.q.qid); g.stopRecord();
  if (i === 0) {
    check(pn.ok && pn.q && pn.qid === pn.q.qid && pn.answer && pn.answer.html !== undefined && 'hint_html' in pn && pn.difficulty, 'the next question + its key + hint (teacher) (' + pn.qid + ')');
    check(writes(ev).length === 0 && !ev.some(e => e.t === 'lock') && T('Attempts').length === rows0, 'read only: 0 Sheet writes, no lock, no attempt made');
  }
  call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);
  const nx = call('nextQuestion', ST, { teacher: sid, after: q.q.qid, from: q.attempt_id });
  if (nx.ok && nx.q.qid === pn.qid) agree++;
  q = nx;
}
check(agree === 4, 'the student\'s Next opened the prefetched question ' + agree + '/4 times');
const other = ['FX-001', 'FX-002', 'FX-003', 'FX-004', 'FX-005', 'FX-006'].find(x => x !== q.q.qid && T('Questions').find(r => r.qid === x && /^TRIG\.RT\.(LABEL|SIDE_NUM)$/.test(r.subskill)));
call('tsAssignNext', TEACHER, ST, other);
check(call('tsLiveNext', TEACHER, ST, q.q.qid).qid === other, 'after Assign next: the prefetch is the teacher\'s question (' + other + ')');
check(/LOGIN/.test(err('tsLiveNext', 'wrong', ST, q.q.qid)), 'a wrong teacher code → refused');
check(/LOGIN|STUDENT/i.test(err('tsLiveNext', ST, ST, q.q.qid)), 'a student code → refused');
check(call('tsLiveNext', TEACHER, 'FX-T03', 'x').ok === false, 'no open practice → nothing');

console.log('2. Refresh with `have`');
const full = call('tsLive', TEACHER, ST, 'control', []);
check(full.current.q && full.current.answer && full.current.qid === q.q.qid && !full.current.same, 'have = [] → the full question + key');
const slim = call('tsLive', TEACHER, ST, 'control', ['FX-999', q.q.qid]);
check(slim.current.same === true && !('q' in slim.current) && !('answer' in slim.current) && !('hint_html' in slim.current) && slim.current.attempt_id === q.attempt_id && 'typed' in slim.current && Array.isArray(slim.current.tries) && slim.upnext,
  'the student is on a question the screen holds → live info only (attempt, tries, typed, Up next; no question, no key, no hint)');
const other2 = call('tsLive', TEACHER, ST, 'control', ['FX-999']);
check(other2.current.q && !other2.current.same, 'the student moved to a question the screen does not hold → the full question (server wins)');
const pr = call('tsLive', TEACHER, ST, 'present', [q.q.qid]), prf = call('tsLive', TEACHER, ST, 'present', []);
const bad = o => JSON.stringify(o).match(/"(answer|hint_html|difficulty|lv|k|key|code|student_code|level)"\s*:/);
check(pr.current.same && !pr.current.q && !bad(pr) && !bad(prf) && prf.current.q && !('answer' in prf.current), 'Present: slim or full, never a key / hint / code / level field (' + ((bad(pr) || bad(prf) || [])[1] || 'none') + ')');
check(prf.current.no === T('Attempts').filter(a => a.session_id === sid).length && prf.current.no >= 5, '"Q' + prf.current.no + '" = the question number in this practice');
let ev = g.record(); call('tsLive', TEACHER, ST, 'present', [q.q.qid]); call('tsLive', TEACHER, ST, 'control', [q.q.qid]); g.stopRecord();
check(writes(ev).length === 0 && !ev.some(e => e.t === 'lock'), 'Refresh with have: still read only');
console.log('\n' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
