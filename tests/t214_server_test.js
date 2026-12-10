// #214 unit placement: the ladder (every branch), the skip rule, the start-at-M rule, the probe per skill (representative
// sub-skill), assign like a homework, the student alone (kind placement, no names, no hint, never scored), the result table,
// Apply (representative at its level, the other sub-skills one level lower), Add student + Copy path. Made-up FX214 only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const prog = (c, u) => { g.fresh(); X.progressReset_(); return X.progressOf_(c, u); };
const ST = 'FX-T03';

console.log('1. the ladder (pure)');
const Lad = (qs, st) => X.plLadder_(qs.map(s => ({ lv: s[0], ans: s[1] })), st || 'E');
const cases = [
  [['ER', 'MR', 'HR'], 'H', 'right E, M, H → H'],
  [['ER', 'MR', 'HW'], 'M', 'wrong at H → M'],
  [['ER', 'MW'], 'E', 'right at E then wrong at M → E'],
  [['EW', 'EW'], 'N', '#214b two wrongs at E → Not learned yet'],
  [['EW', 'ER', 'MR', 'HR'], 'H', '#214b wrong at E the first time → one more E; right → up as usual (H after 4)'],
  [['ES', 'ER', 'MR', 'HR'], 'H', 'slow right = half a step: a 2nd right at E moves up (4 questions)'],
  [['ES', 'ES', 'MW'], 'E', 'two slow rights at E = up; then wrong at M → E'],
  [['ES', 'EW', 'EW'], 'N', 'slow right, then two wrongs at E → Not learned yet'],
  [['ER', 'MS', 'MS', 'HW'], 'M', 'two slow rights at M → H; wrong at H → M'],
  [['ER', 'MS', 'MW'], 'E', 'slow at M then wrong at M → E'],
  [['ES', 'ES', 'MS', 'MW'], 'E', 'wrong at M after passing E → E'],
  [['ER', 'MS', 'MS', 'HS'], 'M', 'the cap (4): the highest level passed → M'],
  [['ES', 'ES', 'MS', 'MS'], 'M', 'the cap after M passed on 2 slow rights → M (4 questions)'],
];
cases.forEach(([qs, want, msg]) => { const r = Lad(qs); check(r.placed === want, msg + ' (' + qs.join(' ') + ' → ' + (r.placed || 'next ' + r.next) + ')'); });
check(Lad(['ER', 'MR']).placed === '' && Lad(['ER', 'MR']).next === 'H', 'not placed yet → next level H');
check(Lad(['ES']).next === 'E' && Lad([]).next === 'E', 'start E · one slow right → still E');
check(Lad(['EW']).placed === '' && Lad(['EW']).next === 'E' && Lad(['EW']).retryE, '#214b one wrong at E → one more E question (not placed yet)');
check(Lad(['MW'], 'M').next === 'E' && Lad(['MW', 'ER'], 'M').placed === 'E' && Lad(['MW', 'EW']).next === 'E' && Lad(['MW', 'EW', 'EW'], 'M').placed === 'N', 'start M (prereq rule): wrong at M → ask E; right at E → E (M already failed); two wrongs at E → Not learned yet');
check(Lad(['MR', 'HR'], 'M').placed === 'H' && Lad(['MR', 'HW'], 'M').placed === 'M', 'start M: right M, right H → H · right M, wrong H → M');
check(X.plAns_({ result: 'right_1', pace: 'fast' }) === 'R' && X.plAns_({ result: 'right_1', pace: 'slow' }) === 'S' && X.plAns_({ result: 'right_1', pace: 'normal', hint_used: 'Yes' }) === 'W' &&
      X.plAns_({ result: 'right_2' }) === 'W' && X.plAns_({ result: 'wrong_2' }) === 'W' && X.plAns_({ result: 'blank' }) === 'W', 'answers: right 1st try = R · slow = S · hint / 2nd try / wrong / blank = W');

