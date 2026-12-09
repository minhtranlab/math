// #190 adaptive homework: the teacher ticks sub-skills (Practice-with-teacher tree), a start level and n per sub-skill; the
// app picks each next question while the student works (Steady rule, start = a floor for the score), no repeats, no skill
// names while answering (#207b-2), no hint, the correct answer never shown; the teacher sees per sub-skill the score
// before → after. Apps Script mock + made-up FX1 only.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
const prog = (c, u) => { g.fresh(); X.progressReset_(); return X.progressOf_(c, u); };
const ST = 'FX-T03';

console.log('1. builder data: the Practice-with-teacher tree + the student\'s path');
const b = call('hwBuilder', TEACHER, 'st:' + ST, true, '', '', false);
check(Array.isArray(b.tree2) && b.tree2.length && b.tree2[0].skills[0].subs[0].n_live !== undefined && b.path.length > 0, 'hwBuilder: tree2 (n_live, n_w) + path (' + b.path.length + ' sub-skills) for "Tick the path"');

console.log('2. publish an adaptive homework');
let e = ''; try { call('hwPublish', TEACHER, { mode: 'adaptive', target: 'st:' + ST, subs: {}, level: 'M' }); } catch (x) { e = x.message; }
check(/Tick at least one/.test(e), 'nothing ticked → refused');
const pub = call('hwPublish', TEACHER, { mode: 'adaptive', title: 'HW 190', target: 'st:' + ST, subs: { 'TRIG.RT.LABEL': 3, 'TRIG.RT.SIDE_NUM': 2, 'NOPE.X': 4 }, level: 'M', filter: '' });
const A = T('Assignments').find(r => r.assignment_id === pub.assignment_id);
check(pub.ok && pub.n === 5 && A.mode === 'adaptive' && A.level === 'M' && JSON.parse(A.spec).subs['TRIG.RT.LABEL'] === 3 && !JSON.parse(A.spec).subs['NOPE.X'] && A.qids === '', 'Assignments row: mode adaptive, level M, spec {LABEL 3, SIDE_NUM 2}, no fixed qids (total 5)');
const card = call('homeData', ST).assigned.find(h => h.assignment_id === pub.assignment_id);
check(card && card.adaptive && card.n === 5 && !card.started, 'student Home: the card "about 5 questions" (adaptive)');

