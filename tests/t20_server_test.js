// #20 server (Apps Script mock + made-up FX1): the result report on the ONE result (assignment result + practice summary):
// Results by sub-skill (skill bars + missed Q), What to practise first (tips naming a sub-skill + Khan links), Types of
// mistakes incl. "Could be a lucky guess" (Settings lucky_guess_sec), time to answer + S / R per cell, try badge 2 / 3;
// My history lists practice days; Status grid / Overview carry the try count; nothing secret goes to the student.
const { createGas } = require('./gas');
const { initialTabs, LIB, LIB_ID, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = createGas(require('./paths').APP, initialTabs(), { libDir: LIB, libId: LIB_ID });
g.ctx.console = { log() {}, warn() {}, error: console.error, info() {} };
if (!/done/.test(g.admin('doUpdate').status)) throw new Error('update failed');
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const SECRET = /try1_answer|final_answer|mistake_note|"key"|"answer"|encKey|left_/;

console.log('settings');
check(Number(g.ctx.getSettings_().lucky_guess_sec) === 5 && T('Settings').some(r => r.key === 'lucky_guess_sec' && /lucky guess/.test(r.meaning || r.note || JSON.stringify(r))), 'Settings: lucky_guess_sec 5 (row with its meaning)');

console.log('assignment result report');
// FX-007 (LABEL, mcq A) right in 3 s → lucky + R · FX-001 (LABEL, mcq B) wrong in 5 s → rushed and wrong · FX-005 (LABEL, mcq A) wrong, slow
// FX-006 (LABEL, mcq C) right but slow · FX-002 (SIDE_NUM, num 5.00) blank · FX-003 (ANGLE, num 36.9) right in time
const qids = ['FX-007', 'FX-001', 'FX-005', 'FX-006', 'FX-002', 'FX-003'];
const aid = call('hwPublish', TEACHER, { title: 'Report HW', target: 'st:FX-T01', qids }).assignment_id;
let set = call('hwStart', 'FX-T01', aid, 'dev1'); const sid = set.set_id, order = set.questions.map(q => q.qid), no = q => order.indexOf(q) + 1;
const ans = { 'FX-007': 'A', 'FX-001': 'C', 'FX-005': 'B', 'FX-006': 'C', 'FX-003': '36.9' };
const at = { 'FX-007': 3, 'FX-001': 5, 'FX-005': 400, 'FX-006': 400, 'FX-002': 30, 'FX-003': 90 };
call('hwSubmit', 'FX-T01', sid, { copy: set.copy, state: { ans, t: at, at } });
call('homeData', 'FX-T01');
let r = call('hwResult', 'FX-T01', sid), rep = r.report;
check(r.kind === 'assignment' && rep && rep.skills.length === 1 && rep.skills[0].skill === 'TRIG.RT' && /SOHCAHTOA|Right-angled/.test(rep.skills[0].name) && rep.skills[0].right === 3 && rep.skills[0].n === 6,
      'Results by sub-skill: skill row "' + (rep && rep.skills[0].name) + '" 3/6 (first try) for the bar');
const lab = rep.skills[0].subs.find(u => u.subskill === 'TRIG.RT.LABEL');
check(lab && lab.n === 4 && lab.right === 2 && lab.missed.sort().join() === [no('FX-001'), no('FX-005')].sort().join() && rep.skills[0].subs.length === 3, 'sub-skill rows with the missed question numbers (LABEL 2/4, missed Q' + lab.missed.join(', Q') + ')');
const tipK = rep.tips.map(t => t.kind);
check(rep.tips.length >= 2 && rep.tips.length <= 4 && rep.tips.every(t => t.label && t.text), '3–4 tips (here ' + rep.tips.length + ': ' + rep.tips.map(t => t.label).join(' / ') + ')');
const work = rep.tips.find(t => t.kind === 'work');
check(work && work.subskill && work.name && Array.isArray(work.khan), 'a "Needs work" tip names a sub-skill (' + (work && work.name) + ') + carries its Khan links for the hidden practice line');
check(tipK.includes('slow') && rep.tips.find(t => t.kind === 'slow').text.includes('Q' + no('FX-001')), '"Slow down" tip lists the quick wrong answer');
const ty = k => (rep.types.find(x => x.kind === k) || { nos: [] }).nos.join();
check(ty('lucky') === 'Q' + no('FX-007') && ty('rushed_wrong') === 'Q' + no('FX-001') && ty('slow_wrong') === 'Q' + no('FX-005') && ty('slow_right') === 'Q' + no('FX-006') && ty('blank') === 'Q' + no('FX-002'),
      'Types of mistakes: lucky guess (< 5 s MCQ right), rushed and wrong, slow and wrong, slow but right, left blank');
check(rep.types.find(x => x.kind === 'lucky').text === 'Could be a lucky guess' && rep.lucky_sec === 5, '"Could be a lucky guess" text');
const cell = q => rep.cells.find(c => c.qid === q);
check(cell('FX-007').time === 3 && cell('FX-007').pace === '' && cell('FX-007').lucky && cell('FX-005').pace === 'S' && cell('FX-003').pace === '' && cell('FX-003').time === 90 && cell('FX-002').status === 'blank',
      'cells: time + S / R (#192: R only for a WRONG first try under half the norm — FX-007 right in 3 s: no R, still "lucky guess"; S over slow_above)');
check(rep.cells.every(c => c.try_n === 0), 'no try badge before any fix');
check(!SECRET.test(JSON.stringify(r)), 'nothing secret in the student result (no answers, keys, notes)');
// fix FX-005 on the 2nd try (wrong B on submit, right A now) → badge 2; FX-001: C on submit, A wrong, then B → 3
call('hwFixTry', 'FX-T01', sid, 'FX-001', 'A', { sec: 9 }); call('hwFixTry', 'FX-T01', sid, 'FX-001', 'B', { sec: 9 }); call('hwFixTry', 'FX-T01', sid, 'FX-005', 'A', { sec: 9 });
rep = call('hwResult', 'FX-T01', sid).report;
check(cell('FX-005').try_n === 2 && cell('FX-005').status === 'later' && cell('FX-001').try_n === 3 && cell('FX-007').try_n === 0 && cell('FX-002').try_n === 0,
      'try badge: right on the 2nd try = 2, on the 3rd = 3; right on the 1st / not right = none');
check(rep.skills[0].right === 3, 'the bars stay "right on the first try" (a fix does not change them)');

console.log('practice summary');
const pr = [];
for (let i = 0; i < 3; i++) {
  const q = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' }); const key = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' }[q.q.qid];
  const wrong = ['A', 'B', 'C', 'D'].find(l => l !== key);
  if (i === 0) { call('submitTry', 'FX-T03', q.attempt_id, wrong, { sec: 30 }, false); call('submitTry', 'FX-T03', q.attempt_id, key, { sec: 10 }, true); }   // right on try 2
  else if (i === 1) call('submitTry', 'FX-T03', q.attempt_id, key, { sec: 2 }, true);                                                                         // lucky
  else { call('submitTry', 'FX-T03', q.attempt_id, wrong, { sec: 50 }, false); call('submitTry', 'FX-T03', q.attempt_id, wrong === 'D' ? 'C' : 'D', { sec: 9 }, false); }
  pr.push(q.q.qid);
}
const ps = call('practiceSummary', 'FX-T03', {});
check(ps.ok && ps.kind === 'practice' && ps.n === 3 && ps.first_try === 1 && ps.best === 2 && /^\w{3} \d\d\/\d\d$/.test(ps.date), 'today\'s practice: 3 questions · right 1st try 1 · right in the end 2 (' + ps.date + ')');
check(ps.report.cells[0].try_n === 2 && ps.report.cells[0].status === 'later' && ps.report.cells[1].lucky && ps.report.cells[2].status === 'wrong', 'cells in order: try badge 2 · lucky guess · wrong');
check(ps.report.skills[0].subs[0].subskill === 'TRIG.RT.LABEL' && ps.report.tips.length >= 1 && ps.report.types.some(t => t.kind === 'lucky'), 'same report: sub-skill bars, tips, types');
check(!SECRET.test(JSON.stringify(ps)), 'nothing secret in the practice summary');
check(call('practiceSummary', 'FX-T03', { day: '2020-01-01' }).n === 0, 'another day: empty summary');
const hist = call('hwHistory', 'FX-T03');
check(hist.practice.length === 1 && hist.practice[0].n === 3 && hist.practice[0].right1 === 1 && /^\d{4}-\d\d-\d\d$/.test(hist.practice[0].day), 'My history: practice days (n, right 1st try) → Summary');
check(/^LOGIN|SESSION/.test((() => { try { call('practiceSummary', 'NOPE-1', {}); return ''; } catch (e) { return e.message; } })()), 'unknown code refused');

