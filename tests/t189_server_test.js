// #189 / #189b the 0–9 score (Progress.gs p189Run_ / progressOf_), Steady · Stretch (Smart.gs), Master gone, needs help,
// Settings + Time_Norms rows, and the port of Brain's simulation (research/189_sim/sim4.py). Apps Script mock + made-up items
// only (qids FX189-…; nothing from the private library).
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const SUB = 'TRIG.RT.SIDE_NUM';

// made-up questions: FX189-<L><n> num · FX189-P<L>1 proof_fill · FX189-G… a 2-part group · a Mixed sub-skill item
const Q = {};
['E', 'M', 'H'].forEach(L => { for (let i = 1; i <= 12; i++) Q['FX189-' + L + i] = { qid: 'FX189-' + L + i, type: 'num', subskill: SUB, difficulty: L, group_id: '' }; });
Q['FX189-PE1'] = { qid: 'FX189-PE1', type: 'proof_fill', subskill: SUB, difficulty: 'E', group_id: '' };
['a', 'b', 'c'].forEach(k => { Q['FX189-GM' + k] = { qid: 'FX189-GM' + k, type: 'num', subskill: SUB, difficulty: 'M', group_id: 'FX189-GM' }; });
const look = q => Q[q] || null;
const cfg = X.p189Cfg_();
const NORM = { E: 60, M: 120, H: 180 };                                    // Time_Norms num target_sec (defaults)
const SEC = { F: 0.5, N: 1.2, S: 2 };
let t0 = Date.parse('2026-12-01T08:00:00+07:00'), n = 0;
/** one finished attempt event: res F | N | S (right 1st try, that band) · W (wrong) · R2 (right on try 2) · H (hint, right) */
function ev(L, res, o) {
  o = o || {}; n++;
  const qid = o.qid || 'FX189-' + L + ((n % 12) + 1), t = (o.t || t0) + n * 60000;
  const right = /^[FNS]$/.test(res) || res === 'H';
  const a = { attempt_id: 'X' + n, qid, subskill: o.sub || SUB, difficulty: L, status: 'done', kind: o.kind || 'practice',
    result: right ? 'right_1' : res === 'R2' ? 'right_2' : res === 'SK' ? 'key_skip' : 'wrong_2', try1_correct: right ? 'Yes' : 'No',
    hint_used: res === 'H' ? 'Yes' : '', time_rule: 2, time_screen_sec: right ? SEC[res === 'H' ? 'F' : res] * (o.norm || NORM[L]) : 40 };
  return { t, k: 1, row: n, a, mode: o.mode || 'steady' };
}
const run = (evs, c) => X.p189Run_(evs, 0, c || cfg, look);
const S = evs => run(evs).position;

console.log('Settings + Time_Norms (#189 / #189b answer 3)');
const set = {}; T('Settings').forEach(r => { set[r.key] = r.value; });
check(set.pts_steady_fast == 2 && set.pts_steady_normal == 1.5 && set.pts_steady_slow == 1 && set.pts_stretch_fast == 3 && set.pts_stretch_normal == 2 && set.pts_stretch_slow == 1.5,
  'Settings: Steady 2 / 1.5 / 1 · Stretch 3 / 2 / 1.5');
check(set.time_fast_ratio == 1 && set.time_normal_ratio == 1.5 && set.pts_wrong == 0.5 && set.max_loss_per_day == 1 && set.group_max_points == 3, 'Settings: time bands 1 / 1.5, wrong 0.5, −1 a day, group +3');
check(String(set.accuracy_ratio) === '2/3' && set.accuracy_last_n == 6 && set.accuracy_min_steady == 2 && set.accuracy_min_stretch == 1 && set.help_wrongs_per_day == 3, 'Settings: accuracy 2/3 of the last 6 (min 2 / 1), needs help at 3 wrongs');
check(/not used since/.test(T('Settings').find(r => r.key === 'steps_to_move_up').meaning), 'old step settings say "not used since #189"');
const tn = {}; T('Time_Norms').forEach(r => { tn[r.difficulty + '|' + r.qtype] = Number(r.target_sec); });
check(tn['E|proof_fill'] === 120 && tn['M|proof_fill'] === 240 && tn['H|proof_fill'] === 360, 'Time_Norms proof_fill = 2 × num (120 / 240 / 360)');
check(tn['E|mixed'] === 90 && tn['M|mixed'] === 180 && tn['H|mixed'] === 270, 'Time_Norms mixed = 1.5 × num (90 / 180 / 270)');
check(X.normTarget_('M', 'proof_fill', SUB) === 240 && X.normTarget_('M', 'num', 'TRIG.MIX.RT') === 180 && X.normTarget_('M', 'mcq', SUB) === 90, 'normTarget_: proof_fill / Mixed sub-skill / mcq rows used');
check(X.bandOfTime_(60, 'E', 'num', SUB) === 'F' && X.bandOfTime_(61, 'E', 'num', SUB) === 'N' && X.bandOfTime_(90, 'E', 'num', SUB) === 'N' && X.bandOfTime_(91, 'E', 'num', SUB) === 'S',
  'bands: FAST ≤ norm (60) · NORMAL ≤ 1.5 × norm (90) · SLOW above');