console.log('2. the state of a unit (pure): skip by prerequisite, start at M');
const spec = { skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b', prereq: ['A'] }, { skill: 'C', rep: 'c', prereq: ['B'] }, { skill: 'D', rep: 'd' }] };
let t = 0; const row = (sub, lv, res, pace) => ({ status: 'done', subskill: sub, difficulty: lv, result: res, pace: pace || 'fast', finished_at: new Date(Date.UTC(2026, 11, 10, 0, 0, ++t)).toISOString(), _row: t, qid: 'q' + t });
let s1 = X.plState_(spec, [row('a', 'E', 'wrong_2'), row('a', 'E', 'wrong_2')], null);
check(s1.skills[0].placed === 'N' && s1.skills[1].placed === 'N' && s1.skills[1].skipped && !s1.skills[2].skipped && s1.next.skill === 'C' && s1.next.level === 'E', '#214b A Not learned yet → B (needs A) skipped → C (needs only B, skipped) is still asked — no chain');
const s1b = X.plState_({ skills: [{ skill: 'A', rep: 'a', subs: ['a', 'a2'] }] }, [row('a', 'E', 'wrong_2')], (sub, lv) => sub === 'a2');
check(s1b.next.skill === 'A' && s1b.next.sub === 'a2' && s1b.next.level === 'E', '#214b the 2nd E question: no E left in the representative → another sub-skill of the skill');
const s1c = X.plState_({ skills: [{ skill: 'A', rep: 'a', subs: ['a', 'a2'] }] }, [row('a', 'E', 'wrong_2'), row('a2', 'E', 'right_1')], null);
check(s1c.next.level === 'M' && s1c.skills[0].qs.length === 2, '… and its answer counts for the skill (right → M next)');
const ord = X.plOrder_([{ skill: 'T.BR', prereq: ['T.NR'] }, { skill: 'T.MIX', prereq: ['T.BR'] }, { skill: 'T.NR', prereq: [] }, { skill: 'T.X', prereq: [] }]).map(k => k.skill).join(',');
check(ord === 'T.NR,T.BR,T.X,T.MIX', '#214b order: a prerequisite first (NR before BR), ties → path order, *.MIX last: ' + ord);
const spec2 = { skills: [{ skill: 'B', rep: 'b' }, { skill: 'A', rep: 'a' }].map(x => x), };
spec2.skills[0].prereq = ['A'];
let s2 = X.plState_(spec2, [row('b', 'E', 'right_1'), row('b', 'M', 'right_1'), row('b', 'H', 'right_1')], null);
check(s2.skills[0].placed === 'H' && s2.next.skill === 'A' && s2.next.level === 'M' && s2.skills[1].start === 'M', 'B placed H → its prerequisite A (not asked yet) starts at M');
let s3 = X.plState_(spec, [row('a', 'E', 'right_1')], (sub, lv) => lv !== 'M');
check(s3.skills[0].placed === 'E' && s3.skills[0].out_of_items && s3.next.skill === 'B', 'no M question left → the cap rule now (E passed → E), next skill');
const s4 = X.plState_({ skills: [{ skill: 'Z', rep: 'z', low: 'M' }] }, [], null);
check(s4.next.level === 'M' && s4.skills[0].start === 'M', 'a representative with no E question (a Mixed skill) starts at its lowest level (M)');

console.log('3. units of the path + the probe per skill');
const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.SIDE_NUM', 'TRIG.AP.ELEV', 'TRIG.BR.READ', 'TRIG.BR.SCALE', 'TRIG.BR.BACK', 'TRIG.RT.CALC'];
call('teacherSetPath', TEACHER, ST, SUBS, true, '');
const units = { names: { '1': 'Pythagoras', '2': 'Trigonometry' }, subs: {} };
SUBS.forEach((u, i) => { units.subs[u] = [/^PYTH/.test(u) ? '1' : '2', i + 1]; });
delete units.subs['TRIG.RT.CALC'];                                          // a path sub-skill without a unit: left out
g.fresh(); X.dataUpdate_(X.TAB.STUDENTS, X.findStudent_(ST)._row, { path_units: JSON.stringify(units) });
let su = call('plSetup', TEACHER, ST);
check(su.units.map(u => u.unit + ':' + u.name + ':' + u.n_subs).join(',') === '1:Pythagoras:3,2:Trigonometry:7', 'units of the path: 1 Pythagoras (3) · 2 Trigonometry (7, CALC has no unit)');
const u2 = su.units[1];
check(u2.skills.map(k => k.skill + '>' + k.rep).join(',') === 'TRIG.RT>TRIG.RT.SIDE_NUM,TRIG.AP>TRIG.AP.ELEV,TRIG.BR>TRIG.BR.READ', '#214b representative = the FIRST sub-skill in path order with E, M and H (RT: LABEL has no H → SIDE_NUM; BR: READ although BACK has more)');
check(u2.skills[1].prereq.join() === skillName('TRIG.RT') && u2.skills[0].prereq.length === 0, 'prerequisite skills inside the unit (TRIG.AP needs TRIG.RT)');
function skillName(k) { return X.skillName_(k); }

console.log('4. assign like a homework → the student alone');
let e = ''; try { call('plAssign', TEACHER, ST, '9', ''); } catch (x) { e = x.message; } check(/not on the student/.test(e), 'a unit not on the path → refused');
const pa = call('plAssign', TEACHER, ST, '2', '');
const A = T('Assignments').find(r => r.assignment_id === pa.assignment_id);
check(pa.ok && A.mode === 'placement' && A.title === 'Placement — Trigonometry' && JSON.parse(A.spec).skills.length === 3 && A.target_id === ST, 'Assignments: mode placement, "Placement — Trigonometry", 3 skills, one student');
e = ''; try { call('plAssign', TEACHER, ST, '2', ''); } catch (x) { e = x.message; } check(/already waiting/.test(e), 'the same unit twice while it waits → refused');
check(!call('hwList', TEACHER, true).current.some(a => a.assignment_id === pa.assignment_id), 'not in the Assignments list (it lives on the student\'s page)');
const card = call('homeData', ST).assigned.find(h => h.assignment_id === pa.assignment_id);
check(card && card.adaptive && card.placement && card.title === 'Placement — Trigonometry', 'student Home: card "Placement — Trigonometry"');
const stt = call('hwStart', ST, pa.assignment_id, 'test');
const set = T('Sets').find(s => s.set_id === stt.set_id);
check(stt.placement && set.kind === 'placement' && set.status === 'in_progress', 'hwStart → a placement set');
// a medium student: right at E and M, wrong at H, always fast
const level = {}; const plan = { 'TRIG.RT.SIDE_NUM': ['R', 'R', 'W'], 'TRIG.AP.ELEV': ['R', 'W'], 'TRIG.BR.READ': ['W', 'W'] };
let q = call('nextQuestion', ST, { hw: stt.set_id }), n = 0, seen = {}, firstA = T('Attempts').find(a => a.attempt_id === q.attempt_id);
check(q.ok && q.placement && q.hide_skill && q.subskill === '' && !q.q.has_hint && firstA.kind === 'placement' && firstA.scope === 'hw:' + stt.set_id && q.lv === 'E', 'first question: E, no names, no hint, Attempts kind placement, scope hw:<set>');
check(!call('useHint', ST, q.attempt_id).ok, 'no Hint');
const order = [];
while (q && q.ok && n < 20) {
  const a = T('Attempts').find(x => x.attempt_id === q.attempt_id), sub = a.subskill, i = (seen[sub] = (seen[sub] || 0) + 1) - 1, want = plan[sub][i];
  order.push(sub.split('.').pop() + ':' + a.difficulty + want);
  const k = key(q.q.qid);
  let r = call('submitTry', ST, q.attempt_id, want === 'R' ? k : '999', 20, false);
  if (want !== 'R') { check(!r.answer, 'wrong → the correct answer is never sent'); r = call('submitTry', ST, q.attempt_id, '998', 20, false); }
  n++;
  if (r.hw && r.hw.set_done) break;
  q = call('nextQuestion', ST, { hw: stt.set_id });
}
check(order.join(' ') === 'SIDE_NUM:ER SIDE_NUM:MR SIDE_NUM:HW ELEV:ER ELEV:MW READ:EW READ:EW', 'the ladder ran: ' + order.join(' '));
const endv = call('practiceSummary', ST, { hw: stt.set_id });
check(endv.ok && endv.placement_done && !JSON.stringify(endv).match(/TRIG|SIDE|Right|questions/), '#214b the student\'s end screen: only "Placement done" (no sub-skill names, no right / wrong list)');
check(call('hwResult', ST, stt.set_id).placement_done && call('hwHistory', ST).sets.find(x => x.set_id === stt.set_id).placement, 'My history: the placement row has no result for the student');
check(call('studentSummary', TEACHER, ST, { hw: stt.set_id }).ok, 'the teacher still opens the full view');
check(T('Sets').find(s => s.set_id === stt.set_id).status === 'submitted', 'the placement ends by itself (set submitted)');
check(prog(ST, 'TRIG.RT.SIDE_NUM').position === 0 && prog(ST, 'TRIG.AP.ELEV').position === 0, 'nothing changes before Apply: score S 0 (placement answers never count)');

console.log('5. the result table + Apply');
const res = call('plResult', TEACHER, stt.set_id);
check(res.done && res.skills.map(k => k.skill + '=' + k.placed).join(',') === 'TRIG.RT=M,TRIG.AP=E,TRIG.BR=N' && res.skills[0].qs.length === 3 && res.skills[0].qs[0].sec >= 0, 'table: RT M (3 questions, with times) · AP E · BR Not learned yet');
const ap = call('plApply', TEACHER, stt.set_id, { 'TRIG.RT': 'M', 'TRIG.AP': 'H', 'TRIG.BR': 'N' });   // the teacher changed AP to H
const ov = T('Level_Overrides').filter(o => o.student_code === ST);
const ovOf = u => ov.filter(o => o.subskill === u).map(o => o.set_to + ':' + o.score).join();
check(ap.ok && ovOf('TRIG.RT.SIDE_NUM') === 'M:3' && ovOf('TRIG.RT.LABEL') === 'E:1.5' && ovOf('TRIG.RT.RATIO_PYTH') === 'E:1.5', 'RT placed M: SIDE_NUM M (S 3); the other sub-skills one lower: E (S 1.5)');
check(ovOf('TRIG.AP.ELEV') === 'H:6', 'AP changed by the teacher to H: ELEV H (S 6)');
check(ovOf('TRIG.BR.READ') === '' && ovOf('TRIG.BR.BACK') === '', 'Not learned yet → nothing written');
check(ov.every(o => o.set_by === 'teacher' && /placement/.test(o.note)), 'Level_Overrides by the teacher, note "placement <set>"');
const pR = prog(ST, 'TRIG.RT.SIDE_NUM'), pL = prog(ST, 'TRIG.RT.LABEL'), pA = prog(ST, 'TRIG.AP.ELEV');
check(pR.reach === 'M' && pR.position === 3 && pL.reach === 'E' && pL.position === 1.5 && pA.reach === 'H' && pA.position === 6, 'the #189 ladder reads it: SIDE_NUM M S 3 · LABEL E S 1.5 · ELEV H S 6');
const ap2 = X.plOverrides_({ skills: [{ skill: 'K', rep: 'k1', subs: ['k1', 'k2'] }] }, { K: 'E' });
check(ap2.map(o => o.sub + o.set + o.score).join() === 'k1E1.5,k2E0', 'placed E: representative E S 1.5, the others E S 0');
check(call('plResult', TEACHER, stt.set_id).applied, 'the result shows "Applied"');

console.log('6. Add student + Copy path');
e = ''; try { call('teacherAddStudent', TEACHER, '', ''); } catch (x) { e = x.message; } check(/name/.test(e), 'no name → refused');
const ns = call('teacherAddStudent', TEACHER, 'New Kid', '');
check(ns.ok && ns.code === X.normCode_('NewKid') && T('Students').some(s => s.student_code === 'NewKid' && s.active === 'Yes'), 'Add student "New Kid" → code NewKid, active');
e = ''; try { call('teacherAddStudent', TEACHER, 'Other', 'NewKid'); } catch (x) { e = x.message; } check(/already used/.test(e), 'a code already used → refused');
g.fresh(); X.dataUpdate_(X.TAB.STUDENTS, X.findStudent_(ST)._row, { angles: 'radians' });
const cp = call('teacherCopyPath', TEACHER, 'NewKid', ST);
g.fresh();
check(cp.ok && X.pathSubskills_('NewKid').slice().sort().join() === X.pathSubskills_(ST).slice().sort().join(), 'Copy path: the same sub-skills (' + X.pathSubskills_('NewKid').length + ')');
check(cp.units.map(u => u.unit).join() === '1,2' && X.findStudent_('NewKid').path_units === X.findStudent_(ST).path_units, 'the units come too');
check(!X.findStudent_('NewKid').angles, 'angles stay default degrees (not copied)');
check(call('plSetup', TEACHER, 'NewKid').units[1].skills.length === 3, 'the new student can get "Placement — Trigonometry" at once');

console.log(`\nt214_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
