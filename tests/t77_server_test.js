// #77 server side (made-up FX1, Apps Script mock): a save is never lost and never doubled — Google's storage errors are
// retried inside the call (writes, reads, flush), a try the page sends again after a lost reply is recognised (try number)
// and saved once, first-try rule unchanged; fewer cache calls per save (tokens + snapshots in one putAll at the release),
// the snapshot after a save still equals the Sheet.
const { makeGas } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const wrong = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '98765'; };
const ST = 'FX-T01';
const t = (n, extra) => Object.assign({ sec: 30, answer_sec: 25, n }, extra || {});
const triesOf = aid => T('Tries').filter(r => String(r.attempt_id) === String(aid));
const att = aid => T('Attempts').find(r => String(r.attempt_id) === String(aid));

console.log('1. the reply was lost → the page sends the same try again → saved once');
const ps = call('psStart', ST, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 20, 'dev77');
let q = ps.first;
const a1 = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id, device: 'dev77' });
const a1b = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id, device: 'dev77' });
check(a1.ok && a1.correct && a1.finished && a1b.ok && a1b.dup && a1b.correct && a1b.finished && !a1b.stale, 'same try again → "dup" with the saved result (right, finished), no "question has changed"');
check(triesOf(q.attempt_id).length === 1 && att(q.attempt_id).result === 'right_1', 'one Tries row; result right_1 (first try counted once)');

console.log('2. wrong → resend (lost reply) → right 2nd try: tries 1 and 2, in order, right_2');
q = a1.next;
const w = wrong(q.q.qid);
const b1 = call('submitTry', ST, q.attempt_id, w, t(1), false, { pset: ps.pset_id });
const b1b = call('submitTry', ST, q.attempt_id, w, t(1), false, { pset: ps.pset_id });
check(b1.ok && !b1.correct && !b1.finished && b1b.dup && !b1b.correct && !b1b.finished && b1b.tries_left === 1, '1st try wrong, resent → dup (1 try left), still open');
const b2 = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(2), true, { pset: ps.pset_id });
const tr = triesOf(q.attempt_id);
check(b2.ok && b2.correct && tr.length === 2 && String(tr[0].answer) === w && String(tr[1].try_no) === '2' && att(q.attempt_id).result === 'right_2', '2nd try right → 2 rows in order, result right_2 (first-try rule unchanged)');
const b2b = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(2), true, { pset: ps.pset_id });
check(b2b.dup && b2b.correct && triesOf(q.attempt_id).length === 2, 'the 2nd try resent → dup, still 2 rows');
const b3 = call('submitTry', ST, q.attempt_id, '12345', t(2), false, { pset: ps.pset_id });
check(b3.stale && triesOf(q.attempt_id).length === 2, 'a DIFFERENT answer as try 2 (page behind) → "question has changed", nothing saved');
const old = call('submitTry', ST, q.attempt_id, key(q.q.qid), { sec: 5 }, true, null);
check(old.stale, 'an old page (no try number) on a done question → stale as before');

console.log('3. Google storage errors: retried inside the call (write, read, flush), nothing lost or doubled');
q = b2.next || call('nextQuestion', ST, { pset: ps.pset_id, device: 'dev77' });
globalThis.__slept = [];
g.failNext({ op: 'write', sheet: 'Tries', n: 2 });
const c1 = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id });
check(c1.ok && c1.correct && triesOf(q.attempt_id).length === 1 && g.slept().join(',') === '400,1200', 'Tries write failed twice (DEADLINE_EXCEEDED) → waited 0.4 s + 1.2 s, saved once');
q = c1.next;
globalThis.__slept = [];
g.failNext({ op: 'write', sheet: 'Attempts', n: 1 });
const c2 = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id });
check(c2.ok && att(q.attempt_id).status === 'done' && triesOf(q.attempt_id).length === 1 && g.slept().length === 1, 'Attempts update failed once → retried, question done, one try');
q = c2.next;
g.cache.clear();
g.failNext({ op: 'read', sheet: 'Attempts', n: 1 });
const c3 = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id });
check(c3.ok && c3.correct && triesOf(q.attempt_id).length === 1, 'cold cache + Attempts read failed once → retried, saved');
q = c3.next;
g.failNext({ op: 'flush', n: 9 });
const c4 = (() => { try { return call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id }); } catch (e) { return { err: e.message }; } })();
check(c4.ok && triesOf(q.attempt_id).length === 1, 'the flush keeps failing → the call still answers (Apps Script writes at the end of the call)');
g.failNext(null);
q = c4.next;
g.failNext({ op: 'write', sheet: 'Tries', n: 9 });
const c5 = err('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id });
g.failNext(null);
check(/DEADLINE_EXCEEDED/.test(c5) && triesOf(q.attempt_id).length === 0 && att(q.attempt_id).status === 'open', 'still failing after 3 retries → an error the page retries later (nothing half-saved: question still open)');
const c6 = call('submitTry', ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id });
check(c6.ok && c6.correct && !c6.dup && triesOf(q.attempt_id).length === 1 && att(q.attempt_id).result === 'right_1', 'the page\'s retry then saves it: one try, right_1');
g.failNext({ op: 'write', sheet: 'Tries', n: 1, msg: 'x' });
const nf = err('submitTry', ST, 'NOPE-1', '1', t(1), true, null);
g.failNext(null);
check(/SESSION/.test(nf), 'an app error (unknown question) is not retried');

