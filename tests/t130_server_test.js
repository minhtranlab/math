// #130 server: maps v1.6 + presets v1.6 (COORD topic, 340 sub-skills, "proposed" skipped), an item moved to another sub-skill
// in its file takes its past answers with it (Attempts / Hints / Review / Responses + Skill_Status), "accepted" point sets for
// coordinate answers, single_term never takes a bracket. Made-up library_130.
const path = require('path');
const { makeGas } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_130') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const ST = 'FX-T03', C = g.ctx;

console.log('1. maps + presets v1.6');
const M = C.SKILLMAP_, Pr = C.PRESETS_;
check(M.rows.length === 340 && M.rows.filter(r => r.topic === 'COORD').length === 10 && M.rows.some(r => r.subskill === 'COORD.MIX.ALL'), '340 sub-skills; topic COORD (10, incl. COORD.MIX.ALL)');
check(M.rows.find(r => r.topic === 'RPM').topic_name === 'Ratio, percentages, money and time' && M.rows.find(r => r.topic === 'RPM').skill === 'RPM.TM', 'RPM renamed; RPM.TM first');
check(!M.rows.some(r => r.subskill === 'PROB.COUNT.RULE'), '"proposed" sub-skills (#155) not built');
check(Pr.version === '1.6' && Pr.grades.find(x => x.grade === 9).subs.length === 151 && !Pr.grades.some(x => x.subs.includes('PROB.COUNT.RULE')), 'presets v1.6: Grade 9 → 151; proposed skipped');

console.log('2. coordinate answers: the file\'s accepted point sets');
const tryQ = (sub, ans) => { const x = call('nextQuestion', ST, { subskill: sub }); return { x, r: call('submitTry', ST, x.attempt_id, ans, 5, 'No', null) }; };
let t = tryQ('ALG.SIM.QUAD', '(7, -3), (-1.67, 5.67)');
check(t.x.q.qid === 'FX-C01' && t.r.correct === true, 'FX-C01 accepted "(7, -3), (-1.67, 5.67)" ✓');
t = tryQ('ALG.SIM.QUAD', '(-1.67, 5.67), (7, -3)');
check(t.r.correct === true, 'same points, other order ✓');
t = tryQ('ALG.SIM.QUAD', '(7, -3), (-1.6, 5.6)');
check(t.r.correct === false, '(-1.6, 5.6) ✗');
t = tryQ('ALG.SIM.QUAD', '(7, -3), (-5/3, 17/3)');
check(t.r.correct === true, 'exact fractions still ✓');

console.log('3. single_term: no bracket');
const sp = C.answerSpec_(C.libQuestion_('FX-T01'));
check(C.msbGrade_(sp, '64x^{9}') === true, '64x^9 ✓');
check(['(4x^3)^3', '\\left(4x^{3}\\right)^{3}', '(64x^9)', '64(x^9)', '4^3x^9'].every(a => C.msbGrade_(sp, a) === false), '(4x^3)^3, (64x^9), 64(x^9), 4^3x^9 ✗');
check(C.msbGradeX_(sp, '(4x^3)^3').form === true, '(4x^3)^3 = right value → "simplest form" message');

console.log('3b. a list key with words, a formula only real near its own point');
const sl = C.answerSpec_(C.libQuestion_('FX-L01'));
check(C.msbGrade_(sl, '5, 9') === true && C.msbGrade_(sl, '9, 5') === false, 'FX-L01 key "5 faces, 9 edges": 5, 9 ✓ · 9, 5 ✗ (ordered)');
const sv = C.answerSpec_(C.libQuestion_('FX-V01'));
check(C.msbGrade_(sv, '\\sqrt{\\frac{E}{m}-c^{2}}') === true && C.msbGrade_(sv, '\\sqrt{(E-mc^2)/m}') === true, 'FX-V01 √(E/m − c²): the key and √((E − mc²)/m) ✓ (checked at value_at E = 50, m = 2, c = 3 and near it)');
check(['\\sqrt{E/m}-c', '\\sqrt{E/m+c^2}', 'E/m-c^2'].every(a => C.msbGrade_(sv, a) === false), '√(E/m) − c, √(E/m + c²), E/m − c² ✗');

