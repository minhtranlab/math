// #42 speed round 2: Attempts / Tries / Review / Skill_Status read from the versioned snapshot; the WRITER stores its own patched
// copy as the new snapshot after flush (lock release). Proven here: across many real calls with the cache KEPT (like the live
// app), the snapshot every reader gets is exactly the Sheet; opening a question and Refresh read nothing from the Sheet.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), ctx = g.ctx, orig = ctx.readTableSheet_; let tabs = [];
ctx.readTableSheet_ = function (n) { tabs.push(n); return orig.apply(this, arguments); };
const call = (fn, ...a) => { const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); tabs = []; return g.call(fn, a); };
const key = qid => { g.fresh(); return String(ctx.answerSpec_(ctx.libQuestion_(qid)).k[0]); };
const norm = v => { if (v === null || v === undefined) return ''; const ms = ctx.toMs_(v); return (v instanceof Date || (typeof v === 'string' && /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(v))) && ms ? 'D' + Math.floor(ms / 1000) : String(v).replace(/^'/, ''); };
function same(tab) {                                                   // the snapshot a reader gets now === the Sheet
  const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v);
  ctx._readMode = 'cached'; const snap = ctx.tabFromCache_(tab); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v);
  const real = orig.call(ctx, tab);
  if (!snap) return 'no snapshot';
  if (snap.rows.length !== real.rows.length) return 'rows ' + snap.rows.length + ' vs ' + real.rows.length;
  for (let i = 0; i < real.rows.length; i++) for (const h of real.headers) if (h && norm(snap.rows[i][h]) !== norm(real.rows[i][h])) return tab + ' row ' + real.rows[i]._row + ' ' + h + ': ' + snap.rows[i][h] + ' vs ' + real.rows[i][h];
  return '';
}
const TABS = ['Attempts', 'Tries', 'Review', 'Skill_Status'];
let noSnap = 0, checks = 0;
const all = () => { const r = TABS.map(t => same(t)); checks += r.length; noSnap += r.slice(0, 2).filter(x => x === 'no snapshot').length; return r.filter(x => x && x !== 'no snapshot'); };
const fast = { sec: 12, answer_sec: 8 };

call('login', 'FX-T03', 'd', true); call('homeData', 'FX-T03');
let bad = [], n = 0, sheetReadsOpen = 0, sheetReadsLive = 0;
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '');
const sid = g.table('Teacher_Sessions').slice(-1)[0].session_id;
for (let round = 0; round < 6; round++) {
  for (const st of ['FX-T03', 'FX-T01']) {
    const opts = st === 'FX-T01' ? { teacher: sid } : { subskill: round % 2 ? 'TRIG.RT.SIDE_NUM' : 'TRIG.RT.LABEL' };
    let q = call('nextQuestion', st, opts); n++; bad = bad.concat(all());
    if (!q.ok) continue;
    call('nextQuestion', st, opts); sheetReadsOpen += tabs.filter(t => TABS.indexOf(t) >= 0).length;
    call('tsLive', TEACHER, st, 'control'); sheetReadsLive += tabs.filter(t => TABS.indexOf(t) >= 0).length;
    if (round % 3 === 1) { call('useHint', st, q.attempt_id); bad = bad.concat(all()); }
    const k = key(q.q.qid), w = /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '9.99';
    call('submitTry', st, q.attempt_id, w, fast, false, st === 'FX-T03' ? opts : null); n++; bad = bad.concat(all());
    if (st === 'FX-T01' && round === 2) { call('tsSkip', TEACHER, st, q.attempt_id); bad = bad.concat(all()); continue; }
    call('submitTry', st, q.attempt_id, k, fast, true, st === 'FX-T03' ? opts : null); n++; bad = bad.concat(all());
  }
}
call('reviewList', 'FX-T03'); call('practiceSummary', 'FX-T03', {}); call('teacherHome', TEACHER, true);
check(bad.length === 0, `snapshot === Sheet after every one of ${n} writing calls (Attempts, Tries, Review, Skill_Status)` + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
check(noSnap === 0, 'Attempts + Tries: the writer left a snapshot every time (missing: ' + noSnap + ')');
check(sheetReadsOpen === 0, 'opening a question again: 0 Sheet reads of the answer tabs (' + sheetReadsOpen + ')');
check(sheetReadsLive === 0, 'teacher Refresh (Control): 0 Sheet reads of the answer tabs (' + sheetReadsLive + ')');
// a hand edit in the Sheet → onEdit → the next reader gets the Sheet
const sh = Object.values(g.sheets).find(s => s.name === 'Attempts'), hd = sh.rows[0]; sh.rows[1][hd.indexOf('device')] = 'hand-edit';
ctx.onEdit({ range: { getSheet: () => ({ getName: () => 'Attempts' }) } });
call('tsLive', TEACHER, 'FX-T03', 'control');
check(tabs.indexOf('Attempts') >= 0 && same('Attempts') === '', 'a hand edit (onEdit) → the next call reads the Sheet again, then the snapshot = Sheet');
// ?flush=1
call('tsLive', TEACHER, 'FX-T03', 'control'); const r0 = tabs.length; g.fresh(); ctx.flushTabCache_(); call('tsLive', TEACHER, 'FX-T03', 'control');
check(r0 === 0 && tabs.indexOf('Attempts') >= 0, '?flush=1 → snapshots dropped → read from the Sheet once');
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
