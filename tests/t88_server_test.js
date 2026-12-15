// #88 server (made-up FX1, Apps Script mock) — copy of SML v0.24.1 (#129) + v0.25.0 (#130):
// slow-right in Practice with teacher (right on the 1st try but > 2 × the time norm → "Right (slow — not counted)", no credit,
// not mastered), time of a question = time on screen − time away (time_rule 2; practice + assignments), every OPEN Ask in Go
// over, Checked ✓ (checkQuestion: every answer, Ask resolved, Undo, newer answer = unchecked), "A" / ✓ on result cells,
// Present Back / Forward (session items + tsLiveAt: read only, no key).
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
const att = id => T('Attempts').find(a => a.attempt_id === id);
const writes = ev => ev.filter(e => e.t === 'write' || e.t === 'clear');

console.log('1. slow-right in Practice with teacher');
check(call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '').ok, 'session started');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
let q = call('nextQuestion', 'FX-T01', { teacher: sid });
const diff = att(q.attempt_id).difficulty, type = (T('Questions').find(r => r.qid === q.q.qid) || {}).type === 'mcq' ? 'mcq' : 'num';
const norm = T('Time_Norms').find(r => r.difficulty === diff && r.qtype === type), lim = 2 * Number(norm.target_sec);
let r = call('submitTry', 'FX-T01', q.attempt_id, key(q.q.qid), { sec: lim + 30, answer_sec: 20, away_n: 0, away_sec: 0 }, true);
let a = att(q.attempt_id);
check(a.result === 'right_slow' && Number(a.step_credit) === 1 && a.pace === 'slow' && a.try1_correct === 'Yes', 'right on the 1st try after ' + (lim + 30) + ' s > 2 × ' + norm.target_sec + ' s → right_slow = SLOW, +1 point (#189b answer 4)');
const aid1 = q.attempt_id, qid1 = q.q.qid;
q = call('nextQuestion', 'FX-T01', { teacher: sid, after: qid1, from: aid1 });
r = call('submitTry', 'FX-T01', q.attempt_id, key(q.q.qid), { sec: lim - 20, answer_sec: 30, away_n: 1, away_sec: 30 }, true);
check(att(q.attempt_id).result === 'right_1' && Number(att(q.attempt_id).time_screen_sec) === lim - 20 && Number(att(q.attempt_id).away_sec) === 30, '#230 F the full time = ' + (lim - 20) + ' s (30 s away kept as a note, no longer taken off); working time ' + (lim - 20) + ' s ≤ 2 × norm → right_1');
const aid2 = q.attempt_id;
const ms = call('mySkills', 'FX-T01'), lab = ms.skills.reduce((x, k) => x.concat(k.subs), []).find(u => u.id === att(aid1).subskill);
check(lab && lab.ft_n === T('Attempts').filter(x => x.student_code === 'FX-T01' && x.subskill === att(aid1).subskill && x.status === 'done' && x.result !== 'right_slow').length, 'My skills: first tries leave the slow-right out');
const sm = call('practiceSummary', 'FX-T01', { session: sid });
check(sm.slow_right.length === 0 && sm.n === 2 && sm.first_try === 2, '#90 (SML v0.25.1) the STUDENT\'s summary: a plain Right — no "slow" line, both questions counted (Right 2 / 2)');
const tsum = g.ctx.practiceSummaryCore_('FX-T01', { session: sid }, true);
check(tsum.slow_right[0] === qid1 && tsum.n === 1 && tsum.first_try === 1, 'the TEACHER\'s summary: "Right but very slow" ' + qid1 + ', Right / Wrong count only the other question');
const rv = call('reviewQuestion', 'FX-T01', { attempt_id: aid1 });
check(rv.q.status === 'right', '#90 the student\'s review: "Right on the first try"');
const trv = call('teacherReviewQuestion', 'TEACH-FX-9', 'FX-T01', { attempt_id: aid1 });
check(trv.q.status === 'slow', 'the teacher\'s review: status "slow" (right but very slow)');
check(att(aid1).result === 'right_slow' && Number(att(aid1).step_credit) === 1, 'the data is unchanged: right_slow, +1 (SLOW)');
const pr = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.ANGLE' });
call('submitTry', 'FX-T01', pr.attempt_id, key(pr.q.qid), { sec: 900, answer_sec: 10, away_n: 0, away_sec: 0 }, true);
check(att(pr.attempt_id).result === 'right_1' && att(pr.attempt_id).pace === 'slow', 'normal Practice unchanged: 900 s → right_1 (slow)');

