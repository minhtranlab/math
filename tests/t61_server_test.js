// #61 server side (BRAIN §5 #86): answer type "range" ([low, high] inclusive — graph readings) and the skill map's
// `calculator` field (stats → the Calculator button stands out). Apps Script mock + made-up FX1 + FX9 (tests/fixtures/library_stat)
// + a three-map Skills (trig v1.3 + geometry v1.0 + statistics, tests/fixtures/Skills_61.gs, built by tools/build_skills.py).
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_stat'), skillsFile: path.join(__dirname, 'fixtures', 'Skills_61.gs') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const fast = { sec: 30, answer_sec: 25 };
const C = () => { g.fresh(); return g.ctx; };

console.log('1. grading a range (shared by server and browser)');
const sp = { t: 'num', k: ['24'], r: 'exact', u: 'min', y: 'range', g: [23, 25] };
const G = a => C().msbGrade_(sp, a);
check(G('23') && G('25') && G('24') && G('23.4') && G('24.75'), 'inside, both ends included: 23, 25, 24, 23.4, 24.75');
check(!G('22.9') && !G('25.1') && !G('') && !G('abc') && !G('26'), 'outside or not a number: 22.9, 25.1, empty, "abc", 26');
check(G('24 min') && G('24min') && G('x = 24') && !G('24,5') && G('49/2'), 'the usual forgiving input: unit word, "x =", 49/2 (#257: "24,5" is not read — use a point for decimals)');
check(C().msbRangeMatch_('5', [6, 4]) && !C().msbRangeMatch_('5', [4]) && !C().msbRangeMatch_('5', null), 'low/high in either order; a broken range = never right');
check(C().gradeClientJs_().includes('function msbRangeMatch_'), 'the page gets the same range function');

console.log('1b. #63: "%" and ordered lists');
const PC = C().answerSpec_(C().libQuestion_('FX-907'));
check(['40', '40%', '40 %', '40.0%'].every(a => C().msbGrade_(PC, a)) && !C().msbGrade_(PC, '40 apples') && !C().msbGrade_(PC, '0.4'), '"40%", "40 %", "40" = 40; "0.4" and "40 apples" ✗');
check(C().answerText_(C().libQuestion_('FX-907')).html === '40%', 'answer shown "40%" (no space)');
const OL = C().answerSpec_(C().libQuestion_('FX-905')), UL = C().answerSpec_(C().libQuestion_('FX-906'));
check(OL.o === 1 && C().msbGrade_(OL, '4, 9') && !C().msbGrade_(OL, '9, 4'), 'answer.ordered = true: "4, 9" ✓, "9, 4" ✗');
check(!UL.o && C().msbGrade_(UL, '4, 9') && C().msbGrade_(UL, '9, 4') && !C().msbGrade_(UL, '4'), 'a normal list: any order ✓, missing value ✗');

console.log('2. answer spec + the answer in words');
const q1 = C().libQuestion_('FX-901'), q2 = C().libQuestion_('FX-902');
const s1 = C().answerSpec_(q1), s2 = C().answerSpec_(q2);
check(s1.y === 'range' && s1.g.join() === '23,25' && s1.k[0] === '24' && s1.u === 'min', 'answer.range [23, 25] + key 24 → spec range, key 24');
check(s2.y === 'range' && s2.g.join() === '41,43' && s2.k[0] === '41 to 43', 'key [41, 43] (no answer.range) → the range itself');
check(C().answerText_(q1).html === '24 min (any answer from 23 min to 25 min)', 'answer shown: "' + C().answerText_(q1).html + '"');
check(C().answerText_(q2).html === 'any answer from 41 to 43', 'answer shown: "' + C().answerText_(q2).html + '"');
check(C().answerSpec_(C().libQuestion_('FX-903')).y === undefined, 'a normal number item stays normal');

console.log('3. what the browser gets: calculator + no key');
const c1 = C().clientQuestion_(q1), c3 = C().clientQuestion_(C().libQuestion_('FX-903')), c4 = C().clientQuestion_(C().libQuestion_('FX-904')), c0 = C().clientQuestion_(C().libQuestion_('FX-002'));
check(c3.calc === 'stats' && c4.calc === 'basic' && c1.calc === 'basic' && c0.calc === '', 'calc: SD = stats, mean = basic, cumulative frequency = basic, trig (no field) = ""');
check(c1.type === 'num' && !JSON.stringify(c1).includes('23') && !JSON.stringify(c1).includes('"24"'), 'range item = a number box; no key / range in the question');

console.log('4. Practice: 2 tries, graded on the server');
let q = call('nextQuestion', 'FX-T01', { subskill: 'STAT.GRA.CUMFREQ' });
check(q.ok && /^FX-90[12]$/.test(q.q.qid), 'a cumulative-frequency question (' + q.q.qid + ')');
const right = q.q.qid === 'FX-901' ? '24.5' : '42', wrong = q.q.qid === 'FX-901' ? '26' : '44';
let r = call('submitTry', 'FX-T01', q.attempt_id, wrong, fast, false);
check(r.ok && !r.correct, 'try 1 outside the range → ✗');
r = call('submitTry', 'FX-T01', q.attempt_id, right, fast, true);
check(r.ok && r.correct, 'try 2 inside (' + right + ') → ✓');
const sd = call('nextQuestion', 'FX-T01', { subskill: 'STAT.SPR.SD' });
check(sd.q.calc === 'stats', 'standard deviation question: calc "stats" reaches the page');

console.log('5. assignment: range graded at Submit, no key');
call('hwPublish', TEACHER, { title: 'Graphs', target: 'st:FX-T01', qids: ['FX-901', 'FX-902'], due: '2099-01-01' });
const asg = T('Assignments').slice(-1)[0].assignment_id, set = call('hwStart', 'FX-T01', asg, 'dev1');
check(!JSON.stringify(set).includes('"key"') && set.questions.every(x => x.type === 'num'), 'set: number boxes, no key');
call('hwSubmit', 'FX-T01', set.set_id, { copy: set.copy, state: { ans: { 'FX-901': '23 min', 'FX-902': '40' }, t: { 'FX-901': 30, 'FX-902': 30 }, at: { 'FX-901': 20, 'FX-902': 20 } } });
const rc = call('hwResult', 'FX-T01', set.set_id).report.cells;
check(rc.find(c => c.qid === 'FX-901').status === 'right' && rc.find(c => c.qid === 'FX-902').status !== 'right', 'Submit: 23 min (edge) ✓, 40 (outside 41–43) ✗');
const fr = call('hwFixTry', 'FX-T01', set.set_id, 'FX-902', '42.5', 20, true);
check(fr.ok && fr.correct, 'Fix with 42.5 → Fixed');

console.log('6. teacher: Practise with teacher key in words');
check(call('tsStart', TEACHER, 'FX-T03', ['STAT.GRA.CUMFREQ'], 'M', '', '').ok, 'session on a statistics sub-skill');
const tq = call('nextQuestion', 'FX-T03', { teacher: T('Teacher_Sessions').slice(-1)[0].session_id });
const ka = call('tsAnswer', TEACHER, 'FX-T03', tq.attempt_id);
check(/any answer from/.test(JSON.stringify(ka)), 'Show answer: "' + (JSON.stringify(ka).match(/[^"]*any answer from[^"]*/) || [''])[0] + '"');

console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
