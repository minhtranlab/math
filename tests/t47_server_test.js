// #47 server side (BRAIN §5 #76, after the trial lesson with Su): SMART PICKING (easy → hard order, round-1 sweep with level
// jumps + a retest one lower, round-2 rotation: weak more often, strong rare, never 3 in a row), Up next = 5 (stem, lock /
// unlock, a specific question), Assign without "Begin at" / "First question", a lazy teacher Overview, the compact session
// row, and STUDENT REVIEW (the key for practice / sessions only — never for assignments).
// Apps Script mock + made-up FX1; the 10-sub-skill session is a simulation on the pure engine (FX1 has 3 live sub-skills).
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? ['A', 'B', 'C', 'D'].find(x => x !== k) : '9.99'; };
const fast = { sec: 15, answer_sec: 10 };
const C = g.ctx;

console.log('1. simulated session: 10 sub-skills, start E');
// a made-up student: S04 and S08 are weak (wrong above E), S06 is slow at H, the rest right first try
const ORDER = Array.from({ length: 10 }, (_, i) => 'S' + String(i + 1).padStart(2, '0'));
const answer = (s, L) => (s === 'S04' || s === 'S08') ? (L === 'E' ? { result: 'right_1' } : { result: 'wrong_2' })
  : s === 'S06' && L === 'H' ? { result: 'right_1', slow: true } : { result: 'right_1' };
const ev = [], log = [];
for (let i = 0; i < 40; i++) {
  const n = C.smNext_(ev, { order: ORDER, start: 'E', teacher: true, need: 3 });
  const a = answer(n.sub, n.level);
  ev.push({ sub: n.sub, level: n.level, result: a.result, slow: !!a.slow });
  log.push(`${i + 1}:${n.sub}·${n.level}${a.result === 'right_1' ? (a.slow ? '(slow)' : '✓') : '✗'}${n.why === 'sweep' ? '' : '[' + n.why + ']'}`);
}
console.log('    ' + log.slice(0, 14).join('  '));
console.log('    ' + log.slice(14).join('  '));
check(ev[0].sub === 'S01' && ev[0].level === 'E', 'Q1 = the first sub-skill at the teacher\'s start level (S01 · E)');
check(ev[1].sub === 'S02' && ev[1].level === 'M' && ev[2].sub === 'S03' && ev[2].level === 'H', 'right first try, not slow → the NEXT sub-skill one level higher: S02 · M, S03 · H');
check(ev[3].sub === 'S04' && ev[3].level === 'H' && ev[4].sub === 'S04' && ev[4].level === 'M', 'S04 wrong at H → the SAME sub-skill one level lower (S04 · M), once');
check(ev[5].sub === 'S05' && ev[5].level === 'M', 'then the sweep goes on at the level of the last question (S05 · M)');
const sweep = ev.slice(0, 13).map(e => e.sub), firstIdx = ORDER.map(s => sweep.indexOf(s));
check(firstIdx.every(x => x >= 0) && firstIdx.every((x, i) => !i || x > firstIdx[i - 1]), 'round 1: every sub-skill once, easy → hard (+ the retests)');
check(ev.every(e => ['E', 'M', 'H'].includes(e.level)) && !ev.some((e, i) => i && Math.abs('EMH'.indexOf(e.level) - 'EMH'.indexOf(ev[i - 1].level)) > 1 && ev[i - 1].sub === e.sub),
  'levels stay E…H (min E, max H); never two levels down at once on the same sub-skill');
let three = false; for (let i = 2; i < ev.length; i++) if (ev[i].sub === ev[i - 1].sub && ev[i].sub === ev[i - 2].sub) three = true;
check(!three, 'never the same sub-skill 3 times in a row');
const r2 = ev.slice(13), cnt = s => r2.filter(e => e.sub === s).length;
check(cnt('S04') + cnt('S08') > (cnt('S02') + cnt('S03')) * 1.5, `round 2: weak sub-skills come back more often (S04 ${cnt('S04')} · S08 ${cnt('S08')} vs S02 ${cnt('S02')} · S03 ${cnt('S03')})`);
const strong = ORDER.filter(s => ev.filter(e => e.sub === s && e.level === 'H' && e.result === 'right_1' && !e.slow).length >= 2);
const firstStrong = s => { let k = 0; for (let i = 0; i < ev.length; i++) if (ev[i].sub === s && ev[i].level === 'H' && ev[i].result === 'right_1' && !ev[i].slow && ++k === 2) return i; return 99; };
const after = s => ev.slice(firstStrong(s) + 1).filter(e => e.sub === s).length, afterN = s => ev.length - firstStrong(s) - 1;
check(strong.length >= 1 && strong.every(s => after(s) <= Math.ceil(afterN(s) / 10)), `right at H twice = strong → rare afterwards (${strong.map(s => s + ': ' + after(s) + ' in ' + afterN(s)).join(', ')})`);
check(C.smNext_([], { order: ORDER, start: 'M', teacher: true }).level === 'M', 'start level M → Q1 at M');

