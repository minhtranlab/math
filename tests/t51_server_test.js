// #51 server side (BRAIN §5 #78–#80): Mixed sub-skills (normal sub-skills, NO lock — Minh 02/12 11:11), multi-part questions (`group`: served in order as one unit, "Part k of n" from the
// group, never started on part 2+, whole problems in assignments), reports (a wrong Mixed item also counts against its
// components), Practise with teacher modes Revise / Master (one sub-skill at a time until Solid or "Next sub-skill").
// Apps Script mock + made-up FX1 + FX6 (tests/fixtures/library_mix).
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_mix') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? ['A', 'B', 'C', 'D'].find(x => x !== k) : '9.99'; };
const fast = { sec: 15, answer_sec: 10 };
const ST = 'FX-T01';
const subsOf = t => t.flatMap(x => x.skills.flatMap(k => k.subs));

console.log('1. data: Skills v1.3 (components for reports, no unlock), Questions group columns');
const sk = T('Skills'), mrt = sk.find(r => r.subskill === 'TRIG.MIX.RT');
check(sk.length === 156 && mrt && String(mrt.rank) === '17' && /PYTH\.THM\.SIDE/.test(mrt.components) && !('unlock_core' in mrt), 'Skills: 156 rows; TRIG.MIX.RT rank 17, components kept, no unlock column');
const q601 = T('Questions').find(r => r.qid === 'FX-601'), q606 = T('Questions').find(r => r.qid === 'FX-606');
check(q601.group_id === 'FXG-1' && String(q601.group_order) === '1' && String(q601.group_of) === '3' && q606.group_id === '', 'Questions: group_id / order / of (a single-part item has none)');

console.log('2. student: Mixed sub-skills are normal (no lock)');
const u = subsOf(call('homeData', ST).tree).find(x => x.id === 'TRIG.MIX.RT');
check(u && u.mixed && !('locked' in u) && u.n_live === 6, 'Home tree: MIX.RT with a "Mixed" tag, no lock, 6 live items (no core level needed)');
check(call('psStart', ST, ['TRIG.MIX.RT'], 5, 'x').ok, 'a set can start on it at once');
console.log('3. multi-part: parts in order, one unit; "Part k of n" from the group');
let q = call('nextQuestion', ST, { subskill: 'TRIG.MIX.RT' });
check(q.ok && ['FX-601', 'FX-606'].includes(q.q.qid), 'a new pick starts on a whole problem (part 1 or a single item): ' + q.q.qid);
if (q.q.qid === 'FX-606') { call('submitTry', ST, q.attempt_id, key('FX-606'), fast, true); q = call('nextQuestion', ST, { subskill: 'TRIG.MIX.RT' }); }
check(q.q.qid === 'FX-601' && q.q.part && q.q.part.k === 1 && q.q.part.n === 3 && !/Part 1 of 3/.test(q.q.stem_html), 'FX-601: part {1 of 3} from the group; the "Part 1 of 3" line taken out of the stem');
call('submitTry', ST, q.attempt_id, wrongOf('FX-601'), fast, false); call('submitTry', ST, q.attempt_id, wrongOf('FX-601'), fast, false);
q = call('nextQuestion', ST, { subskill: 'TRIG.MIX.RT' });
check(q.q.qid === 'FX-602' && q.q.part.k === 2, 'after part 1 (even wrong) → part 2 (FX-602)');
call('submitTry', ST, q.attempt_id, key('FX-602'), fast, true);
q = call('nextQuestion', ST, { subskill: 'TRIG.MIX.RT' });
check(q.q.qid === 'FX-603' && q.q.part.k === 3, '→ part 3 (FX-603)');
call('submitTry', ST, q.attempt_id, key('FX-603'), fast, true);
q = call('nextQuestion', ST, { subskill: 'TRIG.MIX.RT' });
check(['FX-604', 'FX-606', 'FX-601'].includes(q.q.qid) && !(q.q.part && q.q.part.k > 1), 'after the last part → a new whole problem (' + q.q.qid + '), never a part 2+');

console.log('4. reports: a wrong Mixed item counts against its components');
const rep = call('practiceSummary', ST, {}).report, sides = rep.skills.flatMap(S => S.subs);
const pyth = sides.find(o => o.subskill === 'PYTH.THM.SIDE');
check(pyth && pyth.mix && pyth.mix.length === 1 && pyth.n === 0, 'result by sub-skill: "Find a side with Pythagoras" gets the wrong Mixed item (in a mixed problem), its own count unchanged');
check(!sides.find(o => o.subskill === 'TRIG.RT.ANGLE' && o.mix), 'a Mixed item right on the first try counts against nothing');
const prof = call('studentProfile', TEACHER, ST);
check(prof.skills.find(x => x.id === 'PYTH.THM.SIDE').mix_wrong === 1, 'the teacher\'s student profile: Find a side with Pythagoras "✗ 1 in a mixed problem"');

console.log('5. teacher: Mixed in a session; assignments take whole problems');
check(call('tsStart', TEACHER, 'FX-T03', ['TRIG.MIX.RT', 'TRIG.RT.LABEL'], 'M', '', '', 'revise').ok, 'Practise with teacher: a Mixed sub-skill can be ticked');
const pk = call('hwPick', TEACHER, { target: 'st:FX-T03', topics: [{ code: 'TRIG.MIX.RT', n: 1, diffs: 'H' }] });
const got = pk.topics[0].picked.map(x => x.qid);
check(got.join() === 'FX-604,FX-605' && pk.topics[0].picked[1].part.k === 2, 'Assignments: 1 problem at H = both parts, in order (' + got.join(', ') + ')');
check(pk.topics[0].queue.every(x => !x.part || x.part.k === 1), 'swap queue: whole problems only (part 1 heads)');
call('tsClose', TEACHER, T('Teacher_Sessions').slice(-1)[0].session_id);

