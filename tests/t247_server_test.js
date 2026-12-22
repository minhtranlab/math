// #247 (server + shared Grade.gs): (7) a fraction key: 6/10 for 3/5 → right + "simplify to 3/5"; an exact decimal 0.6 → right;
// a stem that asks for lowest terms keeps "now write it in simplest form"; (5b) calculator "graphing" counts like "stats";
// (6) the question Next shows at once (peek) carries first_meet when its sub-skill was never met (#217 card).
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx, call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const ex = (latex, a, ls) => X.msbGradeX_({ t: 'num', y: 'exact', k: [latex], x: { latex, form: 'fraction', vars: [], ls: ls ? 1 : 0 } }, a);
const nu = (k, a) => X.msbGradeX_({ t: 'num', k: [k], r: 'exact', u: '' }, a);
const J = o => JSON.stringify(o);
console.log('7. fraction rule');
check(J(ex('\\frac{3}{5}', '6/10')) === J({ ok: true, form: false, simp: '3/5' }), 'exact fraction 3/5: "6/10" → right, simplify to 3/5');
check(ex('\\frac{3}{5}', '\\frac{6}{10}').simp === '3/5' && ex('\\frac{3}{5}', '(6)/(10)').simp === '3/5', '\\frac{6}{10} and (6)/(10) the same');
check(ex('-\\frac{3}{5}', '-6/10').simp === '-3/5' && ex('\\frac{3}{2}', '12/8').simp === '3/2' && ex('2', '4/2').ok, 'negative, improper (12/8 → 3/2), 4/2 = 2');
check(ex('\\frac{3}{5}', '0.6').ok && !ex('\\frac{3}{5}', '0.6').simp && !ex('\\frac{3}{5}', '0.6').form, 'exact decimal 0.6 → right, no note');
check(ex('-\\frac{7}{8}', '-0.875').ok && ex('\\frac{11}{20}', '0.55').ok, '−7/8 = −0.875, 11/20 = 0.55 → right');
check(!ex('\\frac{1}{3}', '0.333').ok && !ex('\\frac{1}{3}', '0.333').form && !ex('\\frac{3}{5}', '0.61').ok, '1/3 ≠ 0.333 (not exact), 0.61 wrong');
check(ex('\\frac{3}{5}', '3/5').ok && !ex('\\frac{3}{5}', '3/5').simp && !ex('\\frac{3}{5}', '7/10').ok, '3/5 right (no note), 7/10 wrong');
check(ex('\\frac{1}{3}', '2/6').simp === '1/3' && ex('\\frac{3}{2}', '1 1/2').ok && !ex('\\frac{3}{2}', '1 1/2').simp, '2/6 → 1/3 note; mixed 1 1/2 right as before');
check(J(ex('\\frac{5}{7}', '10/14', true)) === J({ ok: false, form: true, pi: false, fm: 'simplest_fraction' }), 'the stem asks for simplest form: 10/14 → "now write it as a fraction in simplest form" (#257 words), no try');
check(J(nu('3/5', '6/10')) === J({ ok: true, form: false, simp: '3/5' }) && nu('3/5', '0.6').ok && !nu('3/5', '0.6').simp, 'numeric key 3/5: 6/10 right + note; 0.6 right');
check(nu('0.6', '6/10').ok && !nu('0.6', '6/10').simp && !nu('3/5', '7/10').ok, 'decimal key 0.6: 6/10 right, no note (the key is not a fraction)');
const it = { qid: 'X', type: 'num', key: '\\frac{5}{7}', stem_html: '<p>Write \\(\\frac{10}{14}\\) in its simplest form.</p>', answer: { type: 'exact', form: 'fraction', latex: '\\frac{5}{7}', value: 5 / 7 } };
check(X.answerSpec_(it).x.ls === 1 && !X.answerSpec_(Object.assign({}, it, { stem_html: '<p>Find P(A).</p>' })).x.ls, 'answerSpec_: ls only when the stem asks for simplest / lowest terms');
check(X.msbGrade_({ t: 'num', y: 'exact', k: ['\\frac{3}{5}'], x: { latex: '\\frac{3}{5}', form: 'fraction', vars: [] } }, '6/10') === true, 'msbGrade_ (homework, reports) → true');
check(X.gradeClientJs_().indexOf('function msbSimp_') >= 0 && X.gradeClientJs_().indexOf('function msbSimpNote_') >= 0, 'the page gets the same code');

console.log('5b. calculator');
check(X.calcMax_('graphing', '') === 'stats' && X.calcMax_('graphing', 'basic') === 'stats' && X.calcMax_('basic', 'stats') === 'stats' && X.calcMax_('none', 'basic') === 'basic', '"graphing" = stats (button stands out); others as before');

console.log('6. first meeting on the peek (Practice with teacher)');
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE'], 'M', 'TRIG.RT.LABEL', '', 'steady', '', 0);
const sid = X.dataRows_('Teacher_Sessions').filter(x => x.student_code === 'FX-T01' && x.status === 'open').slice(-1)[0].session_id;
const q1 = call('nextQuestion', 'FX-T01', { teacher: sid });
check(q1.ok && X.libQuestion_(q1.q.qid).tags.subskill === 'TRIG.RT.LABEL', 'open question: ' + q1.q.qid + ' (LABEL)');
const cand = u => ['M', 'E', 'H'].flatMap(l => call('tsCandidates', TEACHER, 'FX-T01', u, l).items || []).map(x => x.qid);
const ang = cand('TRIG.RT.ANGLE')[0], lab = cand('TRIG.RT.LABEL').filter(q => q !== q1.q.qid)[0];
call('tsAssignNext', TEACHER, 'FX-T01', ang);
const p1 = call('peekNext', 'FX-T01', { teacher: sid, after: q1.q.qid });
check(p1.ok && p1.q.qid === ang && p1.first_meet === true && p1.ex_a && !p1.attempt_id, 'peek of a never-met sub-skill (' + ang + ') → first_meet (no attempt yet)');
call('tsAssignNext', TEACHER, 'FX-T01', lab);
const p2 = call('peekNext', 'FX-T01', { teacher: sid, after: q1.q.qid });
check(p2.ok && p2.q.qid === lab && !p2.first_meet, 'peek of the open question\'s own sub-skill (' + lab + ') → no first_meet (met now)');
const q0 = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.ANGLE' });
check(q0.ok && q0.first_meet === true, 'own practice: first_meet as before');
console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
