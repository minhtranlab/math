// #230 batch F on the server (made-up FX items): D homework rows with chosen levels — Fixed (split evenly, easiest first) and
// Adaptive (E: 1 right → M · M: 2 right in a row → H · wrong at M → E · wrong at H → M; down / same level → another sub-skill;
// never the same item) · E14 Go over of ONE set (x: scopes) · E15 the 7 mistake types counted on the student page · F full time
// (away no longer taken off; time_rule 3) · B5 the path's name · old adaptive homework keeps its ladder.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n), att = id => T('Attempts').find(a => a.attempt_id === id);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '98765'; };

console.log('1. the Adaptive ladder (pure): hwbWalk_');
const W = (lv, st, a) => X.hwbWalk_(lv, st, a).level;
check(W(['E', 'M', 'H'], 'E', [true]) === 'M', 'Easy: 1 right → Medium');
check(W(['E', 'M', 'H'], 'E', [true, true]) === 'M' && W(['E', 'M', 'H'], 'E', [true, true, true]) === 'H', 'Medium: 2 right in a row → Hard');
check(W(['E', 'M', 'H'], 'M', [false]) === 'E', 'wrong at Medium → Easy');
check(W(['E', 'M', 'H'], 'H', [false]) === 'M' && W(['E', 'M', 'H'], 'H', [false, true]) === 'M' && W(['E', 'M', 'H'], 'H', [false, true, true]) === 'H', 'wrong at Hard → Medium, then 2 right in a row again for Hard');
check(W(['M', 'H'], 'E', []) === 'M' && W(['M', 'H'], 'M', [false]) === 'M', 'inside the chosen levels: start E → M (M+H chosen); wrong at M stays M');
check(W(['E', 'M'], 'H', []) === 'M' && W(['E', 'M'], 'M', [true, true, true]) === 'M', 'E+M chosen: start H → M; never above M');
check(W(['E', 'M', 'H'], 'M', [true, false, true]) === 'M', 'Medium: right, wrong (→ E), right (→ M)');

console.log('2. Fixed: the levels split evenly, easiest first');
check(X.hwbFixedSeq_(6, ['E', 'M']).join('') === 'EEEMMM' && X.hwbFixedSeq_(5, ['E', 'M', 'H']).join('') === 'EEMMH' && X.hwbFixedSeq_(4, ['H']).join('') === 'HHHH', '6 E+M → EEEMMM · 5 E+M+H → EEMMH · 4 H → HHHH');

console.log('3. a Fixed homework (E+M, 4 questions, one sub-skill) end to end');
const ST = 'FX-T03';
const pub = (how, rows) => call('hwPublish', TEACHER, { mode: 'adaptive', how, title: 'T230 ' + how, target: 'st:' + ST, rows });
const run = (aid, answers, who) => {
  const ST = who || 'FX-T03', s = call('hwStart', ST, aid, 'd'), seq = [];
  for (let i = 0; i < answers.length; i++) {
    const q = call('nextQuestion', ST, { hw: s.set_id, device: 'd' }); if (!q.ok) break;
    const ok = answers[i]; seq.push({ lv: att(q.attempt_id).difficulty, sub: att(q.attempt_id).subskill, qid: q.q.qid });
    call('submitTry', ST, q.attempt_id, ok ? key(q.q.qid) : wrongOf(q.q.qid), { sec: 20, n: 1 }, ok, { hw: s.set_id, device: 'd' });
    if (!ok) call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), { sec: 20, n: 2 }, false, { hw: s.set_id, device: 'd' });
  }
  return { s, seq, end: call('nextQuestion', ST, { hw: s.set_id, device: 'd' }) };
};
const subs = [...new Set(g.table('Questions').map(r => r.subskill))].filter(u => ['E', 'M', 'H'].every(L => g.table('Questions').some(r => r.subskill === u && String(r.difficulty).toUpperCase() === L)));
check(subs.length >= 2, 'fixture: ' + subs.length + ' sub-skills with E, M and H items (' + subs.slice(0, 3).join(', ') + ' …)');
const A1 = pub('fixed', [{ type: 'sub', id: subs[0], n: 4, levels: ['E', 'M'] }]);
const r1 = run(A1.assignment_id, [true, true, true, true]);
check(r1.seq.map(x => x.lv).join('') === 'EEMM' && new Set(r1.seq.map(x => x.qid)).size === 4, 'questions: ' + r1.seq.map(x => x.lv).join(' ') + ' (2 Easy then 2 Medium), 4 different items');
check(r1.end.hw_done || r1.end.set_done || !r1.end.ok, 'after 4: the homework is finished');

