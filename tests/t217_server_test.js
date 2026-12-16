// #217 worked examples at the moment of need (server). Made-up FX items + made-up examples (fixtures/library/examples/FXEX.json).
//  A. first_meet on the first question of a sub-skill the student never answered — only with an example; own practice and
//     Practice with teacher (never homework / placement / review).
//  B. like: after the 2nd wrong try, a NEW question of the same sub-skill and level (the one handed out with the save is
//     replaced; the missed one stays wrong).
//  C. the teacher's Control: "is looking at an example" while it is open.  D. Examples_Log + "looked at n examples" in reports.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
g.admin && g.admin('doUpdate');
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n), att = id => T('Attempts').find(a => a.attempt_id === id);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrong = qid => { g.fresh(); const s = X.answerSpec_(X.libQuestion_(qid)); return s.y === 'mcq' || /^[A-D]$/.test(String(s.k[0])) ? (String(s.k[0]) === 'A' ? 'B' : 'A') : '98765'; };
const SUB = 'TRIG.RT.LABEL', NOEX = 'TRIG.RT.SIDE_DEN';

console.log('A. first meeting');
const q1 = call('nextQuestion', 'FX-T03', { subskill: SUB, device: 'd1' });
check(q1.ok && q1.first_meet === true && q1.n_ex === 2, 'the first question of a sub-skill never answered (it has 2 examples) → first_meet');
const q1b = call('nextQuestion', 'FX-T03', { subskill: SUB, device: 'd1' });
check(q1b.attempt_id === q1.attempt_id && q1b.first_meet === true, 'the same question opened again (not answered yet) → still first_meet');
const s1 = call('submitTry', 'FX-T03', q1.attempt_id, key(q1.q.qid), { sec: 20, n: 1 }, true, { subskill: SUB, device: 'd1' });
const q2 = s1.next && s1.next.ok ? s1.next : call('nextQuestion', 'FX-T03', { subskill: SUB, device: 'd1', after: q1.q.qid, from: q1.attempt_id });
check(q2.ok && !q2.first_meet, 'after one answer of the sub-skill: no first_meet (with the save' + (s1.next ? '' : ', none came') + ')');
const q3 = call('nextQuestion', 'FX-T01', { subskill: NOEX, device: 'd1' });
check(!q3.n_ex && !q3.first_meet, 'a sub-skill with no example: nothing (no first_meet)' + (q3.ok ? '' : ' — ' + q3.msg));
g.fresh(); const fake = s => { const r = { ok: true, q: {}, n_ex: 2, sub_id: 'TRIG.RT.ANGLE', attempt_id: 'AFAKE1', scope: s }; X.firstMeet_('FX-T03', r); return !!r.first_meet; };
check(fake('path') && fake('sub:X') && fake('ps:P1') && fake('teacher:S1'), 'own practice (path, sub-skill, set of 5) and Practice with teacher: yes');
check(!fake('hw:H1') && !fake('review'), 'homework / placement (hw:) and review: never');

console.log('B. after the 2nd wrong try: a new question like it');
const L = { subskill: SUB, device: 'd2' };
const w1 = call('nextQuestion', 'FX-T01', L);
check(w1.ok && w1.lv === 'E', 'FX-T02 starts ' + SUB + ' at E (' + w1.q.qid + ')');
call('submitTry', 'FX-T01', w1.attempt_id, wrong(w1.q.qid), { sec: 20, n: 1 }, false, L);
const w2 = call('submitTry', 'FX-T01', w1.attempt_id, wrong(w1.q.qid), { sec: 20, n: 2 }, false, L);
const missed = att(w1.attempt_id), pre = w2.next && w2.next.attempt_id;
check(missed.status === 'done' && !/^right/.test(missed.result), 'the 2nd wrong try ends it: ' + missed.result + (pre ? ' · the next came with the save (' + w2.next.q.qid + ')' : ''));
const like = call('nextQuestion', 'FX-T01', Object.assign({ like: w1.attempt_id, after: w1.q.qid, from: w1.attempt_id }, L));
console.log('   like:', JSON.stringify({ ok: like.ok, sub: like.sub_id, lv: like.lv, q: like.q && like.q.qid, msg: like.msg }));
check(like.ok && like.sub_id === SUB && like.lv === 'E' && like.q.qid !== w1.q.qid, 'like → a new question of the same sub-skill and level: ' + like.q.qid + ' (E)');
check(!pre || pre === like.attempt_id || (att(pre).status === 'skipped' && att(pre).result === 'pre_replaced'), 'the question handed out with the save is replaced (never shown)');
check(att(w1.attempt_id).result === missed.result && att(w1.attempt_id).status === 'done', 'the missed question stays wrong (' + att(w1.attempt_id).result + ')');
check(/^like: /.test(att(like.attempt_id).note || ''), 'the new attempt notes "like: <qid> (after its example)"');
const again = call('nextQuestion', 'FX-T01', Object.assign({ like: w1.attempt_id, after: w1.q.qid }, L));
check(again.attempt_id === like.attempt_id, 'asked again (another page / a retry) → the same new question, not another one');
const bad = call('nextQuestion', 'FX-T03', { subskill: SUB, device: 'd1', like: q1.attempt_id });
check(bad.ok && !/^like: /.test(att(bad.attempt_id).note || ''), 'like for a question answered RIGHT → ignored (the usual next question)');

