// #46 server side (BRAIN §5 #73–#75): practice sets from Home (tick sub-skills, 5 / 10 / 20, one question at a time,
// mixed, level chosen by the app, result after n, Continue / a new set ends the old one), the Practice tree (ALL live
// sub-skills, "From your teacher"), My skills = every practised sub-skill, My history (sets + sessions), ★ labels,
// the teacher's sample-question preview, First question variety (max 2 per pattern), "Your code has changed".
// Apps Script mock + made-up FX1.
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas();
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const key = qid => { g.fresh(); return String(g.ctx.answerSpec_(g.ctx.libQuestion_(qid)).k[0]); };
const fast = { sec: 20, answer_sec: 15 };
const ST = 'FX-T03';

console.log('Home');
let h = call('homeData', ST);
const subsOf = t => t.skills.flatMap(k => k.subs);
const all = h.tree.flatMap(subsOf);
check(h.sample_n === undefined && h.tree.length >= 1 && all.length >= 13, 'no "sample questions"; a Practice tree: ' + h.tree.map(t => t.name + ' (' + subsOf(t).length + ')').join(', '));
check(all.filter(u => u.from_teacher).length === 13 && all.filter(u => u.n_live).every(u => typeof u.level === 'string'), 'path sub-skills marked "From your teacher" (13); each with its level');
check(h.sizes.join() === '5,10,20' && h.pset_open === null, 'sizes 5 / 10 / 20; no open set');
check(/^FORM: Tick/.test(err('psStart', ST, ['TRIG.RT.SIDE_DEN'], 5)), 'a sub-skill with no live question cannot start a set');

console.log('a set of 5, mixed over 2 sub-skills');
let s = call('psStart', ST, ['TRIG.RT.SIDE_NUM', 'TRIG.RT.LABEL', 'NOPE'], 5, 'dev');
check(s.ok && s.n === 5 && s.subs.join() === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM' && T('Practice_Sets').length === 1, 'psStart: unknown dropped, skill-map order, a Practice_Sets row');
const seen = [];
for (let i = 1; i <= 5; i++) {
  const q = call('nextQuestion', ST, { pset: s.pset_id });
  check(q.ok && q.n === 5 && q.pos === i && /^[EMH]$/.test(q.lv), `Q${i}: "Question ${i} of 5", level ${q.lv} (${q.q.qid}, ${q.sub_id})`);
  seen.push(q.sub_id);
  const k = key(q.q.qid), right = i !== 2;
  const ans = right ? k : (q.q.type === 'mcq' ? ['A', 'B', 'C'].find(x => x !== k) : '9.99');
  let r = call('submitTry', ST, q.attempt_id, ans, fast, right);
  if (!right) r = call('submitTry', ST, q.attempt_id, ans, fast, false);
  if (i === 3) check(!!r.progress, 'a set question counts for the level (progress line)');
  if (i === 5) check(r.pset && r.pset.set_done && r.pset.done === 5 && !r.next, 'the 5th question ends the set (no next question handed out)');
}
check(seen.filter(x => x === 'TRIG.RT.SIDE_NUM').length >= 2 && seen.filter(x => x === 'TRIG.RT.LABEL').length >= 2, 'mixed: ' + seen.join(' · '));
const row = T('Practice_Sets')[0];
check(row.status === 'done' && Number(row.n_done) === 5 && Number(row.right1) === 4, 'Practice_Sets: done, 5 done, 4 right 1st try');
check(call('nextQuestion', ST, { pset: s.pset_id }).set_done === true, 'after the set: nextQuestion → set_done (the page shows the result)');
const sm = call('practiceSummary', ST, { pset: s.pset_id });
check(sm.n === 5 && sm.first_try === 4 && sm.planned === 5 && /Practice · Label hypotenuse/.test(sm.title), 'the result = these 5 only (4/5 right 1st try)');

console.log('Continue + a new set ends the old one');
s = call('psStart', ST, ['TRIG.RT.LABEL'], 10, 'dev');
let q = call('nextQuestion', ST, { pset: s.pset_id }); call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true);
q = call('nextQuestion', ST, { pset: s.pset_id });
h = call('homeData', ST);
check(h.pset_open && h.pset_open.pset_id === s.pset_id && h.pset_open.done === 1 && h.pset_open.n === 10, 'Home: "Continue your practice · 1 of 10"');
check(call('nextQuestion', ST, { pset: s.pset_id }).attempt_id === q.attempt_id, 'Continue = the same open question');
const s2 = call('psStart', ST, ['TRIG.RT.ANGLE'], 5, 'dev');
check(T('Practice_Sets').find(r => r.pset_id === s.pset_id).status === 'ended' && call('homeData', ST).pset_open.pset_id === s2.pset_id, 'a new set ends the old one (status ended)');

