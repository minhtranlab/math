// #219 helper-tool signals (server): kept per try (Tries) and per question (Attempts / Responses); the teacher sees ⚠
// (session report, homework result, placement result, Control live); a student's own result never carries it; scores unchanged.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n), att = id => T('Attempts').find(a => a.attempt_id === id);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '98765'; };
const ST = 'FX-T03', SUB = 'TRIG.RT.LABEL';

console.log('1. the words kept');
g.fresh();
check(X.helperKinds_('shot, panel,evil,drag') === 'shot,drag,panel' && X.helperKinds_(['away', 'x']) === 'away' && X.helperKinds_('') === '', 'only shot / drag / panel / away are kept (in that order)');
const tm = X.timing_({ sec: 30, helper_n: 3, helper_kinds: 'shot,drag', helper_sec: 12 });
check(tm.helper_n === 3 && tm.helper_kinds === 'shot,drag' && tm.helper_sec === 12 && X.timing_(20).helper_n === 0, 'timing: helper_n / kinds / sec (old pages: none)');

console.log('2. own practice: per try + per question, scores unchanged');
let q = call('nextQuestion', ST, { subskill: SUB });
let r1 = call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), { sec: 25, n: 1, helper_n: 2, helper_kinds: 'shot,panel', helper_sec: 9 }, false);
let r2 = call('submitTry', ST, q.attempt_id, key(q.q.qid), { sec: 15, n: 2, helper_n: 1, helper_kinds: 'drag' }, true);
const tr = T('Tries').filter(t => t.attempt_id === q.attempt_id);
check(tr.length === 2 && Number(tr[0].helper_n) === 2 && tr[0].helper_kinds === 'shot,panel' && Number(tr[0].helper_sec) === 9 && Number(tr[1].helper_n) === 1 && tr[1].helper_kinds === 'drag', 'Tries: helper_n / helper_kinds / helper_sec per try');
const a1 = att(q.attempt_id);
check(Number(a1.helper_n) === 3 && a1.helper_kinds === 'shot,drag,panel' && Number(a1.helper_sec) === 9, 'Attempts: the question\'s total (3 · shot,drag,panel · 9 s)');
check(r2.correct && a1.result === 'right_2', 'the score is unchanged (right on the 2nd try = right_2)');
const q2 = call('nextQuestion', ST, { subskill: SUB });
call('submitTry', ST, q2.attempt_id, key(q2.q.qid), { sec: 10, n: 1 }, true);
check(!att(q2.attempt_id).helper_n, 'no signal → nothing stored');

console.log('3. reports: the teacher sees it, the student never');
const tsum = call('studentSummary', TEACHER, ST, { day: X.fmtDate_(new Date(), 'yyyy-MM-dd') });
const cell = (tsum.report || {}).cells && tsum.report.cells.find(c => c.aid === q.attempt_id);
check(cell && cell.helper && cell.helper.n === 3 && cell.helper.kinds === 'shot,drag,panel', 'teacher\'s view of the day: the cell carries helper {n: 3, kinds}');
const ssum = call('practiceSummary', ST, { own: true });
check(ssum.report.cells.length >= 2 && ssum.report.cells.every(c => !('helper' in c)), 'the student\'s own summary: no helper at all (not even hidden)');

console.log('4. Practice with teacher: the Control live shows ⚠ at once');
call('tsStart', TEACHER, 'FX-T01', [SUB], 'E', '', '', 'steady', '');
const sid = X.tsActiveFor_('FX-T01').session_id;
const tq = call('nextQuestion', 'FX-T01', { teacher: sid });
let live = call('tsLive', TEACHER, 'FX-T01', 'control', []);
check(live.current && !live.current.helper, 'before: no ⚠');
call('helperPing', 'FX-T01', tq.attempt_id, 'shot'); call('helperPing', 'FX-T01', tq.attempt_id, 'panel'); call('helperPing', 'FX-T01', tq.attempt_id, 'nonsense');
live = call('tsLive', TEACHER, 'FX-T01', 'control', []);
check(live.current.helper && live.current.helper.n === 2 && live.current.helper.kinds === 'shot,panel' && /^\d\d:\d\d$/.test(live.current.helper.at), 'helperPing ×2 (+1 unknown, dropped) → current.helper {2, shot,panel, at HH:mm}');
const pres = call('tsLive', TEACHER, 'FX-T01', 'present', []);
check(!pres.current || !pres.current.helper, 'the shared screen (Present) never shows it');
call('submitTry', 'FX-T01', tq.attempt_id, key(tq.q.qid), { sec: 12, n: 1, helper_n: 2, helper_kinds: 'shot,panel' }, true);
const ss = call('studentSummary', TEACHER, 'FX-T01', { session: sid });
check(ss.report.cells[0].helper && ss.report.cells[0].helper.n === 2, 'the session report (teacher): ⚠ on that question');

console.log('5. Fixed homework: the set\'s state → Responses; the result view');
const pub = call('hwPublish', TEACHER, { title: 'HW 219', target: 'st:' + ST, topics: [], qids: ['FX-001', 'FX-002'], due: '2099-01-01' });
const set = call('hwStart', ST, pub.assignment_id, 'd');
call('hwSave', ST, set.set_id, { state: { ans: { 'FX-001': key('FX-001') }, t: { 'FX-001': 20 }, cur: 1, hp: { 'FX-001': { n: 2, k: 'away,shot,bad', s: 40 }, 'FX-999': { n: 5, k: 'shot' } } } });
const saved = JSON.parse(T('Sets').find(s => s.set_id === set.set_id).state_json || '{}');
check(saved.hp && saved.hp['FX-001'] && saved.hp['FX-001'].k === 'shot,away' && !saved.hp['FX-999'], 'saved state: hp cleaned (known words, only the set\'s questions)');
const sub = call('hwSubmit', ST, set.set_id, { state: { ans: { 'FX-001': key('FX-001'), 'FX-002': wrongOf('FX-002') }, t: { 'FX-001': 20, 'FX-002': 30 }, cur: 1, hp: saved.hp } });
const rs = T('Responses').filter(r => r.set_id === set.set_id);
const r1r = rs.find(r => r.qid === 'FX-001'), r2r = rs.find(r => r.qid === 'FX-002');
check(Number(r1r.helper_n) === 2 && r1r.helper_kinds === 'shot,away' && Number(r1r.helper_sec) === 40 && !r2r.helper_n, 'Responses: FX-001 helper 2 · shot,away · 40 s; FX-002 none');
check((sub.report || sub.result && sub.result.report || {}).cells ? ((sub.report || sub.result.report).cells.every(c => !('helper' in c))) : true, 'the student\'s result after Submit: no helper');
const sv = call('studentSummary', TEACHER, ST, { set: set.set_id });
check(sv.report.cells.find(c => c.qid === 'FX-001').helper.n === 2, 'the teacher\'s View result: ⚠ on Q1');
const sr = call('hwResult', ST, set.set_id);
check(sr.report.cells.every(c => !('helper' in c)), 'the student\'s My history → Open: no helper');

console.log('6. placement result (teacher)');
g.fresh();
const pst = X.plState_({ skills: [{ skill: 'K0', rep: SUB }] }, [{ status: 'done', subskill: SUB, difficulty: 'E', result: 'right_1', pace: 'fast', finished_at: new Date().toISOString(), qid: 'FX-001', helper_n: 1, helper_kinds: 'away', helper_sec: 30 }], null);
const pq = pst.skills[0].qs[0];
check(pq && pq.helper && pq.helper.n === 1 && pq.helper.kinds === 'away', 'the placement result\'s question: helper {1, away}');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
