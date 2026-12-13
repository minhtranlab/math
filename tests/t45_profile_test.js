// #45 Student profile (Minh 01/12, BRAIN §5 #72; idea copied from SML's student profile): one read-only call with header,
// skills, what to go over, activity, answers log, mistakes; Edit (name / classes / active); Change code = every tab renamed
// in one locked operation, all history kept, refused for a used code / the teacher code. Apps Script mock + made-up FX1.
const { createGas } = require('./gas');
const { initialTabs, LIB, LIB_ID, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const tabs = initialTabs(); tabs.Classes = [['class_id', 'name', 'student_codes', 'active', 'created_in', 'note'], ['C-TRIG', 'Trig group', 'FX-T01, FX-T03', 'Yes', 'sheet', ''], ['C-B', 'Group B', 'FX-T01', 'Yes', 'sheet', '']];
const g = createGas(require('./paths').APP, tabs, { libDir: LIB, libId: LIB_ID });
g.ctx.console = { log() {}, warn() {}, error: console.error, info() {} };
if (!/done/.test(g.admin('doUpdate').status)) throw new Error('update failed');
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const wrong = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? ['A', 'B', 'C', 'D'].find(x => x !== k) : '9.99'; };
const ST = 'FX-T03', fast = { sec: 15, answer_sec: 10 };

console.log('make some history for Pat (FX-T03)');
// practice: one right, one wrong twice (with a hint), a Review item
let q = call('nextQuestion', ST, {}); call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, false);
q = call('nextQuestion', ST, {}); call('useHint', ST, q.attempt_id);
call('submitTry', ST, q.attempt_id, wrong(q.q.qid), { sec: 3, answer_sec: 2 }, false); call('submitTry', ST, q.attempt_id, wrong(q.q.qid), fast, false);
call('askTeacher', ST, { attempt_id: q.attempt_id, qid: q.q.qid }, true, 'why?');
// Practise with teacher: a session with one right answer, then closed
call('tsStart', TEACHER, ST, ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
const sess = T('Teacher_Sessions').slice(-1)[0].session_id;
q = call('nextQuestion', ST, { teacher: sess }); call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, false);
call('tsClose', TEACHER, sess);
// an assignment, submitted
const pub = call('hwPublish', TEACHER, { title: 'Pat HW', target: 'st:' + ST, qids: ['FX-001', 'FX-002'], due: '2099-01-01' });
const set = call('hwStart', ST, pub.assignment_id, 'dev1');
call('hwSubmit', ST, set.set_id, { copy: set.copy, state: { ans: { 'FX-001': key('FX-001'), 'FX-002': '9' }, t: { 'FX-001': 20, 'FX-002': 20 }, at: { 'FX-001': 10, 'FX-002': 10 } } });

console.log('profile: one call, everything');
check(/^LOGIN/.test(err('studentProfile', 'FX-T01', ST)), 'a student code cannot open a profile');
call('studentProfile', TEACHER, ST);
const ev = g.record(); let p = call('studentProfile', TEACHER, ST); g.stopRecord();
check(!ev.some(e => e.t === 'write' || e.t === 'clear'), 'the profile writes nothing (read-only; only a pending assignment post, like the other teacher pages)');
check(p.student.name === 'Pat Path' && p.student.code === ST && p.student.classes.join() === 'Trig group' && p.student.path_n > 0 && p.student.last, 'header: name · code · classes · path · last active (' + p.student.last + ')');
const lab = p.skills.find(u => u.id === 'TRIG.RT.LABEL');
check(p.skills.every(u => u.n || u.mix_wrong || (u.on_path && !u.started)) && p.skills.every(u => u.topic) && lab && lab.n >= 1 && lab.first_pc !== null && lab.position >= 0 && lab.last, '#71 skills: every sub-skill WORKED on + #216 the path ones not started yet (with its topic) — ladder position, first-try %, n, last practised');
const tot = p.skills.reduce((s, u) => ({ hints: s.hints + u.hints, w2: s.w2 + u.wrong2, n: s.n + u.n }), { hints: 0, w2: 0, n: 0 });
check(tot.hints >= 1 && tot.w2 >= 1, 'skills: hints + wrong twice counted');
check(p.skills.some(u => u.rushed >= 1), 'skills: a 3-s first answer counts as rushed');
check(p.review.length >= 1 && p.asks.some(a => a.note === 'why?'), 'What to go over: open Review + open Asks');
check(Array.isArray(p.tips) && p.tips.length >= 1, 'What to go over: the result-page tips (' + p.tips.map(t => t.label).join(', ') + ')');
check(p.days.length >= 1 && p.days[0].day && p.days[0].n >= 2, 'Activity: practice by day (→ Summary)');
check(p.sessions.length === 1 && p.sessions[0].session_id === sess && p.sessions[0].n === 1 && p.sessions[0].right1 === 1, 'Activity: the Practise-with-teacher session (1/1)');
check(p.assignments.length === 1 && p.assignments[0].title === 'Pat HW' && p.assignments[0].first_try === 1 && p.assignments[0].n === 2, 'Activity: assignment with First Try 1/2');
check(p.log.length >= 5 && p.log.every(r => r.at && r.qid && r.result) && p.log.some(r => r.hint) && p.log.some(r => r.kind === 'assignment'), 'Answers log: ' + p.log.length + ' answers (practice, teacher, assignment) with hint / result');
check(p.mistakes.length >= 1 && p.mistakes.every(m => m.n >= 1 && m.n === m.auto + m.teacher && m.last7 + m.prev7 <= m.n), 'Mistakes: counts by type with last 7 days / the 7 days before');
check(!/"key"|accepted/.test(JSON.stringify(p)), 'no answer key in the profile payload');
const sm = call('studentSummary', TEACHER, ST, { session: sess });
check(sm.n === 1 && sm.first_try === 1, 'See summary (session) from the profile');
check(/^LOGIN/.test(err('studentSummary', ST, ST, {})), 'a student cannot read summaries through the teacher call');