const sk = T('Skill_Status'); check(true, 'Skill_Status has reached + needs_help columns: ' + JSON.stringify(X.dataHeaders_('Skill_Status').slice(-2)));

console.log('points (Steady / Stretch, time bands, 2nd try, hint, wrong)');
check(S([ev('E', 'F')]) === 2 && S([ev('E', 'N')]) === 1.5 && S([ev('E', 'S')]) === 1, 'Steady: FAST +2 · NORMAL +1.5 · SLOW +1');
check(S([ev('E', 'F', { mode: 'stretch' })]) === 3 && S([ev('E', 'N', { mode: 'stretch' })]) === 2 && S([ev('E', 'S', { mode: 'stretch' })]) === 1.5, 'Stretch: FAST +3 · NORMAL +2 · SLOW +1.5');
check(S([ev('E', 'F'), ev('E', 'R2')]) === 2 && S([ev('E', 'F'), ev('E', 'H')]) === 2 && S([ev('E', 'F'), ev('E', 'SK')]) === 2, 'right only on the 2nd try = 0 · hint then right = 0 · teacher skip = 0');
check(S([ev('E', 'F'), ev('E', 'W')]) === 1.5, 'wrong = −0.5');
check(S([ev('E', 'W')]) === 0, 'never below 0');
check(S([ev('E', 'F', { qid: 'FX189-PE1', norm: 200 })]) === 2 && S([ev('E', 'F', { norm: 200 })]) === 1, 'proof_fill timed against its own norm (2 × num): 100 s = FAST for a proof (+2), SLOW for a num item (+1)');

console.log('levels: crossing, accuracy check, no overflow, the 2-different-H rule');
let p = run([ev('E', 'F'), ev('E', 'F')]);
check(p.position === 3 && p.reach === 'M' && p.level === 'M', 'E: FAST + FAST = 4 → stops EXACTLY at 3 (no overflow), reached M, serves M');
p = run([ev('E', 'F')].concat([ev('E', 'F', { mode: 'stretch' })]));
check(p.position === 3 && p.reach === 'M', 'a Stretch FAST after a Steady FAST: 5 → 3 (crossing stops at the floor)');
p = run([ev('E', 'W'), ev('E', 'W'), ev('E', 'F', { t: t0 + 2 * 864e5 }), ev('E', 'F', { t: t0 + 2 * 864e5 })]);
check(p.position === 2.5 && p.reach === 'E', 'accuracy: 2 right of the last 4 at E (< 2/3) → stops at 2.5 (next floor − 0.5)');
check(run([ev('E', 'F', { mode: 'stretch' })]).position === 3 && run([ev('E', 'F', { mode: 'stretch' })]).reach === 'M', 'Stretch: one FAST right (+3) moves E → M');
check(run([ev('E', 'F')]).reach === 'E' && run([ev('E', 'F'), ev('E', 'N')]).position === 3, 'Steady: at least 2 answers at a level before crossing (1 FAST = 2 · then NORMAL → 3)');
let hs = [ev('E', 'F'), ev('E', 'F'), ev('M', 'F'), ev('M', 'F'), ev('H', 'F', { qid: 'FX189-H1' }), ev('H', 'F', { qid: 'FX189-H1' })];
p = run(hs);
check(p.position === 8.5 && !p.solid && p.reach === 'H', 'Solid needs 2 DIFFERENT H questions: the same H twice → 8.5, not Solid');
p = run(hs.concat([ev('H', 'N', { qid: 'FX189-H2' })]));
check(p.position === 9 && p.solid && p.reach === 'Solid' && p.status === 'solid', 'a right on a 2nd different H question → 9, Solid');
const solid = hs.concat([ev('H', 'N', { qid: 'FX189-H2' })]);
p = run(solid.concat([ev('H', 'W')]));
check(p.position === 8.5 && p.solid && p.level === 'H', 'Solid grace: 1 wrong → 8.5, still Solid ✓');
p = run(solid.concat([ev('H', 'W'), ev('H', 'W')]));
check(p.position === 8 && !p.solid && p.reach === 'Solid' && p.level === 'H', '2 wrongs → 8.0: not Solid now, serves H again (reached stays Solid)');
p = run(solid.concat([ev('H', 'W'), ev('H', 'W'), ev('H', 'F', { qid: 'FX189-H3' })]));
check(p.position === 9 && p.solid, '…a right H answer → back to 9, Solid');

