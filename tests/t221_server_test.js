// #221 Practice with teacher: the next question comes with the saved answer ("held" until the student opens it — for the
// teacher it is still Up next 1, changeable); the teacher's change / Close / End now / session length still rule; paths
// store single sub-skills (a whole-skill row is expanded once, same sub-skills). Made-up FX1 + FX215 only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_215');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const fast = n => ({ total: 8, answer: 8, n: n || 1 });
const STU = 'FX-T03', SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'];
const att = id => T('Attempts').find(a => a.attempt_id === id);
const start = (nMax) => { call('tsStart', TEACHER, STU, SUBS, 'E', '', '', 'steady', '', nMax || 0); return T('Teacher_Sessions').filter(r => r.student_code === STU && r.status === 'open').slice(-1)[0].session_id; };
const answer = (sid, q, right, n) => call('submitTry', STU, q.attempt_id, right ? key(q.q.qid) : '999999', fast(n), right ? true : false, { teacher: sid, device: 'dev-t221' });

console.log('1. the next question comes with the save; for the teacher it is still Up next 1');
let sid = start();
const q0 = call('nextQuestion', STU, { teacher: sid, device: 'dev-t221' });
check(q0.ok && !!q0.attempt_id, 'first question ' + q0.q.qid);
const wrong = answer(sid, q0, false, 1);
check(wrong.ok && !wrong.finished && !wrong.next, 'a wrong try (not finished): nothing handed out');
const s0 = answer(sid, q0, true, 2);
check(s0.ok && s0.correct && s0.finished && s0.next && s0.next.ok && s0.next.from === q0.attempt_id && !!s0.next.k, 'right: the next question came with the save, with its key (' + (s0.next && s0.next.q.qid) + ')');
const h1 = att(s0.next.attempt_id);
check(h1 && h1.status === 'open' && /^pre:/.test(h1.device) && h1.kind === 'teacher', 'it is an open attempt marked "pre:" (held)');
let lv = call('tsLive', TEACHER, STU);
check(lv.current && lv.current.attempt_id === q0.attempt_id && lv.upnext[0].qid === s0.next.q.qid, 'Control: Now = the answered question, Up next 1 = the held one');

console.log('2. the student opens it (Next) → the same question, the plan moves up');
const c1 = call('nextQuestion', STU, { teacher: sid, after: q0.q.qid, from: q0.attempt_id, device: 'dev-t221' });
check(c1.ok && c1.attempt_id === s0.next.attempt_id && !c1.teacher_changed && !c1.changed, 'confirm: the same attempt, no box');
check(!/^pre:/.test(att(c1.attempt_id).device), 'no longer held (device without "pre:")');
lv = call('tsLive', TEACHER, STU);
check(lv.current.attempt_id === c1.attempt_id && lv.upnext[0].qid !== c1.q.qid, 'Control: Now = it; Up next moved up');

console.log('3. the teacher changes Up next 1 while the student reads the feedback → the student gets the teacher\'s choice');
const s1 = answer(sid, c1, true, 1);
check(s1.next && s1.next.ok, 'held ' + s1.next.q.qid);
g.fresh(); const usedQ = T('Attempts').filter(a => a.student_code === STU).map(a => a.qid);
const pickX = X.livePool_().filter(r => SUBS.includes(r.subskill) && !usedQ.includes(r.qid) && r.qid !== s1.next.q.qid && !r.group_id).map(r => r.qid)[0];
call('tsAssignNext', TEACHER, STU, pickX);
const c2 = call('nextQuestion', STU, { teacher: sid, after: c1.q.qid, from: c1.attempt_id, device: 'dev-t221' });
check(c2.ok && c2.q.qid === pickX && c2.teacher_changed === true && c2.attempt_id !== s1.next.attempt_id, 'the teacher\'s question ' + pickX + ' with teacher_changed (the line for the student)');
const r1 = att(s1.next.attempt_id);
check(r1.status === 'skipped' && r1.result === 'pre_replaced' && r1.counted === 'No', 'the held one: skipped, "pre_replaced", counts nothing');

console.log('4. answered before its "open" call came → opened by the save');
const s2 = answer(sid, c2, true, 1);
const s3 = answer(sid, s2.next, true, 1);
check(s3.ok && s3.correct && !/^pre:/.test(att(s2.next.attempt_id).device) && att(s2.next.attempt_id).status === 'done', 'the held question answered straight away: saved, done, not held');
check(s3.next && s3.next.ok, '… and the next one came with it');
const nAtt = T('Attempts').length;
const late = call('nextQuestion', STU, { teacher: sid, after: c2.q.qid, from: c2.attempt_id, confirm: s2.next.attempt_id, device: 'dev-t221' });
check(late.ok && late.confirmed && late.attempt_id === s2.next.attempt_id && T('Attempts').length === nAtt && /^pre:/.test(att(s3.next.attempt_id).device), 'its "open" call arriving late: nothing happens (no new question, the next one stays held)');

console.log('5. Close while a question is held → it is dropped, the practice ends now (nothing on screen)');
const h5 = s3.next.attempt_id;
call('tsClose', TEACHER, sid, false);
check(att(h5).status === 'skipped' && att(h5).result === 'pre_unused', 'held → skipped "pre_unused"');
check(T('Teacher_Sessions').find(r => r.session_id === sid).status === 'closed', 'the practice is closed (no question was on screen)');
const c5 = call('nextQuestion', STU, { teacher: sid, after: s2.next.q.qid, from: s2.next.attempt_id, device: 'dev-t221' });
check(!c5.ok && /closed/.test(c5.msg), 'the student\'s Next: "' + c5.msg + '"');

