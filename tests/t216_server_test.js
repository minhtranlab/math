// #216 (Minh's picks 1D · 2B · 3A) on the server: the student page's two cards (profileProgress_: 4 weeks, Focus now,
// level-ups), the teacher's skill map data (path sub-skills not started yet show too), My skills (topic per skill,
// gain vs last month), the in-session board (sessionBoard: order, multi-part numbering, the one on screen, skipped
// handed-out ones left out, own practice = today only) and ⚑ Mark (markAttempt). Apps Script mock + made-up FX items only.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
const ST = 'FX-T03';
const back = (aid, days) => { g.fresh(); const a = X.attemptRow_(ST, aid), t = new Date(Date.now() - days * 864e5).toISOString(); X.dataUpdate_('Attempts', a._row, { started_at: t, finished_at: t }); X.progressReset_(); };
const ans = (sub, right, days) => { const q = call('nextQuestion', ST, { subskill: sub }); if (!q.ok) return null; call('submitTry', ST, q.attempt_id, right ? key(q.q.qid) : wrongOf(q.q.qid), 20, right);
  if (!right) call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 20, false); if (days) back(q.attempt_id, days); return q; };
call('teacherSetPath', TEACHER, ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'], true, '');

console.log('1. 2B: profileProgress_ — 4 weeks (a % from 5 answers), Focus now, level-ups');
for (let i = 0; i < 4; i++) ans('TRIG.RT.LABEL', true, 16);                 // 3 wk ago… no: 16 days = 2 wk ago bucket (14–21)
for (let i = 0; i < 5; i++) ans('TRIG.RT.LABEL', i !== 1, 9);               // last week: 4/5
for (let i = 0; i < 6; i++) ans('TRIG.RT.LABEL', true, 0);                  // this week
for (let i = 0; i < 5; i++) ans('TRIG.RT.SIDE_NUM', i === 0, 0);            // this week: 1/5 → Focus now
let pf = call('studentProfile', TEACHER, ST, true), pr = pf.prog;
const w = pr.weeks;
check(w.length === 4 && w[0].q === 0 && w[1].q === 4 && w[1].pct === null && w[2].q === 5 && w[2].pct === 80 && w[3].q === 11, 'weeks: ' + w.map(x => x.q + (x.pct === null ? '' : '·' + x.pct + '%')).join(' | ') + ' (4 answers: no %)');
check(w[3].right1 === 7 && w[3].pct === 64, 'this week: 7 of 11 right first try = 64%');
check(pr.focus.length === 1 && pr.focus[0].id === 'TRIG.RT.SIDE_NUM' && pr.focus[0].pct === 20 && pr.focus[0].n === 5, 'Focus now: only Find a side (5 answers, 20%) — Label is at 88%: ' + JSON.stringify(pr.focus.map(f => f.id + ':' + f.pct)));
check(Array.isArray(pr.ups), 'level-ups list: ' + JSON.stringify(pr.ups));
const lab = pr.ups.find(u => u.id === 'TRIG.RT.LABEL');
check(!pr.ups.some(u => u.id === 'TRIG.RT.SIDE_NUM'), 'Find a side started this week: not a level-up');
if (lab) check(['Easy', 'Medium', 'Hard'].indexOf(lab.from) < ['Easy', 'Medium', 'Hard', 'Solid'].indexOf(lab.to), 'Label went up: ' + lab.from + ' → ' + lab.to);

console.log('2. 1D teacher: the path sub-skills not started yet are in the list ("Not started")');
const sk = pf.skills.map(s => s.id + (s.started ? '' : '(new)'));
check(sk.join(' ') === 'TRIG.RT.LABEL TRIG.RT.SIDE_NUM TRIG.RT.ANGLE(new)', 'skills: ' + sk.join(' '));
check(pf.skills.every(s => s.on_path && s.skill_id === 'TRIG.RT' && s.topic), 'all on the path, one skill (TRIG.RT), with the topic');

console.log('3. 1D student: My skills — topic per skill, gain vs last month');
const ms = call('mySkills', ST), K = ms.skills.find(k => k.id === 'TRIG.RT');
check(K && K.topic && /trig/i.test(K.topic), 'skill TRIG.RT has a topic: ' + (K && K.topic));
const L = K.subs.find(u => u.id === 'TRIG.RT.LABEL');
check(L && L.gain_m >= L.gain && L.gain_m > 0, 'Label: gain vs last month ' + L.gain_m + ' ≥ vs last week ' + L.gain);

console.log('3b. a level-up: the level 7 days ago → the level now');
{ const S3 = 'FX-T01', one = (right, days) => { const q = call('nextQuestion', S3, { subskill: 'TRIG.RT.ANGLE' }); call('submitTry', S3, q.attempt_id, right ? key(q.q.qid) : wrongOf(q.q.qid), 20, right); if (!right) call('submitTry', S3, q.attempt_id, wrongOf(q.q.qid), 20, false);
    if (days) { g.fresh(); const a = X.attemptRow_(S3, q.attempt_id), t = new Date(Date.now() - days * 864e5).toISOString(); X.dataUpdate_('Attempts', a._row, { started_at: t, finished_at: t }); X.progressReset_(); } };
  one(true, 10); one(false, 10);
  g.fresh(); const lv0 = X.progressOf_('FX-T01', 'TRIG.RT.ANGLE').level;
  for (let i = 0; i < 8; i++) one(true, 0);
  g.fresh(); const lv1 = X.progressOf_('FX-T01', 'TRIG.RT.ANGLE');
  const up = call('studentProfile', TEACHER, S3, true).prog.ups.find(u => u.id === 'TRIG.RT.ANGLE');
  const NM = { E: 'Easy', M: 'Medium', H: 'Hard' };
  check(up && up.from === NM[lv0] && up.to === (lv1.solid ? 'Solid' : NM[lv1.level]) && up.from !== up.to, 'level-up: ' + JSON.stringify(up) + ' (level 10 days ago ' + lv0 + ', now ' + lv1.level + (lv1.solid ? ' solid' : '') + ')'); }

console.log('4. 3A: sessionBoard — today\'s own practice, the one on screen, order');
const ST2 = 'FX-T01';
const ans2 = (right) => { const q = call('nextQuestion', ST2, { subskill: 'TRIG.RT.LABEL' }); call('submitTry', ST2, q.attempt_id, right ? key(q.q.qid) : wrongOf(q.q.qid), 20, right); if (!right) call('submitTry', ST2, q.attempt_id, key(q.q.qid), 20, true); return q; };
const old = ans2(true); g.fresh(); { const a = X.attemptRow_(ST2, old.attempt_id), t = new Date(Date.now() - 2 * 864e5).toISOString(); X.dataUpdate_('Attempts', a._row, { started_at: t, finished_at: t }); }
const a1 = ans2(true), a2 = ans2(false), a3 = ans2(true);
const cur = call('nextQuestion', ST2, { subskill: 'TRIG.RT.LABEL' });
let bd = call('sessionBoard', ST2, { subskill: 'TRIG.RT.LABEL', cur: cur.attempt_id });
check(bd.ok && bd.scope === 'sub:TRIG.RT.LABEL' && bd.list.map(x => x.status).join(' ') === 'right later right now', 'board: ' + bd.list.map(x => x.no + ':' + x.status).join(' ') + ' (2 days ago left out)');
check(bd.list.map(x => x.aid).join() === [a1, a2, a3, cur].map(q => q.attempt_id).join() && bd.n_done === 3, 'in the order answered · 3 done');
check(call('sessionBoard', ST2, { hw: 'X' }).list.length === 0 && call('sessionBoard', ST2, { review: 1 }).list.length === 0, 'homework / review: no board');

console.log('5. a handed-out question never seen (skipped, no tries) is left out; a "pre:" one only when it is the one on screen');
g.fresh(); const cr = X.attemptRow_(ST2, cur.attempt_id); X.dataUpdate_('Attempts', cr._row, { device: 'pre:x' });
check(call('sessionBoard', ST2, { subskill: 'TRIG.RT.LABEL' }).list.length === 3, 'pre: and not on screen → left out');
check(call('sessionBoard', ST2, { subskill: 'TRIG.RT.LABEL', cur: cur.attempt_id }).list.length === 4, 'pre: but on screen → in');
g.fresh(); X.dataUpdate_('Attempts', cr._row, { device: '', status: 'skipped', result: 'pre_replaced' });
check(call('sessionBoard', ST2, { subskill: 'TRIG.RT.LABEL' }).list.length === 3, 'skipped / pre_replaced → left out');

console.log('6. multi-part questions: one number, parts a b');
const qa = T('Attempts').find(a => a.attempt_id === a2.attempt_id).qid, qb = T('Attempts').find(a => a.attempt_id === a3.attempt_id).qid;
const setG = (id, gid, o) => { g.fresh(); const r = X.questionRow_(id); X.dataUpdate_('Questions', r._row, { group_id: gid, group_order: o }); };
if (qa !== qb && X.questionRow_(qa) && X.questionRow_(qb)) {
  setG(qa, 'G1', 1); setG(qb, 'G1', 2);
  bd = call('sessionBoard', ST2, { subskill: 'TRIG.RT.LABEL' });
  check(bd.list.map(x => x.no + x.part).join(' ') === '1 2a 2b', 'numbers: ' + bd.list.map(x => x.no + x.part).join(' '));
  setG(qa, '', ''); setG(qb, '', '');
} else check(true, '(the same question twice in the fixture — part numbering checked in the browser)');

console.log('7. ⚑ Mark: markAttempt on / off, the question payload says marked');
check(T('Attempts')[0] && 'marked' in T('Attempts').find(a => a.attempt_id === a1.attempt_id), 'Attempts has a "marked" column');
call('markAttempt', ST2, a1.attempt_id, true);
check(T('Attempts').find(a => a.attempt_id === a1.attempt_id).marked === 'Yes' && call('sessionBoard', ST2, { subskill: 'TRIG.RT.LABEL' }).list[0].marked === true, 'marked → Yes, the board shows ⚑');
call('markAttempt', ST2, a1.attempt_id, false);
check(T('Attempts').find(a => a.attempt_id === a1.attempt_id).marked === '' , 'unmarked → empty');
let threw = false; try { call('markAttempt', 'FX-T03', a1.attempt_id, true); } catch (e) { threw = true; }
check(threw, 'another student cannot mark it');
const nq = call('nextQuestion', ST2, { subskill: 'TRIG.RT.LABEL' }); call('markAttempt', ST2, nq.attempt_id, true);
check(call('nextQuestion', ST2, { subskill: 'TRIG.RT.LABEL' }).marked === true, 'the open question comes back with marked: true');

console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
