// #37 (from SML #117, Math App Engine lessons #18): a teacher Refresh never writes; writes change only their own cells;
// every lock = writes → SpreadsheetApp.flush() → release; a stale student Check / Next is answered "This question has
// changed" (nothing saved, the page moves to the current question). Reproduces the race: teacher Refresh (Present +
// Control) + Assign next WHILE the student is answering. Apps Script mock + made-up FX1.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const fast = { sec: 12, answer_sec: 8 };
const writes = ev => ev.filter(e => e.t === 'write' || e.t === 'clear');
const HEADS = n => { const k = Object.keys(g.sheets).find(x => g.sheets[x].name === n); return g.sheets[k].rows[0].filter(h => h !== '').length; };
function lockOrder(ev) {          // every lock … release: the writes, then ONE flush right before the release
  let inLock = false, ok = true, n = 0;
  ev.forEach((e, i) => {
    if (e.t === 'lock') inLock = true;
    else if (e.t === 'release') { n++; if (!inLock || !ev[i - 1] || ev[i - 1].t !== 'flush') ok = false; inLock = false; }
    else if ((e.t === 'write' || e.t === 'clear') && !inLock) ok = false;
  });
  return ok && n > 0 ? n : 0;
}

console.log('setup: Practise with teacher, the student on question 1');
const H = call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.SIDE_NUM', 'TRIG.RT.LABEL'], 'E', 'TRIG.RT.SIDE_NUM', 'FX-002');   // #47: the API still takes a first question (the page no longer asks)
const sid = H.students.find(s => s.code === 'FX-T01').open.session_id;
let q1 = call('nextQuestion', 'FX-T01', { teacher: sid });
check(q1.ok && q1.q.qid === 'FX-002', 'student on FX-002 (open)');

console.log('teacher Refresh is READ ONLY (Present, Control, Show answer, candidates, home)');
let ev = g.record();
const pres = call('tsLive', TEACHER, 'FX-T01', 'present');
const ctl = call('tsLive', TEACHER, 'FX-T01', 'control');
call('tsAnswer', TEACHER, 'FX-T01', q1.attempt_id);
call('tsCandidates', TEACHER, 'FX-T01', 'TRIG.RT.LABEL', 'H');
call('tsHome', TEACHER, true);
g.stopRecord();
check(pres.current.attempt_id === q1.attempt_id && ctl.current.attempt_id === q1.attempt_id, 'Present + Control show the open question');
check(writes(ev).length === 0, 'tsLive (present + control) + tsAnswer + tsCandidates + tsHome: 0 Sheet writes (' + writes(ev).length + ')');
check(!ev.some(e => e.t === 'lock'), 'no lock taken by a Refresh');

console.log('THE RACE: Refresh + Assign next while the student answers');
const sessRow0 = Object.assign({}, T('Teacher_Sessions').find(r => r.session_id === sid));
ev = g.record();
const stale = call('tsLive', TEACHER, 'FX-T01', 'control');                       // the teacher's copy (read before)
call('liveTyping', 'FX-T01', q1.attempt_id, '5');                                   // the student types
const an = call('tsAssignNext', TEACHER, 'FX-T01', 'FX-006');                       // teacher: Assign next …
let r = call('submitTry', 'FX-T01', q1.attempt_id, '5.00', fast, true);             // … the student's Check lands
const after = call('tsLive', TEACHER, 'FX-T01', 'present');                         // teacher Refresh after it
call('tsLive', TEACHER, 'FX-T01', 'control');
g.stopRecord();
check(an.session.next_qid === 'FX-006' && stale.session.next_qid === '', 'Assign next stored (the old Refresh copy had none)');
check(r.ok && r.correct && !r.stale, 'the student\'s Check on the SAME question is saved (Assign next only sets the NEXT question)');
check(T('Tries').filter(t => t.attempt_id === q1.attempt_id).length === 1 && T('Attempts').find(a => a.attempt_id === q1.attempt_id).status === 'done', 'Tries row + Attempts done — the answer is not lost');
check(T('Teacher_Sessions').find(x => x.session_id === sid).next_qid === 'FX-006', 'the Refresh after it did not put the session back (next_qid still FX-006)');
check(after.current.status === 'done' && after.current.tries.length === 1, 'Present Refresh shows the saved answer');
const w = writes(ev);
check(w.filter(e => e.sheet === 'Teacher_Sessions').every(e => e.nc <= 2) && w.some(e => e.sheet === 'Teacher_Sessions'), 'Assign next writes only next_qid + next_set_at (≤ 2 cells), never the whole row');
check(w.filter(e => e.sheet === 'Attempts' && e.nr === 1).every(e => e.nc < HEADS('Attempts')), 'the Attempts update writes only its own cells (no whole-row write)');
check(lockOrder(ev) === 2, 'each write call: lock → writes → SpreadsheetApp.flush() → release (' + lockOrder(ev) + ' locks)');
const sessRow1 = T('Teacher_Sessions').find(r => r.session_id === sid);
check(sessRow1.status === 'open' && Object.keys(sessRow0).filter(h => !/^next_|^plan$|^note$/.test(h)).every(h => String(sessRow1[h]) === String(sessRow0[h])), 'other cells of the session row untouched');

