// Server (Apps Script mock + made-up FX1 library): update, skills seed (re-runnable), login, home, one question at a time,
// 2 tries, server re-grade, review list, hint log, step credit, path expansion, teacher overview, no key in payloads.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
function dec(hex, salt) { let t = ''; for (let i = 0; i < hex.length / 2; i++) t += String.fromCharCode((parseInt(hex.substr(2 * i, 2), 16) ^ salt.charCodeAt(i % salt.length) ^ (37 + i * 11) % 251) & 255); return JSON.parse(decodeURIComponent(escape(t))); }

const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);

console.log('update');
const tabs = ['Level_Overrides', 'README', 'Settings', 'Students', 'Classes', 'Skills', 'Paths', 'Skill_Status', 'Attempts', 'Tries', 'Hints', 'Review', 'Questions', 'Batches', 'Item_Overrides', 'Time_Norms', 'Dictionary'];
check(tabs.every(t => g.order.map(k => g.sheets[k].name).includes(t)), 'all 17 tabs exist (' + tabs.length + ')');
check(T('Skills').length === 400, 'Skills seeded from the skill map: ' + T('Skills').length + ' sub-skills');
check(T('Skills').every(r => /^(PYTH|TRIG|STAT|NUM|RPM|QUAD|ALG|COORD|SQP|FUN|DIFF|VEC|GEO2|PROB)\.[A-Z0-9]+\.[A-Z0-9_]+$|^GEO\.ANG\.[A-Z0-9]+\.[A-Z0-9_]+$/.test(r.subskill)), 'sub-skill IDs look like TRIG.RT.SIDE_NUM or GEO.ANG.PAR.ANGLES (#61, #68 + STAT / NUM / QUAD)');
check(T('Time_Norms').length === 12, 'Time_Norms: 12 default rows (#189b: + proof_fill and mixed for E / M / H)');
const qs = T('Questions');
check(qs.length === 7 && qs.filter(q => q.status === 'live').length === 6 && qs.find(q => q.qid === 'FX-004').status === 'hold', 'library: 7 questions, 6 live, draft-hint item on hold');
check(T('Batches')[0].live === 'Yes', 'fixture batch live from the start (live_default)');
check(/all good/.test(g.ctx.checkSheet_()), 'checkSheet: ' + g.ctx.checkSheet_());
// re-run: idempotent + a sub-skill that leaves the map stays as active = No
g.ctx.SKILLMAP_.rows = g.ctx.SKILLMAP_.rows.filter(r => r.subskill !== 'TRIG.GR.TRANSF');
g.fresh(); g.ctx.APP_BUILD = 'b2'; const r2 = g.admin('doUpdate');
check(/done/.test(r2.status), 'second update runs: ' + r2.status);
const sk = T('Skills');
check(sk.length === 400 && sk.find(r => r.subskill === 'TRIG.GR.TRANSF').active === 'No', 'seed re-run: 400 rows (trig + geometry + statistics + number + quadratics), removed ID kept with active = No');
check(T('Questions').length === 7 && T('Time_Norms').length === 12, 'update twice: no duplicate rows');
check(T('Settings').filter(r => r.key === 'max_tries').length === 1, 'Settings rows not doubled');

console.log('login');
check(call('login', 'fx-t01', 'dev1', true).ok === true, 'student code works (any case)');
check(call('login', 'FX-T02', 'dev1').ok === false, 'locked student refused');
check(/not found/.test(call('login', 'NOPE', 'dev1').msg), 'wrong code refused');
check(call('login', TEACHER, 'dev1').teacher === true, 'teacher code → teacher');
let thrown = ''; try { call('teacherHome', 'FX-T01'); } catch (e) { thrown = e.message; } check(/^LOGIN/.test(thrown), 'student code cannot open the teacher view');

console.log('home + one question (sample: no path)');
const h = call('homeData', 'FX-T01');
const nLive = h.tree.reduce((a, T) => a + T.skills.reduce((b, K) => b + K.subs.reduce((c, u) => c + u.n_live, 0), 0), 0);
check(h.path.length === 0 && h.sample_n === undefined && nLive === 6 && h.tree.every(T => T.skills.every(K => K.subs.every(u => !u.from_teacher))) && h.review.length === 0 && h.pset_open === null,
      '#46 no path → no "sample questions": the Practice tree holds the 6 live questions (none "From your teacher"), empty review list, no open set');
const q1 = call('nextQuestion', 'FX-T01', {});
check(q1.ok && q1.q.qid === 'FX-001' && q1.max_tries === 2, 'first question: FX-001 (skill-map order), 2 tries');
const pay = JSON.stringify(q1);
check(!/"key"|accepted|mistake_type|wrong_answers|hint_html":"<|tags|"round"/.test(pay), 'payload has no key / accepted / mistake types / tags / hint text');
const spec = dec(q1.k, q1.attempt_id + '|' + q1.q.qid);
check(spec.t === 'mcq' && spec.k[0] === 'B', 'encoded key of the ONE open question decodes to its answer spec');
check(call('nextQuestion', 'FX-T01', {}).attempt_id === q1.attempt_id, 'reload: the open attempt comes back (no new row)');
check(T('Attempts').length === 1, 'one Attempts row');
let t = call('submitTry', 'FX-T01', q1.attempt_id, 'A', 12, false);
check(t.ok && !t.correct && !t.finished && t.tries_left === 1 && !t.mismatch, 'try 1 wrong → 1 try left');
check(T('Tries')[0].mistake_type === 'opp_adj_swapped', 'wrong choice stored with its mistake type');
t = call('submitTry', 'FX-T01', q1.attempt_id, 'B', 9, true);
check(t.correct && t.finished && t.result === 'right_2' && t.step_credit === 0, 'try 2 right → right_2, step 0 (stay)');
check(call('submitTry', 'FX-T01', q1.attempt_id, 'B', 3, true).finished === true && T('Tries').length === 2, 'a 3rd try is refused');