console.log('6. Practise with teacher — Master mode');
const MS = ['TRIG.RT.SIDE_NUM', 'TRIG.RT.LABEL', 'TRIG.RT.ANGLE'];
call('tsStart', TEACHER, 'FX-T03', MS, 'E', '', '', 'master');
const ts = T('Teacher_Sessions').slice(-1)[0], sid = ts.session_id;
check(ts.mode === 'master', 'Teacher_Sessions.mode = master');
let L = call('tsLive', TEACHER, 'FX-T03', 'control');
check(L.session.mode === 'master' && L.session.master.i === 1 && L.session.master.n === 3 && L.session.master.sub === 'TRIG.RT.LABEL', 'Control: "Sub-skill 1 of 3" = the easiest by rank (LABEL)');
check(L.upnext.length >= 1 && L.upnext.every(x => x.sub === 'TRIG.RT.LABEL'), 'Up next follows the mode: all LABEL (' + L.upnext.map(x => x.qid).join(', ') + ')');
const homeT = call('tsHome', TEACHER, true).students.find(s => s.code === 'FX-T03');
check(homeT.open.mode === 'master', 'compact row knows the mode (· Master)');
let mq = call('nextQuestion', 'FX-T03', { teacher: sid });
check(mq.sub_id === 'TRIG.RT.LABEL', 'student Q1 in LABEL');
call('submitTry', 'FX-T03', mq.attempt_id, key(mq.q.qid), fast, true);
mq = call('nextQuestion', 'FX-T03', { teacher: sid, after: mq.q.qid });
check(mq.sub_id === 'TRIG.RT.LABEL', 'right → still LABEL (stays until Solid)');
call('submitTry', 'FX-T03', mq.attempt_id, key(mq.q.qid), fast, true);
L = call('tsMasterNext', TEACHER, 'FX-T03');
check(L.session.master.i === 2 && L.session.master.sub === 'TRIG.RT.SIDE_NUM' && JSON.parse(T('Teacher_Sessions').slice(-1)[0].master_skip ? '["' + T('Teacher_Sessions').slice(-1)[0].master_skip + '"]' : '[]')[0] === 'TRIG.RT.LABEL',
  'Next sub-skill → "Sub-skill 2 of 3" (SIDE_NUM); master_skip = LABEL');
check(L.upnext[0].sub === 'TRIG.RT.SIDE_NUM', 'Up next re-planned: slot 1 = SIDE_NUM');
mq = call('nextQuestion', 'FX-T03', { teacher: sid, after: mq.q.qid });
check(mq.sub_id === 'TRIG.RT.SIDE_NUM', 'student gets SIDE_NUM next');
call('submitTry', 'FX-T03', mq.attempt_id, key(mq.q.qid), fast, true);
call('teacherSetLevel', TEACHER, 'FX-T03', 'TRIG.RT.SIDE_NUM', 'SOLID');
L = call('tsLive', TEACHER, 'FX-T03', 'control');
check(L.session.master.i === 3 && L.session.master.sub === 'TRIG.RT.ANGLE', 'SIDE_NUM Solid → "Sub-skill 3 of 3" (ANGLE)');
call('tsMasterNext', TEACHER, 'FX-T03');
L = call('tsLive', TEACHER, 'FX-T03', 'control');
check(L.session.master.done && L.upnext.length >= 1, 'after the last one: master.done ("All solid — now revising") and Up next still planned');
const mx = call('nextQuestion', 'FX-T03', { teacher: sid });
check(mx.ok && MS.includes(mx.sub_id), '#54 all Solid → the student keeps getting questions by Revise (' + mx.sub_id + ')');
check(/^FORM: Next sub-skill is for Master/.test(err('tsMasterNext', TEACHER, 'FX-T01')) || /closed/.test(err('tsMasterNext', TEACHER, 'FX-T01')), 'Next sub-skill only in an open Master session');
call('tsStart', TEACHER, 'FX-T01', MS, 'E', '', '');
check(T('Teacher_Sessions').slice(-1)[0].mode === 'revise' && call('tsLive', TEACHER, 'FX-T01', 'control').session.mode === 'revise', 'default mode = Revise (the #47 / #49 rotation)');

console.log('7. practice set with a Mixed sub-skill: whole problems, never cut at the end');
const ps = call('psStart', ST, ['TRIG.MIX.RT'], 5, 'dev');
const seq = [];
for (let i = 0; i < 5; i++) { const x = call('nextQuestion', ST, { pset: ps.pset_id }); if (!x.ok) break; seq.push(x.q.qid + (x.q.part ? '(' + x.q.part.k + '/' + x.q.part.n + ')' : '')); call('submitTry', ST, x.attempt_id, key(x.q.qid), fast, true); }
const okSeq = seq.every((s, i) => { const m = /\((\d)\/(\d)\)/.exec(s); if (!m || m[1] === '1') return true; const pm = /\((\d)\/(\d)\)/.exec(seq[i - 1] || ''); return pm && +pm[1] === +m[1] - 1; });
const lastP = /\((\d)\/(\d)\)$/.exec(seq[seq.length - 1] || '');
check(seq.length === 5 && okSeq && (!lastP || lastP[1] === lastP[2]), 'set of 5: ' + seq.join(' → ') + ' — parts in order, the set ends on a whole problem');
console.log(`\nt51 server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
