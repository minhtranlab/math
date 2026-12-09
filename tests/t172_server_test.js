// #172 Practice with teacher after Su's lesson: the student's card never names the skill; Close = the student finishes the
// question on screen, then it ends (End now = at once, not counted); Assign next: any level, word problems, tree counts;
// word problems (derived at sync) as a session filter. Apps Script mock + made-up FX1 only.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '999'; };
const ST = 'FX-T03', SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'];

console.log('1. the student\'s question card in Practice with teacher never names the skill');
call('tsStart', TEACHER, ST, SUBS, 'E', '', '', 'steady', '');
let sid = T('Teacher_Sessions').slice(-1)[0].session_id;
let q = call('nextQuestion', ST, { teacher: sid });
check(q.ok && q.subskill === '' && q.hide_skill && q.khan.length === 0 && !q.n_ex && !q.sub_id && !q.q.rad_name, 'session payload: no sub-skill name, no Khan, no Example, no sub-skill id');
const pv = call('nextQuestion', ST, { teacher: sid, after: q.q.qid, dry: true });
check(!pv.ok || (pv.subskill === '' && pv.hide_skill), 'the peek of the next session question hides it too');
const own = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.LABEL' });
check(own.ok && own.subskill && !own.hide_skill, 'self-practice unchanged: the sub-skill name is still there (' + own.subskill + ')');

console.log('2. Close = finish this question');
let L = call('tsLive', TEACHER, ST, 'control');
check(L.session && !L.session.closing && L.upnext.length > 0, 'before Close: open, Up next planned');
let h = call('tsClose', TEACHER, sid);
let ts = T('Teacher_Sessions').find(r => r.session_id === sid);
check(h.closing === true && ts.status === 'closing' && !ts.plan && !ts.next_qid, 'Close with a question on screen → "closing", the rest of Up next dropped');
L = call('tsLive', TEACHER, ST, 'control');
check(L.session && L.session.closing && L.upnext.length === 0 && L.current && L.current.status === 'open', 'Control: still the session (closing), the question on screen, no Up next');
check(!call('homeData', ST).teacher_open, 'student Home: no open practice card any more');
const again = call('nextQuestion', ST, { teacher: sid });
check(again.ok && again.attempt_id === q.attempt_id, 'the student keeps the question on screen (same attempt)');
let r = call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), 20, false);
check(!r.finished && T('Teacher_Sessions').find(x => x.session_id === sid).status === 'closing', 'a wrong try does not end it (tries left): still closing');
r = call('submitTry', ST, q.attempt_id, key(q.q.qid), 20, true);
ts = T('Teacher_Sessions').find(x => x.session_id === sid);
check(r.finished && r.ts_ended && ts.status === 'closed' && ts.closed_at, 'the answer is in → the practice ends by itself (closed)');
check(T('Attempts').find(a => a.attempt_id === q.attempt_id).status === 'done', 'that last question counts (done, on the report)');
const nx = call('nextQuestion', ST, { teacher: sid });
check(!nx.ok && /closed/.test(nx.msg), 'Next → "Your teacher has closed this practice." (no more questions)');
const pr = call('tsLive', TEACHER, ST, 'present');
check(pr.ended && pr.summary && pr.summary.n === 1, 'the report is ready at once (Control opens it without Refresh): 1 question');

console.log('3. End now, and Close with nothing on screen');
call('tsStart', TEACHER, ST, SUBS, 'E', '', '', 'steady', '');
sid = T('Teacher_Sessions').slice(-1)[0].session_id;
h = call('tsClose', TEACHER, sid);
check(h.closing === false && T('Teacher_Sessions').find(x => x.session_id === sid).status === 'closed', 'no question handed out yet → Close ends at once');
call('tsStart', TEACHER, ST, SUBS, 'E', '', '', 'steady', '');
sid = T('Teacher_Sessions').slice(-1)[0].session_id;
q = call('nextQuestion', ST, { teacher: sid });
call('tsClose', TEACHER, sid);
h = call('tsClose', TEACHER, sid, true);
const a2 = T('Attempts').find(a => a.attempt_id === q.attempt_id);
check(T('Teacher_Sessions').find(x => x.session_id === sid).status === 'closed' && a2.status === 'skipped' && a2.result === 'ended', 'End now (student offline) → closed at once, the question on screen not counted (skipped · ended)');
r = call('submitTry', ST, q.attempt_id, key(q.q.qid), 20, true);
check(r.stale || r.finished, 'a late answer after End now changes nothing');

