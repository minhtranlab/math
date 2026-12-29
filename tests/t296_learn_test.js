// #296 Learn new in ≤ 5 s: what each button would bring is prepared per turn (lnPre, read only); a press says it in the cache BEFORE
// the lock (turn + the example's content), the save takes the SAME question and attempt id; a failed or wrong early switch is undone.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const g = makeGas(), X = g.ctx, J = JSON.stringify, STU = 'FX-T03', A = 'TRIG.RT.SIDE_NUM', B = 'TRIG.BR.READ';
const call = (fn, ...a) => { g.fresh(); X._lnEarly = null; return g.call(fn, a); };
const T = n => g.table(n), att = id => T('Attempts').find(a => a.attempt_id === id), live = m => call('tsLive', TEACHER, STU, m || 'control', []);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const st = () => call('tsPlanV', STU, true, '').ln, preT = () => call('lnPre', TEACHER, STU, sid), preS = () => call('lnPre', STU, '', sid);
const act = (a, arg) => call('tsLearn', TEACHER, STU, a, arg || '', 'present');
const tm = { sec: 10, answer_sec: 8, away_n: 0, away_sec: 0 }; let sid;
const next = o => call('nextQuestion', STU, Object.assign({ teacher: sid, device: 'dev' }, o || {}));
const early = () => { let seen = null; const o = X.scriptLock_; X.scriptLock_ = function () { if (!seen) seen = JSON.parse(J({ v: X.lnCached_(STU), q: X.lnPushed_(STU, X.lnCached_(STU), '') })); return o.apply(this, arguments); }; return () => { X.scriptLock_ = o; return seen; }; };
const n = () => T('Attempts').length;

call('tsStart', TEACHER, STU, [A, B], 'E', '', '', 'learn', '', 0, 2); sid = T('Teacher_Sessions').slice(-1)[0].session_id;
console.log("1. the teacher's turn: prepared, read only");
const n0 = n(); let p = preT(), k0 = st().ln.k;
check(p.ok && p.k === k0 && p.lv.E && p.lv.M && p.lv.H && p.nxt && p.s && n() === n0, 'an example per level, the next sub-skill\'s example and the student\'s first question; nothing written');
const p2 = preS(); check(p2.s.q.qid === p.s.qid && J(p2).indexOf(p.lv.M.aid) < 0 && !/"(key|k)":"(?!T\|)/.test(J(p2.s)), 'the phone gets the same first question, not the teacher\'s other choices, no key');
check(!call('lnPre', STU, '', 'other').ok, 'another practice: nothing');

console.log('2. a level press: the cache first, the same example saved');
let stop = early(); let d = act('level', 'M'); let e = stop();
check(e.v.pend && e.v.ln.k === 'T|0|' + p.lv.M.aid && e.q && e.q.qid === p.lv.M.qid, 'before the lock: the turn and the Medium example are in the cache');
check(d.current.qid === p.lv.M.qid && d.current.attempt_id === p.lv.M.aid && att(p.lv.M.aid).kind === 'demo', 'the Sheet has the same question and attempt id');
let v = st(); check(!v.pend && v.ln.k === 'T|0|' + p.lv.M.aid && d.session.learn.k === v.ln.k, 'after the save: the same k, no longer pending');
check(call('tsPlanV', STU, true, 'old').demo.qid === p.lv.M.qid && !call('tsPlanV', STU, true, v.ln.k).demo, 'the phone\'s poll brings the example only when it shows another one');
check(call('tsState', TEACHER, STU, true, 'old').demo.qid === p.lv.M.qid, 'Present\'s poll too');
{ const x = call('tsState', TEACHER, STU, true, 'old', 'control').demo; check(x.q.qid === p.lv.M.qid && x.aid === p.lv.M.aid && x.answer && !!x.answer.html, '#298 Control\'s poll: with the key'); }
check(!/"answer"|hint_html/.test(JSON.stringify([call('tsPlanV', STU, true, 'old'), call('tsState', TEACHER, STU, true, 'old', '')])), '#298 never on the student\'s page or Present');
d = act('another'); check(d.ok !== false && call('tsPlanV', STU, true, 'x').demo.qid === d.current.qid, 'pressed before anything was prepared for this turn: works as before, the content still goes with the turn');

console.log("3. Student's turn");
p = preT(); stop = early(); d = act('student'); e = stop();
check(e.v.pend && /^S\|0\|/.test(e.v.ln.k) && st().ln.k === e.v.ln.k && !st().pend, 'said before the lock, the same k after the save');
let q = next({ show: p.s.qid }); check(q.ok && q.q.qid === p.s.qid && q.k, 'the server opens the question the phone already shows');
p = preS(); check(p.ok && !p.end && !p.nxt && p.k.split('|')[3] === q.attempt_id, 'first of two right: this answer does not end the round');
call('submitTry', STU, q.attempt_id, key(q.q.qid), tm, true, { teacher: sid, device: 'dev' });
q = next({ from: q.attempt_id }); p = preS(); check(p.end && p.nxt.q && p.nxt.aid, 'second: a right first try ends the round → the next example is ready');
console.log('4. the answer that ends the round');
stop = early(); let r = call('submitTry', STU, q.attempt_id, key(q.q.qid), tm, true, { teacher: sid, device: 'dev', ln_end: 1 }); e = stop();
check(e.v.pend && e.v.ln.k === 'T|1|' + p.nxt.aid && e.q.qid === p.nxt.q.qid, 'Present is told before the save');
check(r.ln === 'teacher' && live().current.attempt_id === p.nxt.aid && !st().pend && st().ln.k === 'T|1|' + p.nxt.aid, 'the round\'s end saved with the same example');

console.log('5. undone when it did not happen');
act('student'); q = next(); p = preS(); k0 = st().ln.k;
r = call('submitTry', STU, q.attempt_id, '98765', tm, true, { teacher: sid, device: 'dev', ln_end: 1 });
check(!r.correct && st().ln.k === k0 && !st().pend, 'a page that claims a right answer wrongly: the turn before it is back');
act('teacher'); p = preT(); k0 = st().ln.k; const o = X.lnServe_; X.lnServe_ = () => { throw new Error('boom'); }; let err = ''; try { act('level', 'H'); } catch (x) { err = x.message; } X.lnServe_ = o;
check(/boom/.test(err) && st().ln.k === k0 && !st().pend, 'the save failed: the old turn is said again');
const c = g.cache; const kk = [...c.keys()].find(x => /msb_tsst_FX-T03/.test(x)); check(!!kk, 'state key');
call('tsPlanV', STU, true, ''); X.CacheService.getScriptCache().put('msb_tsst_FX-T03', J({ sid, st: 'open', ln: { turn: 'student', k: 'S|9|x|' }, pend: Date.now() - 61000 }), 100);
check(st().ln.k === k0, 'an early switch that never reached the Sheet is ignored after 60 s');
X.CacheService.getScriptCache().put('msb_tsst_FX-T03', J({ sid, st: 'open', ln: { turn: 'student', k: 'S|9|x|' }, pend: Date.now() }), 100);
const w = next(); check(w.wait && !w.demo, 'the phone asks before the switch is in the Sheet → "wait", not back to the example');
check(live('present').session.learn.pend === true && live('present').session.learn.k === k0, 'Present\'s Refresh then says the switch is pending, with the k of what the Sheet has');
console.log(`\nt296 learn: ${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