console.log('My history + My skills');
const hist = call('hwHistory', ST);
check(hist.psets.length === 3 && hist.psets.find(x => x.pset_id === row.pset_id).right1 === 4 && hist.psets[0].status === 'open' && hist.psets[1].status === 'ended', 'My history: practice sets with date + result (done 4/5 · ended 1 of 10 · the open one → Continue)');
call('tsStart', TEACHER, ST, ['TRIG.RT.LABEL'], 'E', '', '');
const sid = T('Teacher_Sessions').slice(-1)[0].session_id;
q = call('nextQuestion', ST, { teacher: sid }); call('submitTry', ST, q.attempt_id, key(q.q.qid), fast, true); call('tsClose', TEACHER, sid);
check(call('hwHistory', ST).sessions.length === 1 && call('hwHistory', ST).sessions[0].right1 === 1, 'My history: Practise with teacher sessions (1/1)');
let ms = call('mySkills', 'FX-T01');
check(ms.n === 0, 'My skills (no path, nothing practised): empty');
const t1 = call('psStart', 'FX-T01', ['TRIG.RT.ANGLE'], 5); q = call('nextQuestion', 'FX-T01', { pset: t1.pset_id }); call('submitTry', 'FX-T01', q.attempt_id, key(q.q.qid), fast, true);
ms = call('mySkills', 'FX-T01');
check(ms.n === 1 && ms.skills[0].subs[0].id === 'TRIG.RT.ANGLE' && !ms.skills[0].subs[0].from_teacher, 'My skills: every practised sub-skill (not only the path)');
check(call('mySkills', ST).skills.flatMap(k => k.subs).some(x => x.from_teacher), 'path sub-skills marked "From your teacher" in My skills');

console.log('★ labels');
const lbls = JSON.stringify(call('homeData', ST)) + JSON.stringify(call('mySkills', ST));
check(!/Easy|Medium|Hard/.test(lbls) && /★/.test(lbls), 'student payloads: ★ / ★★ / ★★★, never Easy / Medium / Hard');

console.log('teacher: sample questions');
check(/^LOGIN/.test(err('teacherPreview', ST, 'TRIG.RT.LABEL')), 'students cannot open the preview');
const pv = call('teacherPreview', TEACHER, 'TRIG.RT.LABEL');
check(pv.levels.map(x => x.level + x.n).join() === 'E2,M1,H1' && pv.levels.every(x => x.item && x.item.answer && x.item.q.stem_html) && pv.examples.length === 2, 'one sample per level (E 2 · M 1 · H 1 live), the key for "Show answer", 2 examples');
const n2 = call('teacherPreview', TEACHER, 'TRIG.RT.LABEL', 'E', [pv.levels[0].item.qid]);
check(n2.item && n2.item.qid !== pv.levels[0].item.qid && n2.item.level === 'E', 'Next sample (E) → another one (' + n2.item.qid + ')');
const n3 = call('teacherPreview', TEACHER, 'TRIG.RT.LABEL', 'E', [pv.levels[0].item.qid, n2.item.qid]);
check(n3.item && n3.item.level === 'E', 'all seen → starts again');

console.log('First question: variety');
const orig = g.ctx.libQuestion_;
g.ctx.libQuestion_ = id => { const q = orig(id); return q && /FX-00[1567]/.test(id) ? Object.assign({}, q, { params: { kind: 'label', find: 'opp', given: { a: 1 } } }) : q; };
const c1 = g.call('tsCandidates', [TEACHER, ST, 'TRIG.RT.LABEL', '']);
check(c1.items.length === 2 && c1.items.every(x => 'thumb' in x), 'four LABEL items of ONE pattern → at most 2 in the list (each with a thumbnail field)');
g.ctx.libQuestion_ = orig;
check(g.call('tsCandidates', [TEACHER, ST, 'TRIG.RT.LABEL', 'E']).items.every(x => x.difficulty === 'E'), 'filter E / M / H');

console.log('code changed → the old code is told');
call('studentRenameCode', TEACHER, 'FX-T01', 'TESS-2');
check(/Your code has changed/.test(err('homeData', 'FX-T01')), 'a signed-in student (old code) → "Your code has changed — please sign in again"');
const lg = call('login', 'FX-T01', 'dev', true);
check(!lg.ok && lg.moved && /changed/.test(lg.msg), 'sign-in with the old code → the same message');
check(/^LOGIN: This code is not valid/.test(err('homeData', 'NOPE-1')), 'a code that never existed: the usual message');

console.log('\nt46 server: ' + P + ' passed, ' + F + ' failed');
process.exit(F ? 1 : 0);