console.log('2. order: rank, else skill-map order; same rank → a fixed random order');
const o1 = C.smOrder_(['TRIG.RT.ANGLE', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.LABEL'], 'seed1');
check(o1.join() === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM,TRIG.RT.ANGLE', 'no rank in the skill map yet → skill-map order (' + o1.join(', ') + ')');
check(C.smOrder_(o1, 'seed1').join() === o1.join(), 'the same session id → the same order every time (Control = what comes)');

console.log('3. a real teacher session (FX1: LABEL · SIDE_NUM · ANGLE)');
const ST = 'FX-T03', SUBS = ['TRIG.RT.ANGLE', 'TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'];
check(call('tsStart', TEACHER, ST, SUBS, 'E', '', '').ok, 'Assign: tick sub-skills + start level → Start (no "Begin at", no "First question")');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
let L = call('tsLive', TEACHER, ST, 'control');
check(L.upnext.length === 5 && L.upnext[0].sub === 'TRIG.RT.LABEL' && L.upnext[0].level === 'E', 'Up next slot 1 = LABEL · E (the easiest, at the start level)');
check(L.upnext.every(x => x.sub_name && /^[EMH]$/.test(x.level) && x.stem && x.stem.length <= 62 && 'thumb' in x), 'each row: sub-skill name + level code + stem ≤ ~60 chars (+ thumbnail field)');
check(Array.isArray(JSON.parse(T('Teacher_Sessions').slice(-1)[0].plan || '[]')), 'the plan is stored in Teacher_Sessions.plan');
let q = call('nextQuestion', ST, { teacher: sid });
check(q.q.qid === L.upnext[0].qid, 'the student gets slot 1 (' + q.q.qid + ')');
let r = call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);
check(r.finished && r.result === 'right_1', 'right on the first try');
L = call('tsLive', TEACHER, ST, 'control');
check(L.upnext[1] && L.upnext[1].sub === 'TRIG.RT.ANGLE' && L.upnext[1].level === 'M', 'slots 2–5 re-planned after the answer: ANGLE one level higher (M) — slot 1 stays as planned (' + L.upnext.map(x => x.sub.split('.').pop() + '·' + x.level).join(', ') + ')');
L = call('tsPlanEdit', TEACHER, ST, 2, { qid: 'FX-001' });
check(L.upnext[2].qid === 'FX-001' && L.upnext[2].locked, 'the teacher picks a specific question for slot 3 (from the preview) → locked');
const before = L.upnext.map(x => x.qid);
q = call('nextQuestion', ST, { teacher: sid, after: q.q.qid });
r = call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), fast, false);
L = call('tsLive', TEACHER, ST, 'control');
check(L.upnext.some(x => x.qid === 'FX-001' && x.locked), 'a locked slot stays after a re-plan (until it is used)');
L = call('tsPlanEdit', TEACHER, ST, L.upnext.findIndex(x => x.qid === 'FX-001'), { unlock: true });
check(!L.upnext.some(x => x.locked), 'Unlock → back to the app\'s plan');
check(before.length === 5, 'Up next stays 5 long');
const homeT = call('tsHome', TEACHER, true).students.find(s => s.code === ST);
check(homeT.open && /^\d\d:\d\d$/.test(homeT.open.since_time) && homeT.open.subs.length === 3 && homeT.open.topics.length >= 1, `compact row data: "${homeT.name} · ${homeT.open.subs.length} sub-skills · ${homeT.open.topics.join(', ')} · since ${homeT.open.since_time}"`);
call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);

