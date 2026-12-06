// #98 0580 notes packs + "Include notes questions" + equation / coordinate answers + items without a hint (made-up
// library_0580: FX-P01..P08; P01 / P04 / P08 "in_notes"; packs 35 / 36 / 37 / 24 / 26; P06 / P08 equation, P07 coordinate).
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_0580') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const subsOf = h => h.tree.reduce((a, t) => a.concat(t.skills.reduce((b, k) => b.concat(k.subs.map(u => u.id)), [])), []);
const ST = 'FX-T01';

console.log('1. Questions: pack + in_notes columns');
const qr = q => T('Questions').find(r => r.qid === q);
check(qr('FX-P06').pack === '24' && qr('FX-P08').pack === '26' && qr('FX-P08').in_notes === 'Pack 26 (made up)' && qr('FX-P06').in_notes === '' && qr('FX-001').pack === '', 'pack 24 / 26, in_notes kept, normal items empty');
check(qr('FX-P06').hint_status === 'none' && qr('FX-P06').status === 'live', 'an item without a hint (hint_status none) is live');

console.log('2. profile → Path: one button per pack with live 0580 items');
const pf = call('studentProfile', TEACHER, ST), pk = pf.path.packs;
check(pk.map(p => p.id).join(',') === '24,26,35,36,37', 'packs: ' + pk.map(p => p.id + ' · ' + p.title).join(' | '));
const p24 = pk.find(p => p.id === '24'), p35 = pk.find(p => p.id === '35');
check(p24.title === 'Differentiation' && p24.subs.join(',') === 'TRIG.RT.ANGLE' && p24.n === 2 && p24.core.length === 0, 'Pack 24 · Differentiation: TRIG.RT.ANGLE, 2 questions, no Core items');
check(p35.subs.length === 2 && p35.core.join(',') === p35.subs.slice().sort((a, b) => g.ctx.skillIdx_().order[a] - g.ctx.skillIdx_().order[b]).join(','), 'Pack 35: 2 sub-skills, both with Core items (' + p35.core.join(', ') + ')');
check(pf.path.notes === false, 'notes questions off by default');

