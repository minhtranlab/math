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

console.log('1. #214c the rule (pure): one question a skill, the level carries over — a port of 01_Brain/research/214c_sim.py');
let t = 0; const row = (sub, lv, res, pace) => ({ status: 'done', subskill: sub, difficulty: lv, result: res, pace: pace || 'fast', finished_at: new Date(Date.UTC(2026, 11, 10, 0, 0, ++t)).toISOString(), _row: t, qid: 'q' + t });
const R = 'right_1', W = 'wrong_2';
// play: answers by the level asked → run the state until done; returns the questions asked + placed levels
function play(spec, answer) {
  const rows = []; let st;
  for (let n = 0; n < 60; n++) { st = X.plState_(spec, rows, null); if (st.done) break; const a = answer(st.next, rows.length); rows.push(row(st.next.sub, st.next.level, a[0], a[1])); }
  return { asked: rows.map(r => r.subskill + ':' + r.difficulty + (r.result === R ? (r.pace === 'slow' ? 'S' : 'R') : 'W')).join(' '), placed: st.skills.map(k => k.skill + '=' + k.placed + (k.skipped ? '*' : '')).join(' '), st };
}
const lin = n => ({ skills: Array.from({ length: n }, (_, i) => ({ skill: 'K' + i, rep: 'k' + i })) });
let pr = play(lin(3), () => [R]);
check(pr.asked === 'k0:ER k0:MR k1:MR k1:HR k2:MR k2:HR' && pr.placed === 'K0=M K1=H K2=H', 'all right: E, then one more a level up (a first-two skill) → M; #226 no prerequisite → starts at M; #226c a FAST right at that M tries H with a spare (K2: M, H → H) (' + pr.asked + ')');
pr = play(lin(4), nx => [nx.level === 'H' ? W : R]);
check(pr.asked === 'k0:ER k0:MR k1:MR k1:HW k2:MR k2:HW k3:MR k3:HW' && pr.placed === 'K0=M K1=M K2=M K3=M', '#226 no prerequisite → starts at M; #226c fast right → a spare at H; wrong there → M ('  + pr.asked + ')');
pr = play(lin(6), () => [W]);
check(pr.asked === 'k0:EW k0:EW k1:EW k1:EW k2:EW k2:EW k3:EW k3:EW k4:EW k5:EW' && /^(K\d=N ){5}K5=N$/.test(pr.placed), 'all wrong: at E one more E → Not learned yet; 4 spares in all → 6 skills use 10 questions');
pr = play(lin(3), () => [R, 'slow']);
check(pr.asked === 'k0:ES k1:ES k2:ES' && pr.placed === 'K0=E K1=E K2=E', 'right but slow → that level, the level does not go up, no extra question');
pr = play(lin(3), (nx, n) => [n === 1 ? W : R]);
check(pr.asked === 'k0:ER k0:MW k1:MR k1:HR k2:MR k2:HR' && pr.placed === 'K0=E K1=H K2=H', 'first skill: right at E, one more at M wrong → E; 2nd skill at M right + one more at H right → H; 3rd skill (no prerequisite): M, fast right → H (#226c) (' + pr.asked + ')');
pr = play({ skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b', prereq: ['A'] }, { skill: 'C', rep: 'c' }] }, nx => [nx.skill === 'A' && nx.level === 'M' ? W : R]);
{ const rowsN = []; let stN; t = 0;
  const specN = { skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b' }, { skill: 'C', rep: 'c' }] };
  for (let n = 0; n < 20; n++) { stN = X.plState_(specN, rowsN, null); if (stN.done) break; rowsN.push(row(stN.next.sub, stN.next.level, R, stN.next.sub === 'c' ? 'normal' : 'fast')); }
  check(rowsN.map(r => r.subskill + ':' + r.difficulty).join(' ') === 'a:E a:M b:M b:H c:M' && stN.skills[2].placed === 'M', '#226c a NORMAL (not fast) right at the capped M: no spare → M (' + rowsN.map(r => r.subskill + ':' + r.difficulty).join(' ') + ')'); }
check(pr.asked === 'a:ER a:MW b:MR b:HR c:MR c:HR' && pr.placed === 'A=E B=H C=H', 'start = min(L, a direct prerequisite\'s level + 1): A = E → B starts at M (' + pr.asked + ')');
pr = play({ skills: [{ skill: 'A', rep: 'a' }, { skill: 'B', rep: 'b', prereq: ['A'] }, { skill: 'C', rep: 'c', prereq: ['B'] }, { skill: 'D', rep: 'd' }] }, nx => [nx.skill === 'A' ? W : R]);
check(pr.placed === 'A=N B=N* C=E D=M' && /c:E/.test(pr.asked), 'A Not learned yet → B (needs A) skipped; C (needs only B, skipped) still asked, from E (no chain, #214b): ' + pr.asked);
pr = play({ skills: [{ skill: 'A', rep: 'a' }, { skill: 'T.MIX', rep: 'm' }, { skill: 'B', rep: 'b' }] }, () => [R]);
check(!/m:/.test(pr.asked) && pr.placed === 'A=M B=H', '*.MIX skills: no question, no level');
check(X.plOverrides_({ skills: [{ skill: 'A', rep: 'a', subs: ['a', 'a2'] }] }, { A: 'H', 'T.MIX': 'H' }).map(o => o.sub + o.set + o.score).join() === 'aH6,a2M3', 'Apply unchanged: the representative at its level, the other sub-skills one lower');
const sb = X.plState_({ skills: [{ skill: 'A', rep: 'a', subs: ['a', 'a2'] }] }, [row('a', 'E', W)], (sub, lv) => sub === 'a2');
check(sb.next.sub === 'a2' && sb.next.level === 'E', 'no item of the representative at that level → another sub-skill of the skill (Brain, Bao_cao/214b Q2)');
const ord = X.plOrder_([{ skill: 'T.BR', prereq: ['T.NR'] }, { skill: 'T.MIX', prereq: ['T.BR'] }, { skill: 'T.NR', prereq: [] }, { skill: 'T.X', prereq: [] }]).map(k => k.skill).join(',');
check(ord === 'T.NR,T.BR,T.X', 'order: a prerequisite first, ties → path order, *.MIX left out: ' + ord);

console.log('2. the same as Brain\'s run_new (214c_sim.py), on random answers (2,000 runs, Tony Unit 2 shape)');
const SK = ['PYTH', 'SOH', 'LIN', 'ELEV', 'UC', 'NR', 'BR', 'CIRC', 'GRAPH', 'D3'];
const PRE = { PYTH: [], SOH: ['PYTH'], LIN: [], ELEV: ['SOH'], UC: ['SOH'], NR: ['SOH', 'UC'], BR: ['SOH', 'NR'], CIRC: ['NR'], GRAPH: ['UC'], D3: ['PYTH'] };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const specT = { skills: SK.map(s => ({ skill: s, rep: s.toLowerCase(), prereq: PRE[s] })) };
let same = 0, diff = '';
for (let r = 0; r < 2000; r++) {
  const p = [[.95, .9, .8], [.9, .55, .2], [.45, .15, .05], [.25, .25, .25]][r % 4];
  const lvl = ['E', 'M', 'H'];
  // outcomes drawn by the level actually asked, in the order asked — the same draw for both
  const draws = Array.from({ length: 40 }, () => [rnd(), rnd()]);
  const mk = (lv, k) => { const d = draws[k]; const right = d[0] < p[lv]; return [right, right && d[1] < 0.2]; };
  let k1 = 0; const A = runNewWith(lv => mk(lv, k1++));
  const rows = []; let st, k2 = 0;
  for (let n = 0; n < 40; n++) { st = X.plState_(specT, rows, null); if (st.done) break; const [right, slow] = mk(lvl.indexOf(st.next.level), k2++); rows.push(row(st.next.sub, st.next.level, right ? R : W, slow ? 'slow' : 'fast')); }
  const B2 = { n: rows.length, placed: st.skills.map(k => k.skill + '=' + k.placed).join(' ') };
  if (A.n === B2.n && A.placed === B2.placed) same++; else if (!diff) diff = JSON.stringify(A) + ' vs ' + JSON.stringify(B2);
}
function runNewWith(askFn) {                                                  // run_new of 214c_sim.py, with the direct-prerequisite skip of #214b (no chain)
  const placed = {}, skipped = {}; let L = 0, n = 0, B = 4;
  const ask = lv => { n++; return askFn(lv); };
  SK.forEach((s, i) => {
    const pl = PRE[s].map(x => [x, placed[x]]);
    if (pl.some(([x, v]) => v === -1 && !skipped[x])) { placed[s] = -1; skipped[s] = 1; return; }
    const start = Math.max(0, Math.min(2, Math.min(L, ...pl.map(([x, v]) => v + 1), pl.length ? 2 : 1)));   // #226 no prerequisite → at most M
    const capped = !pl.length && Math.min(2, L, ...pl.map(([x, v]) => v + 1)) === 2;   // #226c a fast right at the capped M may try H
    const [r, slow] = ask(start);
    if (r && !slow) { let lv = start; if (lv < 2 && (i < 2 || (capped && lv === 1)) && B > 0) { B--; const [r2] = ask(lv + 1); if (r2) lv++; } placed[s] = lv; L = Math.min(lv + 1, 2); }
    else if (r) { placed[s] = start; L = start; }
    else { if (B > 0) { B--; const lv = Math.max(start - 1, 0); const [r2] = ask(lv); placed[s] = start === 0 ? (r2 ? 0 : -1) : (r2 ? lv : lv - 1); } else placed[s] = start > 0 ? start - 1 : -1; L = Math.max(placed[s], 0); }
  });
  return { n, placed: SK.map(s => s + '=' + (placed[s] < 0 ? 'N' : 'EMH'[placed[s]])).join(' ') };
}
check(same === 2000, 'the app\'s rule = run_new on every run: ' + same + '/2000' + (diff ? ' — first difference ' + diff : ''));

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
const level = {}; const plan = { 'TRIG.RT.SIDE_NUM': ['R', 'R'], 'TRIG.AP.ELEV': ['W', 'R'], 'TRIG.BR.READ': ['W', 'W'] };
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
check(order.join(' ') === 'SIDE_NUM:ER SIDE_NUM:MR ELEV:HW ELEV:MR READ:MW READ:EW', '#214c the rule ran (6 questions, level carried): ' + order.join(' '));
const endv = call('practiceSummary', ST, { hw: stt.set_id });
check(endv.ok && endv.placement_done && !JSON.stringify(endv).match(/TRIG|SIDE|Right|questions/), '#214b the student\'s end screen: only "Placement done" (no sub-skill names, no right / wrong list)');
check(call('hwResult', ST, stt.set_id).placement_done && call('hwHistory', ST).sets.find(x => x.set_id === stt.set_id).placement, 'My history: the placement row has no result for the student');
check(call('studentSummary', TEACHER, ST, { hw: stt.set_id }).ok, 'the teacher still opens the full view');
check(T('Sets').find(s => s.set_id === stt.set_id).status === 'submitted', 'the placement ends by itself (set submitted)');
check(prog(ST, 'TRIG.RT.SIDE_NUM').position === 0 && prog(ST, 'TRIG.AP.ELEV').position === 0, 'nothing changes before Apply: score S 0 (placement answers never count)');

console.log('5. the result table + Apply');
const res = call('plResult', TEACHER, stt.set_id);
check(res.done && res.skills.map(k => k.skill + '=' + k.placed).join(',') === 'TRIG.RT=M,TRIG.AP=M,TRIG.BR=N' && res.skills[0].qs.length === 2 && res.skills[0].qs[0].sec >= 0 && res.skills[1].start === 'H' && res.skills[1].extra === 'down', 'table: RT M (2 questions, with times) · AP started at H, one more lower → M · BR Not learned yet');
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
