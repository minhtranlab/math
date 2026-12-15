// #35 speed (engine sync with SML): fewer Sheet reads per call (one getDataRange per tab; Students / Paths / Level_Overrides /
// Teacher_Sessions from the versioned snapshot, all REF snapshots in ONE cache round trip), and Practice gets its next question
// in the same call as the save (Next needs no server call); a handed-out question that was never started is replaced on the
// next open from Home (skipped), never in Practise with teacher. Apps Script mock + made-up FX1.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const ctx = g.ctx, orig = ctx.readTableSheet_; let tabs = [];
ctx.readTableSheet_ = function (n) { tabs.push(n); return orig.apply(this, arguments); };
const call = (fn, ...a) => { const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); tabs = []; return g.call(fn, a); };   // a new execution, cache kept (like the live app)
const T = n => g.table(n);
const fast = { sec: 12, answer_sec: 8 };

console.log('fewer Sheet reads');
call('login', 'FX-T03', 'd1', true); call('homeData', 'FX-T03');
let q = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL', device: 'd1' });
check(tabs.every(t => t === 'Attempts' || t === 'Tries'), 'nextQuestion reads at most Attempts + Tries from the Sheet (' + tabs.join() + ')');
call('submitTry', 'FX-T03', q.attempt_id, 'A', fast, false);
check(tabs.every(t => t === 'Attempts' || t === 'Tries'), 'a wrong try reads at most Attempts + Tries (' + tabs.join() + ')');
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '');
call('tsLive', TEACHER, 'FX-T03', 'present'); call('tsLive', TEACHER, 'FX-T03', 'present');
check(tabs.every(t => t === 'Attempts' || t === 'Tries'), 'tsLive (Refresh) reads at most Attempts + Tries (' + tabs.join() + '; Teacher_Sessions from its snapshot)');
const sh = Object.values(g.sheets).find(s => s.name === 'Students'); let dr = 0; const o = sh.getDataRange; sh.getDataRange = function () { dr++; return o.apply(this, arguments); };
let gl = 0; const ol = sh.getLastRow; sh.getLastRow = function () { gl++; return ol.apply(this, arguments); };
g.fresh(); ctx.readTableSheet_('Students');
check(dr === 1 && gl <= 1, 'a tab = ONE getDataRange().getValues() (was getLastRow + getLastColumn + getValues)');
sh.getDataRange = o; sh.getLastRow = ol;
// a hand edit (onEdit) → the next call sees it
const k = Object.keys(g.sheets).find(x => g.sheets[x].name === 'Students'), hd = g.sheets[k].rows[0], ri = g.sheets[k].rows.findIndex(r => r[0] === 'FX-T02');
let e = ''; try { const l1 = call('login', 'FX-T02', 'd', true); if (!l1.ok) e = 'LOGIN: ' + (l1.msg || ''); } catch (x) { e = x.message; }
g.sheets[k].rows[ri][hd.indexOf('active')] = 'Yes'; g.ctx.onEdit({ range: { getSheet: () => ({ getName: () => 'Students' }) } });
let ok2 = false; try { ok2 = !!call('login', 'FX-T02', 'd', true).ok; } catch (x) {}
check(/^LOGIN/.test(e) && ok2, 'Students from the snapshot: a hand edit in the Sheet (FX-T02 unlocked) is seen at once (onEdit → new token)');
g.sheets[k].rows[ri][hd.indexOf('active')] = 'No'; g.ctx.onEdit({ range: { getSheet: () => ({ getName: () => 'Students' }) } });

console.log('Practice: the next question comes with the save');
let r = call('submitTry', 'FX-T03', q.attempt_id, 'B', fast, true, { subskill: 'TRIG.RT.LABEL', device: 'd1' });
check(r.finished && r.next && r.next.ok && r.next.from === q.attempt_id && r.next.q.qid !== q.q.qid, 'finished → out.next = the next question (' + (r.next && r.next.q.qid) + '), from = this attempt');
const pre = T('Attempts').find(a => a.attempt_id === r.next.attempt_id);
check(pre.status === 'open' && /^pre:/.test(pre.device) && pre.scope === 'sub:TRIG.RT.LABEL', 'it is an open attempt in the same scope (device "pre:…")');
check(call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL', from: q.attempt_id }).attempt_id === r.next.attempt_id, 'Next without the prefetch (from = the old question) → the same handed-out question');
const back = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
check(back.attempt_id === r.next.attempt_id && T('Attempts').find(a => a.attempt_id === r.next.attempt_id).status === 'open' && !/^pre:/.test(T('Attempts').find(a => a.attempt_id === r.next.attempt_id).device), '#229 opened again from Home (or another page), never started → the SAME question (it may already be on a screen), "pre:" dropped');
r = call('submitTry', 'FX-T03', back.attempt_id, 'X', fast, false, { subskill: 'TRIG.RT.LABEL', device: 'd1' });
check(!r.next, 'not finished → no next question');
call('submitTry', 'FX-T03', back.attempt_id, 'Y', fast, false, { subskill: 'TRIG.RT.LABEL', device: 'd1' });
const started = T('Attempts').filter(a => /^pre:/.test(a.device) && a.status === 'open').pop();
call('submitTry', 'FX-T03', started.attempt_id, 'A', fast, false, null);
check(call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' }).attempt_id === started.attempt_id, 'a handed-out question with a try is kept (reload → the same question)');
check(T('Attempts').filter(a => a.status === 'done' || a.status === 'open').every(a => a.status !== 'skipped'), 'skipped attempts count nowhere (done / open only)');
const sum = call('practiceSummary', 'FX-T03', {});
check(sum.n === T('Attempts').filter(a => a.student_code === 'FX-T03' && a.status === 'done').length, 'practice summary: only finished questions (' + sum.n + ')');

console.log('Practise with teacher: #221 the next comes with the save too (held; Assign next still wins — t221)');
const H = call('tsHome', TEACHER, true), sid = H.students.find(s => s.code === 'FX-T01').open.session_id;
q = call('nextQuestion', 'FX-T01', { teacher: sid });
r = call('submitTry', 'FX-T01', q.attempt_id, String({ 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' }[q.q.qid] || 'B'), fast, true, { teacher: sid, device: 'd' });
check(r.next && r.next.ok && r.next.from === q.attempt_id, 'teacher session (#221): the next question comes with the save');

console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