console.log('4. teacher Overview: the Students table first, the rest only when opened');
const th = call('teacherHome', TEACHER, true);
check(th.students && !th.recent && !th.wrong2 && !th.hints && th.counts && typeof th.counts.recent === 'number', 'teacherHome: students + counts only (Recent answers / Hint use / Wrong twice not loaded)');
check(Array.isArray(call('teacherHome', TEACHER, true, 'recent').rows), 'opening "Recent answers" loads its rows');

console.log('5. practice set of ≥ 2 sub-skills uses the same smart order');
const S2 = 'FX-T01';
const ps = call('psStart', S2, ['TRIG.RT.SIDE_NUM', 'TRIG.RT.LABEL'], 5, 'dev');
const p1 = call('nextQuestion', S2, { pset: ps.pset_id });
check(p1.sub_id === 'TRIG.RT.LABEL', 'set Q1 = the easiest ticked sub-skill (LABEL), at the student\'s own level (' + p1.lv + ')');
call('submitTry', S2, p1.attempt_id, key(p1.q.qid), fast, true);
const p2 = call('nextQuestion', S2, { pset: ps.pset_id });
check(p2.sub_id === 'TRIG.RT.SIDE_NUM', 'set Q2 = the next sub-skill in the sweep (SIDE_NUM)');
call('submitTry', S2, p2.attempt_id, key(p2.q.qid), fast, true);