console.log('2. Present Back / Forward');
const pv = call('tsLive', TEACHER, 'FX-T01', 'present');
check(Array.isArray(pv.session.items) && pv.session.items[0] === aid1 && pv.session.items[1] === aid2, 'Present: the session\'s questions in order (' + pv.session.items.length + ')');
let ev = g.record(); const at = call('tsLiveAt', TEACHER, 'FX-T01', aid1); g.stopRecord();
const bad = o => JSON.stringify(o).match(/"(answer|hint_html|difficulty|k|key|code|student_code|level)"\s*:/);
check(at.ok && at.current.attempt_id === aid1 && at.current.q && at.current.tries.length === 1 && at.current.tries[0].ok && at.current.no === 1 && at.current.result === 'right_slow' && !bad(at), 'tsLiveAt: Q1 as answered (tries, state), no key / level / code (' + ((bad(at) || [])[1] || 'none') + ')');
check(writes(ev).length === 0 && !ev.some(e => e.t === 'lock'), 'read only');
check(/LOGIN/.test(err('tsLiveAt', 'FX-T01', 'FX-T01', aid1)) && call('tsLiveAt', TEACHER, 'FX-T01', pr.attempt_id).ok === false, 'teacher only; a question outside the session → refused');

console.log('3. assignments: the full time on the question, away only a note (#231 rule 3)');
const pub = call('hwPublish', TEACHER, { title: 'T88', target: 'st:FX-T01', qids: ['FX-001', 'FX-007', 'FX-005'], due: '2099-01-01' }).assignment_id;
const set = call('hwStart', 'FX-T01', pub, 'd88');
call('askTeacher', 'FX-T01', { set_id: set.set_id, qid: 'FX-007' }, true, 'why?');
call('hwSubmit', 'FX-T01', set.set_id, { copy: set.copy, state: { ans: { 'FX-001': key('FX-001'), 'FX-007': wrongOf('FX-007'), 'FX-005': key('FX-005') }, t: { 'FX-001': 300, 'FX-007': 40, 'FX-005': 20 }, at: { 'FX-001': 10 }, lv: [{ q: 1, s: 250, a: '' }] } });
const r1 = T('Responses').find(x => x.set_id === set.set_id && x.qid === 'FX-001');
check(Number(r1.time_rule) === 3 && Number(r1.time_screen_sec) === 300 && Number(r1.left_sec) === 250 && r1.pace === 'slow' && Number(r1.time_try1_sec) === 10, '#231 FX-001: the full 300 s (250 s away kept as a note) → ' + r1.pace + '; time to the final answer kept (10 s)');
call('hwSubmitPost', 'FX-T01', set.set_id);

