// #57 server side (BRAIN §5 #78 #83): answer type proof_fill (Given / Prove + Statement | Reason table, blanks = option ids,
// right only if EVERY blank is right, per-blank marks), 4-part sub-skill IDs (GEO.ANG.PAR.ANGLES) and a second topic next to
// Trigonometry (home tree, Assign path, Practise with teacher, profile, Status grid). Apps Script mock + made-up FX1 + FX8
// (tests/fixtures/library_geo) + a two-map Skills (tests/fixtures/Skills_multi.gs, built by tools/build_skills.py).
const path = require('path'), fs = require('fs');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_geo'), skillsFile: path.join(__dirname, 'fixtures', 'Skills_multi.gs') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const fast = { sec: 30, answer_sec: 25 };
const ST = 'FX-T01';
const KEY1 = 'R_DEF_BISECTOR|S1|R_CPCTC';

console.log('1. two topics, 4-part IDs');
const sk = T('Skills');
check(sk.length === 87 && sk.some(r => r.subskill === 'GEO.ANG.PAR.ANGLES' && r.skill === 'GEO.ANG.PAR' && r.topic === 'GEO'), 'Skills: 87 rows (61 trig + 26 geometry); GEO.ANG.PAR.ANGLES → skill GEO.ANG.PAR, topic GEO');
g.fresh(); const ix = g.ctx.skillIdx_();
check(ix.tOrder.join() === 'PYTH,TRIG,GEO' && ix.subOf['GEO.ANG.PROOF.CPCTC'] === 'GEO.ANG.PROOF' && ix.topicOf['GEO.ANG.PROOF'] === 'GEO', 'skill index: topic → skill → sub-skill works with 4 parts');
check(ix.topic.GEO === 'Geometry · Angles & polygons' && ix.topic.TRIG === 'Trigonometry', 'short topic names (#58): "' + ix.topic.GEO + '", "' + ix.topic.TRIG + '"');
const h = call('homeData', ST);
check(h.tree.map(t => t.id || t.topic).filter(Boolean).length >= 2 && h.tree.some(t => (t.skills || []).some(k => k.subs.some(u => u.id === 'GEO.ANG.PROOF.CPCTC' && u.n_live === 1))), 'student home tree: Trigonometry + Geometry; GEO.ANG.PROOF.CPCTC has 1 live question');
const pd = call('teacherPathData', TEACHER);
check(JSON.stringify(pd).includes('GEO.ANG.PROOF.CONG') && JSON.stringify(pd).includes('TRIG.RT.LABEL'), 'Assign path data: both topics');
check(call('tsStart', TEACHER, 'FX-T03', ['GEO.ANG.PROOF.CONG', 'TRIG.RT.LABEL'], 'E', '', '').ok, 'Practise with teacher: a geometry + a trig sub-skill together');
call('tsClose', TEACHER, T('Teacher_Sessions').slice(-1)[0].session_id);
call('teacherSetPath', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'GEO.ANG.PAR.ANGLES', 'GEO.ANG.PROOF.CPCTC']);
g.fresh(); check(g.ctx.buildReport_([{ no: 1, qid: 'x', subskill: 'GEO.ANG.PAR.ANGLES', type: 'num', difficulty: 'E', first: true, right: true, try_n: 1, time: 10 }]).skills[0].skill === 'GEO.ANG.PAR', 'result by skill: GEO.ANG.PAR (not GEO.ANG)');

console.log('2. proof_fill: what the browser gets');
let q = call('nextQuestion', ST, { subskill: 'GEO.ANG.PROOF.CPCTC' });
const pq = q.q;
check(q.ok && pq.type === 'proof' && pq.proof && pq.proof.rows.length === 5 && pq.proof.blanks.length === 3, 'type "proof": 5 rows, 3 blanks');
check(pq.proof.given.join() === 'AB = AC,AD bisects angle BAC' && pq.proof.prove === 'BD = CD', 'Given / Prove');
check(pq.proof.rows[0].s === 'AB = AC' && pq.proof.rows[0].r === 'Given' && pq.proof.rows[1].rb === 0 && pq.proof.rows[3].sb === 1 && pq.proof.rows[2].r === 'Common side (reflexive property)', 'rows: text cells in words (reason bank), blank cells numbered');
const ro = pq.proof.blanks[0].opts.map(o => o.id), so = pq.proof.blanks[1].opts.map(o => o.id);
check(ro.length === 6 && ro.includes('R_DEF_BISECTOR') && pq.proof.blanks[0].opts.find(o => o.id === 'R_DEF_BISECTOR').text === 'Definition of angle bisector' && so.join().split(',').sort().join() === 'S1,S2,S3', 'options: the item\'s short lists (reasons in words)');
check(ro.join() !== 'R_DEF_BISECTOR,R_CPCTC,R_VERT,R_ISOS,R_DEF_MIDPOINT,R_ALT' || so.join() !== 'S1,S2,S3', 'options shuffled (' + ro.slice(0, 3).join(', ') + '…)');
const q2 = call('nextQuestion', ST, { subskill: 'GEO.ANG.PROOF.CPCTC' });
check(q2.q.proof.blanks[0].opts.map(o => o.id).join() === ro.join(), 'the same order every time (stable shuffle)');
check(!JSON.stringify(pq).includes(KEY1) && !/"key"/.test(JSON.stringify(pq)), 'no key in the question payload');

