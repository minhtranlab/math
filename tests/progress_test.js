// #7 path practice rules: replay (steps, levels, never down, lower items give no credit, Solid stays, overrides), gains,
// picking by level (never the same twice in a row), home "next" = first not-solid sub-skill, assign path, status grid,
// teacher override, My skills, time to the final answer + silent away log. Apps Script mock + made-up FX1.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const DAY = 86400000, iso = ms => X.fmtDate_(new Date(ms), 'yyyy-MM-dd HH:mm:ss');
const now = Date.now();

console.log('replay rules — #189 the 0–9 score (synthetic attempts, FX-T01 × TRIG.RT.SIDE_NUM; every rule line: t189_server_test)');
let n = 0;
const SECS = { E: { F: 30, N: 80, S: 100 }, M: { F: 60, N: 150, S: 200 }, H: { F: 90, N: 250, S: 300 } };   // num norms 60 / 120 / 180
function att(daysAgo, diff, res, extra) {
  const t = now - daysAgo * DAY + (n++) * 1000, right = /^[FNS]$/.test(res);
  X.dataAppend_(X.TAB.ATTEMPTS, [Object.assign({ attempt_id: 'AX' + n, student_code: 'FX-T01', kind: 'practice', qid: 'FX-P' + n, subskill: 'TRIG.RT.SIDE_NUM', difficulty: diff,
    status: 'done', finished_at: iso(t), try1_correct: right ? 'Yes' : 'No', result: right ? 'right_1' : res === 'R2' ? 'right_2' : 'wrong_2', time_rule: 2, time_screen_sec: right ? SECS[diff][res] : 40 }, extra || {})]);
}
function ov(daysAgo, to) { X.dataAppend_(X.TAB.LEVEL_OVERRIDES, [{ student_code: 'FX-T01', subskill: 'TRIG.RT.SIDE_NUM', set_to: to, set_by: 'teacher', set_at: iso(now - daysAgo * DAY + (n++) * 1000) }]); }
const P1 = () => { g.fresh(); return X.progressOf_('FX-T01', 'TRIG.RT.SIDE_NUM'); };
check(P1().status === 'not started' && P1().level === 'E' && P1().position === 0, 'no answers → not started, E, position 0');
att(10, 'E', 'F'); att(9, 'E', 'S');
check(P1().level === 'M' && P1().position === 3 && P1().reach === 'M' && /→M/.test(P1().hist.join()), 'E: FAST +2, SLOW +1 = 3 → M (history "→M")');
att(8, 'E', 'F');
check(P1().position === 3, 'an EASY item at level M gives +0');
att(2, 'M', 'F'); att(1, 'H', 'F', { qid: 'FX-H1' }); att(1, 'M', 'W'); att(1, 'M', 'R2');
let p = P1();
check(p.position === 5.5 && p.reach === 'H' && p.level === 'H' && p.wrong2 === 1, 'M FAST +2 = 5 · an H item right → the H floor 6 · an M wrong (below H) −0.5 · 2nd try 0 → 5.5, still serves H');
g.fresh(); const wk = X.progressOf_('FX-T01', 'TRIG.RT.SIDE_NUM', new Date(X.fmtDate_(new Date(now - 7 * DAY), 'yyyy-MM-dd') + 'T23:59:59+07:00').getTime());
check(wk.position === 3 && wk.reach === 'M', 'replay cut 7 days ago = 3 (M) → gain this week = 2.5');
ov(0.5, 'H');
check(P1().position === 6 && P1().reach === 'H' && P1().override === 'H', 'teacher override "H" → 6, reached H');
att(0.4, 'H', 'F', { qid: 'FX-H1' }); att(0.4, 'H', 'F', { qid: 'FX-H1' });
check(!P1().solid && P1().position === 8.5, 'H: +2 +2 on the SAME H question → 8.5, not Solid (needs 2 different H questions)');
att(0.4, 'H', 'N', { qid: 'FX-H2' });
check(P1().solid && P1().position === 9 && P1().status === 'solid', 'a 2nd different H question right → 9, Solid');
att(0.3, 'H', 'W');
check(P1().solid && P1().position === 8.5, 'Solid stays Solid after one wrong (8.5)');
ov(0.2, 'M');
check(!P1().solid && P1().level === 'M' && P1().position === 3, 'teacher override "M" after Solid → 3, M');
ov(0.1, 'solid');
check(P1().solid && P1().override === 'Solid', 'teacher override "solid" → Solid');

