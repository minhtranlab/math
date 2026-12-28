// #286 the choices of a multiple-choice question in a stable order per student + question (the item's own letter is what is
// saved and graded; the page shows the letter of the place), fixed order (field / choices that name their own letter), the same
// order on Present, Control, review and Go over; answers from before #286 keep the item's order. New proof reasons + both names.
// Made-up items (FX1 + inline) only.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), C = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const J = JSON.stringify, SUB = 'TRIG.RT.LABEL';

console.log('1. the order');
const it = (qid, ls, texts, more) => Object.assign({ qid, type: 'mcq', key: ls[1], stem_html: '<p>made up</p>', choices: ls.map((l, i) => ({ label: l, html: texts[i] })) }, more || {});
const four = i => it('FX-M' + i, ['A', 'B', 'C', 'D'], ['red', 'green', 'blue', 'grey']);
const v1 = C.mcqView_(four(1), 'FX-T01');
check(J(v1) === J(C.mcqView_(four(1), 'fx-t01')) && v1.map(c => c.s).join('') === 'ABCD' && v1.map(c => c.label).sort().join('') === 'ABCD', 'the same student and question → the same order; places read A B C D');
check(v1.every(c => c.html === four(1).choices.find(x => x.label === c.label).html), 'every text keeps its own letter (what is graded)');
const place = [0, 0, 0, 0], N = 4000; let same = 0;
for (let i = 0; i < N; i++) { const a = C.mcqView_(four(i), 'FX-T01'), b = C.mcqView_(four(i), 'FX-T03'); place[a.findIndex(c => c.label === 'B')]++; if (J(a) === J(b)) same++; }
check(place.every(n => Math.abs(n / N - 0.25) < 0.03), 'a key that is always B lands evenly on the four places: ' + place.map(n => (100 * n / N).toFixed(1) + ' %').join(' · '));
check(same / N < 0.08, 'two students rarely have the same order (' + (100 * same / N).toFixed(1) + ' %, chance 4.2 %)');
check(C.mcqView_(it('FX-N', ['1', '2', '3', '4'], ['w', 'x', 'y', 'z']), 'FX-T01').map(c => c.s).join('') === '1234', 'choices numbered 1–4 stay numbered 1–4 by place');
const own = q => C.mcqView_(q, 'FX-T01').every((c, i) => c.label === q.choices[i].label && c.s === c.label);
check([1, 2, 3, 4, 5].every(i => own(Object.assign(four(i), { params: { fixed_order: '285' } }))), 'params.fixed_order → the item\'s order');
check(['Graph A|Graph B|Graph C|Graph D', '(A)|(B)|(C)|(D)', '\\(\\text{A}\\)|\\(\\text{B}\\)|\\(\\text{C}\\)|\\(\\text{D}\\)'].every(t => own(it('FX-L' + t.length, ['A', 'B', 'C', 'D'], t.split('|')))), 'choices that name their own letter ("Graph A", "(A)") → the item\'s order by themselves');
check([1, 2, 3].every(i => J(C.mcqView_(four(i), '').map(c => c.label)) === '["A","B","C","D"]'), 'no student (teacher preview) → the item\'s order');

console.log('2. Practice: page = server, what is saved');
let n = 0, moved = 0, bad = 0;
for (const st of ['FX-T01', 'FX-T03']) for (let i = 0; i < 6; i++) {
  const q = call('nextQuestion', st, { subskill: SUB }); if (!q.ok || q.q.type !== 'mcq') continue;
  g.fresh(); const item = C.libQuestion_(q.q.qid), key = String(item.key), ch = q.q.choices, wrong = ch.find(c => c.label !== key);
  n++; if (ch.some(c => c.s !== c.label)) moved++;
  if (ch.map(c => c.s).join('') !== item.choices.map(c => c.label).join('') || !ch.every(c => c.html === item.choices.find(x => x.label === c.label).html)) bad++;
  let r = call('submitTry', st, q.attempt_id, wrong.label, { sec: 20, answer_sec: 15, away_n: 0, away_sec: 0 }, false);
  if (r.correct) bad++;
  const t = T('Tries').filter(x => x.attempt_id === q.attempt_id)[0];
  if (t.answer !== wrong.label || t.answer_shown !== wrong.s) bad++;
  if (i % 2) { r = call('submitTry', st, q.attempt_id, key, { sec: 20, answer_sec: 15, away_n: 0, away_sec: 0 }, true); if (!r.correct) bad++; }
  else { const w2 = ch.find(c => c.label !== key && c.label !== wrong.label) || wrong; r = call('submitTry', st, q.attempt_id, w2.label, { sec: 20, answer_sec: 15, away_n: 0, away_sec: 0 }, false);
    if (!r.answer || r.answer.id !== key || r.answer.label !== ch.find(c => c.label === key).s) bad++; }
  const rv = call('teacherReviewQuestion', TEACHER, st, { attempt_id: q.attempt_id }).q;
  if (J(rv.choices) !== J(ch) || rv.tries[0].txt !== wrong.s || rv.key.label !== ch.find(c => c.label === key).s) bad++;
}
check(n >= 6 && moved > 0 && bad === 0, n + ' questions (' + moved + ' in another order): graded right, Tries.answer = own letter, answer_shown = the letter seen, the answer line and the teacher\'s review show the student\'s order');

