// #287 "Learn new" (Practice with teacher): D3 the teacher's example counts nowhere (but the student does not get it again soon),
// D4 wrong → no points taken away, D5 N right → the next sub-skill / Next topic / Teacher's turn / the end, D6 the turn is in the
// cache (no Sheet read while polling), D7 Level up / Another type change Up next 1 only (every mode), D8 no skill name for the
// student or on Present. Made-up fixtures only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const g = makeGas(), X = g.ctx, J = JSON.stringify;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (e) { return e.message; } };
const T = n => g.table(n), att = id => T('Attempts').find(a => a.attempt_id === id);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const row = () => T('Teacher_Sessions').filter(r => r.student_code === STU).slice(-1)[0];
const score = u => { g.fresh(); return X.progressOf_(STU, u).score; };
const STU = 'FX-T03', A = 'TRIG.RT.SIDE_NUM', B = 'TRIG.BR.READ', NM = u => { g.fresh(); return X.subskillName_(u); };
const live = m => call('tsLive', TEACHER, STU, m || 'control', []);
const act = (a, arg, m) => call('tsLearn', TEACHER, STU, a, arg || '', m || 'control');
let sid; const next = o => call('nextQuestion', STU, Object.assign({ teacher: sid, device: 'dev' }, o || {}));
const tm = { sec: 10, answer_sec: 8, away_n: 0, away_sec: 0 };
const tryIt = (q, ok, o) => call('submitTry', STU, q.attempt_id, ok ? key(q.q.qid) : (q.q.type === 'mcq' ? q.q.choices.find(c => c.label !== key(q.q.qid)).label : '99999'), tm, ok, Object.assign({ teacher: sid, device: 'dev' }, o || {}));

console.log("1. Teacher's turn (D2, D3, D8)");
check(call('tsStart', TEACHER, STU, [B, A], 'H', '', '', 'learn', '', 20, 2).ok, 'started'); sid = row().session_id;
check(row().mode === 'learn' && Number(row().n_per_point) === 2 && row().level === 'E' && row().n_max === '', 'the row: mode learn, 2 right per point, no start-level floor, no length');
let c = live(), L = c.session.learn;
check(L.turn === 'teacher' && L.round === 1 && L.rounds === 2 && L.name === NM(A) && c.current.status === 'demo' && c.current.difficulty === 'E', "round 1 of 2 = the first sub-skill in map order; a never-practised sub-skill starts with an Easy example");
const nx = next(); check(!nx.ok && nx.demo && !nx.q, 'the student gets no question while the teacher has the turn');
let d = call('tsDemo', STU, sid);
check(d.turn === 'teacher' && d.q.qid === c.current.qid, 'the student\'s page: the same question as Present');
check(!/"(key|answer|hint_html|accepted|k)":/.test(J({ ...d, k: undefined })) && !d.q.has_hint && !d.q.source_display && J({ ...d.q, stem_html: '' }).indexOf(NM(A)) < 0 && J({ ...d.q, stem_html: '' }).indexOf(A) < 0, 'no key, hint, source or skill name in it');
const pr = live('present'); check(pr.current.qid === c.current.qid && !pr.session.learn.name && pr.current.subskill === '', 'Present: the same example, no skill name');
const first = c.current.qid, m = act('level', 'M'); check(m.current.difficulty === 'M' && m.current.qid !== first && m.session.learn.lv === 'M', 'Medium → a Medium example at once');
const an = act('another'); check(an.current.qid !== m.current.qid || /nearest/.test(an.note || '') , 'Another question → another one'); check(act('level', 'H').current.difficulty === 'H', 'Hard → a Hard one');
const v1 = call('tsPlanV', STU, true).ln; check(v1.ln.turn === 'teacher' && v1.ln.k === call('tsDemo', STU, sid).k && v1.ln.k !== d.k, 'the cached state carries the turn and changes with every example');
check(call('tsAnswer', TEACHER, STU, live().current.attempt_id).answer.html !== undefined, 'Show answer works on the example');
const demos = T('Attempts').filter(a => a.kind === 'demo');
g.fresh(); const pg = X.progressOf_(STU, A);
check(demos.length === 4 && demos.every(a => a.status === 'skipped' && a.result === 'demo' && a.counted === 'No') && pg.n === 0 && !pg.touched, '4 examples recorded, none counted: no answer, no points');
check(!(call('practiceSummary', STU, { session: sid }).n), 'not in the report');