console.log('6. student review');
// practice (a set): the key is shown
const prRep = call('practiceSummary', S2, { pset: ps.pset_id });
const cell = prRep.report.cells[0];
check(cell.aid && cell.qid === p1.q.qid, 'result cells carry the question (attempt) to open');
let rv = call('reviewQuestion', S2, { attempt_id: cell.aid });
check(rv.ok && rv.q.qid === p1.q.qid && rv.q.stem_html && rv.q.tries.length === 1 && rv.q.tries[0].ok && rv.q.status === 'right' && /Label/i.test(rv.q.subskill), 'practice: (' + rv.q.subskill + ') the question + your answer(s) and tries + right / wrong');
check(rv.q.key && (rv.q.key.label || rv.q.key.html) && rv.q.kind === 'practice', 'practice: the correct answer is shown');
check(/not found/.test(err('reviewQuestion', 'FX-T03', { attempt_id: cell.aid })), "another student's question cannot be opened");
// a session: the key is shown, the teacher's tag too
const sAtt = T('Attempts').filter(a => a.session_id === sid && a.status === 'done');
const wrongAtt = sAtt.find(a => a.result !== 'right_1');
call('tagMistake', TEACHER, { attempt_id: wrongAtt.attempt_id }, 'Misread A Detail', '');
rv = call('reviewQuestion', ST, { attempt_id: wrongAtt.attempt_id });
check(rv.q.kind === 'session' && rv.q.tries.length === 2 && !rv.q.tries[0].ok && rv.q.tries[1].ok && rv.q.status === 'later' && rv.q.key, 'session: tries (✗ then ✓), "right later", the correct answer shown');
check(!!rv.q.tag, 'session: the teacher\'s tag shows ("' + rv.q.tag + '")');
const open = call('nextQuestion', ST, { teacher: sid, after: wrongAtt.qid });
check(/not finished/.test(err('reviewQuestion', ST, { attempt_id: open.attempt_id })), 'an open (unanswered) question cannot be reviewed');
// an assignment: NEVER the key
const pub = call('hwPublish', TEACHER, { title: 'Review HW', target: 'st:FX-T01', topics: [{ code: 'TRIG.RT.LABEL', n: 2, diffs: 'E,M' }], qids: ['FX-001', 'FX-005'], due: '2099-01-01' });
const set = call('hwStart', 'FX-T01', pub.assignment_id, 'dev1');
const setId = set.set_id, ans = { 'FX-001': key('FX-001'), 'FX-005': wrongOf('FX-005') };
call('hwSubmit', 'FX-T01', setId, { copy: set.copy, state: { ans, t: { 'FX-001': 15, 'FX-005': 15 }, at: { 'FX-001': 10, 'FX-005': 10 } } });
const hr = call('hwResult', 'FX-T01', setId);
check(hr.report.cells.length === 2 && hr.report.cells.every(c => c.qid), 'assignment result cells carry the question');
rv = call('reviewQuestion', 'FX-T01', { set_id: setId, qid: 'FX-005' });
check(rv.q.kind === 'assignment' && rv.q.status === 'wrong' && rv.q.tries.length === 1 && !rv.q.tries[0].ok && rv.q.key === null, 'assignment: your answer ✗ — the correct answer is NOT sent (SML rule)');
check(!JSON.stringify(rv).includes('"k"') && !/answer_spec|"key":\{/.test(JSON.stringify(rv)), 'assignment review payload holds no key at all');
const asgAtt = T('Attempts').find(a => a.kind === 'assignment' && a.qid === 'FX-005');
if (asgAtt) check(call('reviewQuestion', 'FX-T01', { attempt_id: asgAtt.attempt_id }).q.key === null, 'an assignment question opened by its attempt id: still no key');
check(/not found/i.test(err('reviewQuestion', 'FX-T01', { set_id: setId, qid: 'FX-999' })), 'a question not in the set → not found');

console.log('7. #49 add-on: slow-right keeps the level; round 2 drops one level per wrong (min E), a right first try brings it back up');
const O3 = ['A1', 'A2', 'A3'], nx = (e, o) => C.smNext_(e, Object.assign({ order: O3, start: 'M', teacher: true, need: 3 }, o || {}));
let e3 = [{ sub: 'A1', level: 'M', result: 'right_1', slow: true }];
let n3 = nx(e3);
check(n3.sub === 'A2' && n3.level === 'M' && n3.why === 'sweep', 'right first try but SLOW → the next sub-skill at the SAME level (A2 · M), no retest');
e3 = [{ sub: 'A1', level: 'H', result: 'right_1' }, { sub: 'A2', level: 'H', result: 'right_1' }, { sub: 'A3', level: 'H', result: 'right_1' }];
const lvOf = (ev, s) => C.smState_(ev, { order: O3, start: 'H', need: 3 }).lvl[s];
check(lvOf(e3, 'A2') === 'H', 'round 1 done, A2 at H');
e3.push({ sub: 'A2', level: 'H', result: 'wrong_2' }); check(lvOf(e3, 'A2') === 'M', 'round 2: wrong → A2 one level lower (M)');
e3.push({ sub: 'A1', level: 'H', result: 'right_1' }, { sub: 'A2', level: 'M', result: 'wrong_2' }); check(lvOf(e3, 'A2') === 'E', 'another wrong → one more level (E)');
e3.push({ sub: 'A3', level: 'H', result: 'right_1' }, { sub: 'A2', level: 'E', result: 'right_later' }); check(lvOf(e3, 'A2') === 'E', 'and stays at E (min E)');
e3.push({ sub: 'A1', level: 'H', result: 'right_1' }, { sub: 'A2', level: 'E', result: 'right_1' }); check(lvOf(e3, 'A2') === 'M', 'right on the first try → back up one level (M)');
const n4 = nx(e3, { start: 'H' }); check(['A1', 'A2', 'A3'].includes(n4.sub) && (n4.sub !== 'A2' || n4.level === 'M'), 'the next pick uses that level (' + n4.sub + ' · ' + n4.level + ')');
const own = C.smNext_([{ sub: 'A1', level: 'H', result: 'right_1' }, { sub: 'A2', level: 'H', result: 'right_1' }, { sub: 'A3', level: 'H', result: 'right_1' }, { sub: 'A2', level: 'H', result: 'wrong_2' }, { sub: 'A3', level: 'H', result: 'right_1' }, { sub: 'A1', level: 'H', result: 'right_1' }],
  { order: O3, own: { A1: 'H', A2: 'H', A3: 'H' }, need: 3 });
check(own.sub === 'A2' && own.level === 'M', 'a practice set: the drop goes below the student\'s own level too (A2 · M, own H)');
console.log('8. #48 rank (skill map v1.2.1)');
const gas_v = C.SKILLMAP_.version; check(/TRIG v1\.6/.test(gas_v) && C.SKILLMAP_.rows.length === 340 && C.SKILLMAP_.rows.every(r => typeof r.rank === 'number'), 'Skills.gs = ' + gas_v + ': 340 sub-skills, every one with a rank');
g.fresh(); const ord = C.smOrder_(['TRIG.RT.ANGLE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'PYTH.THM.SIDE'], 's');
check(ord[0] === 'PYTH.THM.SIDE' && ord[ord.length - 1] === 'TRIG.RT.ANGLE', 'smOrder_ follows rank: ' + ord.join(' → '));

console.log(`\nt47 server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