console.log('6. #172 Close = finish this question: no next handed out, the practice ends after it');
sid = start();
const q6 = call('nextQuestion', STU, { teacher: sid, device: 'dev-t221' });
call('tsClose', TEACHER, sid, false);
check(T('Teacher_Sessions').find(r => r.session_id === sid).status === 'closing', 'closing (a question on screen)');
const s6 = answer(sid, q6, true, 1);
check(s6.ok && s6.ts_ended && !s6.next, 'its answer ends the practice; no next handed out');

console.log('7. #215 length 5: answers 1–4 bring the next; the 5th brings none (the report opens)');
sid = start(5);
let q = call('nextQuestion', STU, { teacher: sid, device: 'dev-t221' }), s, okAll = true;
for (let k = 1; k <= 5; k++) {
  s = answer(sid, q, true, 1);
  if (k < 5) { okAll = okAll && s.next && s.next.ok && s.next.pos === k + 1 && s.next.n === 5; q = call('nextQuestion', STU, { teacher: sid, after: q.q.qid, from: q.attempt_id, device: 'dev-t221' }); okAll = okAll && q.attempt_id === s.next.attempt_id; }
}
check(okAll, 'after k/5 (k = 1…4): the next came with the save as (k+1)/5 and opened as the same attempt');
check(s.ts_done && !s.next, 'after 5/5: practice finished, nothing handed out');
check(!T('Attempts').some(a => a.session_id === sid && a.status === 'open'), 'no open (held) attempt left in that practice');

console.log('8. End now with a held question; a new practice replaces an old one with a held question');
sid = start();
q = call('nextQuestion', STU, { teacher: sid, device: 'dev-t221' }); s = answer(sid, q, true, 1);
call('tsClose', TEACHER, sid, true);
check(att(s.next.attempt_id).status === 'skipped', 'End now: the held one skipped');
sid = start();
q = call('nextQuestion', STU, { teacher: sid, device: 'dev-t221' }); s = answer(sid, q, true, 1);
const old = sid; sid = start();
check(att(s.next.attempt_id).status === 'skipped' && att(s.next.attempt_id).result === 'pre_unused', 'Start again: the old practice\'s held one skipped');
call('tsClose', TEACHER, sid, true);

console.log('9. own Practice unchanged (#35)');
const p0 = call('nextQuestion', STU, { subskill: 'TRIG.RT.LABEL', device: 'dev-t221' });
const ps = call('submitTry', STU, p0.attempt_id, key(p0.q.qid), fast(1), true, { subskill: 'TRIG.RT.LABEL', device: 'dev-t221' });
check(ps.next && ps.next.ok && att(ps.next.attempt_id).kind !== 'teacher', 'Practice still gets its next with the save');

console.log('9b. a read made before the lock is not trusted under the lock (another call wrote while this one waited)');
sid = start();
g.fresh(); X.cachedReads_(); X.dataRows_('Students');                       // before the lock: tokens + heads of every reference tab
const tsBefore = X.dataRows_('Teacher_Sessions').find(r => r.session_id === sid);
// another execution writes the session (Assign next) and publishes its new snapshot
const sh = g.sheets[Object.keys(g.sheets).find(k => g.sheets[k].name === 'Teacher_Sessions')], hh = sh.rows[0], ri = sh.rows.findIndex(r => r[hh.indexOf('session_id')] === sid);
sh.rows[ri][hh.indexOf('next_qid')] = 'FX-007';
for (const k of [...g.cache.keys()]) if (/Teacher_Sessions/.test(k)) g.cache.delete(k);
g.cache.set('msbv_Teacher_Sessions', 'NEWTOKEN');
const lk = X.scriptLock_(1000);
const tsAfter = X.dataRows_('Teacher_Sessions').find(r => r.session_id === sid);
lk.releaseLock();
check(String(tsBefore.next_qid || '') === '' && tsAfter.next_qid === 'FX-007', 'under the lock the session is read again (next_qid ' + JSON.stringify(tsBefore.next_qid || '') + ' → ' + tsAfter.next_qid + ')');
call('tsClose', TEACHER, sid, true);

console.log('10. paths: single sub-skills only');
const all = X.SKILLMAP_.rows.filter(x => x.skill === 'TRIG.RT').map(x => x.subskill);
const before = T('Paths').length;
const sp = call('teacherSetPath', TEACHER, 'FX-T01', all);
check(sp.path.length === all.length && T('Paths').slice(before).every(x => x.target_type === 'subskill'), 'ticking a whole skill stores ' + (T('Paths').length - before) + ' sub-skill rows, no skill row');
g.fresh(); const pathsRows = g.sheets[Object.keys(g.sheets).find(k => g.sheets[k].name === 'Paths')].rows;
pathsRows.push(['FX-T02', 'skill', 'TRIG.AP', 'Yes', '', 'test', '']);   // an old whole-skill row
g.fresh(); const was = X.pathSubskills_('FX-T02');
g.fresh(); const m1 = X.pathsExpand_();
g.fresh(); const now = X.pathSubskills_('FX-T02');
check(/1 whole-skill row/.test(m1) && JSON.stringify(now) === JSON.stringify(was) && was.length > 0, 'the update expands it: same ' + now.length + ' sub-skills (' + m1 + ')');
check(!T('Paths').some(x => x.target_type === 'skill' && x.active !== 'No'), 'no active whole-skill row left');
g.fresh(); check(/^paths: 0 /.test(X.pathsExpand_()), 'run again: nothing to do');
void old;

console.log(`\nt221_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
