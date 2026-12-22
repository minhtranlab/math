// #257 server: (a) #253 review 3 — progressOf_ replays ONE student's events: the same state as the whole-class replay, for every
// student × sub-skill, after a run of real answers (practice, a session, hints, wrong + right); (b) #253 review 4 — a row deleted by
// hand in Attempts (no onEdit) while the snapshot is cached: the next save still writes ITS attempt's row (found again by content)
// and appends Tries after the real last row; (c) labels: params.prefix / params.unit reach the page (clientQuestion_), never the key.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), ctx = g.ctx;
const call = (fn, ...a) => { const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); return g.call(fn, a); };
const key = qid => { g.fresh(); return String(ctx.answerSpec_(ctx.libQuestion_(qid)).k[0]); };
const fast = { sec: 12, answer_sec: 8 };
call('login', 'FX-T03', 'd', true);
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '');
const sid = g.table('Teacher_Sessions').slice(-1)[0].session_id;
for (let round = 0; round < 5; round++) {
  for (const st of ['FX-T03', 'FX-T01']) {
    const opts = st === 'FX-T01' ? { teacher: sid } : { subskill: round % 2 ? 'TRIG.RT.SIDE_NUM' : 'TRIG.RT.LABEL' };
    const q = call('nextQuestion', st, opts); if (!q.ok) continue;
    if (round === 1) call('useHint', st, q.attempt_id);
    const k = key(q.q.qid), w = /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '9.99';
    if (round % 2 === 0) call('submitTry', st, q.attempt_id, w, fast, false, st !== 'FX-T01' ? opts : null);
    call('submitTry', st, q.attempt_id, k, fast, true, st !== 'FX-T01' ? opts : null);
  }
}
// (a) one student's replay = the whole class's replay
g.fresh(); ctx.progressReset_();
const all = ctx.progressEvents_(), keys = Object.keys(all), cfg = ctx.p189Cfg_();
let diff = [], n = 0;
keys.forEach(k => {
  const i = k.indexOf('|'), c = k.slice(0, i), u = k.slice(i + 1);
  const whole = JSON.stringify(ctx.p189Run_(all[k], undefined, cfg, q => ctx.questionRow_(q), ctx.lowLevels_()[u]));
  ctx.progressReset_(); const one = JSON.stringify(ctx.progressOf_(c, u)); ctx.progressReset_(); ctx.progressEvents_(); n++;
  if (whole !== one) diff.push(k);
});
check(n >= 4 && !diff.length, `progressOf_ (one student's events) = the whole-class replay for all ${n} student × sub-skill pairs` + (diff.length ? ': ' + diff.join(', ') : ''));
ctx.progressReset_(); ctx.progressEvents_('FX-T01');
check(Object.keys(ctx._progEvOne['FX-T01'] || {}).every(k => k.indexOf('FX-T01|') === 0), 'the one-student build holds only that student');
// (b) a row deleted by hand while the snapshot is cached
const q1 = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
const sh = Object.values(g.sheets).find(s => s.name === 'Attempts'), hd = sh.rows[0], ai = hd.indexOf('attempt_id'), stI = hd.indexOf('status');
call('homeData', 'FX-T03');                                              // a snapshot of Attempts now sits in the cache
const delAt = sh.rows.findIndex((r, i) => i > 0 && r[ai] && r[ai] !== q1.attempt_id);
const goneId = sh.rows[delAt][ai]; sh.rows.splice(delAt, 1);              // hand delete: every later row moves up, no onEdit
const before = sh.rows.map(r => r.join('\u0001'));
const triesSh = Object.values(g.sheets).find(s => s.name === 'Tries'), nTries = triesSh.getLastRow();
const r1 = call('submitTry', 'FX-T03', q1.attempt_id, key(q1.q.qid), fast, true, null);
const row = sh.rows.find(r => r[ai] === q1.attempt_id), changed = sh.rows.map((r, i) => r.join('\u0001') !== before[i] ? r[ai] : null).filter(Boolean);
check(r1.ok && row && row[stI] === 'done', 'after a hand delete (snapshot cached): the save marks ITS attempt done');
check(changed.length === 1 && changed[0] === q1.attempt_id && !sh.rows.some(r => r[ai] === goneId), 'no other student\'s row was written (rows changed: ' + changed.join(', ') + ')');
check(triesSh.getLastRow() === nTries + 1, 'the try is appended after the real last row of Tries');
// (b2) the guard itself: a write under the lock with row numbers from a cached snapshot that is off by one row
g.fresh();
const snap = ctx.readTableSheet_('Attempts'); snap._snap = true;
const tgt = snap.rows[snap.rows.length - 1], tgtId = tgt.attempt_id, staleRow = tgt._row;
sh.rows.splice(1, 1);                                                    // another hand delete above it: its real row is now staleRow − 1
ctx._tables.Attempts = snap; ctx._inLock = true; ctx._snapChecked = {};
ctx.dataUpdate_('Attempts', staleRow, { note: 'guard-257' });
const noteI = hd.indexOf('note'), hit = sh.rows.findIndex(r => r[noteI] === 'guard-257');
check(hit >= 0 && sh.rows[hit][ai] === tgtId && sh.rows.filter(r => r[noteI] === 'guard-257').length === 1, 'snapGuard_: the update lands on its own attempt (found again by content), not on the row below');
const tsnap = ctx.readTableSheet_('Tries'); tsnap._snap = true; const tsh = Object.values(g.sheets).find(s => s.name === 'Tries'); tsh.rows.splice(1, 1);
ctx._tables.Tries = tsnap; ctx._snapChecked = {}; const tl = tsh.getLastRow();
ctx.dataAppend_('Tries', [{ attempt_id: 'FX-GUARD', try_no: 1, answer: '1' }]);
check(tsh.getLastRow() === tl + 1 && tsh.rows[tl][tsh.rows[0].indexOf('attempt_id')] === 'FX-GUARD', 'snapGuard_: an append goes right after the real last row (no gap, nothing overwritten)');
ctx._inLock = false;
// (c) labels on the page, never the key
const qq = Object.assign({}, ctx.libQuestion_(q1.q.qid), { type: 'num', answer: { type: 'num', round: 'exact' }, params: { prefix: 'f(x) =', unit: 'euros' } });
const cq = ctx.clientQuestion_(qq);
check(cq.prefix === 'f(x) =' && cq.unit === 'euros' && !('key' in cq) && !('params' in cq), 'clientQuestion_: prefix + unit for the box, no key / params');
const mcq = ctx.clientQuestion_(Object.assign({}, qq, { type: 'mcq' }));
check(mcq.prefix === '' , 'an MCQ never gets a box label');
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
