// #215 batch D (Minh's feedback from Tony's lesson 10/12): the whole-answer cache (hit / never stale after a write / Refresh /
// sign-in check), path-only My skills + the pickers' path union, hidden students' assignments, session length (k / N, ends by
// itself, a multi-part = 1), Mixed spillover (+0.5, capped inside the level, only started sub-skills, "+0.5 from mixed"), the
// hint with the question, the second tag (#213), params.family in a set. Made-up FX1 + FX215 only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_215');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const exec = (fn, ...a) => g.call(fn, a);                       // a new Apps Script execution that keeps CacheService (no flush)
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const T = n => g.table(n);
const fast = { total: 8, answer: 8, n: 1 };

console.log('1. the whole-answer cache');
call('studentProfile', TEACHER, 'FX-T03', false);
let p1 = exec('studentProfile', TEACHER, 'FX-T03', false), p2 = exec('studentProfile', TEACHER, 'FX-T03', false);
check(!p1._rc || !!p2._rc, 'a student page asked again with nothing changed comes from the cache (_rc)');
check(JSON.stringify(Object.assign({}, p2, { _rc: 0, _t: 0, read_at: 0, now_ms: 0 })) === JSON.stringify(Object.assign({}, p1, { _rc: 0, _t: 0, read_at: 0, now_ms: 0 })), 'the cached page = the page');
check(!exec('studentProfile', TEACHER, 'FX-T03', true)._rc, 'Refresh (fresh) always computes');
exec('studentEdit', TEACHER, 'FX-T03', { name: 'Pat Renamed' });
let p3 = exec('studentProfile', TEACHER, 'FX-T03', false);
check(!p3._rc && p3.student.name === 'Pat Renamed', 'after a write the next read is NOT the old copy (new name: ' + p3.student.name + ')');
exec('teacherHome', TEACHER, false); exec('teacherHome', TEACHER, false); const h2 = exec('teacherHome', TEACHER, false);   // (a tab read the first time gets its version token: the call after it is cached)
check(!!h2._rc && h2.cards.some(c => c.name === 'Pat Renamed'), 'Students cards: cached, with the new name');
let bad = ''; try { exec('studentProfile', 'WRONG-CODE', 'FX-T03', false); } catch (e) { bad = e.message; }
check(/LOGIN/.test(bad), 'a wrong teacher code never gets a cached page');
exec('homeData', 'FX-T01'); exec('homeData', 'FX-T01'); const hd = exec('homeData', 'FX-T01');
check(!!hd._rc && hd.name === 'Tess Test', 'student Home: cached per student');
bad = ''; try { exec('homeData', 'FX-T02'); } catch (e) { bad = e.message; }
check(/locked|not valid/i.test(bad), 'a locked student never gets a cached Home (' + bad.slice(0, 60) + ')');
check(exec('homeData', 'FX-T03').name !== 'Tess Test', 'each student their own copy');

console.log('2. path only: My skills, the pickers');
call('teacherSetPath', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], true, '');
let ms = call('mySkills', 'FX-T03');
const ids = d => [].concat(...d.path.skills.map(k => k.subs.map(u => u.id)));
check(ms.path_on && ms.all === null && ids(ms).join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'a path: My skills = the path only, no "All maths" (' + ids(ms).join(',') + ')');
let hb = call('hwBuilder', TEACHER, 'st:FX-T03', false, '', '', false);
check(hb.path.join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'homework picker: the target\'s path (the picker shows only these, "Show all topics" for the rest)');
check(X.pathUnion_(['FX-T03', 'FX-T01']).join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'a class: every member\'s path together');
let th = call('tsHome', TEACHER, true);
check((th.students.find(s => s.code === 'FX-T03') || {}).path.join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'Practice with teacher picker: the student\'s path comes with the tree');

console.log('3. hidden students: their assignments never show');
g.sheets[Object.keys(g.sheets).find(k => g.sheets[k].name === 'Students')].rows.forEach((r, i, rows) => { if (r[0] === 'FX-T01') { const h = rows[0].indexOf('hidden'); r[h] = 'Yes'; } });
const pub = (target, title) => call('hwPublish', TEACHER, { mode: 'adaptive', title, target, subs: { 'TRIG.RT.LABEL': 2 }, level: 'E', filter: '', available_from: '', due: '' });
pub('st:FX-T01', 'Live check hidden'); pub('st:FX-T03', 'Real homework');
let hl = call('hwList', TEACHER, true);
check(hl.current.some(a => a.title === 'Real homework') && !hl.current.some(a => a.title === 'Live check hidden'), 'Assignments: the hidden test student\'s homework is not listed, a real one is');