console.log('3. grading: every blank right; per-blank marks');
g.fresh(); const C = g.ctx;
check(C.msbGrade_({ t: 'proof', k: [KEY1] }, KEY1) && !C.msbGrade_({ t: 'proof', k: [KEY1] }, 'R_DEF_BISECTOR|S2|R_CPCTC') && !C.msbGrade_({ t: 'proof', k: [KEY1] }, 'R_DEF_BISECTOR|S1|'), 'msbGrade_: all right → ✓; one wrong or one blank → ✗');
check(JSON.stringify(C.msbProofMarks_('R_VERT|S1|R_CPCTC', KEY1)) === '[false,true,true]', 'msbProofMarks_: [✗, ✓, ✓]');
let r = call('submitTry', ST, q.attempt_id, 'R_VERT|S1|R_ISOS', fast, false);
check(r.ok && !r.correct && !r.finished && JSON.stringify(r.marks) === '[false,true,false]' && r.tries_left === 1, 'Practice try 1 wrong → marks [✗ ✓ ✗], 1 try left');
check(/^Choose/.test(call('submitTry', ST, q.attempt_id, 'R_NOPE|S1|R_CPCTC', fast, false).msg || ''), 'an option that is not in the list → refused, nothing saved');
r = call('submitTry', ST, q.attempt_id, KEY1, fast, true);
check(r.correct && r.finished, 'try 2 all right → ✓ (right on try 2)');
const tr = T('Tries').filter(t => t.attempt_id === q.attempt_id);
check(tr.length === 2 && tr[0].answer === 'R_VERT|S1|R_ISOS' && tr[1].correct === 'Yes', 'Tries: both stored as ids');
q = call('nextQuestion', ST, { subskill: 'GEO.ANG.PROOF.CONG' });
r = call('submitTry', ST, q.attempt_id, 'R_GIVEN|R_COMMON_SIDE|R_SSS', fast, false); r = call('submitTry', ST, q.attempt_id, 'R_GIVEN|R_COMMON_SIDE|R_SSS', fast, false);
check(r.finished && !r.correct && /Row 1 · Reason:<\/b> Definition of midpoint/.test(r.answer.html), 'Practice 2 wrong → the answer: "Row 1 · Reason: Definition of midpoint" …');

console.log('4. review, teacher views');
const rep = call('practiceSummary', ST, {}).report;
check(rep.cells.filter(c => /^FX-80[12]$/.test(c.qid)).length === 2, 'result report: each proof = ONE question');
const rv = call('reviewQuestion', ST, { attempt_id: q.attempt_id });
check(rv.q.type === 'proof' && rv.q.key_ids.join('|') === 'R_DEF_MIDPOINT|R_COMMON_SIDE|R_SAS' && /^Row 1: Given · Row 3: Common side/.test(rv.q.tries[0].txt), 'student review (practice): key ids + tries in words ("' + rv.q.tries[0].txt.slice(0, 40) + '…")');
const cell = call('teacherCell', TEACHER, ST, 'GEO.ANG.PROOF.CONG', true);
check(/Row 1: Given · Row 3: Common side/.test(JSON.stringify(cell)), 'teacher Status grid cell: proof answers in words');
call('tsStart', TEACHER, 'FX-T03', ['GEO.ANG.PROOF.CPCTC'], 'M', '', '');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
q = call('nextQuestion', 'FX-T03', { teacher: sid });
r = call('submitTry', 'FX-T03', q.attempt_id, 'R_VERT|S1|R_ISOS', fast, false);
r = call('submitTry', 'FX-T03', q.attempt_id, 'R_DEF_BISECTOR|S2|R_ISOS', fast, false);
r = call('submitTry', 'FX-T03', q.attempt_id, 'R_DEF_BISECTOR|S1|R_ISOS', fast, false);
check(!r.finished && r.tries_left > 50, 'Practise with teacher: unlimited tries (3 wrong, still open)');
let L = call('tsLive', TEACHER, 'FX-T03', 'control');
check(L.current.tries.length === 3 && JSON.stringify(L.current.tries[2].marks) === '[true,true,false]' && /Row 2: Definition of angle bisector/.test(L.current.tries[2].txt), 'Control: tries with marks + words');
r = call('submitTry', 'FX-T03', q.attempt_id, KEY1, fast, true);
check(r.correct && T('Attempts').find(a => a.attempt_id === q.attempt_id).result === 'right_later', 'right on try 4 → "right later" (only the first try counts)');
const ka = call('tsAnswer', TEACHER, 'FX-T03', q.attempt_id);
check(/Row 2 · Reason:<\/b> Definition of angle bisector/.test(JSON.stringify(ka)), 'Present → Show answer: the missing cells in words');
call('tsClose', TEACHER, sid);

