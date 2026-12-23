// #263 save speed (Bao_cao/257: the pick of the next question ran inside the save's lock).
// (a) every Sheet write of a save happens while the lock is held; the next question's pick runs with NO lock and NO write; its
//     one Attempts row is written under a second, short lock (lock → write → release order checked on the mock's events);
// (b) another tab opens a question in the same scope between the pick and the short lock → no second open question: the save
//     hands back the one that is open (§5 one place answers);
// (c) a pick that would write (NOWRITE) → the old locked path, same result;
// (d) the attempt row is written ONCE per finished save (done + points), with the same values as before;
// (e) triesOf_ (index) = a scan of the tab; (f) Practice with teacher: the held next question still comes with the save, never
//     the question just answered (#254); (g) Perf_Log has held_ms.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), ctx = g.ctx;
const call = (fn, ...a) => { const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); return g.call(fn, a); };
const key = qid => { g.fresh(); return String(ctx.answerSpec_(ctx.libQuestion_(qid)).k[0]); };
const fast = { sec: 12, answer_sec: 8 }, SUB = 'TRIG.RT.LABEL';
const opens = (code, scope) => g.table('Attempts').filter(r => r.student_code === code && r.status === 'open' && r.scope === scope);
call('login', 'FX-T03', 'd', true);

// (a) lock / write order of one save with its next question
let q = call('nextQuestion', 'FX-T03', { subskill: SUB });
const ev = g.record(); let r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true, { subskill: SUB, device: 'test' });
const locks = ev.filter(e => e.t === 'lock').length, firstRel = ev.findIndex(e => e.t === 'release');
const writesOutside = []; let held = false; ev.forEach(e => { if (e.t === 'lock') held = true; else if (e.t === 'release') held = false; else if (e.t === 'write' && !held) writesOutside.push(e.sheet); });
const after = ev.slice(firstRel + 1).filter(e => e.t === 'write').map(e => e.sheet);
check(r.ok && r.correct && r.next && r.next.ok && r.next.attempt_id, 'a save with its next question: ok, the next question came with it');
check(locks === 2 && !writesOutside.length, 'two locks (the save, then a short one for the next row); every Sheet write under a lock (outside: ' + (writesOutside.join(',') || 'none') + ')');
check(after.length >= 1 && after.every(s => s === 'Attempts'), 'under the 2nd lock: only the next question\'s Attempts row (' + after.join(',') + ')');
check(opens('FX-T03', 'sub:' + SUB).length === 1 && opens('FX-T03', 'sub:' + SUB)[0].attempt_id === r.next.attempt_id, 'exactly one open question in the scope = the one handed out');
check(typeof r._held_ms === 'number' && typeof r._save_ms === 'number' && r._save_ms <= r._ms, 'the reply carries _save_ms / _held_ms (speed checks)');

// (b) another tab opens a question in the same scope between the pick and the short lock
call('nextQuestion', 'FX-T03', { subskill: SUB }); q = { attempt_id: r.next.attempt_id, q: { qid: g.table('Attempts').find(x => x.attempt_id === r.next.attempt_id).qid } };
call('nextQuestion', 'FX-T03', { subskill: SUB, from: q.attempt_id });     // opens it (held → real)
const realLock = ctx.scriptLock_; let other = null;
ctx.scriptLock_ = function (ms, tryOnly, keepSame) {
  const l = realLock.apply(this, arguments);
  if (keepSame && !other) { const keepNW = ctx._noWrite; ctx._noWrite = false; other = ctx.nextQuestion_('FX-T03', { subskill: SUB, device: 'other-tab' }); ctx._noWrite = keepNW; }   // the other tab's call got in first
  return l;
};
r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true, { subskill: SUB, device: 'test' });
ctx.scriptLock_ = realLock;
const o2 = opens('FX-T03', 'sub:' + SUB);
check(other && other.ok && o2.length === 1, 'another tab opened a question meanwhile: still ONE open question in the scope (' + o2.length + ')');
check(r.next && r.next.ok && r.next.attempt_id === o2[0].attempt_id, 'the save hands back that open question (nothing new written)');

// (c) the pick would write → the locked path, same kind of answer
const realNQ = ctx.nextQuestion_; let thrown = 0;
ctx.nextQuestion_ = function (c, o) { if (o && o.plan && !thrown) { thrown++; ctx.dataUpdate_('Attempts', 2, { note: 'x' }); } return realNQ.apply(this, arguments); };
q = { attempt_id: r.next.attempt_id, q: { qid: o2[0].qid } };
call('nextQuestion', 'FX-T03', { subskill: SUB, from: q.attempt_id });
r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true, { subskill: SUB, device: 'test' });
ctx.nextQuestion_ = realNQ;
check(thrown === 1 && r.next && r.next.ok && opens('FX-T03', 'sub:' + SUB).length === 1 && g.table('Attempts')[0].note !== 'x', 'a pick that tries to write is stopped (nothing written) and the locked path gives the next question');