console.log('4. Go over: every OPEN Ask; dates; Checked ✓');
const pq = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.LABEL' }); call('submitTry', 'FX-T01', pq.attempt_id, wrongOf(pq.q.qid), { sec: 30, answer_sec: 20 }, true); call('submitTry', 'FX-T01', pq.attempt_id, wrongOf(pq.q.qid) === 'B' ? 'C' : '998', { sec: 30, answer_sec: 20 }, true);
// an old Ask on a practice question (outside the newest assignment's scope)
const old = T('Attempts').find(x => x.attempt_id === aid2);
call('askTeacher', 'FX-T01', { attempt_id: aid2 }, true, 'old one');
let go = call('goOver', TEACHER, 'st:FX-T01', 'a:' + pub, true);
const qids = go.rows.map(x => x.qid);
check(qids.includes('FX-007') && qids.includes(old.qid), 'scope = the newest assignment, yet the open Ask on practice ' + old.qid + ' is listed (' + qids.join(', ') + ')');
const ro = go.rows.find(x => x.qid === old.qid);
check(ro.students.length === 1 && ro.students[0].ask && /^\d\d [A-Z][a-z]{2}$/.test(ro.day), 'only that question, with its Ask; the row date "' + ro.day + '"');
const g1 = go.rows.filter(x => x.group === go.rows[0].group);
check(g1.every((x, i) => !i || (g1[i - 1].date_ms || 0) >= (x.date_ms || 0)), 'newest first inside a group');
// check FX-007 for FX-T01
let ck = call('checkQuestion', TEACHER, 'FX-T01', 'FX-007', true);
const r7 = () => T('Responses').find(x => x.set_id === set.set_id && x.qid === 'FX-007'), ask7 = () => T('Asks').find(x => x.qid === 'FX-007' && x.set_id === set.set_id);
check(ck.ok && r7().checked_at && r7().checked_by === 'teacher' && ask7().status === 'resolved' && ask7().resolved_by === 'checked', 'Checked ✓ → checked_at on the answer, its Ask resolved (resolved_by = checked)');
go = call('goOver', TEACHER, 'st:FX-T01', 'a:' + pub, true);
check(go.rows.find(x => x.qid === 'FX-007').ck === true && go.rows.find(x => x.qid === 'FX-007').students[0].ck, 'Go over: the row + the student show ✓');
const rep = call('hwResult', 'FX-T01', set.set_id) || {};
const cells = (rep.report || rep).cells || [];
const c7 = cells.find(c => c.qid === 'FX-007');
check(c7 && c7.ck === true && !c7.ask, 'result grid: FX-007 ck (green ✓ for the teacher), "A" gone');
ck = call('checkQuestion', TEACHER, 'FX-T01', 'FX-007', false);
check(!r7().checked_at && ask7().status === 'open', 'Undo → unchecked, the Ask open again');
const c7b = ((call('hwResult', 'FX-T01', set.set_id) || {}).report || {}).cells.find(c => c.qid === 'FX-007');
check(c7b.ask === true && !c7b.ck, 'result grid: "A" back');
// a newer answer after the check = unchecked
call('checkQuestion', TEACHER, 'FX-T01', pq.q.qid, true);
check(call('goOver', TEACHER, 'st:FX-T01', 'd7', true).rows.find(x => x.qid === pq.q.qid).ck === true, 'practice question checked');
const pq2 = call('nextQuestion', 'FX-T01', { subskill: att(pq.attempt_id).subskill });
if (pq2.q.qid === pq.q.qid) { call('submitTry', 'FX-T01', pq2.attempt_id, wrongOf(pq2.q.qid), { sec: 30, answer_sec: 20 }, true); call('submitTry', 'FX-T01', pq2.attempt_id, wrongOf(pq2.q.qid) === 'B' ? 'C' : '998', { sec: 30, answer_sec: 20 }, true);
  check(call('goOver', TEACHER, 'st:FX-T01', 'd7', true).rows.find(x => x.qid === pq.q.qid).students.some(s => !s.ck), 'a newer answer after the check shows unchecked'); }
else { g.fresh(); const k2 = g.ctx.checkedMap_(['FX-T01']); check(k2['FX-T01|' + pq.q.qid] === true, 'checkedMap_: the newest answer carries the check'); }
check(/LOGIN/.test(err('checkQuestion', 'FX-T01', 'FX-T01', 'FX-007', true)), 'teacher only');
console.log('\n' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