console.log("2. Student's turn (D4, D5)");
let s = act('student'); check(s.session.learn.turn === 'student' && !s.current, "Student's turn: waiting for the student's page");
let q = next(); check(q.ok && q.learn && att(q.attempt_id).subskill === A && q.subskill === '', 'a normal question of that sub-skill, no skill name');
check(att(q.attempt_id).difficulty === 'E' && !demos.some(a => a.qid === q.q.qid && T('Questions').filter(r => r.subskill === A && r.difficulty === 'E').length > 2), 'at the score\'s level; not an example just shown');
check(live().current.qid === q.q.qid && live('present').current.qid === q.q.qid, 'Control and Present follow');
let r = tryIt(q, true); check(r.correct && !r.ln && r.next && r.next.ok && live().session.learn.right === 1, '1 of 2 right → another question');
const s0 = score(A); check(s0 > 0, 'a right first try gives its points (' + s0 + ')');
q = next({ from: q.attempt_id }); r = tryIt(q, false); r = tryIt(q, true);
check(att(q.attempt_id).result === 'right_later' && score(A) === s0 && live().session.learn.right === 1, 'wrong, then right: no points, not one of the 2, score unchanged');
q = next({ from: q.attempt_id }); call('tsReveal', TEACHER, STU, q.attempt_id); r = tryIt(q, false);
check(att(q.attempt_id).result === 'wrong_2' && score(A) === s0, 'a question ended wrong: 0, no points taken away (' + score(A) + ')');
g.fresh(); const evs = X.progressEvents_(STU)[STU + '|' + A], cfg = X.p189Cfg_();
check(X.p189Run_(evs.map(e => ({ ...e, learn: false })), undefined, cfg, x => X.questionRow_(x), undefined).score < s0, '(the same answers in Steady would have lost points)');
q = next({ from: q.attempt_id }); const pk = call('peekNext', STU, { teacher: sid, after: q.q.qid }); check(!pk.ok, 'the answer that may end the round: no question shown ahead');
r = tryIt(q, true); check(r.ln === 'teacher' && !r.next && !r.ts_ended, '2 right → the turn goes back to the teacher');
c = live(); check(c.session.learn.turn === 'teacher' && c.session.learn.round === 2 && c.session.learn.name === NM(B) && att(c.current.attempt_id).subskill === B, 'the example is of the NEXT sub-skill');

console.log("3. Teacher's turn / Next topic / the end");
act('student'); q = next(); check(att(q.attempt_id).subskill === B, 'round 2: a question of sub-skill 2');
c = act('teacher'); check(c.session.learn.turn === 'teacher' && c.session.learn.name === NM(B) && att(q.attempt_id).status === 'skipped' && att(q.attempt_id).counted === 'No', "Teacher's turn: an example of the SAME sub-skill; the open question is not counted");
check(tryIt(q, true).stale === true, 'a late Check of it changes nothing');
act('student'); q = next(); c = act('next');
check(!c.session && row().status === 'closed', 'Next topic on the last sub-skill → the practice ends');
check(call('tsDemo', STU, sid).ended === true && call('tsPlanV', STU, true).ln.st === 'closed', 'the student\'s page is told');
check(call('tsLive', TEACHER, STU, 'present', []).ended === true, 'Present: the usual summary');
call('tsStart', TEACHER, STU, [A], 'E', '', '', 'learn', '', 0, 1); sid = row().session_id; act('student'); q = next(); r = tryIt(q, true);
check(r.ts_ended && r.ts_done && row().status === 'closed', 'one sub-skill, 1 right → the session closes with the summary');
call('tsStart', TEACHER, STU, [A, B], 'E', '', '', 'learn', '', 0, 2); sid = row().session_id; act('student'); next();
c = call('tsSetSubs', TEACHER, STU, [B]); check(c.session.learn.name === NM(B) && c.session.learn.turn === 'teacher', 'Topics changed: the round moves to a sub-skill that is still ticked');