console.log('3. the student works: one question at a time, start level M, no names, no hint');
const st = call('hwStart', ST, pub.assignment_id, 'test');
const set = T('Sets').find(s => s.set_id === st.set_id);
check(st.adaptive && set.kind === 'adaptive' && set.n === 5 && set.status === 'in_progress', 'hwStart → an adaptive set (kind adaptive, n 5, in progress)');
check(prog(ST, 'TRIG.RT.LABEL').position >= 3 && prog(ST, 'TRIG.RT.SIDE_NUM').position >= 3, 'start M = a floor for the score: S ≥ 3 on both sub-skills (logged as the teacher\'s)');
let q = call('nextQuestion', ST, { hw: st.set_id });
const a1 = T('Attempts').find(a => a.attempt_id === q.attempt_id);
check(q.ok && q.hide_skill && q.subskill === '' && q.hw && !q.q.has_hint && a1.kind === 'homework' && a1.scope === 'hw:' + st.set_id, 'payload: no sub-skill name (#207b-2), no hint; Attempts kind homework, scope hw:<set>');
check(q.lv === 'M' || q.lv === 'H', 'first question at the start level or above (' + q.lv + ')');
check(call('nextQuestion', ST, { hw: st.set_id }).attempt_id === q.attempt_id, 'reload → the same open question');
check(!call('useHint', ST, q.attempt_id).ok, 'Hint refused in a homework');
let r = call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 30, false);
r = call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 30, false);
check(r.finished && !r.answer && r.hw && r.hw.done === 1 && !r.hw.set_done, 'wrong twice → finished, the correct answer is NOT sent (assignment rule); progress 1 done');
const seen = [q.q.qid];
for (let i = 0; i < 8; i++) {
  q = call('nextQuestion', ST, { hw: st.set_id });
  if (!q.ok) break;
  seen.push(q.q.qid);
  r = call('submitTry', ST, q.attempt_id, key(q.q.qid), 25, true);
}
check(q.hw_done && !q.ok, 'the homework ends by itself (' + seen.length + ' questions)');
check(new Set(seen).size === seen.length, 'no question twice in one homework (' + seen.join(', ') + ')');
const subsServed = seen.map(x => X.questionRow_(x).subskill);
check(subsServed.filter(u => u === 'TRIG.RT.LABEL').length === 3 && subsServed.filter(u => u === 'TRIG.RT.SIDE_NUM').length === 1, 'LABEL got its 3; SIDE_NUM has 1 live item → stops early (no repeat)');
const set2 = T('Sets').find(s => s.set_id === st.set_id);
check(set2.status === 'submitted' && set2.post_done && /^4\//.test(set2.progress), 'Sets: submitted, post_done (nothing to post), progress 4/5');
check(!call('homeData', ST).assigned.some(h => h.assignment_id === pub.assignment_id), 'the card leaves Home');

console.log('4. the result (names kept) + teacher views');
const sm = call('hwResult', ST, st.set_id);
check(sm.n === 4 && sm.hw === st.set_id && sm.report.skills.length && sm.report.skills[0].subs[0].name, 'student result: 4 questions, Results by sub-skill WITH names');
const L = call('hwList', TEACHER, true).current.find(x => x.assignment_id === pub.assignment_id);
const sr = L.students[0];
check(L.adaptive && L.level === 'M' && sr.state === 'done' && sr.subs.length === 2, 'teacher list: adaptive · start M · done · a row per sub-skill');
const lab = sr.subs.find(u => u.id === 'TRIG.RT.LABEL');
check(lab.done === 3 && lab.want === 3 && lab.before === 0 && lab.after > 3, 'LABEL: 3/3 · score before 0 → after ' + lab.after + ' (reached ' + lab.reach + ')');
const go = call('goOver', TEACHER, 'st:' + ST, 'a:' + pub.assignment_id, true);
check(go.rows.length >= 1 && go.rows.some(x => x.students.some(s => /Homework/.test(s.where))), 'Go over (this assignment): the homework answers are there');
const rv = call('reviewQuestion', ST, { attempt_id: a1.attempt_id });
check(rv.ok && rv.q.key === null && rv.q.kind === 'assignment', 'student review of a homework answer: no key (assignment rule)');

console.log('5. start H: S ≥ 6; the dip rule after the floor (never below one level under R)');
const pub2 = call('hwPublish', TEACHER, { mode: 'adaptive', target: 'st:FX-T01', subs: { 'TRIG.RT.LABEL': 3 }, level: 'H' });
const st2 = call('hwStart', 'FX-T01', pub2.assignment_id, 't');
check(prog('FX-T01', 'TRIG.RT.LABEL').position >= 6 && prog('FX-T01', 'TRIG.RT.LABEL').reach === 'H', 'start H → S ≥ 6, reached H');
let q2 = call('nextQuestion', 'FX-T01', { hw: st2.set_id });
check(q2.lv === 'H', 'first question at H (' + q2.lv + ')');
call('submitTry', 'FX-T01', q2.attempt_id, wrongOf(q2.q.qid), 20, false); call('submitTry', 'FX-T01', q2.attempt_id, wrongOf(q2.q.qid), 20, false);
let p2 = prog('FX-T01', 'TRIG.RT.LABEL');
check(p2.position === 5.5 && p2.level === 'H', 'one wrong at H → S 5.5, still H (#189: within ½ of the floor)');
q2 = call('nextQuestion', 'FX-T01', { hw: st2.set_id });
call('submitTry', 'FX-T01', q2.attempt_id, wrongOf(q2.q.qid), 20, false); call('submitTry', 'FX-T01', q2.attempt_id, wrongOf(q2.q.qid), 20, false);
p2 = prog('FX-T01', 'TRIG.RT.LABEL');
check(p2.position === 5 && p2.level === 'M', 'two wrongs → S 5 → the next level served is M (Minh\'s example)');
g.fresh(); X.progressReset_();
const nx = X.smNext_(X.smEvents_(T('Attempts').filter(a => a.scope === 'hw:' + st2.set_id)), { order: ['TRIG.RT.LABEL'], start: 'H', mode: 'steady', prog: u => X.progressOf_('FX-T01', u) });
check(nx.level === 'M', 'the rule asks for M next, never E (' + nx.level + '; FX1 has one M item, already used → the nearest unused one)');

console.log('6. old fixed homework still works');
const fx = call('hwPublish', TEACHER, { title: 'Fixed', target: 'st:FX-T01', topics: [], qids: ['FX-001', 'FX-002'], due: '2099-01-01' });
const fst = call('hwStart', 'FX-T01', fx.assignment_id, 'd');
check(fst.ok && fst.questions && fst.questions.length === 2 && !fst.adaptive, 'a fixed list opens the old set page (2 questions)');

console.log(`\nt190: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