console.log('edit');
p = call('studentEdit', TEACHER, ST, { name: 'Pat P.', classes: ['C-B'], active: true });
check(p.student.name === 'Pat P.' && T('Students').find(r => r.student_code === ST).name === 'Pat P.', 'name saved');
check(p.student.classes.join() === 'Group B' && T('Classes').find(r => r.class_id === 'C-TRIG').student_codes === 'FX-T01' && /FX-T03/.test(T('Classes').find(r => r.class_id === 'C-B').student_codes), 'classes: out of Trig group, into Group B');
check(/Type a name/.test(err('studentEdit', TEACHER, ST, { name: '  ' })), 'empty name refused');

console.log('change code keeps every row');
const TABS = ['Students', 'Paths', 'Skill_Status', 'Attempts', 'Tries', 'Hints', 'Review', 'Level_Overrides', 'Teacher_Sessions', 'Sets', 'Responses', 'Asks'];
const before = {}; TABS.forEach(t => { const r = T(t); before[t] = { all: r.length, mine: r.filter(x => x.student_code === ST).length }; });
const asg0 = T('Assignments').find(a => a.assignment_id === pub.assignment_id).target_id;
check(/already used/.test(err('studentRenameCode', TEACHER, ST, 'FX-T01')), 'a code already used → refused');
check(/teacher code/.test(err('studentRenameCode', TEACHER, ST, TEACHER)), 'the teacher code → refused');
check(/4–20/.test(err('studentRenameCode', TEACHER, ST, 'a b')), 'a bad code → refused');
const ev2 = g.record(); const r = call('studentRenameCode', TEACHER, ST, 'pat-new'); g.stopRecord();
const NEW = 'PAT-NEW';
check(r.student.code === NEW && r.old_code === ST, 'renamed FX-T03 → PAT-NEW (typed lower case, saved upper case)');
let ok = true, lines = [];
TABS.forEach(t => { const rows = T(t), old = rows.filter(x => x.student_code === ST).length, nw = rows.filter(x => x.student_code === NEW).length;
  if (rows.length !== before[t].all || old !== 0 || nw !== before[t].mine) ok = false; if (before[t].mine) lines.push(t + ' ' + nw); });
check(ok, 'every tab: same number of rows, no row left with the old code, all moved (' + lines.join(' · ') + ')');
check(asg0 === ST && T('Assignments').find(a => a.assignment_id === pub.assignment_id).target_id === NEW, 'a student assignment\'s target moved too');
check(T('Classes').find(r => r.class_id === 'C-B').student_codes === 'FX-T01, ' + NEW, 'class member list updated');
const nCells = Object.values(r.renamed).reduce((a, b) => a + b, 0);
check(nCells === Object.values(before).reduce((a, b) => a + b.mine, 0) + 2, 'renamed cells = rows with the code + assignment + class (' + nCells + ')');
check(ev2.some(e => e.t === 'lock') && ev2.filter(e => e.t === 'write').length <= TABS.length + 2, 'one locked operation, one column write per tab (' + ev2.filter(e => e.t === 'write').length + ' writes)');
p = call('studentProfile', TEACHER, NEW);
check(p.sessions.length === 1 && p.assignments.length === 1 && p.log.length >= 5 && p.review.length >= 1 && p.asks.length >= 1, 'the profile under the new code shows the whole history');
check(/not found/.test(err('studentProfile', TEACHER, ST)), 'the old code is gone');
const lg = call('login', NEW, 'devX', false);
check(lg.ok && lg.student && lg.student.code === NEW, 'Pat logs in with the new code');
check(call('homeData', NEW).ok !== false, 'home works under the new code');
check(/^LOGIN|not/i.test(err('homeData', ST)), 'the old code no longer logs in');

console.log('\nt45 profile: ' + P + ' passed, ' + F + ' failed');
process.exit(F ? 1 : 0);
