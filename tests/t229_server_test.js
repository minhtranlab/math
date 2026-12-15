// #229 (Rosie's placement 15/12): a shown question is never replaced when a second page is open.
//  1. FIX 1: a placement question handed out with a save ("pre:", no tries) is NOT skipped when another page opens the
//     homework — it is handed out as it is (same attempt, same qid, "pre:" dropped). Also a set of 5 (ps:). #35 still re-picks
//     in "path" when the path changed (its sub-skill left the path); "sub:" / same path → handed out as it is.
//  2. FIX 2: a Check for an attempt that is no longer open, while the SAME qid is open again in the same work → saved there.
//     A real different question → stale (nothing saved).
//  3. Next from the page after another page opened the question: no "changed" box (#37 still for a page that really fell behind).
//  4. FIX 4 one place at a time: opening claims the work for the page (place); Check / Next from the other page say
//     "elsewhere" (the answer is still saved); placeCheck / placeClaim ("Use here"). Made-up FX items only.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n), att = id => T('Attempts').find(a => a.attempt_id === id);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const ST = 'FX-T03';
const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.SIDE_NUM', 'TRIG.AP.ELEV', 'TRIG.BR.READ', 'TRIG.BR.SCALE', 'TRIG.BR.BACK'];
call('teacherSetPath', TEACHER, ST, SUBS, true, '');
const units = { names: { '1': 'Pythagoras', '2': 'Trigonometry' }, subs: {} };
SUBS.forEach((u, i) => { units.subs[u] = [/^PYTH/.test(u) ? '1' : '2', i + 1]; });
g.fresh(); X.dataUpdate_(X.TAB.STUDENTS, X.findStudent_(ST)._row, { path_units: JSON.stringify(units) });
const su = call('plSetup', TEACHER, ST), pa = call('plAssign', TEACHER, ST, su.units[1].unit, '');
const hs = call('hwStart', ST, pa.assignment_id, 'devA'), sc = { hw: hs.set_id };
const A = { device: 'devA', place: 'devA.t1' }, B = { device: 'devB', place: 'devB.t9' };

console.log('1. FIX 1: page A answers, the next comes with the save ("pre:"); page B opens the placement → the SAME attempt');
let q1 = call('nextQuestion', ST, Object.assign({}, sc, A));
check(q1.ok && call('placeCheck', ST, A.place).mine && !call('placeCheck', ST, B.place).mine, 'A opened it → A holds the work (B does not)');
let s1 = call('submitTry', ST, q1.attempt_id, key(q1.q.qid), { sec: 20, n: 1 }, true, Object.assign({}, sc, A, { have: [] }));
const nxt = s1.next && (s1.next.attempt_id || (s1.next.q && s1.next.q.attempt_id));
const open1 = T('Attempts').find(a => a.status === 'open' && a.scope === 'hw:' + hs.set_id);
check(open1 && /^pre:/.test(open1.device), 'the next question is handed out with the save (device ' + (open1 && open1.device) + ')');
const qB = call('nextQuestion', ST, Object.assign({}, sc, B));
check(qB.ok && qB.attempt_id === open1.attempt_id && qB.q.qid === open1.qid, 'B opens the placement → the same attempt + qid (' + open1.qid + '), not a new one');
check(att(open1.attempt_id).status === 'open' && !/^pre:/.test(att(open1.attempt_id).device), '… still open, "pre:" dropped (' + att(open1.attempt_id).device + ')');
check(T('Attempts').filter(a => a.scope === 'hw:' + hs.set_id && a.status === 'skipped').length === 0, '0 skipped rows (Rosie had 7)');
check(!call('placeCheck', ST, A.place).mine && call('placeCheck', ST, B.place).mine, 'B opened it → B holds the work now: A gets the cover');

console.log('2. A (covered) Checks the shown question → saved (same attempt), told "elsewhere"; Next from A → no "changed" box');
const sA = call('submitTry', ST, open1.attempt_id, key(open1.qid), { sec: 30, n: 1 }, true, Object.assign({}, sc, A, { have: [] }));
check(sA.ok && !sA.stale && sA.correct && sA.elsewhere, 'A\'s Check: saved, right, elsewhere = true (the cover after the feedback)');
check(att(open1.attempt_id).status === 'done', 'the attempt is done (the answer counts)');
const nA = call('nextQuestion', ST, Object.assign({}, sc, A, { from: open1.attempt_id }));
check(nA.ok && !nA.changed && nA.elsewhere, 'Next from A: the next question, no "This question has changed", elsewhere = true');
const use = call('placeClaim', ST, A.place);
check(use.ok && call('placeCheck', ST, A.place).mine && !call('placeCheck', ST, B.place).mine, '"Use here" on A → A holds it, B gets the cover');