console.log('Next → the assigned question; a second tab is behind');
let q2 = call('nextQuestion', 'FX-T01', { teacher: sid, from: q1.attempt_id });
check(q2.q.qid === 'FX-006' && !q2.changed && T('Teacher_Sessions').find(x => x.session_id === sid).next_qid === '', 'Next → FX-006 (Assign next used once), no box');
const tab2 = q2.attempt_id;                                                         // tab 2 is also on FX-006
r = call('submitTry', 'FX-T01', q2.attempt_id, 'C', fast, true);                    // tab 1 answers …
const q3 = call('nextQuestion', 'FX-T01', { teacher: sid, from: q2.attempt_id });   // … and goes on
const nTries = T('Tries').length;
r = call('submitTry', 'FX-T01', tab2, 'A', fast, false);                            // tab 2 (behind) presses Check
check(r.ok === false && r.stale === true && r.msg === 'This question has changed.', 'stale Check → "This question has changed." (stale: true)');
check(T('Tries').length === nTries && T('Attempts').find(a => a.attempt_id === tab2).n_tries == 1, 'nothing saved for the old question');
const back = call('nextQuestion', 'FX-T01', { teacher: sid, from: tab2 });
check(back.attempt_id === q3.attempt_id && !back.changed, 'stale Next → the CURRENT question (' + back.q.qid + '); #229 no second box: it is the question right after (nothing skipped; the stale Check already showed one)');
check(call('nextQuestion', 'FX-T01', { teacher: sid }).changed === undefined, 'a reload (no from) → no box');

console.log('cell-level write + cache after the lock');
const k = Object.keys(g.sheets).find(x => g.sheets[x].name === 'Attempts'), sh = g.sheets[k], hd = sh.rows[0];
const ri = sh.rows.findIndex(x => x[hd.indexOf('attempt_id')] === q3.attempt_id), col = hd.indexOf('device');
sh.rows[ri][col] = 'other-writer';                                                  // a cell changed by someone else meanwhile
g.fresh(); g.ctx.dataUpdate_('Attempts', ri + 1, { hint_used: 'Yes' });
check(sh.rows[ri][col] === 'other-writer' && T('Attempts').find(a => a.attempt_id === q3.attempt_id).hint_used === 'Yes', 'dataUpdate_ changes only the named cell (another writer\'s cell kept)');
g.fresh(); const tok0 = g.cache.get('msbv_Attempts');
ev = g.record(); call('submitTry', 'FX-T01', q3.attempt_id, '0', fast, false); g.stopRecord();
check(g.cache.get('msbv_Attempts') !== tok0 && lockOrder(ev) === 1, 'after the lock: flush, then a new cache token for the written tab');

console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