console.log('3. the path WITHOUT notes questions: in_notes items left out of Home / picking');
call('teacherSetPath', TEACHER, ST, ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE', 'TRIG.RT.SIDE_NUM'], true, '0580:Extended');
let h = call('homeData', ST);
check(!subsOf(h).includes('TRIG.RT.LABEL') && subsOf(h).includes('TRIG.RT.ANGLE'), 'LABEL hidden (its only 0580 item FX-P01 is in the notes); ANGLE stays');
check(h.path.find(p => p.id === 'TRIG.RT.ANGLE').n_live === 2, 'ANGLE: 2 items (FX-P06, FX-P07; not FX-P04 / FX-P08 — in the notes)');
const seen = new Set();
for (let i = 0; i < 8; i++) { const n = call('nextQuestion', ST, { subskill: 'TRIG.RT.ANGLE' }); if (!n.ok) break; seen.add(n.q.qid); call('submitTry', ST, n.attempt_id, '0', 5, 'No', null); call('submitTry', ST, n.attempt_id, '0', 5, 'No', null); }
check([...seen].every(q => q === 'FX-P06' || q === 'FX-P07') && seen.size === 2, 'picking in ANGLE: ' + [...seen].join(', '));
call('teacherSetPath', TEACHER, ST, ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE'], true, '0580:Extended|notes');
h = call('homeData', ST);
check(subsOf(h).includes('TRIG.RT.LABEL') && h.path.find(p => p.id === 'TRIG.RT.ANGLE').n_live === 4, '"Include notes questions" ticked → LABEL back, ANGLE 4 items');
check(T('Students').find(s => s.student_code === ST).path_filter === '0580:Extended|notes' && call('studentProfile', TEACHER, ST).path.notes === true, 'saved as path_filter "0580:Extended|notes"; the profile shows it ticked');
call('teacherSetPath', TEACHER, ST, [], true, '');

console.log('4. Assignments builder: by pack + notes questions (off = left out)');
const cntOf = (b, u) => { let c = null; b.tree.forEach(t => t.skills.forEach(k => k.subs.forEach(x => { if (x.id === u) c = x.count; }))); return c; };
const bA = call('hwBuilder', TEACHER, 'st:FX-T03', true, '0580', '', false), b24 = call('hwBuilder', TEACHER, 'st:FX-T03', true, '0580', '24', false);
const b26 = call('hwBuilder', TEACHER, 'st:FX-T03', true, '0580', '26', false), b26n = call('hwBuilder', TEACHER, 'st:FX-T03', true, '0580', '26', true);
const tot = c => c ? c.E + c.M + c.H : 0;
check(bA.packs.map(p => p.id).join(',') === '24,26,35,36,37' && bA.notes === false, 'the builder lists the packs; notes off');
check(tot(cntOf(bA, 'TRIG.RT.ANGLE')) === 2 && tot(cntOf(bA, 'TRIG.RT.LABEL')) === 0, '0580 only, no notes questions: ANGLE 2 (P06, P07), LABEL 0 (P01 is in the notes)');
check(tot(cntOf(b24, 'TRIG.RT.ANGLE')) === 2 && b24.pack === '24', 'Pack 24: ANGLE 2');
check(tot(cntOf(b26, 'TRIG.RT.ANGLE')) === 0 && tot(cntOf(b26n, 'TRIG.RT.ANGLE')) === 1, 'Pack 26: 0 without notes questions, 1 with them (FX-P08 is in the notes)');
const pick = call('hwPick', TEACHER, { target: 'st:FX-T03', exam: '0580', pack: '24', topics: [{ code: 'TRIG.RT.ANGLE', n: 5, diffs: 'E,M,H' }] });
check(pick.topics[0].picked.map(x => x.qid).sort().join(',') === 'FX-P06,FX-P07', 'Pick by Pack 24: FX-P06, FX-P07');
const pickN = call('hwPick', TEACHER, { target: 'st:FX-T03', exam: '0580', notes: false, topics: [{ code: 'TRIG.RT.ANGLE', n: 9, diffs: 'E,M,H' }] });
check(!pickN.topics[0].picked.some(x => /FX-P0[48]/.test(x.qid)), 'Pick without notes questions: never FX-P04 / FX-P08');

console.log('5. teacher sees "Pack 24" in "?" and Control; the student never');
const pv = call('teacherPreview', TEACHER, 'TRIG.RT.ANGLE', 'E', ['FX-P07', ...T('Questions').filter(r => r.subskill === 'TRIG.RT.ANGLE' && r.difficulty === 'E' && r.qid !== 'FX-P06').map(r => r.qid)]);
check(pv.item && pv.item.qid === 'FX-P06' && pv.item.pack === 'Pack 24', 'Preview FX-P06: "' + pv.item.pack + '"');
const start = (qid) => { call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.ANGLE'], 'E', '', qid, 'revise', '0580:Extended|notes'); const sid = T('Teacher_Sessions').find(x => x.student_code === 'FX-T03' && x.status === 'open').session_id; return { sid, n: call('nextQuestion', 'FX-T03', { teacher: sid }) }; };
let s = start('FX-P06');
const ctl = call('tsLive', TEACHER, 'FX-T03'), pres = call('tsLive', TEACHER, 'FX-T03', 'present');
check(s.n.q.qid === 'FX-P06' && ctl.current.pack === 'Pack 24' && !/Pack 24/.test(JSON.stringify(pres)) && !/"pack"|Pack 24/.test(JSON.stringify(s.n)), 'Control: "Pack 24"; Present + the student\'s question: no pack');

console.log('6. equation + coordinate answers through the app (server re-check), no hint');
check(s.n.q.atype === 'equation' && s.n.q.has_hint === false && s.n.q.type === 'num', 'FX-P06: answer box "equation", no Hint button');
let r = call('submitTry', 'FX-T03', s.n.attempt_id, '2x-y=3', 20, 'Yes', null);
check(r.ok && r.correct === true, '"2x − y = 3" for y = 2x − 3 → right');
check(call('tsLive', TEACHER, 'FX-T03').current.hint_html === undefined || call('tsLive', TEACHER, 'FX-T03').current.hint_html === '', 'Control: no hint (shows "No hint for this question")');
call('tsClose', TEACHER, s.sid);
s = start('FX-P08');
r = call('submitTry', 'FX-T03', s.n.attempt_id, '2x-y=1', 20, 'No', null); 
check(r.ok && r.form_retry === true && r.msg === 'Right line — now write it as y = mx + c.' && r.try_no === 0 && !r.finished, 'FX-P08 (form y = mx + c): "2x − y = 1" → "' + r.msg + '" (#102), try not used');
r = call('submitTry', 'FX-T03', s.n.attempt_id, 'y=2x-1', 25, 'Yes', null);
check(r.ok && r.correct === true, 'then "y = 2x − 1" → right');
call('tsClose', TEACHER, s.sid);
s = start('FX-P07');
check(s.n.q.atype === 'coordinate', 'FX-P07: answer box "coordinate"');
r = call('submitTry', 'FX-T03', s.n.attempt_id, '(5, 4)', 10, 'No', null);
check(r.ok && r.correct === false && !r.finished, '"(5, 4)" → wrong, one try left');
r = call('submitTry', 'FX-T03', s.n.attempt_id, '(4,5)', 10, 'Yes', null);
check(r.ok && r.correct === true, '"(4,5)" → right');
r = call('submitTry', 'FX-T03', s.n.attempt_id, '(4,5)', 10, 'No', null);
call('tsClose', TEACHER, s.sid);
g.fresh(); const sm = g.ctx.practiceSummaryCore_('FX-T03', { session: s.sid }, true);
check(sm && sm.ok !== false, 'the teacher summary of a session with a no-hint coordinate item builds');
const at = g.ctx.answerText_(g.ctx.libQuestion_('FX-P07'));
check(at.html === '\\((4, 5)\\)', 'the answer shown after 2 wrong tries: ' + at.html);
console.log('\nt98 server: ' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