console.log('3. before #286');
const old = T('Tries').filter(t => t.answer_shown && t.answer_shown !== t.answer).pop(), aOld = old.attempt_id, stOld = old.student_code;
g.fresh(); C.dataFilter_('Tries', t => t.attempt_id === aOld).forEach(t => C.dataUpdate_('Tries', t._row, { answer_shown: '' })); C.flushTabCache_ && C.flushTabCache_();
const rvo = call('teacherReviewQuestion', TEACHER, stOld, { attempt_id: aOld }).q;
check(rvo.choices.every(c => c.s === c.label) && rvo.tries[0].txt === rvo.tries[0].a, 'a question answered before #286 is reviewed in the order the student saw then');

console.log('4. Practice with teacher + Go over');
check(call('tsStart', TEACHER, 'FX-T01', [SUB], 'E', '', '').ok, 'session started');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id, q = call('nextQuestion', 'FX-T01', { teacher: sid }), w = q.q.choices.find(c => c.label !== C.libQuestion_(q.q.qid).key);
call('submitTry', 'FX-T01', q.attempt_id, w.label, { sec: 20, answer_sec: 15, away_n: 0, away_sec: 0 }, false);
const pr = call('tsLive', TEACHER, 'FX-T01', 'present', []).current, ct = call('tsLive', TEACHER, 'FX-T01', 'control', []).current;
check(J(pr.q.choices) === J(q.q.choices) && J(ct.q.choices) === J(q.q.choices), 'Present and Control show the choices in the student\'s order');
check(ct.tries[0].txt === w.s && ct.answer.label === ct.q.choices.find(c => c.label === ct.answer.id).s, 'Control: "Tries" and "Answer" name the letters on the screen');
const an = call('tsAnswer', TEACHER, 'FX-T01', q.attempt_id).answer, rvl = call('tsReveal', TEACHER, 'FX-T01', q.attempt_id).answer;
check(an.label === ct.answer.label && rvl.label === ct.answer.label, 'Present · Show answer: the same letter');
const g1 = call('goQuestion', TEACHER, q.q.qid, 'FX-T01'), g0 = call('goQuestion', TEACHER, q.q.qid, '');
check(J(g1.q.choices) === J(q.q.choices) && g0.q.choices.every(c => c.s === c.label), 'Go over: one student → that student\'s order; several students → the item\'s own order');
g.fresh(); C.dataAppend_('Settings', [{ key: 'mcq_shuffle', value: 'off' }]); C.flushTabCache_();
check(call('nextQuestion', 'FX-T03', { subskill: SUB }).q.choices.every(c => c.s === c.label), 'Settings mcq_shuffle = off → the item\'s order');

console.log('5. proof reasons');
const want = { R_RADII: 'Radii of a circle are equal', R_TAN_RADIUS: 'Tangent is perpendicular to the radius', R_MIDPOINT_THM: 'Midpoint theorem', R_BASE_ANG_ISOS: 'Base angles equal ⇒ isosceles triangle', R_HL: 'HL (RHS)', R_VERT: 'Vertical angles (vertically opposite angles) are equal' };
check(Object.keys(want).every(k => C.reasonText_(k) === want[k]), 'the reason bank: 4 new reasons, HL (RHS), Vertical angles (vertically opposite angles)');
const pf = { qid: 'FX-PF', type: 'proof_fill', key: 'R_HL|R_RADII', proof: { given: ['a'], prove: 'b', statements: ['s1', 's2'], reasons: [], options: { reason: [{ id: 'R_HL', text: 'HL' }, { id: 'R_VERT', text: 'Vertical angles are equal' }, 'R_RADII', { id: 'R_SAS', text: 'SAS (own words)' }] },
  blanks: [{ row: 1, col: 'reason', key: 'R_HL' }, { row: 2, col: 'reason', key: 'R_RADII' }] } };
const texts = C.proofClient_(pf).blanks[0].opts.map(o => o.text).sort();
check(texts.includes('HL (RHS)') && texts.includes(want.R_VERT) && texts.includes(want.R_RADII) && texts.includes('SAS (own words)'), 'an item with the old short text shows both names; other own words stay');
check(C.msbGrade_(C.answerSpec_(pf), 'R_HL|R_RADII') && !C.msbGrade_(C.answerSpec_(pf), 'R_VERT|R_RADII') && /HL \(RHS\)/.test(C.proofAnsText_(pf, 'R_HL|R_RADII')), 'old answers (ids) are still right');
console.log(`\nt286 server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
