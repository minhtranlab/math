// #42 Practise with teacher (from SML #112–#119, Minh's picks BRAIN §5 #69): Up next (3, Change / Swap, what Control shows is
// what comes), Next only after a right answer / the teacher's Show answer / Skip, only the FIRST try counts (try badge stays),
// "Skip — key problem" (counted nowhere, own line in the summary, in Asked), Present after Close = the summary.
// Apps Script mock + made-up FX1.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); const sp = g.ctx.answerSpec_(g.ctx.libQuestion_(qid)); return String(sp.k[0]); };
const wrong = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? ['A', 'B', 'C', 'D'].filter(x => x !== k) : ['1.11', '2.22', '3.33']; };
const fast = { sec: 15, answer_sec: 10 };
const ST = 'FX-T03', SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'];

console.log('Up next');
call('tsStart', TEACHER, ST, SUBS, 'E', 'TRIG.RT.LABEL', '');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
let L = call('tsLive', TEACHER, ST, 'control');
check(L.upnext && L.upnext.length === 5 && new Set(L.upnext.slice(0, 3).map(x => x.qid)).size === 3 && L.upnext.every(x => x.sub_name && x.stem), '#47 Control: Up next = 5 (sub-skill + level + stem; SIDE_NUM has 1 live item, so it repeats later) (' + L.upnext.map(x => x.qid + ' ' + x.level).join(', ') + ')');
check(!call('tsLive', TEACHER, ST, 'present').upnext, 'Present: no Up next');
const ev = g.record(); call('tsLive', TEACHER, ST, 'control'); g.stopRecord();
check(!ev.some(e => e.t === 'write'), 'Refresh with Up next still writes nothing');
let q = call('nextQuestion', ST, { teacher: sid });
check(q.q.qid === L.upnext[0].qid, 'the student gets slot 1 (' + q.q.qid + ')');
L = call('tsLive', TEACHER, ST, 'control');
const plan0 = L.upnext.map(x => x.qid);
check(L.upnext.every(x => x.qid !== q.q.qid), 'Up next moved on (the open question is not in it)');
L = call('tsPlanEdit', TEACHER, ST, 1, { sub: 'TRIG.RT.LABEL', level: 'H' });
check(L.upnext[1].sub === 'TRIG.RT.LABEL' && L.upnext[1].locked && L.upnext[1].qid === 'FX-006', 'Change slot 2 → LABEL H (FX-006, locked by the teacher)');
const s3 = L.upnext[2] && L.upnext[2].qid;
let e2 = ''; try { call('tsPlanEdit', TEACHER, ST, 1, { swap: true }); } catch (x) { e2 = x.message; }
check(/No other question/.test(e2), 'Swap with nothing else at that level → "No other question for this sub-skill and level."');
L = call('tsLive', TEACHER, ST, 'control');
const want = L.upnext.map(x => x.qid);

console.log('Next only after right / Show answer / Skip; first try only');
const w = wrong(q.q.qid);
let r = call('submitTry', ST, q.attempt_id, w[0], fast, false);
check(!r.finished && r.tries_left > 1, 'wrong → still open');
r = call('submitTry', ST, q.attempt_id, w[1], fast, false);
check(!r.finished, '2nd wrong → still open (no try limit in a session)');
r = call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);
check(r.finished && r.result === 'right_later' && r.step_credit <= 0, 'right on try 3 → right_later, no credit (only the first try counts)');
q = call('nextQuestion', ST, { teacher: sid, after: q.q.qid });
check(q.q.qid === want[0], 'Next → slot 1 of Up next (' + q.q.qid + ')');
r = call('tsReveal', TEACHER, ST, q.attempt_id);
check(r.ok && r.answer && T('Attempts').find(a => a.attempt_id === q.attempt_id).answer_shown === 'Yes', 'Show answer on Present → the key + the question marked "shown"');
r = call('submitTry', ST, q.attempt_id, wrong(q.q.qid)[0], fast, false);
check(r.finished && r.shown && r.result === 'wrong_2' && r.answer, 'after Show answer: the next Check closes it (wrong, answer shown) → Next');
q = call('nextQuestion', ST, { teacher: sid, after: q.q.qid });
check(q.q.qid === want[1] && q.q.qid === 'FX-006', 'Next → the teacher\'s chosen slot (FX-006)');
call('tsReveal', TEACHER, ST, q.attempt_id);
r = call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);
check(r.finished && r.correct && r.result === 'right_later', 'Show answer before any try → right, but no credit (right_later)');

console.log('Skip — key problem');
q = call('nextQuestion', ST, { teacher: sid, after: q.q.qid });
const skQ = q.q.qid;
L = call('tsSkip', TEACHER, ST, q.attempt_id);
const sa = T('Attempts').find(a => a.attempt_id === q.attempt_id);
check(sa.status === 'skipped' && sa.result === 'key_skip' && L.current.status === 'key_skip', 'Skip → attempt skipped (key_skip); Control shows it');
const ask = T('Asks').slice(-1)[0];
check(ask.kind === 'key_skip' && ask.status === 'open' && ask.qid === skQ && /Key problem/.test(ask.note), 'an open Ask "Key problem — skipped in Practise with teacher"');
const inbox = call('asksInbox', TEACHER, true);
check(inbox.asks.some(a => a.qid === skQ && /Key problem/.test(a.where)), 'teacher\'s Asked list: "Key problem · Practise with teacher"');
r = call('submitTry', ST, q.attempt_id, 'A', fast, false);
check(r.ok && r.skipped && r.finished, 'the student\'s next Check → "Your teacher skipped this question." + Next');
const n0 = T('Tries').filter(t => t.attempt_id === q.attempt_id).length;
check(n0 === 0, 'no try saved for the skipped question');
q = call('nextQuestion', ST, { teacher: sid, after: skQ });
check(q.ok && q.attempt_id !== sa.attempt_id, 'Next → a new question');
let e3 = ''; try { call('tsSkip', TEACHER, ST, sa.attempt_id); } catch (x) { e3 = x.message; }
check(/already finished/.test(e3), 'Skip twice → refused');

console.log('summary + Present after Close');
const sum = call('practiceSummary', ST, { session: sid });
check(sum.n === 3 && sum.first_try === 0 && sum.skipped.length === 1 && sum.skipped[0] === '', 'student summary: 3 counted, first try 0/3, "Skipped (key problem)" = 1 (no code for the student)');
check(sum.report.cells.filter(c => c.try_n === 3).length === 1, 'try badge 3 stays on the right-on-try-3 cell');
check(call('tsLive', TEACHER, ST, 'present').ended === undefined, 'Present before Close: the question');
const cl = call('tsClose', TEACHER, sid);
check(cl.closing === true && call('tsLive', TEACHER, ST, 'control').session.closing === true, '#172 Close with a question open → "closing" (student finishes this question)');
call('tsClose', TEACHER, sid, true);   // #172 End now
const pe = call('tsLive', TEACHER, ST, 'present');
check(pe.ended && pe.summary && pe.summary.n === 3 && pe.summary.skipped[0] === skQ && !pe.current, 'Present after Close → the summary (skipped code for the teacher), no question');
check(!JSON.stringify(pe).includes('"answer"'), 'Present summary: no key fields');
const pc = call('tsLive', TEACHER, ST, 'control');
check(!pc.ended && !pc.session, 'Control after Close: the last question, no session');

console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