console.log('4. fewer cache calls per save; the snapshot after a save = the Sheet');
q = c6.next;
const kx = qid => String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]);   // no fresh(): the cache stays warm like on Google
const d0 = g.call('submitTry', [ST, q.attempt_id, key(q.q.qid), t(1), true, { pset: ps.pset_id }]);   // warms every snapshot
q = d0.next; const k1 = kx(q.q.qid); g.ctx._tables = {}; g.ctx._pre = null; g.ctx._preRef = null;
const pc0b = g.cstats.calls || 0;
const d1 = g.call('submitTry', [ST, q.attempt_id, k1, t(1), true, { pset: ps.pset_id }]);
const pcs = (g.cstats.calls || 0) - pc0b; if (!d1.ok) console.log(JSON.stringify(d1).slice(0, 300));
check(d1.ok && pcs <= 2, 'cache writes in one save: ' + pcs + ' round trip(s) (was one per written tab + one per write + the probe)');
const snap = (() => { g.ctx._tables = {}; g.ctx._pre = null; g.ctx._preRef = null; const s = g.ctx.tabFromCache_('Tries'); return s ? s.rows.length : -1; })();
check(snap === T('Tries').length, 'Tries snapshot after the save = the Sheet (' + snap + ' rows)');
const snapA = (() => { g.ctx._tables = {}; g.ctx._pre = null; g.ctx._preRef = null; const s = g.ctx.tabFromCache_('Attempts'); return s ? s.rows.filter(r => r.status === 'done').length : -1; })();
check(snapA === T('Attempts').filter(r => r.status === 'done').length, 'Attempts snapshot after the save = the Sheet (' + snapA + ' done)');
const nKeys = () => [...g.cache.keys()].filter(k => /^msb[ct]_/.test(k)).length;
g.ctx.TAB_CHUNK = 400;   // small chunks → several per tab (like the real 1 MB Attempts)
let qq = d1.next; { const r = g.call('submitTry', [ST, qq.attempt_id, kx(qq.q.qid), t(1), true, { pset: ps.pset_id }]); qq = r.next; g.ctx._tables = {}; g.ctx._pre = null; g.ctx._preRef = null; }
const kBefore = nKeys();
for (let i = 0; i < 3 && qq && qq.attempt_id; i++) { const r = g.call('submitTry', [ST, qq.attempt_id, kx(qq.q.qid), t(1), true, { pset: ps.pset_id }]); qq = r.next; g.ctx._tables = {}; g.ctx._pre = null; g.ctx._preRef = null; }
g.ctx.TAB_CHUNK = 90000;
check(kBefore > 5 && nKeys() < kBefore * 1.5 && ![...g.cache.keys()].some(k => /^msbt_/.test(k)), 'snapshot chunks are overwritten, not piled up: ' + kBefore + ' → ' + nKeys() + ' cache keys after 3 more saves (was a new set per save, kept 6 h)');
const q2 = qq || call('nextQuestion', ST, { pset: ps.pset_id, device: 'dev77' });
const pr = call('submitTry', ST, q2.attempt_id, key(q2.q.qid), t(1), true, { pset: ps.pset_id, device: 'speed77' });
check(pr._t && pr._t.sub && Object.keys(pr._t.sub).some(k => /^w_append Tries/.test(k)) && 'rel_prev' in pr._t, 'speed probe (device "speed…"): server steps + sub-timers per tab + the last release');

console.log(`\nt77_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