console.log('4. session length: Unlimited · 5 · 10 · 20');
call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.CALC'], 'E', '', '', 'steady', '', 5);
const ts = T('Teacher_Sessions').filter(r => r.student_code === 'FX-T03' && r.status === 'open')[0];
check(ts && Number(ts.n_max) === 5, 'Teacher_Sessions.n_max = 5');
check(((call('tsHome', TEACHER, true).students.find(s => s.code === 'FX-T03') || {}).open || {}).n_max === 5, 'the Practice with teacher list knows the length');
let q, seen = [];
for (let i = 1; i <= 5; i++) {
  q = call('nextQuestion', 'FX-T03', { teacher: ts.session_id });
  seen.push(q.pos + '/' + q.n + (q.ts_len ? '' : '?'));
  if (i === 1) check(!!q.hint_pre && q.q.has_hint, 'the hint comes with the question (hint_pre), shown on Hint');
  const r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true);
  if (i < 5) check(!r.ts_done, 'question ' + i + ': the practice goes on'); else check(r.ts_done && r.ts_ended, 'question 5 of 5 right → the practice ends by itself (ts_done)');
}
check(seen.join(' ') === '1/5 2/5 3/5 4/5 5/5', 'the student sees k / N: ' + seen.join(' '));
check(T('Teacher_Sessions').filter(r => r.session_id === ts.session_id)[0].status === 'closed', 'Teacher_Sessions: closed');
q = call('nextQuestion', 'FX-T03', { teacher: ts.session_id });
check(!q.ok && /closed|finished/i.test(q.msg), 'after the end: no more questions (the report opens)');
const sm = call('practiceSummary', 'FX-T03', { session: ts.session_id });
check(sm.n === 5, 'the summary of the session: 5 questions');
call('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.CALC'], 'E', '', '', 'steady', '', 0);
const ts2 = T('Teacher_Sessions').filter(r => r.student_code === 'FX-T03' && r.status === 'open')[0];
q = call('nextQuestion', 'FX-T03', { teacher: ts2.session_id });
check(ts2.n_max === '' && !q.ts_len && !q.n, 'Unlimited (default): no k / N, never ends by itself');
call('tsClose', TEACHER, ts2.session_id, true);

console.log('5. Mixed spillover');
const cfg = X.p189Cfg_(), look = () => ({ type: 'num' }), t0 = Date.UTC(2026, 11, 1);
const att = (i, res, d) => ({ t: t0 + i * 60000, k: 1, row: i, a: { qid: 'q' + i, difficulty: d || 'E', result: res, try1_correct: res === 'right_1' ? 'Yes' : 'No', time_try1_sec: 5, time_total_sec: 5, kind: 'practice', subskill: 'S' }, mode: 'steady', wt: 5 });
const sp = (i, aid) => ({ t: t0 + i * 60000, k: 3, row: i, spill: 0.5, qid: 'm' + i, aid: aid || 'A' + i });
let st = X.p189Run_([sp(1)], 0, cfg, look);
check(st.score === 0 && !st.touched, 'a sub-skill not started yet gets nothing');
st = X.p189Run_([att(1, 'right_1'), sp(2)], 0, cfg, look);
check(st.score === 2.5 && st.spills.length === 1, 'started (2 after a fast right) + spillover → 2.5');
st = X.p189Run_([att(1, 'right_1'), sp(3), sp(4), sp(5)], 0, cfg, look);
check(st.score === 2.5 && st.level === 'E' && st.reach === 'E', 'capped inside the level: 2 + 0.5 × 3 → 2.5, never into M by itself (score ' + st.score + ', level ' + st.level + ')');
st = X.p189Run_([att(1, 'right_1'), att(2, 'right_1'), sp(3), sp(4), sp(5), sp(6), sp(7)], 0, cfg, look);
check(st.score === 5.5 && st.reach === 'M', 'at M (3): spillover up to 5.5, never H (score ' + st.score + ')');
let ev = { a: [att(1, 'right_1'), sp(2)] };
check(X.p189Run_(ev.a, 0, cfg, look).level === 'E', 'no level change from spillover');
// the full flow: a right first try on a Mixed item → its components (started ones) +0.5; "+0.5 from mixed" in the report
call('teacherSetPath', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.MIX.RT'], true, '');
let ql = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' }); call('submitTry', 'FX-T03', ql.attempt_id, key(ql.q.qid), { total: 40, answer: 40, n: 1 }, true);   // TRIG.RT.LABEL started (a slow right: +1)
g.fresh(); X.progressReset_(); const before = X.progressOf_('FX-T03', 'TRIG.RT.LABEL').position, beforeSN = X.progressOf_('FX-T03', 'TRIG.RT.SIDE_NUM');
check(before > 0 && before < 2.5, 'TRIG.RT.LABEL started: ' + before);
q = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.MIX.RT' });
check(/^FX-216[01]$/.test(q.q.qid), 'a Mixed item (' + q.q.qid + ', components TRIG.RT.LABEL + TRIG.RT.SIDE_NUM)');
check(T('Questions').filter(r => r.qid === 'FX-2160')[0].components === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'Questions.components from tags.components');
let r = call('submitTry', 'FX-T03', q.attempt_id, key(q.q.qid), fast, true);
g.fresh(); X.progressReset_(); const after = X.progressOf_('FX-T03', 'TRIG.RT.LABEL').position, afterSN = X.progressOf_('FX-T03', 'TRIG.RT.SIDE_NUM');
check(after === before + 0.5, 'TRIG.RT.LABEL (started): ' + before + ' → ' + after + ' (+0.5 from mixed)');
check(afterSN.position === beforeSN.position, 'TRIG.RT.SIDE_NUM: ' + (beforeSN.touched ? 'started' : 'not started') + ' → ' + afterSN.position);
const sm2 = call('practiceSummary', 'FX-T03', { day: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) });
check((sm2.mixed || []).some(m => m.id === 'TRIG.RT.LABEL' && m.pts === 0.5) && !(sm2.mixed || []).some(m => m.id === 'TRIG.RT.SIDE_NUM'), 'the report: "+0.5 from mixed" (' + JSON.stringify(sm2.mixed) + ')');
q = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.MIX.RT' });
const lb = after;
r = call('submitTry', 'FX-T03', q.attempt_id, '999', fast, false); r = call('submitTry', 'FX-T03', q.attempt_id, '998', fast, false);
g.fresh(); X.progressReset_();
check(X.progressOf_('FX-T03', 'TRIG.RT.LABEL').position === lb, 'a wrong Mixed answer changes nothing for the components');

