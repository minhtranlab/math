// #254-1 (Khang 21/12): Practice with teacher served the question just answered again ("kept: on screen before the teacher
// changed Up next"). Cause: the peek taken while the question on screen was still Up next 1 (its open call not in yet) WAS that
// question; the save then held it again. Now: the peek is the question after it; a peek of a question done in this session is
// refused; the teacher's change during a question → after Check the teacher's pick comes, never the same qid.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx, call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const key = qid => String(X.answerSpec_(X.libQuestion_(qid)).k[0]);
const STU = 'FX-T01', SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.ANGLE'];
call('tsStart', TEACHER, STU, SUBS, 'M', 'TRIG.RT.LABEL', '', 'steady', '', 0);
const sid = X.dataRows_('Teacher_Sessions').filter(x => x.student_code === STU && x.status === 'open').slice(-1)[0].session_id;
const cand = u => ['M', 'E', 'H'].flatMap(l => call('tsCandidates', TEACHER, STU, u, l).items || []).map(x => x.qid);
const T = { teacher: sid };
// question 1, answered with the save bringing question 2 (held, "pre:")
const q1 = call('nextQuestion', STU, T);
const s1 = call('submitTry', STU, q1.attempt_id, key(q1.q.qid), 20, true, Object.assign({ next: true, device: 'd1' }, T));
check(s1.next && s1.next.ok, 'save of ' + q1.q.qid + ' brings ' + (s1.next && s1.next.q.qid) + ' (held)');
const q2 = s1.next;
// the page shows q2 at once; 0.7 s later it peeks — BEFORE q2's open call (heldConfirm) arrives
const pk = call('peekNext', STU, Object.assign({ after: q2.q.qid }, T));
check(pk.ok && pk.q && pk.q.qid !== q2.q.qid, 'peek while ' + q2.q.qid + ' is still Up next 1 → ' + (pk.q && pk.q.qid) + ' (the question after it, not the one on screen)');
// an older page still sends the question on screen as its peek with the save: refused
call('nextQuestion', STU, Object.assign({ confirm: q2.attempt_id, shown: true }, T));
const s2 = call('submitTry', STU, q2.attempt_id, key(q2.q.qid), 20, true, Object.assign({ next: true, device: 'd1', peek: q2.q.qid }, T));
check(s2.next && s2.next.ok && s2.next.q.qid !== q2.q.qid, 'save with peek = the question just answered → ' + (s2.next && s2.next.q.qid) + ', never ' + q2.q.qid + ' again');
const q3 = s2.next; call('nextQuestion', STU, Object.assign({ confirm: q3.attempt_id, shown: true }, T));
// the teacher changes Up next while q3 is on screen → after Check: the teacher's pick
const pick = cand('TRIG.RT.ANGLE').filter(q => q !== q3.q.qid)[0];
const pk3 = call('peekNext', STU, Object.assign({ after: q3.q.qid }, T));
call('tsAssignNext', TEACHER, STU, pick);
const pk3b = call('peekNext', STU, Object.assign({ after: q3.q.qid }, T));
check(pk3b.q.qid === pick, 'teacher sets Up next = ' + pick + ' during ' + q3.q.qid + ' → the page peeks again: ' + pk3b.q.qid);
const s3 = call('submitTry', STU, q3.attempt_id, key(q3.q.qid), 20, true, Object.assign({ next: true, device: 'd1', peek: pk3b.q.qid }, T));
check(s3.next.q.qid === pick && s3.next.q.qid !== q3.q.qid, 'after Check: the teacher\'s pick ' + pick + ' (never ' + q3.q.qid + ')');
// old peek (taken before the change) still sent: the shown peek stays (#226c), the teacher's pick right after — still no repeat
call('nextQuestion', STU, Object.assign({ confirm: s3.next.attempt_id, shown: true }, T));
const at = X.dataRows_('Attempts').filter(a => a.session_id === sid && !/^pre:/.test(a.device) && a.status !== 'skipped');
const seq = at.map(a => a.qid); let rep = 0; for (let i = 1; i < seq.length; i++) if (seq[i] === seq[i - 1]) rep++;
check(rep === 0 && !X.dataRows_('Attempts').some(a => /kept: on screen/.test(a.note || '') && a.session_id === sid && seq.filter(q => q === a.qid).length > 1), 'session ' + seq.join(' → ') + ': no question served twice in a row, no "kept" repeat');
// the teacher may pick a question again on purpose
call('tsAssignNext', TEACHER, STU, q1.q.qid);
const s4 = call('submitTry', STU, s3.next.attempt_id, key(s3.next.q.qid), 20, true, Object.assign({ next: true, device: 'd1' }, T));
check(s4.next.q.qid === q1.q.qid, 'the teacher picks ' + q1.q.qid + ' again on purpose → it comes (allowed)');
console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