console.log('4. an Adaptive homework (E+M+H, 6 questions, a skill with several sub-skills): right / wrong → levels');
const idx = X.skillIdx_(); const sk = Object.keys(idx.subOf).map(u => idx.subOf[u]).find(k => subs.filter(u => idx.subOf[u] === k).length >= 2) || idx.subOf[subs[0]];
const ST2 = 'FX-T01', pub2 = (how, rows) => call('hwPublish', TEACHER, { mode: 'adaptive', how, title: 'T230 ' + how, target: 'st:' + ST2, rows });
const A2 = pub2('adaptive', [{ type: 'skill', id: sk, n: 6, levels: ['E', 'M', 'H'] }]);   // a student new to this skill: starts Easy
const ans = [true, true, true, false, true, true];
const r2 = run(A2.assignment_id, ans, ST2);
console.log('   sequence: ' + r2.seq.map((x, i) => x.lv + '(' + x.sub.split('.').pop() + ')' + (ans[i] ? '✓' : '✗')).join(' → '));
check(r2.seq.map(x => x.lv).join('') === 'EMMHMM', 'levels E → M → M → H → M → M (E ✓ up, M ✓✓ up, H ✗ down, M ✓ …)');
check(new Set(r2.seq.map(x => x.qid)).size === r2.seq.length, 'never the same item twice');
const sameOrDown = r2.seq.map((x, i) => i && ['E', 'M', 'H'].indexOf(x.lv) <= ['E', 'M', 'H'].indexOf(r2.seq[i - 1].lv)).map((d, i) => !d || r2.seq[i].sub !== r2.seq[i - 1].sub);
const nSubs = new Set(Object.keys(idx.subOf).filter(u => idx.subOf[u] === sk && subs.indexOf(u) >= 0)).size;
check(nSubs < 2 || (r2.seq[2].sub !== r2.seq[1].sub && r2.seq[4].sub !== r2.seq[3].sub), 'the same level (M → M) and down (H ✗ → M) → another sub-skill of the skill (' + nSubs + ' with items; when the other one has no unused item at that level, the same one)');

console.log('5. old adaptive homework (no "how") keeps the #190 ladder');
const A3 = call('hwPublish', TEACHER, { mode: 'adaptive', title: 'T230 old', target: 'st:' + ST, rows: [{ type: 'sub', id: subs[1], n: 2, level: 'E' }] });
g.fresh(); const sp3 = X.hwaSpec_(X.asgRow_(A3.assignment_id));
check(!sp3.how && sp3.total === 2, 'spec without "how" → the old path (total 2)');

console.log('6. E14 Go over of ONE set (x:hw:<set>) — only its wrong / asked answers');
const go = call('goOver', TEACHER, 'st:' + ST2, 'x:hw:' + r2.s.set_id, true);
check(go.ok && go.rows.length === 1 && go.rows[0].students[0].ref.attempt_id, 'the adaptive set: 1 wrong question (' + go.rows.map(r => r.qid).join(', ') + ')');
const go0 = call('goOver', TEACHER, 'st:' + ST, 'x:hw:' + r1.s.set_id, true);
check(go0.ok && go0.rows.length === 0, 'the all-right set: nothing to go over');

console.log('7. E15 the 7 mistake types on the student page; F the full time');
const wr = r2.seq[3], wa = T('Attempts').find(a => a.qid === wr.qid && a.student_code === ST2 && /^hw:/.test(a.scope));
call('tagMistake', TEACHER, { attempt_id: wa.attempt_id, qid: wa.qid }, 'Careless Calculation', 'sign', false);
const pf = call('studentProfile', TEACHER, ST2, true);
const cc = (pf.mistakes7 || []).find(m => m.type === 'Careless Calculation');
check(pf.mtypes.length === 7 && cc && cc.n === 1 && cc.last7 === 1, '7 types listed; Careless Calculation 1 (last 7 days)');
check(pf.log.some(r => r.aid === wa.attempt_id && r.mtype === 'Careless Calculation'), 'the answers log row carries the type (aid + mtype for the picker)');
const q9 = call('nextQuestion', ST, { subskill: subs[0], device: 'd' });
call('submitTry', ST, q9.attempt_id, key(q9.q.qid), { sec: 100, answer_sec: 90, away_n: 1, away_sec: 70, n: 1 }, true, { subskill: subs[0] });
const a9 = att(q9.attempt_id);
check(Number(a9.time_rule) === 3 && Number(a9.time_screen_sec) === 100 && Number(a9.away_sec) === 70 && X.timeOf_(a9) === 100, 'time = 100 s (shown → Check), away 70 s kept as a note (rule 3; was 30 s)');
check(X.timeOf_({ time_rule: 2, time_screen_sec: 30 }) === 30, 'old rows keep their time');

console.log('8. B5 the path\'s name');
const co = (X.PRESETS_.courses || [])[0];
if (co) { call('teacherSetPath', TEACHER, ST, co.subs, true, '', co.id); check(call('studentProfile', TEACHER, ST, true).path.name === co.label, 'a course path → "' + co.label + '"'); }
call('teacherSetPath', TEACHER, ST, [subs[0]], true, '', '');
const nm = call('studentProfile', TEACHER, ST, true).path.name;
check(nm === '' || / \(customized\)$/.test(nm), 'a path of its own → "' + nm + '" (no units of a course → "", the page says Custom path)');

console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