console.log('6. the second tag (#213) and params.family');
g.fresh();
const pool = X.livePool_(), two = pool.filter(r => r.qid === 'FX-2151');
check(two.length === 2 && two.some(r => r.subskill === 'TRIG.RT.SIDE_NUM' && r.difficulty === 'H' && r.second) && two.some(r => r.subskill === 'TRIG.RT.ANGLE' && r.difficulty === 'M'), 'FX-2151 (TRIG.RT.ANGLE M) is also in TRIG.RT.SIDE_NUM at H');
check(X.liveBySub_()['TRIG.RT.SIDE_NUM'] === 2, 'coverage counts the second tag (TRIG.RT.SIDE_NUM: 1 + 1)');
const pk = call('hwPick', TEACHER, { target: 'st:FX-T03', topics: [{ code: 'TRIG.RT.CALC', n: 6, diffs: 'E' }] });
const fams = pk.topics[0].picked.map(x => T('Questions').filter(r => r.qid === x.qid)[0].family).filter(String);
check(pk.topics[0].picked.length === 6 && new Set(fams).size === fams.length, 'a fixed homework: never 2 items of one family (' + pk.topics[0].picked.map(x => x.qid).join(' ') + ')');
const ps = call('psStart', 'FX-T01', ['TRIG.RT.CALC'], 5, '');
const got = []; let qq = ps.first;
for (let i = 0; i < 5 && qq && qq.ok; i++) { got.push(qq.q.qid); call('submitTry', 'FX-T01', qq.attempt_id, key(qq.q.qid), fast, true); qq = call('nextQuestion', 'FX-T01', { pset: ps.pset_id }); }
const fam2 = got.map(id => T('Questions').filter(r => r.qid === id)[0].family).filter(String);
check(got.length === 5 && new Set(fam2).size === fam2.length, 'a practice set: one item per family (' + got.join(' ') + ')');

console.log('7. homework: no hint with the question');
const hw = call('hwList', TEACHER, true).current.find(a => a.title === 'Real homework');
const st3 = call('homeData', 'FX-T03').assigned[0];
const hq = call('hwStart', 'FX-T03', st3.assignment_id || hw.assignment_id, '');
const hq1 = hq.first || call('nextQuestion', 'FX-T03', { hw: hq.set_id });
check(hq1 && hq1.ok && !hq1.hint_pre && !hq1.q.has_hint, 'an adaptive homework question: no hint, nothing sent with it');

console.log('\nt215_server: ' + P + ' passed, ' + F + ' failed');
process.exit(F ? 1 : 0);