// (d) one write of the attempt row per finished save, same values
q = { attempt_id: r.next.attempt_id, q: { qid: g.table('Attempts').find(x => x.attempt_id === r.next.attempt_id).qid } };
call('nextQuestion', 'FX-T03', { subskill: SUB, from: q.attempt_id });
r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true, { subskill: SUB, device: 'test' });
const row = g.table('Attempts').find(x => x.attempt_id === q.attempt_id);
check((r._t.sub['w_update Attempts'] || {}).n === 1, 'the finished attempt is written once (w_update Attempts × ' + (r._t.sub['w_update Attempts'] || {}).n + ')');
check(row.status === 'done' && row.result === 'right_1' && String(row.step_credit) === String(r.step_credit) && row.counted === (r.step_credit > 0 ? 'Yes' : 'No') && row.n_tries == 1,
  'the row: done, right_1, step_credit = the reply (' + row.step_credit + '), counted ' + row.counted);
const ss = g.table('Skill_Status').find(x => x.student_code === 'FX-T03' && x.subskill === SUB);
check(ss && Number(ss.position) === r.progress.position, 'Skill_Status = the new score in the reply (' + (ss && ss.position) + ')');
// a wrong first try, then right: two saves, the second finishes with one write
q = { attempt_id: r.next.attempt_id, q: { qid: g.table('Attempts').find(x => x.attempt_id === r.next.attempt_id).qid } };
call('nextQuestion', 'FX-T03', { subskill: SUB, from: q.attempt_id });
const k = key(q.q.qid), w = /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '9.99';
call('submitTry', 'FX-T03', q.attempt_id, w, fast, false, { subskill: SUB, device: 'test' });
r = call('submitTry', 'FX-T03', q.attempt_id, k, fast, true, { subskill: SUB, device: 'test' });
const row2 = g.table('Attempts').find(x => x.attempt_id === q.attempt_id);
check(row2.result === 'right_2' && row2.n_tries == 2 && String(row2.step_credit) === String(r.step_credit), 'wrong then right: right_2, 2 tries, its points written');

// (e) the tries index = a scan
g.fresh(); const all = ctx.dataRows_('Tries'), ids = [...new Set(all.map(t => String(t.attempt_id)))];
check(ids.length > 3 && ids.every(id => JSON.stringify(ctx.triesOf_(id).map(t => t._row)) === JSON.stringify(all.filter(t => String(t.attempt_id) === id).sort((a, b) => a.try_no - b.try_no).map(t => t._row))), 'triesOf_ (index) = a scan of Tries for all ' + ids.length + ' attempts');
ctx.dataAppend_('Tries', [{ attempt_id: ids[0], try_no: 9, answer: 'z' }]);
check(ctx.triesOf_(ids[0]).slice(-1)[0].try_no == 9, 'a new try row shows at once (index rebuilt)');

// (f) Practice with teacher: the held next question comes with the save; never the question just answered
call('tsStart', TEACHER, 'FX-T01', [SUB, 'TRIG.RT.SIDE_NUM'], 'E', '', '');
const sid = g.table('Teacher_Sessions').slice(-1)[0].session_id;
let t1 = call('nextQuestion', 'FX-T01', { teacher: sid }), rep = 0, n = 0;
for (let i = 0; i < 5; i++) {
  const st = call('submitTry', 'FX-T01', t1.attempt_id, key(t1.q.qid), fast, true, { teacher: sid, device: 'test' });
  if (!st.next || !st.next.ok) break; n++;
  if (st.next.q && st.next.q.qid === t1.q.qid) rep++;
  t1 = call('nextQuestion', 'FX-T01', { teacher: sid, confirm: st.next.attempt_id, from: t1.attempt_id });
  t1 = { attempt_id: st.next.attempt_id, q: { qid: st.next.q ? st.next.q.qid : g.table('Attempts').find(x => x.attempt_id === st.next.attempt_id).qid } };
}
check(n >= 4 && !rep, `Practice with teacher: ${n} saves each with the held next question, ${rep} repeats of the question just answered`);
check(opens('FX-T01', 'teacher:' + sid).length === 1, 'one open (held) question in the session');

// (h) Settings save_split = off: the pick inside the save's lock again (one lock), same reply
g.fresh(); ctx.dataAppend_('Settings', [{ key: 'save_split', value: 'off' }]); ctx.flushTabCache_();
q = call('nextQuestion', 'FX-T03', { subskill: SUB }); q = q.q ? q : call('nextQuestion', 'FX-T03', { subskill: SUB });
const ev2 = g.record(); r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true, { subskill: SUB, device: 'test' });
check(r.ok && r.next && r.next.ok && ev2.filter(e => e.t === 'lock').length === 1 && opens('FX-T03', 'sub:' + SUB).length === 1, 'save_split = off: one lock, the next question picked inside it, one open question');
// (g) Perf_Log held_ms
g.fresh(); ctx.perfWrite_(JSON.parse(g.cache.get('msb_perf_buf') || '[]'));
const pl = g.table('Perf_Log').filter(x => x.fn === 'submitTry');
check(pl.length && pl.every(x => x.held_ms !== '' && x.held_ms !== undefined), 'Perf_Log submitTry rows carry held_ms (' + pl.length + ')');
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