console.log('4. D7 quick buttons');
for (const mode of ['steady', 'stretch']) {
  call('tsStart', TEACHER, 'FX-T01', [A, B, 'TRIG.AP.ELEV'], 'E', '', '', mode, '', 0); const s2 = T('Teacher_Sessions').filter(x => x.student_code === 'FX-T01').slice(-1)[0].session_id;
  const n2 = o => call('nextQuestion', 'FX-T01', Object.assign({ teacher: s2, device: 'dev' }, o || {})), q1 = n2(), a1 = att(q1.attempt_id), before = call('tsLive', TEACHER, 'FX-T01', 'control', []);
  check(before.session.quick.up === { E: 'M', M: 'H' }[a1.difficulty] && before.session.quick.other, mode + ': Level up → ' + before.session.quick.up + ' and Another type can be pressed');
  const u = call('tsPlanEdit', TEACHER, 'FX-T01', 0, { quick: 'up' });
  check(u.upnext[0].sub === a1.subskill && u.upnext[0].level === before.session.quick.up && u.current.qid === q1.q.qid, mode + ': Up next 1 = the same sub-skill one level higher; the question on screen stays');
  const o = call('tsPlanEdit', TEACHER, 'FX-T01', 0, { quick: 'other' });
  check(o.upnext[0].sub !== a1.subskill && o.current.qid === q1.q.qid, mode + ': Another type → Up next 1 = the next ticked sub-skill');
  call('tsPlanEdit', TEACHER, 'FX-T01', 0, { quick: 'up' });
  call('submitTry', 'FX-T01', q1.attempt_id, key(q1.q.qid), tm, true, { teacher: s2, device: 'dev' }); const q2 = n2({ from: q1.attempt_id });
  check(att(q2.attempt_id).subskill === a1.subskill && SM(att(q2.attempt_id).difficulty) >= SM(before.session.quick.up), mode + ': the student gets it next');
  g.fresh(); const ts = X.tsOpenFor_('FX-T01'); check(SM(X.tsProg_(ts, 'FX-T01', a1.subskill).level) >= SM(before.session.quick.up), mode + ': the practice serves that sub-skill at the new level from now on');
}
function SM(l) { return ['E', 'M', 'H'].indexOf(l); }
call('tsStart', TEACHER, 'FX-T01', [A], 'H', '', '', 'steady', '', 0); const s3 = T('Teacher_Sessions').filter(x => x.student_code === 'FX-T01').slice(-1)[0].session_id; call('nextQuestion', 'FX-T01', { teacher: s3 });
const q3 = call('tsLive', TEACHER, 'FX-T01', 'control', []).session.quick; check(q3.up === '' && !q3.other && /Hard/.test(err('tsPlanEdit', TEACHER, 'FX-T01', 0, { quick: 'up' })), 'at Hard with one sub-skill: both are off');

console.log('5. no Sheet read while polling (D6)');
let tabs = []; const orig = X.readTableSheet_; X.readTableSheet_ = function (n) { tabs.push(n); return orig.apply(this, arguments); };
const reads = (fn, ...a) => { const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); tabs = []; g.call(fn, a); return tabs.slice(); };
call('tsStart', TEACHER, STU, [A, B], 'E', '', '', 'learn', '', 0, 2); call('tsPlanV', STU, true); call('tsState', TEACHER, STU, true);
const rd = reads('tsPlanV', STU, true).concat(reads('tsState', TEACHER, STU, true)); check(!rd.some(t => /Attempts|Tries|Teacher_Sessions|Questions/.test(t)), 'tsPlanV + tsState: ' + (rd.length ? rd.join() : 'none'));
console.log(`\nt287 server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