const q2 = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.SIDE_NUM' });
check(q2.q.qid === 'FX-002' && q2.q.type === 'num' && q2.q.unit === 'cm', 'next: FX-002 numeric, unit cm');
const hint = call('useHint', 'FX-T01', q2.attempt_id);
check(hint.ok && /Made-up hint/.test(hint.hint_html) && T('Hints').length === 1, 'Hint: text returned + logged in Hints');
t = call('submitTry', 'FX-T01', q2.attempt_id, '5.000 cm', 20, true);
const a2 = T('Attempts').find(r => r.attempt_id === q2.attempt_id);
check(t.correct && t.result === 'right_1' && t.step_credit === 0 && a2.hint_used === 'Yes' && a2.pace === 'fast', '#189 right on try 1, FAST, but a hint was opened → 0 points (like a 2nd try)');

const q3 = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.ANGLE' });
check(q3.q.qid === 'FX-003', 'next: FX-003');
t = call('submitTry', 'FX-T01', q3.attempt_id, '53.1', 30, false);
check(!t.correct && T('Tries').slice(-1)[0].mistake_type === 'ratio_upside_down', 'numeric wrong value tagged ratio_upside_down');
t = call('submitTry', 'FX-T01', q3.attempt_id, '36', 30, true);
check(!t.correct && t.mismatch === true, 'browser said right, server says wrong → mismatch flagged, server wins');
check(t.finished && t.result === 'wrong_2' && t.answer.html === '36.9°' && t.review_added, 'wrong twice → answer shown (36.9°) + review list');
check(T('Review').length === 1 && T('Review')[0].status === 'open', 'Review row open');
check(call('homeData', 'FX-T01').review.length === 1, 'home shows 1 to review');

console.log('review');
const rq = call('nextQuestion', 'FX-T01', { review: true });
check(rq.q.qid === 'FX-003', 'review serves the wrong-twice item');
t = call('submitTry', 'FX-T01', rq.attempt_id, '36.87', 200, false);
check(!t.correct && !t.finished && t.form_retry && /round it to 1 d\.p\./.test(t.msg), '#275 36.87 for a 1 d.p. key (36.9): right value, not rounded yet → "now round it", no try used');
t = call('submitTry', 'FX-T01', rq.attempt_id, '36.9', 200, true);
check(t.correct && t.review_cleared && t.step_credit === 1 && T('Attempts').find(r => r.attempt_id === rq.attempt_id).pace === 'slow', '#189 right on try 1 but SLOW (200 s > 180) → +1 (ANGLE has only M items: #192 Q1 it started at the M floor), review cleared');
check(T('Review')[0].status === 'cleared' && call('homeData', 'FX-T01').review.length === 0, 'review list empty again');

console.log('path');
const hp = call('homeData', 'FX-T03');
check(hp.path.length === 13, 'skill tick TRIG.RT (12, map v1.1) + sub-skill TRIG.BR.READ = 13 sub-skills on the path: ' + hp.path.length);
check(hp.path[0].id === 'TRIG.RT.LABEL' && hp.path.find(p => p.id === 'TRIG.RT.LABEL').n_live === 4 && hp.next === 'TRIG.RT.LABEL', 'skill-map order; live counts; next = first not-solid sub-skill');
const ps = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.ANGLE' });
check(ps.q.qid === 'FX-003' && ps.scope === 'sub:TRIG.RT.ANGLE', 'Practise one sub-skill → its item');
check(call('nextQuestion', 'FX-T03', { subskill: 'TRIG.BR.READ' }).empty === true, 'sub-skill without questions → empty message');
let e = ''; try { call('submitTry', 'FX-T01', ps.attempt_id, '1', 1); } catch (x) { e = x.message; }
check(/^SESSION/.test(e), "another student's attempt is refused");

console.log('teacher');
const th = call('teacherHome', TEACHER, true);
const thr = call('teacherHome', TEACHER, true, 'recent'), thw = call('teacherHome', TEACHER, true, 'wrong2'), thh = call('teacherHome', TEACHER, true, 'hints');
check(th.students.length === 3 && !th.recent && th.counts.recent === 4 && th.counts.wrong2 === 0 && th.counts.hints === 1 && thr.rows.length === 4 && thw.rows.length === 0 && thh.rows.length === 1,
      '#47 overview: 3 students only (+ counts 4 / 0 / 1); Recent answers, Wrong twice, Hint use load on their own');
check(th.students.find(s => s.code === 'FX-T01').done === 4 && th.students.find(s => s.code === 'FX-T03').path_n === 13, 'per-student counts + path ticks (#221: 13 sub-skills — TRIG.RT expanded to its 12 at the update + BR.READ)');
check(!/"key"|accepted/.test(JSON.stringify(th)), 'teacher overview has no keys either');

console.log(`\nserver_test: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