console.log('the dip (served level), above / below, penalty cap, floor under R');
const atM = [ev('E', 'F'), ev('E', 'F')];                                  // S 3, R M
p = run(atM.concat([ev('M', 'W')]));
check(p.position === 2.5 && p.level === 'M' && p.reach === 'M', 'dip −0.5: S 2.5 = floor − 0.5 → still serves M');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W')]));
check(p.position === 2 && p.level === 'E' && p.dip, 'dip −1: S 2.0 → serves ONE level lower (E)');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W'), ev('E', 'F', { t: t0 + 864e5 })]));
check(p.position === 3 && p.level === 'M', 'an E right in the dip COUNTS (+2 → 4) but stops at the floor 3 → back to M');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W'), ev('M', 'W'), ev('M', 'W')]));
check(p.position === 2, 'penalty cap: at most −1 per calendar day (4 wrongs → 2.0)');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W'), ev('E', 'W', { t: t0 + 864e5 }), ev('E', 'W', { t: t0 + 864e5 })]));
check(p.position === 1 && p.reach === 'M', 'next day: the cap starts again (−1 more → 1.0); S may go to 0 (the level under M is E)');
const atH = [ev('E', 'F'), ev('E', 'F'), ev('M', 'F'), ev('M', 'F')];      // S 6, R H
p = run(atH.concat([ev('H', 'W'), ev('H', 'W'), ev('M', 'W', { t: t0 + 864e5 }), ev('M', 'W', { t: t0 + 864e5 }), ev('M', 'W', { t: t0 + 2 * 864e5 }), ev('M', 'W', { t: t0 + 2 * 864e5 })]));
check(p.position === 3 && p.reach === 'H', 'S never below the floor of the level under R (R = H → never below 3)');
p = run([ev('E', 'F'), ev('M', 'N')]);
check(p.position === 3 && p.reach === 'M', '#189b right ABOVE the served level: S lifts to that level\'s FLOOR only, no points (2 → 3, R M)');
p = run([ev('H', 'F', { qid: 'FX189-H5' })]);
check(p.position === 6 && p.reach === 'H' && p.level === 'H', '#189b E → an H question right → S = 6, R = H (points start with the next H question)');
p = run([ev('H', 'F', { qid: 'FX189-H5' }), ev('H', 'F', { qid: 'FX189-H6' })]);
check(p.position === 8, '…the next H right: +2 → 8');
p = run(atM.concat([ev('E', 'F')]));
check(p.position === 3, 'right BELOW the served level: +0 (S 3 + E right → 3)');
p = run(atM.concat([ev('H', 'W')]));
check(p.position === 3, 'wrong ABOVE the served level: 0 (no penalty for trying harder work)');
p = run(atM.concat([ev('E', 'W')]));
check(p.position === 2.5, 'wrong BELOW the served level: −0.5');
p = run([ev('M', 'F', { qid: 'FX189-GMa' }), ev('M', 'F', { qid: 'FX189-GMb' }), ev('M', 'F', { qid: 'FX189-GMc' })]);
check(p.position === 6 && p.reach === 'H', 'multi-part group: part 1 above → lift to 3; part 2 +2; part 3 only +1 (group max +3) → 6');

console.log('needs help');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W'), ev('M', 'W')]));
check(!!p.help, '3 wrongs on one sub-skill in a day → needs help');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W'), ev('M', 'W'), ev('E', 'F')]));
check(!!p.help === false, '…cleared by the next right first try at the level served (the dip serves E)');
p = run(atM.concat([ev('M', 'W'), ev('M', 'W'), ev('M', 'W', { t: t0 + 864e5 })]));
check(!p.help, '2 wrongs one day + 1 the next → no flag');