console.log('3. FIX 2: a Check for an attempt that is no longer open while the same qid is open again → saved there');
const cur = T('Attempts').find(a => a.status === 'open' && a.scope === 'hw:' + hs.set_id);
g.fresh(); X.dataUpdate_('Attempts', X.attemptRow_(ST, cur.attempt_id)._row, { status: 'skipped', finished_at: new Date().toISOString() });   // an older server (#35) skipped it…
const clone = call('nextQuestion', ST, Object.assign({}, sc, B));                                                                            // …and gave a new attempt
g.fresh(); const cl = att(clone.attempt_id);
if (clone.q.qid !== cur.qid) { X.dataUpdate_('Attempts', X.attemptRow_(ST, clone.attempt_id)._row, { qid: cur.qid }); }                       // (the same qid, as in Rosie's rows)
const sOld = call('submitTry', ST, cur.attempt_id, key(cur.qid), { sec: 25, n: 1 }, true, Object.assign({}, sc, B));
check(sOld.ok && !sOld.stale && sOld.attempt_id === clone.attempt_id, 'the Check of the skipped attempt → saved to the open one with the same qid (' + sOld.attempt_id + ')');
check(att(clone.attempt_id).status === 'done' && T('Tries').filter(t => t.attempt_id === cur.attempt_id).length === 0, 'the open one is done; nothing on the skipped row');
const nxt2 = T('Attempts').find(a => a.status === 'open' && a.scope === 'hw:' + hs.set_id);
const other = T('Attempts').find(a => a.scope === 'hw:' + hs.set_id && a.status === 'done' && a.qid !== (nxt2 && nxt2.qid));
g.fresh(); X.dataUpdate_('Attempts', X.attemptRow_(ST, other.attempt_id)._row, { status: 'done' });
const sStale = call('submitTry', ST, other.attempt_id, key(other.qid), { sec: 25, n: 2 }, true, Object.assign({}, sc, B));
check(sStale.stale && !sStale.ok, 'a Check for a real different question → stale, nothing saved');

console.log('4. a set of 5 (ps:): the question handed out with the save is not replaced by another page');
const ST2 = 'FX-T01';
const ps = call('psStart', ST2, ['TRIG.RT.LABEL', 'PYTH.THM.SIDE'], 5, 'devA');
const p1 = ps.first && ps.first.ok ? ps.first : call('nextQuestion', ST2, { pset: ps.pset_id, device: 'devA', place: 'devA.t1' });
call('submitTry', ST2, p1.attempt_id, key(p1.q.qid), { sec: 20, n: 1 }, true, { pset: ps.pset_id, device: 'devA', place: 'devA.t1' });
const po = T('Attempts').find(a => a.status === 'open' && a.scope === 'ps:' + ps.pset_id);
const pB = call('nextQuestion', ST2, { pset: ps.pset_id, device: 'devB', place: 'devB.t9' });
check(po && pB.attempt_id === po.attempt_id && T('Attempts').filter(a => a.scope === 'ps:' + ps.pset_id && a.status === 'skipped').length === 0, 'B opens the set → the same attempt, 0 skipped');

console.log('5. #35 still: "path" → re-picked only when the path changed; same path → handed out as it is');
const ST3 = 'FX-T01';
call('teacherSetPath', TEACHER, ST3, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], true, '');
const r1 = call('nextQuestion', ST3, { device: 'devA' });
call('submitTry', ST3, r1.attempt_id, key(r1.q.qid), { sec: 20, n: 1 }, true, { device: 'devA' });
const pre = T('Attempts').find(a => a.status === 'open' && a.student_code === ST3 && a.scope === 'path');
const again = call('nextQuestion', ST3, { device: 'devA' });
check(pre && again.attempt_id === pre.attempt_id, 'Home → Practice again (same path): the same question (' + (pre && pre.qid) + ')');
g.fresh(); X.dataUpdate_('Attempts', X.attemptRow_(ST3, again.attempt_id)._row, { device: 'pre:devA' });
call('teacherSetPath', TEACHER, ST3, ['PYTH.THM.SIDE'], true, '');
const moved = call('nextQuestion', ST3, { device: 'devA' });
check(moved.ok && moved.attempt_id !== again.attempt_id && att(again.attempt_id).status === 'skipped' && /^PYTH/.test(moved.q.sub_id || att(moved.attempt_id).subskill), 'the path changed (its sub-skill left the path) → re-picked on the new path (#35)');

console.log('6. teacher pages: no place (any number of pages)');
check(call('placeCheck', 'FX-T01', '').mine === true, 'a page that sends no place is never covered');

console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