console.log('Practise with teacher summary + teacher views');
const ts = call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], 'E', '', '');
const tq = null;
const sessId = T('Teacher_Sessions').slice(-1)[0].session_id, tq2 = call('nextQuestion', 'FX-T03', { teacher: sessId });
const tkey = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A' }[tq2.q.qid], tw = ['A', 'B', 'C', 'D'].filter(l => l !== tkey);
call('submitTry', 'FX-T03', tq2.attempt_id, tw[0], { sec: 20 }, false); call('submitTry', 'FX-T03', tq2.attempt_id, tw[1], { sec: 20 }, false); call('submitTry', 'FX-T03', tq2.attempt_id, tkey, { sec: 20 }, true);
const tsum = call('practiceSummary', 'FX-T03', { session: sessId });
check(tsum.n === 1 && tsum.session === sessId && tsum.report.cells[0].try_n === 3, 'Practise with teacher summary: right on the 3rd try → badge 3');
const tc = call('teacherCell', TEACHER, 'FX-T03', 'TRIG.RT.LABEL', true);
check(tc.attempts[0].result === 'right_later' && tc.attempts[0].n_tries === 3, 'Status grid details: n_tries 3 for the badge');
const ov = { recent: call('teacherHome', TEACHER, true, 'recent').rows };
check(ov.recent.some(x => x.result === 'right_later' && x.tries === 3), 'Overview recent answers: tries 3 for the badge');

console.log(`\nt20_server_test: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