console.log('path practice (FX-T03: path = TRIG.RT skill + TRIG.BR.READ)');
const fast = { sec: 20, answer_sec: 12, away_n: 0, away_sec: 0 };
function answerRight(r, t) { const spec = r.q.type === 'mcq' ? ({ 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' })[r.q.qid] : '5.00'; return call('submitTry', 'FX-T03', r.attempt_id, spec, t || fast, true); }
let h = call('homeData', 'FX-T03');
check(h.next === 'TRIG.RT.LABEL' && h.skills.length === 2 && h.skills[0].n === 12 && h.skills[0].solid === 0, 'home: next = TRIG.RT.LABEL; skills "0 of 12 solid" + "0 of 1"');
const seen = [];
let r = call('nextQuestion', 'FX-T03', {});
check(r.scope === 'path' && /^FX-00[17]$/.test(r.q.qid), 'Practise (path) → LABEL at level E: an Easy item (' + r.q.qid + ')');
let t = answerRight(r); seen.push(r.q.qid);
check(t.progress && t.progress.level === 'E' && t.progress.position === 2 && t.step_credit === 2 && !t.progress.moved && /★ · 2 \/ 9/.test(t.progress.label), 'right FAST → +2: "★ · 2 / 9"');
r = call('nextQuestion', 'FX-T03', {}); seen.push(r.q.qid);
check(r.q.qid !== seen[0] && /^FX-00[17]$/.test(r.q.qid), 'next: the other Easy item (never the same twice in a row)');
t = answerRight(r);
check(t.progress.moved === 'M' && t.progress.level === 'M' && t.progress.position === 3, '2nd FAST right → "Level up" to M, stops exactly at 3 (no overflow)');
const ss = T('Skill_Status').find(x => x.student_code === 'FX-T03' && x.subskill === 'TRIG.RT.LABEL');
check(ss && ss.level === 'M' && Number(ss.position) === 3 && ss.reached === 'M' && ss.status === 'practising' && /→M/.test(ss.history), 'Skill_Status row written: M, position 3, reached M, practising, history');
r = call('nextQuestion', 'FX-T03', {});
check(r.q.qid === 'FX-005', 'at M → the Medium item FX-005');
t = answerRight(r, { sec: 170, answer_sec: 140, away_n: 1, away_sec: 25 });   // #88 time on screen 170 − 25 away = 145 s
const a5 = T('Attempts').find(x => x.attempt_id === r.attempt_id), tr5 = T('Tries').find(x => x.attempt_id === r.attempt_id);
check(t.step_credit === 1 && a5.pace === 'slow' && a5.counted === 'Yes', 'right but SLOW (#88: 145 s on screen without the time away > 135 s MCQ Medium) → +1, counted');
check(Number(a5.time_try1_sec) === 140 && Number(tr5.time_answer_sec) === 140 && Number(tr5.time_sec) === 170 && Number(a5.time_screen_sec) === 170 && Number(a5.time_rule) === 3, '#230 F the full time = 170 s (time_rule 3; away no longer taken off); time to the final answer kept (140 s), Check time 170 s');
check(Number(a5.away_n) === 1 && Number(a5.away_sec) === 25 && !('away' in t), 'leaving the window logged silently (1 × 25 s), nothing in the student reply');
r = call('nextQuestion', 'FX-T03', {});
check(r.q.qid === 'FX-006', 'next: not FX-005 again → one level up (Hard FX-006)');
t = answerRight(r);
check(t.progress.position === 6 && t.progress.reach === 'H' && t.step_credit === 2, '#189b Hard item right while M is served → the H floor 6 (no extra points)');
r = call('nextQuestion', 'FX-T03', {});
check(r.q.qid === 'FX-005', 'the H item was just done → the nearest other item (FX-005)');
let w = call('submitTry', 'FX-T03', r.attempt_id, 'B', fast, false); w = call('submitTry', 'FX-T03', r.attempt_id, 'B', fast, false);
check(w.result === 'wrong_2' && w.progress.position === 5.5 && w.progress.level === 'H' && w.step_credit === -0.5, 'wrong twice on an M item while H is served (below) → −0.5 → 5.5, still serves H');

console.log('teacher: grid, cell, override, assign path');
let grid = call('teacherGrid', TEACHER, true);
let cell = grid.cells['FX-T03|TRIG.RT.LABEL'];
check(grid.students.some(x => x.code === 'FX-T03') && grid.subs.every(u => grid.students.some(x => grid.cells[x.code + '|' + u.id])) && cell.level === 'H' && cell.position === 5.5 && cell.reach === 'H' && cell.wrong2 === 1 && cell.n === 5 && grid.subs[0].topic === 'Trigonometry', '#71 grid: only the sub-skills the student WORKED on (topic → skill); LABEL = H 5½/9, ✗1, 5 done');
check(!grid.cells['FX-T03|TRIG.BR.READ'], '#71: a path sub-skill without answers is not in the grid any more');
let c = call('teacherCell', TEACHER, 'FX-T03', 'TRIG.RT.LABEL', true);
check(c.attempts.length === 5 && c.attempts[0].result === 'wrong_2' && c.attempts[0].answers.length === 2, "cell: that student's 5 answers, newest first, with each try");
check(c.attempts.find(x => x.qid === 'FX-005' && x.pace === 'slow').away === 25, 'cell shows a leave ≥ 20 s (25 s)');
c = call('teacherSetLevel', TEACHER, 'FX-T03', 'TRIG.RT.LABEL', 'SOLID');
check(c.cell.solid && T('Level_Overrides').length === 4, 'Set Solid → solid; logged in Level_Overrides');
h = call('homeData', 'FX-T03');
check(h.next === 'TRIG.RT.SIDE_NUM' && h.skills[0].solid === 1, 'home: LABEL solid → next = TRIG.RT.SIDE_NUM; "1 of 10 solid"');
r = call('nextQuestion', 'FX-T03', {});
check(r.q.qid === 'FX-002', 'Practise now serves SIDE_NUM');
let e = ''; try { call('teacherSetLevel', 'FX-T01', 'FX-T03', 'TRIG.RT.LABEL', 'E'); } catch (x) { e = x.message; }
check(/^LOGIN/.test(e), 'a student code cannot change levels');
const pathsBefore = T('Paths').length;
const all = X.SKILLMAP_.rows.filter(x => x.skill === 'TRIG.RT').map(x => x.subskill);
let sp = call('teacherSetPath', TEACHER, 'FX-T01', all);
check(sp.path.length === 12 && T('Paths').length === pathsBefore + 12 && T('Paths').slice(-12).every(x => x.target_type === 'subskill'), 'tick a whole skill → 12 sub-skill rows (#221: never a whole-skill row)');
sp = call('teacherSetPath', TEACHER, 'FX-T01', all.slice(1).concat(['TRIG.BR.READ']));
const p01 = T('Paths').filter(x => x.student_code === 'FX-T01');
check(sp.path.length === 12 && !p01.some(x => x.target_type === 'skill') && p01.filter(x => x.active === 'Yes').length === 12 && p01.find(x => x.target_id === all[0]).active === 'No', 'untick one: its row kept as active = No, 11 sub-skill rows + BR.READ');
sp = call('teacherSetPath', TEACHER, 'FX-T01', []);
check(sp.path.length === 0 && T('Paths').filter(x => x.student_code === 'FX-T01').every(x => x.active === 'No'), 'untick all: every row kept, active = No (never deleted)');
const pd = call('teacherPathData', TEACHER, true);
check(pd.tree[0].skills.length + pd.tree[1].skills.length === 15 && pd.paths['FX-T03'].length === 13, 'Assign path data: tree of 15 skills (trig map v1.6 + Mixed), FX-T03 has 13 ticks');

console.log('My skills');
const ms = call('mySkills', 'FX-T03');
const lab = ms.skills[0].subs.find(x => x.id === 'TRIG.RT.LABEL');
check(ms.n === 13 && ms.n_solid === 1 && ms.skills[0].solid === 1 && ms.skills[0].n === 12, 'My skills: 13 sub-skills, 1 solid, grouped by skill');
check(lab.position === 9 && lab.ft_n === 5 && lab.ft_pct === 80 && lab.gain === 9, 'LABEL: ladder 9 (Solid), first try 4/5 = 80 %, +9 this week');
check(!/"key"|accepted|FX-T01/.test(JSON.stringify(ms)), 'My skills payload: no keys, no other student');

console.log(`\nprogress_test: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
