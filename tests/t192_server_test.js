// #192 / #192b the "Rushed" (R) mark and the working time: R = WRONG on the first try and < ½ the norm (a right answer is
// never R, no badge for fast right answers); parts 2, 3… of a multi-part question use the group's time so far (R and the
// #189 FAST / NORMAL / SLOW bands); in Practice with teacher the time away counts as working time (practice / homework
// unchanged). Apps Script mock + made-up items only (FX…).
const { makeGas } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const SUB = 'TRIG.RT.SIDE_NUM';
X.dataAppend_(X.TAB.QUESTIONS, [
  { qid: 'FX192-M1', batch: 'FX1', status: 'retired', type: 'num', subskill: SUB, difficulty: 'M', group_id: '' },
  { qid: 'FX192-G1', batch: 'FX1', status: 'retired', type: 'num', subskill: SUB, difficulty: 'M', group_id: 'FX192-G', group_order: 1, group_of: 2 },
  { qid: 'FX192-G2', batch: 'FX1', status: 'retired', type: 'num', subskill: SUB, difficulty: 'M', group_id: 'FX192-G', group_order: 2, group_of: 2 }]);
g.fresh();

console.log('1. R = wrong on the first try and < ½ the norm (buildReport_)');
const it = (no, first, time, o) => Object.assign({ no, qid: 'FX192-M1', subskill: SUB, type: 'num', qtype: 'num', difficulty: 'M', first, right: first, try_n: 0, blank: false, open: false, time, slow_above: 180, auto: '', teacher: '', comps: [] }, o || {});
const rep = X.buildReport_([it(1, true, 9), it(2, true, 59), it(3, false, 20), it(4, false, 61), it(5, false, 20, { right: true, try_n: 2 }), it(6, true, 200)]);
const pc = rep.cells.map(c => c.pace);
check(pc[0] === '' && pc[1] === '', 'right on the first try in 9 s / 59 s (M num norm 120 s) → no R, no badge (Minh: show nothing)');
check(pc[2] === 'R' && pc[4] === 'R', 'wrong on the first try in 20 s (< 60 s = ½ norm) → R (also when right later on try 2)');
check(pc[3] === '', 'wrong on the first try in 61 s (≥ ½ norm) → no R');
check(pc[5] === 'S', 'slow stays: right in 200 s > 180 s → S');
check(rep.types.find(t => t.kind === 'rushed_wrong').nos.join() === 'Q3,Q5', '"Rushed and wrong" lists only wrong first tries (Q3, Q5)');

console.log('2. working time: away counts in Practice with teacher; the group\'s time for parts 2+');
const base = { student_code: 'FX-T01', subskill: SUB, difficulty: 'M', status: 'done', time_rule: 2, result: 'right_1', try1_correct: 'Yes' };
const tA = Object.assign({}, base, { attempt_id: 'X1', kind: 'teacher', qid: 'FX192-M1', time_screen_sec: 40, away_sec: 60 });
const pA = Object.assign({}, base, { attempt_id: 'X2', kind: 'practice', qid: 'FX192-M1', time_screen_sec: 40, away_sec: 60 });
check(X.ownWork_(tA) === 100 && X.ownWork_(pA) === 40, 'Practice with teacher: 40 s on screen + 60 s away = 100 s; Practice: 40 s (away still taken off)');
const g1 = Object.assign({}, base, { attempt_id: 'G1', kind: 'teacher', session_id: 'TS1', qid: 'FX192-G1', time_screen_sec: 81, started_at: '2026-12-08 19:50:00' });
const g2 = Object.assign({}, base, { attempt_id: 'G2', kind: 'teacher', session_id: 'TS1', qid: 'FX192-G2', time_screen_sec: 12, started_at: '2026-12-08 19:51:30' });
const pri = X.groupPrior_([g1, g2]);
check(pri.G2 === 81 && !pri.G1 && X.workTime_(g2, pri) === 93, 'part 2 of 2: 12 s + part 1 81 s = 93 s (Su 08/12 Q18)');
const pri2 = X.groupPrior_([Object.assign({}, g1, { time_screen_sec: 130 }), g2]);
check(X.bandOfTime_(X.workTime_(g2, pri2), 'M', 'num', SUB) === 'N' && X.bandOfTime_(12, 'M', 'num', SUB) === 'F', '#189 band of part 2 uses the group time: 130 + 12 = 142 s → NORMAL (alone 12 s would be FAST)');
const g1b = Object.assign({}, g1, { attempt_id: 'G1b', started_at: '2026-12-08 20:10:00', time_screen_sec: 30 });
check(!X.groupPrior_([g1, g2, g1b]).G1b, 'a new copy of the problem (part 1 again) starts a new chain');
const g2o = Object.assign({}, g2, { session_id: 'TS2' });
check(!X.groupPrior_([g1, g2o]).G2, 'another session / scope → no group time carried over');

console.log('3. the replay uses the working time (FX-T01 in the Sheet)');
const iso = ms => X.fmtDate_(new Date(ms), 'yyyy-MM-dd HH:mm:ss'), now = Date.now();
X.dataAppend_(X.TAB.ATTEMPTS, [Object.assign({}, g1, { student_code: 'FX-T03', started_at: iso(now - 3000e3), finished_at: iso(now - 2900e3), time_screen_sec: 81 }),
  Object.assign({}, g2, { student_code: 'FX-T03', started_at: iso(now - 2800e3), finished_at: iso(now - 2790e3), time_screen_sec: 12 })]);
g.fresh();
const ev = X.progressEvents_()['FX-T03|' + SUB];
check(ev && ev.length === 2 && ev[1].wt === 93 && ev[0].wt === 81, 'progressEvents_: part 2 carries the group time (93 s)');

console.log('4. Practice report items: the cell time = working time');
X.dataAppend_(X.TAB.ATTEMPTS, [Object.assign({}, tA, { student_code: 'FX-T03', attempt_id: 'X9', started_at: iso(now - 100e3), finished_at: iso(now - 50e3), result: 'wrong_2', try1_correct: 'No' })]);
g.fresh();
const items = X.practiceReportItems_(X.attemptsOf_('FX-T03').filter(a => a.status === 'done'));
const byQ = {}; items.forEach(x => { byQ[x.aid] = x.time; });
check(byQ.X9 === 100 && byQ.G2 === 93, 'a session answer with 60 s away: 100 s; part 2: 93 s');
const r2 = X.buildReport_(items);
check(r2.cells.every(c => c.pace !== 'R'), 'no R: the wrong one took 100 s (≥ ½ norm), the right ones are never R');

console.log(`\nt192: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