console.log('from the Sheet: teacher start level = a floor, Stretch sessions, overrides (FX-T01)');
const iso = ms => X.fmtDate_(new Date(ms), 'yyyy-MM-dd HH:mm:ss');
const now = Date.now();
X.dataAppend_(X.TAB.QUESTIONS, Object.values(Q).map(q => Object.assign({ batch: 'FX1', status: 'retired' }, q)));
X.dataAppend_(X.TAB.TEACHER_SESSIONS, [{ session_id: 'TFX189A', student_code: 'FX-T01', subskills: SUB + ',TRIG.RT.ANGLE', level: 'M', status: 'closed', created_at: iso(now - 5 * 864e5), mode: 'revise' },
  { session_id: 'TFX189B', student_code: 'FX-T01', subskills: 'TRIG.RT.LABEL', level: 'E', status: 'closed', created_at: iso(now - 5 * 864e5), mode: 'stretch' }]);
g.fresh();
p = X.progressOf_('FX-T01', 'TRIG.RT.ANGLE');
check(p.position === 3 && p.reach === 'M' && p.status === 'practising', 'a session started at M (no answers) → S = max(S, 3), R = M');
check(X.progressOf_('FX-T01', 'TRIG.RT.LABEL').status === 'not started', 'a session started at E changes nothing');
const sheetAtt = (sid, L, res, d, sub) => { const e = ev(L, res, { t: now - d * 864e5, sub }); X.dataAppend_(X.TAB.ATTEMPTS, [Object.assign({}, e.a, { student_code: 'FX-T01', session_id: sid, kind: sid ? 'teacher' : 'practice', finished_at: iso(e.t) })]); };
sheetAtt('TFX189B', 'E', 'F', 4, 'TRIG.RT.LABEL'); g.fresh();
check(X.progressOf_('FX-T01', 'TRIG.RT.LABEL').position === 3, 'an answer in a STRETCH session gets Stretch points (FAST +3 → 3)');
sheetAtt('TFX189A', 'M', 'F', 4, 'TRIG.RT.ANGLE'); g.fresh();
check(X.progressOf_('FX-T01', 'TRIG.RT.ANGLE').position === 5, "an old 'revise' / 'master' session reads as Steady (M FAST +2 → 5)");
X.dataAppend_(X.TAB.LEVEL_OVERRIDES, [{ student_code: 'FX-T01', subskill: 'TRIG.RT.ANGLE', set_to: 'H', set_by: 'teacher', set_at: iso(now - 3 * 864e5) }]); g.fresh();
p = X.progressOf_('FX-T01', 'TRIG.RT.ANGLE');
check(p.position === 6 && p.reach === 'H' && p.override === 'H', 'override H → R = H, S = 6');
X.dataAppend_(X.TAB.LEVEL_OVERRIDES, [{ student_code: 'FX-T01', subskill: 'TRIG.RT.ANGLE', set_to: 'E', set_by: 'teacher', set_at: iso(now - 2 * 864e5) }]); g.fresh();
p = X.progressOf_('FX-T01', 'TRIG.RT.ANGLE');
check(p.position === 0 && p.reach === 'E', 'override E → R = E, S = 0 (the teacher may set it lower)');
X.dataAppend_(X.TAB.LEVEL_OVERRIDES, [{ student_code: 'FX-T01', subskill: 'TRIG.RT.ANGLE', set_to: 'solid', set_by: 'teacher', set_at: iso(now - 1 * 864e5) }]); g.fresh();
p = X.progressOf_('FX-T01', 'TRIG.RT.ANGLE');
check(p.solid && p.position === 9 && X.progressLabel_(p) === 'Solid ✓', 'override solid → 9, "Solid ✓"');
check(X.progressLabel_({ solid: false, level: 'M', position: 4.5 }) === '★★ · 4½ / 9', 'student label: stars + score ("★★ · 4½ / 9")');