console.log('4. Assign next: any level, word problems, counts in the tree');
call('tsStart', TEACHER, ST, SUBS, 'E', '', '', 'steady', '');
const any = call('tsCandidates', TEACHER, ST, 'TRIG.RT.LABEL', '', false);
check(any.items.length >= 3 && new Set(any.items.map(x => x.difficulty)).size >= 2, 'level "" = any level (' + any.items.map(x => x.qid + ':' + x.difficulty).join(' ') + ')');
const wd = call('tsCandidates', TEACHER, ST, 'TRIG.RT.LABEL', '', true);
check(wd.word === true && wd.items.every(x => x.word), 'word problems only → only items marked as word problems (' + wd.items.length + ')');
const tree = call('tsHome', TEACHER).tree, lab = tree.flatMap(t => t.skills).flatMap(k => k.subs).find(u => u.id === 'TRIG.RT.LABEL');
check(lab && Array.isArray(lab.n) && lab.n.length === 3 && lab.n[0] + lab.n[1] + lab.n[2] === lab.n_live && typeof lab.n_w === 'number', 'tree: per sub-skill E · M · H counts (' + lab.n.join(' · ') + ') + word count (' + lab.n_w + ')');

console.log('5. word problems: derived at sync, a session filter');
check(X.isWordProblem_('<p>Arit, Luke and Marie share the cost of a taxi journey. The cost is $26.40. They share the cost in proportion to the distance that each of them travels in the taxi tonight.</p>'), 'a taxi-cost story (≥ 25 words, money) → word problem');
check(!X.isWordProblem_('<p>Let \\(f\\) be an increasing function defined for \\(x > 0\\). The table gives values of \\(f(x)\\) at selected values of \\(x\\). Which of the following could be the value of the function at the point?</p>'), 'a pure function stem (no real-world context) → not a word problem');
check(!X.isWordProblem_('<p>Find the length of the side marked x in the triangle. Give your answer correct to 3 significant figures.</p>'), 'a short geometry stem → not a word problem');
const svgOnly = '<svg><text>ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder ladder</text></svg><p>Find x.</p>';
check(!X.isWordProblem_(svgOnly), 'words inside a figure do not count');
const fw = X.poolFilter_('word'), fe = X.poolFilter_('0580:Extended|word');
check(fw && fw.key === 'word' && fw.label === 'Word problems' && fe.key === '0580:Extended|word' && /word problems/.test(fe.label), 'filter keys: "word" and "0580:Extended|word"');
check(X.poolMatch_({ word: 'Yes' }, fw) && !X.poolMatch_({ word: '' }, fw) && !X.poolMatch_({ word: 'Yes', in_notes: '24' }, fw), 'poolMatch_: word items only (notes questions still left out)');
check(X.poolMatch_({ word: 'Yes', exam: '0580', tier: 'Core' }, fe) && !X.poolMatch_({ word: '', exam: '0580', tier: 'Core' }, fe), '0580 + word: both must match');
call('tsStart', TEACHER, ST, SUBS, 'E', '', '', 'steady', 'word');
check(T('Teacher_Sessions').slice(-1)[0].filter === 'word', 'Start with "Word problems only" → the session filter "word"');
check(X.examPresets_().every(p => p.id !== 'word'), 'the Path presets list stays 0580 only');

console.log(`\nt172: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
