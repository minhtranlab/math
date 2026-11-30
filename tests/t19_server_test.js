// #19 server (Apps Script mock + made-up FX1): homework leave log (silent, teacher-only "Left" line, ⚠ rule, Settings
// leave_flag_sec), students see the teacher's mistake tags (result, history, Open, Fix; "Not A Mistake" hidden), Status grid
// "Mistake (teacher)", Asked inbox with times + Done ✓ (kept in the Sheet, Show done, Reopen), app name Math Gym.
const { createGas } = require('./gas');
const { initialTabs, LIB, LIB_ID, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const tabs = initialTabs();
tabs.Settings.push(['app_name', "'Math Skill Bank", 'Name shown in the app.']);     // the old name typed in the Sheet
const g = createGas(require('./paths').APP, tabs, { libDir: LIB, libId: LIB_ID });
g.ctx.console = { log() {}, warn() {}, error: console.error, info() {} };
const up = g.admin('doUpdate');
if (!/done/.test(up.status)) throw new Error('update failed');
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A', 'FX-002': '5.00', 'FX-003': '36.9' };
const LEFT = /left_|leave|"left"|Left:/;

console.log('app name');
check(/app_name → Math Gym/.test(up.line) && T('Settings').find(r => r.key === 'app_name').value.replace(/^'/, '') === 'Math Gym', 'update: Settings app_name "Math Skill Bank" → "Math Gym"');
check(g.ctx.getSettings_().app_name === 'Math Gym' && Number(g.ctx.getSettings_().leave_flag_sec) === 20 && T('Settings').some(r => r.key === 'leave_flag_sec'), 'Settings: leave_flag_sec 20 (row added with its meaning)');

console.log('homework leave log (silent)');
const qids = ['FX-001', 'FX-007', 'FX-005', 'FX-002'];
const aid = call('hwPublish', TEACHER, { title: 'Leave HW', target: 'st:FX-T01', qids }).assignment_id;
let set = call('hwStart', 'FX-T01', aid, 'dev1');
const sid = set.set_id, order = set.questions.map(q => q.qid), no = q => order.indexOf(q) + 1;
check(!LEFT.test(JSON.stringify(set)), 'Start: nothing about leaving in the student payload');
const ans = { 'FX-001': 'A', 'FX-007': 'A', 'FX-005': 'B', 'FX-002': '5' };      // FX-007 + FX-002 right
const lv = [{ q: no('FX-007'), s: 45, a: '' },                                   // long leave, then answered right → ⚠
            { q: no('FX-002'), s: 25, a: '5' },                                  // long leave, answer unchanged → no ⚠
            { q: no('FX-001'), s: 6, a: '' }, { q: 0, s: 3, a: '' },             // short ones (grey)
            { q: no('FX-005'), s: 1, a: '' }, { q: 99, s: 30, a: 'x'.repeat(80) }]; // < 2 s dropped · bad number clamped
let sv = call('hwSave', 'FX-T01', sid, { copy: set.copy, state: { ans: {}, lv } });
let st = JSON.parse(T('Sets')[0].state_json);
check(sv.ok && st.lv.length === 5 && st.lv.every(x => x.s >= 2) && st.lv[4].q === 4 && st.lv[4].a.length === 40, 'autosave keeps the leave log (≥ 2 s; question no clamped; answer ≤ 40 chars)');
let L = call('hwList', TEACHER, true), sl = L.current[0].students[0].left;
check(sl && sl.n === 3 && sl.short_n === 2 && sl.warn === false, 'teacher list while working: Left 3× long (45, 25, 30) + 2 short; no ⚠ before Submit');
set = call('hwGet', 'FX-T01', sid);
check(!LEFT.test(JSON.stringify(set).replace(/"lv":\[[^\]]*\]/, '')) , 'Continue: the student gets only the raw log back in its own state (no teacher line)');
const res = call('hwSubmit', 'FX-T01', sid, { copy: set.copy, state: { ans, lv: lv.slice(0, 4), t: {}, at: {} } });
check(!LEFT.test(JSON.stringify(res)), 'result (student): nothing about leaving');
const R = q => T('Responses').find(r => r.qid === q);
check(Number(R('FX-007').left_sec) === 45 && Number(R('FX-007').left_warn) === 1 && Number(R('FX-002').left_warn || 0) === 0 && Number(R('FX-001').left_n) === 1 && R('FX-005').left_n === '',
      'Responses: left_n / left_sec / left_max_sec per question; left_warn only where the answer came after a long leave');
check(JSON.parse(T('Sets')[0].leave_log.replace(/^'/, '')).length === 4, 'Sets.leave_log = the whole log');
L = call('hwList', TEACHER, true); sl = L.current[0].students[0].left;
check(sl.n === 2 && sl.sec === 70 && sl.at.join() === 'Q' + no('FX-007') + ',Q' + no('FX-002') && sl.short_n === 2 && sl.short_sec === 9 && sl.warn === true,
      'teacher: "Left: 2× · 1m 10s · at Qa, Qb" (≥ 20 s), +2 short (9 s) grey, ⚠ (left 45 s, then answered right)');
const s20 = T('Settings').findIndex(r => r.key === 'leave_flag_sec'); g.ctx.dataUpdate_(g.ctx.TAB.SETTINGS, s20 + 2, { value: 30 }); g.ctx._settings = null;
sl = call('hwList', TEACHER, true).current[0].students[0].left;
check(sl.n === 1 && sl.short_n === 3, 'Settings leave_flag_sec 30 → only the 45 s leave counts; 3 grey');
g.ctx.dataUpdate_(g.ctx.TAB.SETTINGS, s20 + 2, { value: 20 }); g.ctx._settings = null;
const go = call('goOver', TEACHER, 'st:FX-T01', 'a:' + aid, true);
const g7 = go.rows.find(r => r.qid === 'FX-007').students[0].left, g5 = go.rows.find(r => r.qid === 'FX-005').students[0].left, g1 = go.rows.find(r => r.qid === 'FX-001').students[0].left;
check(g7.n === 1 && g7.sec === 45 && g7.long && g7.warn && g1.long === false && g5 === null, 'Go over: per question "Left the window" (45 s ⚠ long; 6 s grey; none = nothing)');
call('homeData', 'FX-T01');
check(Number(T('Attempts').find(a => a.qid === 'FX-007' && a.kind === 'assignment').away_sec) === 45, 'post work: the Attempts row carries away_sec (Status grid "Away")');
check(!LEFT.test(JSON.stringify(call('hwHistory', 'FX-T01'))) && !LEFT.test(JSON.stringify(call('hwReview', 'FX-T01', sid))) && !LEFT.test(JSON.stringify(call('homeData', 'FX-T01'))), 'history / Open / home: nothing about leaving');

console.log('students see the teacher\'s mistake tags');
call('tagMistake', TEACHER, { set_id: sid, qid: 'FX-001' }, 'Misread A Detail', 'read X as Z');
call('tagMistake', TEACHER, { set_id: sid, qid: 'FX-005' }, 'opp_adj_swapped', '');
let r = call('hwResult', 'FX-T01', sid);
const q1 = r.questions.find(q => q.qid === 'FX-001'), q5 = r.questions.find(q => q.qid === 'FX-005');
check(q1.tag === 'Misread A Detail' && q5.tag && q5.tag !== 'opp_adj_swapped' && r.questions.find(q => q.qid === 'FX-007').tag === '', 'result: a label on each tagged question (skill-map tag shown as words)');
check(r.teacher_notes.length === 2 && r.teacher_notes.every(m => m.n === 1) && r.teacher_notes.find(m => m.tag === 'Misread A Detail').nos.join() === 'Q' + no('FX-001'), 'result: "Teacher\'s notes: <type> ×n (Q…)" in Mistakes to watch');
check(!r.mistakes.some(m => m.tag === 'Misread A Detail'), 'auto mistake types unchanged (teacher tags are not mixed into them)');
check(!/mistake_type|mistake_note|read X as Z/.test(JSON.stringify(r)), 'the teacher\'s private note and the raw columns never go to the student');
check(call('hwHistory', 'FX-T01').sets[0].tagged === 2, 'My history: "Teacher\'s notes 2" on the set');
const rv = call('hwReview', 'FX-T01', sid);
check(rv.items.find(o => o.qid === 'FX-001').tag === 'Misread A Detail' && rv.items.find(o => o.qid === 'FX-007').tag === '', 'Open (from My history): the label on the question');
check(call('hwFix', 'FX-T01', sid).items.find(o => o.qid === 'FX-005').tag, 'Fix wrong answers: the label too');
call('tagMistake', TEACHER, { set_id: sid, qid: 'FX-001' }, 'Not A Mistake', '');
r = call('hwResult', 'FX-T01', sid);
check(r.questions.find(q => q.qid === 'FX-001').tag === '' && r.teacher_notes.length === 1, '"Not A Mistake" is not shown to the student');
const cell = call('teacherCell', TEACHER, 'FX-T01', 'TRIG.RT.LABEL', true);
check(cell.attempts.some(a => a.mt_teacher === 'Not A Mistake'), 'Status grid details: "Mistake (teacher)" column (assignment answers from Responses)');
const pq = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
call('submitTry', 'FX-T03', pq.attempt_id, 'Z', { sec: 5 }, false); call('submitTry', 'FX-T03', pq.attempt_id, 'Y', { sec: 5 }, false);
call('tagMistake', TEACHER, { attempt_id: pq.attempt_id }, 'Careless Calculation');
check(call('teacherCell', TEACHER, 'FX-T03', g.ctx.libQuestion_(pq.q.qid) ? pq.q.tags && pq.q.tags.subskill || 'TRIG.RT.LABEL' : 'TRIG.RT.LABEL', true).attempts.some(a => a.mt_teacher === 'Careless Calculation'), 'Status grid: practice answers show the teacher tag too');

console.log('Asked: time + Done ✓');
call('askTeacher', 'FX-T01', { set_id: sid, qid: 'FX-002' }, true, 'first');
const askRows = T('Asks'); const i1 = askRows.findIndex(a => a.note === 'first');
g.ctx.dataUpdate_(g.ctx.TAB.ASKS, i1 + 2, { at: '2026-11-30 09:12:00' });
call('askTeacher', 'FX-T01', { set_id: sid, qid: 'FX-007' }, true, 'second');
const i2 = T('Asks').findIndex(a => a.note === 'second'); g.ctx.dataUpdate_(g.ctx.TAB.ASKS, i2 + 2, { at: '2026-11-30 10:05:00' });
let ib = call('asksInbox', TEACHER, true);
check(ib.asks.length === 2 && ib.asks[0].note === 'second' && ib.asks[0].when === 'Mon 30/11 10:05' && ib.asks[1].when === 'Mon 30/11 09:12', 'inbox: newest first, each with "Mon 30/11 09:12"');
check(!ib.done && ib.show_done === false, 'done ones not listed by default');
const n0 = ib.n_done;
ib = call('resolveAsk', TEACHER, ib.asks[0].ask_id);
check(ib.asks.length === 1 && ib.asks[0].note === 'first' && ib.n_done === n0 + 1 && T('Asks').find(a => a.note === 'second').status === 'resolved', 'Done ✓ → gone from the list; the row stays in the Sheet (resolved)');
ib = call('asksInbox', TEACHER, true, true);
check(ib.done.length === ib.n_done && ib.done[0].note === 'second' && ib.done[0].done === true && /^\w{3} \d\d\/\d\d \d\d:\d\d$/.test(ib.done[0].done_when), 'Show done: the old ones, newest done first, with the time done');
ib = call('resolveAsk', TEACHER, ib.done[0].ask_id, true, true);
check(ib.asks.length === 2 && ib.show_done === true, 'Reopen → back in the list');
const gq = call('goOver', TEACHER, 'st:FX-T01', 'a:' + aid, true).rows.find(x => x.qid === 'FX-002').students[0];
check(gq.ask && gq.ask_when === 'Mon 30/11 09:12' && gq.ask_id, 'Go over: the ask badge has its time + id (Done ✓ there)');
check(/^LOGIN/.test((() => { try { call('asksInbox', 'FX-T01', true, true); return ''; } catch (x) { return x.message; } })()), 'students cannot read the inbox');

console.log(`\nt19_server_test: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