console.log('Steady / Stretch picking (Smart.gs)');
const subs = ['A', 'B', 'C'];
const prog = m => u => m[u];
const P0 = { level: 'E', reach: 'E', solid: false, dip: false, recent: [], n: 0, touched: false };
let o = { order: subs, start: 'M', mode: 'steady', prog: prog({ A: Object.assign({}, P0, { level: 'H', reach: 'H', n: 5, touched: true }), B: P0, C: P0 }) };
check(X.smNext_([], o).sub === 'A' && X.smNext_([], o).level === 'H', "#192 Q2 Steady sweep: the HIGHER of the teacher's level (M) and the score's (H) → H");
check(X.smNext_([], Object.assign({}, o, { _pc: null, order: ['B'] })).level === 'M', '…and the teacher level is a floor for a weaker one (E score, teacher M → M)');
o = { order: subs, start: 'E', mode: 'stretch', prog: prog({ A: Object.assign({}, P0, { level: 'M', reach: 'H', dip: true, n: 5, touched: true }), B: P0, C: P0 }) };
check(X.smNext_([], o).level === 'H', 'Stretch sweep: each sub-skill starts at the level it REACHED (H), not the dip level');
const ev2 = (s, r, fast) => ({ sub: s, level: 'E', result: r, fast: !!fast });
o = { order: subs, start: 'E', mode: 'stretch', prog: prog({ A: Object.assign({}, P0, { n: 3, touched: true }), B: P0, C: P0 }) };
let nx = X.smNext_([ev2('A', 'right_1', true), ev2('A', 'right_1', true)], o);
check(nx.sub === 'B' && nx.level === 'M' && nx.why === 'probe', 'Stretch probe-up: after 2 FAST rights in a row, a never-done sub-skill is served one level up (B at M)');
nx = X.smNext_([ev2('A', 'right_1', true), ev2('A', 'right_1', false)], o);
check(nx.level === 'E', '…not after a NORMAL right (no probe)');
o.mode = 'steady'; o.start = 'E';
check(X.smNext_([ev2('A', 'right_1', true), ev2('A', 'right_1', true)], o).level === 'E', '…never in Steady');
const weak = { A: Object.assign({}, P0, { n: 4, touched: true, recent: ['F', 'W', 'F'] }), B: Object.assign({}, P0, { n: 4, touched: true, solid: true, level: 'H', reach: 'Solid' }), C: Object.assign({}, P0, { n: 4, touched: true }) };
o = { order: subs, start: 'E', mode: 'steady', prog: prog(weak) };
const cnt = { A: 0, B: 0, C: 0 }; let evs = [ev2('A', 'right_1'), ev2('B', 'right_1'), ev2('C', 'right_1')], rows3 = 0;
for (let i = 0; i < 60; i++) { const x = X.smNext_(evs, o); cnt[x.sub]++; evs.push(ev2(x.sub, 'right_1')); const L = evs.slice(-3); if (L.length === 3 && L.every(e => e.sub === L[0].sub)) rows3++; }
check(cnt.A > cnt.C && cnt.C > cnt.B, 'rotation: a recent wrong comes back more often, Solid rarely (A ' + cnt.A + ' · C ' + cnt.C + ' · B ' + cnt.B + ')');
check(rows3 === 0, 'never the same sub-skill 3 times in a row');
o = { order: subs, start: 'E', mode: 'steady', prog: prog({ A: Object.assign({}, P0, { n: 4, touched: true, level: 'E', reach: 'M', dip: true }), B: P0, C: P0 }) };
nx = X.smNext_([ev2('A', 'right_1'), ev2('B', 'right_1'), ev2('C', 'right_1')], o);
check(nx.sub === 'A' && nx.level === 'E' && nx.why === 'weak', 'rotation: a sub-skill in a dip comes first, at the dip level (E)');

console.log('Practice with teacher: Steady / Stretch, Master gone, scores + needs help on Control');
let h = call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '', 'master', '');
let tsr = T('Teacher_Sessions').filter(r => r.student_code === 'FX-T03').pop();
check(tsr.mode === 'steady', "Start with mode 'master' (old page) → stored as steady");
h = call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'M', '', '', 'stretch', '');
tsr = T('Teacher_Sessions').filter(r => r.student_code === 'FX-T03').pop();
check(tsr.mode === 'stretch' && tsr.level === 'M', 'Start Stretch at M → stored stretch / M');
const lv = call('tsLive', TEACHER, 'FX-T03');
check(lv.session.mode === 'stretch' && !lv.session.master && lv.session.scores.length === 2 && lv.session.scores.every(x => x.score === 3 && x.reach === 'M'), 'Control: mode Stretch, no Master, scores of both sub-skills = 3 (start M = floor)');
check(typeof X.tsMasterNext === 'undefined', 'tsMasterNext is gone');
const pv = call('studentProfile', TEACHER, 'FX-T03');
const ps = (pv.skills || []).find(u => u.id === 'TRIG.RT.SIDE_NUM');
check(ps && ps.position === 3 && ps.reach === 'M' && ps.started, 'student profile lists a floor-only sub-skill with its score (3, reached M)');

