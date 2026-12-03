// #85 server side (made-up fixtures, Apps Script mock): the Topics list on Control changes the session's sub-skills
// (tsSetSubs: teacher only, unknown / empty refused, teacher's Up next slots outside the new list dropped, the next question
// follows the new list); BRAIN #73 q3: an assignment answer with the right value but not the simplest form is still wrong at
// Submit, and the review says "right value — not simplest form" (hwReview .form; the question review try .form).
const fs = require('fs'), path = require('path');
const WORK = require('./paths').WORK, LIB = path.join(WORK, 'lib85');
fs.rmSync(LIB, { recursive: true, force: true }); fs.mkdirSync(path.join(LIB, 'questions'), { recursive: true }); fs.mkdirSync(path.join(LIB, 'examples'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'fixtures/library/questions/FX1.json'), path.join(LIB, 'questions/FX1.json'));
fs.copyFileSync(path.join(__dirname, 'fixtures/library/examples/FXEX.json'), path.join(LIB, 'examples/FXEX.json'));
const it = (qid, sub, stem, key, answer) => ({ qid, batch: 'FX85', source: { note: 'made-up fixture' }, type: 'exact', stem_html: stem, figures: [], choices: [], key, accepted: [], answer,
  wrong_answers: [], tags: { topic: sub.split('.')[0], skill: sub.split('.').slice(0, 2).join('.'), subskill: sub, difficulty: 'E', level: 1 }, params: null, seed: null,
  hint_html: '<p>Made-up hint.</p>', hint_status: 'reviewed', solution_html: '', status: 'keep', version: 'A', version_of: null, code: qid.replace(/-/g, '') });
fs.writeFileSync(path.join(LIB, 'questions/FX85.json'), JSON.stringify({ batch: 'FX85', title: 'Made-up #85', source_type: 'fixture', schema: 'msb.q/0.1', live_default: 'Yes', questions: [
  it('FX85-01', 'NUM.SURD.SIMP', '<p>Made-up: simplify \\(\\sqrt{48}\\).</p>', '4\\sqrt{3}', { type: 'exact', form: 'surd', latex: '4\\sqrt{3}', value: 6.928203230275509, round: '', unit: '' }),
  it('FX85-02', 'NUM.FRAC.SIMP', '<p>Made-up: write \\(\\frac{10}{14}\\) in its simplest form.</p>', '\\frac{5}{7}', { type: 'exact', form: 'fraction', latex: '\\frac{5}{7}', value: 5 / 7, round: '', unit: '' })] }));
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: LIB });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };

console.log('1. Control → Topics → Use these (tsSetSubs)');
check(call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '').ok, 'session started on 2 sub-skills');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
const lbl = T('Questions').find(q => q.subskill === 'TRIG.RT.LABEL').qid, side = T('Questions').find(q => q.subskill === 'TRIG.RT.SIDE_NUM').qid;
call('tsAssignNext', TEACHER, 'FX-T03', lbl);
check(/LOGIN/.test(err('tsSetSubs', 'wrong', 'FX-T03', ['TRIG.RT.SIDE_NUM'])), 'a wrong teacher code → refused');
check(/Tick at least one/.test(err('tsSetSubs', TEACHER, 'FX-T03', ['NOPE.X'])), 'only unknown sub-skills → "Tick at least one sub-skill that has questions."');
const L = call('tsSetSubs', TEACHER, 'FX-T03', ['TRIG.RT.SIDE_NUM', 'NOPE.X', 'TRIG.RT.SIDE_NUM', 'NUM.SURD.SIMP']);
const row = T('Teacher_Sessions').find(r => r.session_id === sid);
check(L.ok && L.session.subs.map(s => s.id).join(',') === 'TRIG.RT.SIDE_NUM,NUM.SURD.SIMP' && row.subskills === 'TRIG.RT.SIDE_NUM,NUM.SURD.SIMP', 'the new list is saved (unknown + repeat dropped): ' + row.subskills);
check(String(row.next_qid || '') === '', 'the teacher\'s Assign next on a sub-skill no longer ticked is dropped');
const nq = call('nextQuestion', 'FX-T03', { teacher: sid });
check(nq.ok && ['TRIG.RT.SIDE_NUM', 'NUM.SURD.SIMP'].includes(T('Questions').find(q => q.qid === nq.q.qid).subskill), 'the next question comes from the new list (' + nq.q.qid + ')');
call('tsClose', TEACHER, sid);
check(/closed/.test(err('tsSetSubs', TEACHER, 'FX-T03', [side])), 'after Close → "This practice is closed."');

console.log('1b. the student\'s pick survives the cache dropping it (big snapshots push small keys out)');
check(call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '').ok, 'session for FX-T01');
const tq = call('nextQuestion', 'FX-T01', { teacher: T('Teacher_Sessions').slice(-1)[0].session_id });
call('liveTyping', 'FX-T01', tq.attempt_id, 'C');
check(call('tsLive', TEACHER, 'FX-T01', 'present').current.typed === 'C', 'Present shows the pick C');
for (const k of [...g.cache.keys()]) if (/^msb_ts_typ_/.test(k)) g.cache.delete(k);
check(call('tsLive', TEACHER, 'FX-T01').current.typed === 'C' && call('tsLive', TEACHER, 'FX-T01', 'present').current.typed === 'C', 'cache emptied → Control and Present still show C (kept in the script properties)');
call('liveTyping', 'FX-T01', tq.attempt_id, 'D');
check(call('tsLive', TEACHER, 'FX-T01', 'present').current.typed === 'D', 'a new pick D replaces it');
call('tsClose', TEACHER, T('Teacher_Sessions').slice(-1)[0].session_id);

console.log('2. assignment: right value, not simplest form');
const a = call('hwPublish', TEACHER, { title: 'Surds', target: 'st:FX-T01', qids: ['FX85-01', 'FX85-02'], due: '2099-01-01' }).assignment_id;
const set = call('hwStart', 'FX-T01', a, 'dev1');
const ans = { 'FX85-01': '2\\sqrt{12}', 'FX85-02': '\\frac{5}{7}' };
const res = call('hwSubmit', 'FX-T01', set.set_id, { copy: set.copy, state: { ans } });
check(res.first_try === 1, 'Submit: 2√12 counts wrong (First Try 1 of 2)');
const rv = call('hwReview', 'FX-T01', set.set_id);
const i1 = rv.items.find(x => x.qid === 'FX85-01'), i2 = rv.items.find(x => x.qid === 'FX85-02');
check(i1 && i1.status === 'wrong' && i1.form === true, 'review: 2√12 → wrong + "right value — not simplest form"');
check(i2 && i2.status === 'right' && !i2.form, 'a right answer has no tag');
call('hwFix', 'FX-T01', set.set_id);
call('hwFixTry', 'FX-T01', set.set_id, 'FX85-01', '3\\sqrt{3}', 5);
const rv2 = call('hwReview', 'FX-T01', set.set_id).items.find(x => x.qid === 'FX85-01');
check(rv2.form === true, 'the tag stays with the first answer (Submit) after a wrong Fix');
check(g.ctx.formOnly_(g.ctx.libQuestion_('FX85-01'), '8\\sqrt{3}') === false && g.ctx.formOnly_(g.ctx.libQuestion_('FX85-02'), '10/14') === true && g.ctx.formOnly_(null, 'x') === false, 'formOnly_: wrong value → no tag; 10/14 → tag; no question → no tag');
console.log('\n' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
