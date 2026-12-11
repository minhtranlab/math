// #191 teacher home = student cards (hidden test accounts left out); the student page's key numbers (this week / month),
// recent sets of every kind with View result, skills vs last week / month; #207b-1 Present never names the skill.
// Apps Script mock + made-up FX1 only.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
const setHidden = (code, v) => { g.fresh(); const r = X.findStudent_(code); X.dataUpdate_('Students', r._row, { hidden: v }); };

console.log('1. hidden test accounts');
check(T('Students')[0] && 'hidden' in T('Students')[0], 'Students has a "hidden" column (update adds it)');
setHidden('FX-T01', 'Yes'); setHidden('FX-T02', 'home');
let H = call('teacherHome', TEACHER, true);
check(H.cards.every(c => c.code !== 'FX-T01' && c.code !== 'FX-T02') && H.cards.some(c => c.code === 'FX-T03'), 'home cards: no "Yes" and no "home" student; FX-T03 shown');
const B = call('hwBuilder', TEACHER, '', true, '', '', false);
check(B.targets.students.filter(s => !s.test).every(s => s.id !== 'st:FX-T01') && (B.targets.students.find(s => s.id === 'st:FX-T01') || {}).test === 1, 'Assignments "To": a hidden ("Yes") student is not among the real students (#220: marked test, shown only with "Show test students")');
setHidden('FX-T01', 'home');
check(call('tsHome', TEACHER, true).students.some(s => s.code === 'FX-T01') && !call('teacherHome', TEACHER, true).cards.some(c => c.code === 'FX-T01'), '"home" = only off the home list (the live-check student stays in Practice with teacher)');
check(!!call('studentProfile', TEACHER, 'FX-T01', true).student, 'a hidden student\'s page still opens (nothing deleted)');
setHidden('FX-T01', '');

console.log('2. work: own practice, a session, a homework');
const ST = 'FX-T03';
let q = call('nextQuestion', ST, { subskill: 'TRIG.RT.LABEL' });
call('submitTry', ST, q.attempt_id, key(q.q.qid), 3, true);
q = call('nextQuestion', ST, { subskill: 'TRIG.RT.LABEL' });
call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 20, false); call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 20, false);
call('tsStart', TEACHER, ST, ['TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'], 'E', '', '', 'steady', '');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
q = call('nextQuestion', ST, { teacher: sid }); call('submitTry', ST, q.attempt_id, key(q.q.qid), 30, true);
call('tsClose', TEACHER, sid, true);
const pub = call('hwPublish', TEACHER, { title: 'Fixed HW', target: 'st:' + ST, topics: [], qids: ['FX-001', 'FX-002'], due: '2099-01-01' });
const set = call('hwStart', ST, pub.assignment_id, 'd');
call('hwSubmit', ST, set.set_id, { state: { ans: { 'FX-001': key('FX-001'), 'FX-002': wrongOf('FX-002') }, t: { 'FX-001': 20, 'FX-002': 30 }, cur: 1 } });

console.log('3. teacher home card');
H = call('teacherHome', TEACHER, true);
const card = H.cards.find(c => c.code === ST);
check(card && card.week.q >= 3 && card.week.bars > 0 && card.last, 'card: last active · ' + card.week.q + ' questions this week · +' + card.week.bars + ' bars');

console.log('4. student page: key numbers · recent sets · skills vs last week / month');
const pf = call('studentProfile', TEACHER, ST, true);
check(pf.week.q >= 3 && pf.month.q >= pf.week.q && pf.week.pct !== null && typeof pf.week.bars === 'number' && 'solid' in pf.week && 'help' in pf.week, 'week / month: questions, % right 1st try, bars, Solid, needs help');
const kinds = pf.sets.map(x => x.kind);
check(kinds.includes('own') && kinds.includes('teacher') && kinds.includes('homework'), 'recent sets: own practice + Practice with teacher + homework (' + kinds.join(', ') + ')');
check(pf.sets.every((x, i) => !i || pf.sets[i - 1].ms >= x.ms), 'newest first');
const hw = pf.sets.find(x => x.kind === 'homework');
check(hw.n === 2 && hw.right1 === 1 && hw.view && hw.view.set === set.set_id, 'homework row: 2 questions, 1 right 1st try, View result → the set');
const r1 = call('studentSummary', TEACHER, ST, hw.view);
check(r1.kind === 'assignment' && r1.report.cells.length === 2 && r1.set_id === set.set_id, 'View result of a fixed homework: its result (2 cells)');
const own = pf.sets.find(x => x.kind === 'own'), r2 = call('studentSummary', TEACHER, ST, own.view);
check(r2.n === 2 && r2.report.cells.every(c => 'fast' in c && 'hint' in c), 'View result of own practice: 2 questions (not the session one); cells carry fast / hint');
const ts = pf.sets.find(x => x.kind === 'teacher'), r3 = call('studentSummary', TEACHER, ST, ts.view);
check(r3.n === 1 && r3.session === sid, 'View result of the session: 1 question');
const lab = pf.skills.find(u => u.id === 'TRIG.RT.LABEL');
check(lab && lab.first_ms > 0 && lab.pos_w === null && lab.pos_m === null, 'skills: started this week → no score a week / month ago (the whole bar = "new")');
g.fresh(); X.progressReset_();
const old = X.progressOf_(ST, 'TRIG.RT.LABEL', Date.now() - 7 * 864e5);
check(old.position === 0, 'the replay "until a week ago" = 0 for it');

console.log('5. #207b-1 Present: no topic / skill / sub-skill name');
call('tsStart', TEACHER, ST, ['TRIG.RT.LABEL'], 'E', '', '', 'steady', '');
const sid2 = T('Teacher_Sessions').slice(-1)[0].session_id;
q = call('nextQuestion', ST, { teacher: sid2 });
const pr = call('tsLive', TEACHER, ST, 'present');
check(pr.current && pr.current.subskill === '' && pr.current.hide_skill && !JSON.stringify(pr).includes('Label hypotenuse'), 'Present: no sub-skill name anywhere in the payload (the Example button stays: its panel shows no name)');
const ctl = call('tsLive', TEACHER, ST, 'control');
check(/Label/.test(ctl.current.subskill), 'Control (the teacher\'s own screen) keeps the name');
call('submitTry', ST, q.attempt_id, key(q.q.qid), 10, true);
const at = call('tsLiveAt', TEACHER, ST, q.attempt_id);
check(at.ok && at.current.subskill === '' && !JSON.stringify(at).includes('Label hypotenuse'), 'Present Back / Forward: no name either');

console.log(`\nt191: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