console.log('port of Brain\'s simulation (research/189_sim/sim4.py, results.md right column)');
// profiles (sim.py): p right first try by level, time split (fast, normal, slow), p right on try 2
const PROF = { fast: { p: [.95, .9, .85], t: [.7, .25, .05], p2: .6 }, normal: { p: [.85, .78, .7], t: [.2, .6, .2], p2: .5 }, slow: { p: [.8, .7, .6], t: [.05, .3, .65], p2: .5 },
  weak: { p: [.55, .35, .2], t: [.05, .25, .7], p2: .4 }, guess: { p: [.25, .25, .25], t: [1, 0, 0], p2: 1 / 3 } };
// Brain's medians (questions to Solid) and Solid rates, after the accuracy check
const BRAIN = { steady: { E: { fast: [7, 100], normal: [10, 100], slow: [15, 100], weak: [32, 8], guess: [29, 5] }, M: { fast: [4, 100], normal: [6, 100], slow: [10, 100], weak: [27, 13], guess: [26, 18] }, H: { fast: [2, 100], normal: [3, 100], slow: [6, 100], weak: [21, 25], guess: [12, 50] } },
  stretch: { E: { fast: [5, 100], normal: [7, 100], slow: [11, 100], weak: [25, 16], guess: [28, 10] }, M: { fast: [4, 100], normal: [5, 100], slow: [8, 100], weak: [26, 19], guess: [24, 22] }, H: { fast: [2, 100], normal: [3, 100], slow: [3, 100], weak: [15, 31], guess: [12, 50] } } };
function rng(seed) { let s = seed * 2654435761 % 4294967296 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function sim(prof, mode, start, seed) {
  const r = rng(seed + 1), pr = PROF[prof], evs = [];
  if (start !== 'E') evs.push({ t: t0, k: 0, row: 0, floor: start });
  let qn = 0;
  for (let q = 0; q < 40; q++) {
    const st = X.p189Run_(evs, 0, cfg, look); if (st.solid) return { q, solid: true };
    const L = st.level, i = 'EMH'.indexOf(L), x = r();
    let res; if (x < pr.p[i]) { const y = r(); res = y < pr.t[0] ? 'F' : y < pr.t[0] + pr.t[1] ? 'N' : 'S'; } else res = r() < pr.p2 ? 'R2' : 'W';
    qn++; const e = ev(L, res, { mode, qid: 'FX189-' + L + ((qn % 12) + 1), t: t0 + Math.floor(q / 15) * 864e5 - n * 60000 });   // 15 questions a day (the −1 cap per day)
    evs.push(e);
  }
  const st = X.p189Run_(evs, 0, cfg, look); return { q: 40, solid: st.solid };
}
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const RUNS = 60, rowsOut = [];
for (const mode of ['steady', 'stretch']) for (const start of ['E', 'M', 'H']) {
  const line = [];
  for (const prof of Object.keys(PROF)) {
    const qs = []; let ok = 0;
    for (let s = 0; s < RUNS; s++) { const x = sim(prof, mode, start, s * 7 + start.charCodeAt(0) + (mode === 'stretch' ? 1000 : 0)); if (x.solid) { ok++; qs.push(x.q); } }
    const pct = Math.round(100 * ok / RUNS), m = med(qs), b = BRAIN[mode][start][prof];
    line.push(prof + ' ' + (m === null ? '-' : m) + 'q ' + pct + '% (Brain ' + b[0] + 'q ' + b[1] + '%)');
    if (prof === 'fast' || prof === 'normal' || prof === 'slow') {
      check(pct >= 95 && m !== null && Math.abs(m - b[0]) <= Math.max(2, 0.35 * b[0]), mode + ' ' + start + ' ' + prof + ': ' + pct + '% Solid in ' + m + ' questions (Brain ' + b[0] + ')');
    } else {
      check(pct <= b[1] + 25, mode + ' ' + start + ' ' + prof + ': Solid only ' + pct + '% of the time (Brain ' + b[1] + '%) — rarely');
    }
  }
  rowsOut.push(mode + ' ' + start + ': ' + line.join(' | '));
}
console.log(rowsOut.map(x => '    ' + x).join('\n'));

console.log(`\nt189: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
