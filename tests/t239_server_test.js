// #239 (server) Practice with teacher, Next without waiting: the save carries the question the page peeked (Up next 1, fixed
// when this question was served) and the server holds THAT one — also when the teacher changed Up next after the peek (the
// teacher's pick then stays Up next 1 and comes after it, #226c); a page that already shows the peek opens it ("show") and the
// held one goes; a peek outside the practice is ignored. Perf_Log: timing rows (no answers, no names), written in batches,
// trimmed to the last 5 000; the student's last Next on Control. tsState: Control ↔ Present (closing / closed).
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_215');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const fast = n => ({ total: 8, answer: 8, n: n || 1 });
const STU = 'FX-T03', SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'];
const att = id => T('Attempts').find(a => a.attempt_id === id);
const candAll = () => SUBS.flatMap(u => call('tsCandidates', TEACHER, STU, u, '').items.map(x => x.qid));
const start = () => { call('tsStart', TEACHER, STU, SUBS, 'E', '', '', 'steady', '', 0); return T('Teacher_Sessions').filter(r => r.student_code === STU && r.status === 'open').slice(-1)[0].session_id; };
const save = (sid, q, peek) => call('submitTry', STU, q.attempt_id, key(q.q.qid), fast(1), true, { teacher: sid, device: 'dev-t239', peek: peek || undefined });
const peek = (sid, q) => call('peekNext', STU, { teacher: sid, after: q.q.qid, device: 'dev-t239' });

console.log('1. the save carries the peek → the server holds that question');
let sid = start();
const q0 = call('nextQuestion', STU, { teacher: sid, device: 'dev-t239' });
const p0 = peek(sid, q0);
check(p0.ok && p0.q && !p0.k, 'peek: the next question\'s content, no key (' + p0.q.qid + ')');
const s0 = save(sid, q0, p0.q.qid);
check(s0.finished && s0.next && s0.next.ok && s0.next.q.qid === p0.q.qid && !!s0.next.k, 'save + peek: held = the peeked question (' + s0.next.q.qid + '), with its key');
const c1 = call('nextQuestion', STU, { teacher: sid, after: q0.q.qid, from: q0.attempt_id, confirm: s0.next.attempt_id, shown: true, device: 'dev-t239' });
check(c1.ok && att(s0.next.attempt_id).status === 'open' && !/^pre:/.test(att(s0.next.attempt_id).device), 'shown + confirmed: it is the open question');

console.log('2. the teacher changes Up next AFTER the peek, the student presses Next before the save is back');
const p1 = peek(sid, { q: { qid: s0.next.q.qid } });
let lv = call('tsLive', TEACHER, STU), cands = candAll().filter(q => q !== p1.q.qid && q !== s0.next.q.qid);
const pick = cands[0];
g.shift(5); const v0 = call('tsPlanV', STU).v;
call('tsAssignNext', TEACHER, STU, pick);
check(typeof p1.pv === 'number' && call('tsPlanV', STU).v > Math.max(v0, p1.pv) && peek(sid, { q: { qid: s0.next.q.qid } }).q.qid === pick, 'the change bumps the stamp (newer than the peek\'s) → the page peeks again and gets ' + pick);
const s1 = save(sid, { attempt_id: s0.next.attempt_id, q: { qid: s0.next.q.qid } }, p1.q.qid);
check(s1.next && s1.next.q.qid === p1.q.qid, 'the save holds the peeked ' + p1.q.qid + ' (the teacher\'s ' + pick + ' was set after the peek)');
check(/peek kept/.test(att(s1.next.attempt_id).note), 'the attempt notes it: "' + att(s1.next.attempt_id).note + '"');
const c2 = call('nextQuestion', STU, { teacher: sid, after: s0.next.q.qid, from: s0.next.attempt_id, confirm: s1.next.attempt_id, shown: true, device: 'dev-t239' });
lv = call('tsLive', TEACHER, STU);
check(lv.current.attempt_id === s1.next.attempt_id && lv.upnext[0].qid === pick, 'Control: Now = the shown peek, Up next 1 = the teacher\'s pick ' + pick + ' (comes after it)');
const s2 = save(sid, { attempt_id: s1.next.attempt_id, q: { qid: s1.next.q.qid } }, '');
check(s2.next && s2.next.q.qid === pick, 'the question after it = the teacher\'s pick');