console.log('4. retag: the past answers follow the item');
g.fresh();
const q = C.dataRows_(C.TAB.QUESTIONS).find(r => r.qid === 'FX-R01');
C.dataUpdate_(C.TAB.QUESTIONS, q._row, { topic: 'FUN', skill: 'FUN.GRAPH', subskill: 'FUN.GRAPH.LINE' });   // as before the file moved it
const now = '2026-12-08 10:00:00';
C.dataAppend_(C.TAB.ATTEMPTS, [
  { attempt_id: 'A-FX1', student_code: ST, kind: 'practice', scope: 'FUN.GRAPH.LINE', qid: 'FX-R01', subskill: 'FUN.GRAPH.LINE', skill: 'FUN.GRAPH', difficulty: 'E', started_at: now, finished_at: now, status: 'done', n_tries: 1, try1_correct: 'Yes' },
  { attempt_id: 'A-FX2', student_code: ST, kind: 'practice', scope: 'FUN.GRAPH.LINE', qid: 'FX-R01', subskill: 'FUN.GRAPH.LINE', skill: 'FUN.GRAPH', difficulty: 'E', started_at: now, finished_at: now, status: 'done', n_tries: 2, try1_correct: 'No' },
  { attempt_id: 'A-FX3', student_code: ST, kind: 'practice', scope: 'ALG.SIM.QUAD', qid: 'FX-C01', subskill: 'ALG.SIM.QUAD', skill: 'ALG.SIM', difficulty: 'E', started_at: now, finished_at: now, status: 'done', n_tries: 1, try1_correct: 'Yes' }]);
C.dataAppend_(C.TAB.HINTS, [{ attempt_id: 'A-FX2', student_code: ST, qid: 'FX-R01', subskill: 'FUN.GRAPH.LINE', after_tries: 1, at: now }]);
C.dataAppend_(C.TAB.REVIEW, [{ student_code: ST, qid: 'FX-R01', subskill: 'FUN.GRAPH.LINE', attempt_id: 'A-FX2', reason: 'wrong', added_at: now, status: 'open' }]);
g.fresh(); const msg = C.syncLibrary_();
check(/retagged: 1 item\(s\), past answers moved: 2 attempt\(s\) · 1 hint\(s\) · 1 review · 0 set answer\(s\) \(1 student\(s\)\)/.test(msg), 'update message logs it: ' + (msg.match(/retagged[^·]*·[^·]*·[^·]*·[^)]*\)[^)]*\)/) || [msg])[0]);
g.fresh();
const at = C.dataRows_(C.TAB.ATTEMPTS).filter(r => /^A-FX/.test(r.attempt_id));
check(at.filter(r => r.qid === 'FX-R01').every(r => r.subskill === 'COORD.LINE.FIND' && r.skill === 'COORD.LINE'), 'Attempts of FX-R01 → COORD.LINE.FIND (skill COORD.LINE)');
check(at.find(r => r.attempt_id === 'A-FX3').subskill === 'ALG.SIM.QUAD', 'other items untouched');
check(C.dataRows_(C.TAB.HINTS).find(r => r.attempt_id === 'A-FX2').subskill === 'COORD.LINE.FIND' && C.dataRows_(C.TAB.REVIEW).find(r => r.qid === 'FX-R01').subskill === 'COORD.LINE.FIND', 'Hints + Review follow');
const ss = C.dataRows_(C.TAB.SKILL_STATUS).filter(r => r.student_code === ST);
const sNew = ss.find(r => r.subskill === 'COORD.LINE.FIND'), sOld = ss.find(r => r.subskill === 'FUN.GRAPH.LINE');
check(sNew && Number(sNew.n_attempts) === 2 && (!sOld || Number(sOld.n_attempts) === 0), 'Skill_Status: COORD.LINE.FIND 2 attempts, FUN.GRAPH.LINE 0');
g.fresh(); const msg2 = C.syncLibrary_();
check(!/retagged/.test(msg2), 'next update: nothing more to move');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