console.log('C + D. Practice with teacher: "looking at an example", the log, the report');
const ST = 'FX-T03', TSUB = 'TRIG.RT.ANGLE';
call('tsStart', TEACHER, ST, [TSUB], 'M', '', '');
const tq = call('nextQuestion', ST, { teacher: X.tsActiveFor_(ST).session_id, device: 'd3' });
console.log('   tq:', JSON.stringify({ ok: tq.ok, sub: tq.sub_id, n_ex: tq.n_ex, fm: tq.first_meet, scope: tq.scope, msg: tq.msg, sub2: tq.subskill }));
check(tq.ok && tq.first_meet === true && !tq.subskill && !tq.sub_id && tq.ex_a === 1, 'Practice with teacher: first_meet too (the skill is not named)');
const exq = call('exampleList', ST, '', tq.attempt_id);
check(exq.examples.length >= 1 && exq.name === '' && exq.subskill === '', 'Practice with teacher: the example is fetched by the question — no sub-skill name, no id');
call('exampleLog', ST, { phase: 'open', sub: TSUB, attempt_id: tq.attempt_id });
let live = call('tsLive', TEACHER, ST, 'control', []);
check(live.current && live.current.example === true, 'the teacher\'s Control: current.example (shown as "<name> is looking at an example")');
check(!(T('Examples_Log') || []).length, 'opening logs nothing yet');
call('exampleLog', ST, { phase: 'close', sub: TSUB, ex_id: 'FXEX-LABEL-B', trigger: 'first', sec: 42, steps: 3, attempt_id: tq.attempt_id });
live = call('tsLive', TEACHER, ST, 'control', []);
check(live.current && live.current.example === false, 'closed → the line goes');
const row = (T('Examples_Log') || [])[0] || {};
check(row.student_code === ST && row.subskill === TSUB && row.ex_id === 'FXEX-LABEL-B' && row.trigger === 'first' && Number(row.sec) === 42 && row.session_id === X.tsActiveFor_(ST).session_id && /^teacher:/.test(row.scope),
  'Examples_Log: student, sub-skill, ex_id, trigger first, 42 s, the session');
call('exampleLog', 'FX-T01', { phase: 'close', sub: SUB, ex_id: 'FXEX-LABEL-B', trigger: 'after_wrong', sec: 30, steps: 4, attempt_id: w1.attempt_id });
call('exampleLog', 'FX-T01', { phase: 'close', sub: SUB, ex_id: 'FXEX-LABEL-H', trigger: 'nonsense', sec: 99999, attempt_id: w1.attempt_id });
const r2 = (T('Examples_Log') || []).filter(r => r.student_code === 'FX-T01');
check(r2.length === 2 && r2[0].trigger === 'after_wrong' && r2[1].trigger === 'button' && Number(r2[1].sec) === 3600, 'own practice rows; an unknown trigger → "button", seconds capped at 1 h');
const sid = X.tsActiveFor_(ST).session_id;
const sm = call('practiceSummary', ST, { session: sid });
check(sm.examples === 1, 'the session report: examples 1 ("Looked at 1 worked example")');
const own = call('practiceSummary', 'FX-T01', { own: true });
check(own.examples === 2, 'own practice of the day: examples 2');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