console.log('3. "show": the page shows the peek, the save brought another one → the server opens the shown one');
call('nextQuestion', STU, { teacher: sid, after: s1.next.q.qid, from: s1.next.attempt_id, confirm: s2.next.attempt_id, shown: true, device: 'dev-t239' });
const p3 = peek(sid, { q: { qid: s2.next.q.qid } });
const other = candAll().filter(q => q !== p3.q.qid && q !== s2.next.q.qid)[0];
call('tsAssignNext', TEACHER, STU, other);
const s3 = save(sid, { attempt_id: s2.next.attempt_id, q: { qid: s2.next.q.qid } }, '');            // (no peek sent: held = the teacher's new pick)
check(s3.next && s3.next.q.qid === other, 'held = ' + other);
const sh = call('nextQuestion', STU, { teacher: sid, after: s2.next.q.qid, from: s2.next.attempt_id, show: p3.q.qid, device: 'dev-t239' });
check(sh.ok && sh.q.qid === p3.q.qid && att(s3.next.attempt_id).status === 'skipped' && att(s3.next.attempt_id).result === 'pre_replaced', 'show ' + p3.q.qid + ' → opened; the held ' + other + ' was never shown → pre_replaced');
lv = call('tsLive', TEACHER, STU);
check(lv.upnext[0].qid === other, 'Up next 1 is still the teacher\'s ' + other);

console.log('4. a peek outside the practice is ignored');
const s4 = save(sid, sh, 'FX-NOT-THERE');
check(s4.next && s4.next.q.qid !== 'FX-NOT-THERE' && s4.next.q.qid === other, 'unknown peek → the normal Up next 1 (' + s4.next.q.qid + ')');

console.log('5. Perf_Log + Control\'s line');
call('perfNote', STU, { fn: 'next', ms: 7800, path: 'server', scope: 'teacher', session: sid });
lv = call('tsLive', TEACHER, STU);
const cp = call('tsLive', TEACHER, STU, 'present');
check(lv.current.next_perf && lv.current.next_perf.ms === 7800 && lv.current.next_perf.path === 'server' && !(cp.current && cp.current.next_perf), 'Control: "Next took 7.8 s (cold pick)" · Present: nothing');
for (let i = 0; i < 30; i++) call('perfNote', STU, { ms: 100 + i, path: 'held', scope: 'teacher', session: sid });
call('nextQuestion', STU, { teacher: sid, after: s4.next.q.qid, from: sh.attempt_id, confirm: s4.next.attempt_id, shown: true, device: 'dev-t239' });   // a call under the lock writes the batch
const pl = T('Perf_Log');
check(pl.length >= 25 && pl.every(r => r.date && r.fn && r.ms !== '') && pl.some(r => r.role === 'page' && /teacher · held/.test(r.path)) && pl.some(r => r.fn === 'submitTry' && r.role === 'server'), 'Perf_Log: ' + pl.length + ' rows (page Next + server calls with lock_ms)');
check(!pl.some(r => Object.values(r).some(v => String(v).includes(STU))), 'no student code / answers in Perf_Log');
g.fresh(); X.perfWrite_(Array.from({ length: 5700 }, (_, i) => ({ date: '2026-12-18 10:00:00', role: 'server', fn: 'x', ms: i, lock_ms: 0, path: 'test', session: '' })));
check(T('Perf_Log').length <= 5000 && T('Perf_Log').slice(-1)[0].ms === 5699, 'over 5 500 rows → trimmed to the last 5 000 (' + T('Perf_Log').length + ')');

console.log('6. End / Close: the state for Control ↔ Present');
check(call('tsState', TEACHER, STU).st !== 'closing', 'open: not closing');
const cl = call('tsClose', TEACHER, sid);
check(cl.closing && call('tsState', TEACHER, STU).st === 'closing', 'Close (= Present\'s End) while a question is on screen → closing');
const fin = call('submitTry', STU, s4.next.attempt_id, key(s4.next.q.qid), fast(1), true, { teacher: sid, device: 'dev-t239' });
const nx = call('nextQuestion', STU, { teacher: sid, after: s4.next.q.qid, from: s4.next.attempt_id, device: 'dev-t239' });
check(fin.finished && !fin.next && !nx.ok && call('tsState', TEACHER, STU).st === 'closed', 'the student finishes ONLY that question: nothing more handed out → closed');
console.log('\n' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