console.log('5. assignments (SML rules: no key)');
const pub = call('hwPublish', TEACHER, { title: 'Proofs', target: 'st:FX-T01', qids: ['FX-801', 'FX-802'], due: '2099-01-01' });
const asg = T('Assignments').slice(-1)[0].assignment_id, set = call('hwStart', 'FX-T01', asg, 'dev1');
const sq = set.questions.find(x => x.qid === 'FX-801');
check(sq.type === 'proof' && sq.proof.blanks.length === 3 && !JSON.stringify(set).includes(KEY1), 'set question: proof table, no key');
call('hwSubmit', 'FX-T01', set.set_id, { copy: set.copy, state: { ans: { 'FX-801': KEY1, 'FX-802': 'R_GIVEN||' }, t: { 'FX-801': 30, 'FX-802': 30 }, at: { 'FX-801': 20, 'FX-802': 20 } } });
const res = call('hwResult', 'FX-T01', set.set_id), rc = res.report.cells;
check(rc.find(c => c.qid === 'FX-801').status === 'right' && rc.find(c => c.qid === 'FX-802').status !== 'right', 'Submit: all blanks right = ✓; a partly filled proof = ✗');
const rv2 = call('reviewQuestion', 'FX-T01', { set_id: set.set_id, qid: 'FX-802' });
check(rv2.q.key === null && !rv2.q.key_ids, 'assignment review: no key, no key ids');
const fx = call('hwFix', 'FX-T01', set.set_id);
const fi = fx.items.find(x => x.qid === 'FX-802');
check(fi && fi.type === 'proof' && fi.mcq && fi.tries_left === 2, 'Fix wrong answers: proof uses the multiple-choice rule (3 tries in total incl. the first → 2 left)');
const fr = call('hwFixTry', 'FX-T01', set.set_id, 'FX-802', 'R_DEF_MIDPOINT|R_COMMON_SIDE|R_SAS', 20, true);
check(fr.ok && fr.correct && fr.status === 'fixed', 'fix with every blank right → Fixed');

console.log('6. GEO1-style item (#58): reasons / options as {id, text}');
const g4 = g.ctx; g.fresh(); const q4 = g4.libQuestion_('FX-804'), c4 = g4.proofClient_(q4);
check(c4.rows.map(r => r.r).join('|') === 'Given|Given||SSS' && c4.rows[2].rb === 0, 'rows: reasons from {id, text}, row 3 reason blank');
check(c4.blanks[0].opts.length === 4 && c4.blanks[0].opts.every(o => /^R_/.test(o.id) && o.text && o.text !== '[object Object]') && c4.blanks[0].opts.some(o => o.text === 'Shared side (made-up wording)'), 'options: ids + the item\'s own words');
check(g4.proofClean_(q4, 'R_COMMON_SIDE') === 'R_COMMON_SIDE' && g4.proofClean_(q4, 'R_NOPE') === null, 'answer check: an option id is accepted, another id refused');
const q4p = call('nextQuestion', 'FX-T03', { subskill: 'GEO.ANG.CONG.HIDDEN' });
check(q4p.q.qid === 'FX-804' && q4p.q.type === 'proof', 'served as a proof');
let r4 = call('submitTry', 'FX-T03', q4p.attempt_id, 'R_SAS', fast, false);
check(r4.ok && !r4.correct && JSON.stringify(r4.marks) === '[false]', 'wrong → marks [✗]');
r4 = call('submitTry', 'FX-T03', q4p.attempt_id, 'R_COMMON_SIDE', fast, true);
check(r4.ok && r4.correct, 'right → ✓');

console.log('7. two topics in the Status grid + profile (#71: worked sub-skills, topic → skill)');
const rightTrig = c => { const n = call('nextQuestion', c, { subskill: 'TRIG.RT.LABEL' }); g.fresh(); const k = g.ctx.answerSpec_(g.ctx.libQuestion_(n.q.qid)).k[0]; return call('submitTry', c, n.attempt_id, k, fast, true); };
rightTrig('FX-T01'); rightTrig('FX-T03');
const grid = call('teacherGrid', TEACHER, true);
check(grid.subs.some(u => /^GEO\./.test(u.id) && u.topic === 'Geometry · Angles & polygons') && grid.subs.some(u => /^TRIG\./.test(u.id) && u.topic === 'Trigonometry'), 'Status grid: trig + geometry sub-skills worked on, with their topic names');
const geoStu = (Object.keys(grid.cells).find(k => /\|GEO\./.test(k)) || '|').split('|')[0];
console.log('  (geometry worked by ' + geoStu + '; grid subs: ' + grid.subs.map(u => u.id).join(' ') + ')');
const prof0 = call('studentProfile', TEACHER, geoStu);
check(prof0.skills.some(x => /^GEO\./.test(x.id)) && prof0.skills.some(x => /^TRIG\./.test(x.id)), 'student profile: both topics');
console.log(`\nt57 server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
