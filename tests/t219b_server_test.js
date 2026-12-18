// #219b Daily goal (server) — SML #136's tests (goal136_test.js) ported to Math Gym: periods in Asia/Saigon (midnight), owed =
// size − answered with the 3 × goal cap, a period with no visit owes its whole size, a half-done set closes at period end
// (answered graded, the rest released), the set size is fixed once opened, Pause / Edit apply from the next period, Stop;
// the picker: Recommended (the PATH only, what to practise first, ≤ 2 per skill per 5, Mixed allowed, the course's left-out
// items never) vs ticked skills (even spread), the ramp (one step below the level, then up; easy → hard), a multi-part
// problem only whole; the set is a homework (no key, no hint). Apps Script mock + made-up FXG items only.
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const G = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_219b') }), C = G.ctx, T = TEACHER;
const call = (fn, ...a) => { G.fresh(); return G.call(fn, a); };
const H = 3600000, DAY = 86400000;
const setClock = ms => { G.fresh(); G.shift(ms - C.goalNowMs_()); };
const at = (d, hh, mm) => d * DAY - 7 * H + (hh || 0) * H + (mm || 0) * 60000;          // day d (Asia/Saigon) at hh:mm
const ST = 'FX-T01';
// FX-T01: a path over three skills (TRIG.RT, TRIG.BR, TRIG.MIX = Mixed); FX-T03 has the fixture path (TRIG.RT + TRIG.BR.READ)
C.dataAppend_('Paths', [['skill', 'TRIG.RT'], ['skill', 'TRIG.BR'], ['subskill', 'TRIG.MIX.RT']].map(x => ({ student_code: ST, target_type: x[0], target_id: x[1], active: 'Yes', added_at: '', added_by: 'test', note: '' })));
G.fresh();
const Dn = C.goalDayOf_(C.goalNowMs_()) + 1;                                              // tomorrow = day 1 of the goal
const home = (c) => call('homeData', c || ST);
const card = (c) => (home(c).goals || [])[0] || null;
const sets = () => G.table('Sets');
const periods = () => G.table('Goal_Periods').filter(r => r.student_code === ST);
const qrow = q => C.questionRows_().find(r => r.qid === q);
const answer = (sid, k) => {
  G.fresh(); const s = C.setRow_(sid), ans = {}, st = C.parseState_(s) || {};
  C.setQids_(s).slice(0, k).forEach(q => { ans[q] = 'A'; });
  return call('hwSave', ST, sid, { state: { ans: Object.assign(st.ans || {}, ans), cur: 0, t: {}, at: {} } });
};

console.log('[periods: Asia/Saigon days]');
{
  const d = C.goalDayFromStr_('2026-12-18');
  check(C.goalDayOf_(at(d, 23, 59) + 59000) === d && C.goalDayOf_(at(d + 1, 0, 0)) === d + 1, '23:59:59 on 18/12 is still 18/12; 00:00 (Asia/Saigon) = 19/12 (UTC 17:00)');
  check(C.goalDayLabel_(d) === 'Fri 18/12' && C.goalDayStr_(d) === '2026-12-18', 'labels: Fri 18/12 · 2026-12-18');
  G.fresh(); const sr = C.dataRows_('Settings').find(r => r.key === 'goal_start_hour');
  check(sr && Number(sr.value) === 0 && Number(G.table('Settings').find(r => r.key === 'goal_cap_mult').value) === 3, 'Settings: goal_start_hour 0, goal_cap_mult 3');
  C.dataUpdate_('Settings', sr._row, { value: 4 }); G.fresh(); C._settings = null;
  check(C.goalDayOf_(at(d + 1, 3, 59)) === d && C.goalDayOf_(at(d + 1, 4, 0)) === d + 1, 'goal_start_hour 4: 03:59 still the day before, 04:00 the new day');
  C.dataUpdate_('Settings', sr._row, { value: 0 }); G.fresh(); C._settings = null;
  check(G.table('Goals') && G.table('Goal_Periods'), 'the update made the tabs Goals + Goal_Periods');
}

console.log('[teacher: create a goal 5/day for one student, from tomorrow]');
const g1 = call('createGoal', T, { target: 'st:' + ST, goal: 5, freq: 1, mode: 'recommended', start: C.goalDayStr_(Dn) });
const GID = g1.goal_id;
check(/^G-\d{8}-1$/.test(GID) && g1.per === '5/day' && !g1.no_path.length, 'createGoal → ' + GID + ' (' + g1.per + ', starts ' + g1.starts + ')');
setClock(at(Dn - 1, 20)); check(!card(), 'the day before the start: no card');

console.log('[day 1: open → 5, answer 3, the day ends]');
setClock(at(Dn, 9, 30));
let c1 = card();
check(c1 && c1.title === 'Daily goal' && c1.n === 5 && !c1.owed && !c1.set_id && !c1.done, 'home card: "Daily goal", ring 5, Start');
const r1 = call('hwStart', ST, GID, 'test');
const s1 = r1.set_id, row1 = sets().find(s => s.set_id === s1);
check(r1.questions.length === 5 && row1.kind === 'assignment' && row1.assignment_id === GID && row1.status === 'in_progress' && r1.title === 'Daily goal', 'Start → a normal homework set of 5 (kind assignment, assignment_id = goal id, title "Daily goal")');
check(call('hwStart', ST, GID, 'test').set_id === s1, 'opening again in the same period → the same set');
const txt = JSON.stringify(r1);
check(!/"(key|accepted|key_file|answer_spec)"\s*:/.test(txt) && r1.questions.every(q => !q.has_hint), 'what the student gets: no key / accepted, no hint (a homework)');
check(C.setQids_(C.setRow_(s1)).every(q => { const r = qrow(q); return r && String(r.version || 'A') !== 'B' && r.status === 'live'; }), 'only live version-A questions');
answer(s1, 3);
check(card().answered === 3 && card().set_id === s1, 'card: Continue, 3 answered');
setClock(at(Dn + 1, 0, 5));                                                              // past midnight
let c2 = card();
const s1b = sets().find(s => s.set_id === s1), resp1 = G.table('Responses').filter(r => r.set_id === s1);
check(s1b.status === 'submitted' && Number(s1b.n) === 3 && /Closed at the end of its period: 3 of 5/.test(s1b.progress), 'period end: the half-done set is closed (3 answered graded, progress says so)');
check(resp1.length === 3 && resp1.every(r => r.try1_answer !== ''), 'the 2 unanswered questions are released (no Responses rows → never marked seen)');
const p1 = periods().find(p => p.period_start === C.goalDayStr_(Dn));
check(p1 && p1.status === 'partial' && +p1.size === 5 && +p1.answered === 3 && +p1.owed_out === 2, 'Goal_Periods day 1: size 5 · answered 3 · owed 2 · partial');
check(c2 && c2.n === 7 && c2.owed === 2, 'day 2 card: 7 questions (5 + 2 owed)');
check(G.table('Attempts').filter(a => a.scope === 'hw:' + s1).length === 3 || (call('hwSubmitPost', ST, s1), G.table('Attempts').filter(a => a.scope === 'hw:' + s1).length === 3), 'the 3 answers count like any homework (Attempts → levels)');

console.log('[day 2: open 7, the teacher changes the goal to 10 → applies tomorrow]');
const r2 = call('hwStart', ST, GID, 'test');
check(r2.questions.length === 7, 'Start → 7 questions');
const e1 = call('editGoal', T, GID, { goal: 10 });
check(e1.from === C.goalDayLabel_(Dn + 2), 'edit (goal 10) starts with the next period (' + e1.from + ')');
check(card().n === 7 && Number(sets().find(s => s.set_id === r2.set_id).n) === 7, 'the open set stays 7 (size fixed once opened)');
call('editGoal', T, GID, { goal: 5 });                                                   // back to 5 (still the next period)

console.log('[skip 3 periods (days 2 – 4, nothing answered) → day 5: 15 = the cap; missed in total]');
setClock(at(Dn + 4, 18));
const c5 = card();
check(sets().find(s => s.set_id === r2.set_id).status === 'expired', 'day 2 set opened, nothing answered → expired');
// day 2: 7 owed 7 · day 3: min(12, 15) = 12 owed 12 · day 4: min(17, 15) = 15 (2 over the cap) owed 15 · day 5: min(20, 15) = 15 (5 over)
check(c5 && c5.n === 15 && c5.owed === 15, 'day 5 card: 15 (capped at 3 × 5; owed coming in 15)');
const ps = periods().sort((a, b) => a.period_start < b.period_start ? -1 : 1);
check(ps.length === 4 && ps.map(p => p.status).join(',') === 'partial,missed,missed,missed' && ps.map(p => +p.size).join(',') === '5,7,12,15', 'Goal_Periods: partial 5 · missed 7 · missed 12 (no visit) · missed 15');
const r5 = call('hwStart', ST, GID, 'test');
const prof = call('studentProfile', T, ST, true), lines = prof.goals;
check(r5.questions.length === 15 && lines.length === 1 && lines[0].missed === 7 && lines[0].owed === 15, 'teacher (student page): owed 15 · missed in total 7 (2 + 5 above the cap)');
check(lines[0].strip.map(x => x.st).join(',') === 'partial,missed,missed,missed,open' && lines[0].strip[0].set_id === s1, 'teacher strip: ◐ · · · open, the partial day opens its Result');
check(lines[0].week.total === 4 && lines[0].week.done === 0 && lines[0].per === '5/day', '"last 7 days 0/4 done"');
check(!prof.sets.some(x => x.id === r2.set_id), 'Recent sets: the expired set (nothing answered) is not listed');
check(call('goOver', T, 'st:' + ST, '', true).scopes.some(s => s.id === 'a:' + GID && /^Daily goal · 5\/day/.test(s.label)), 'Go over: "Daily goal · 5/day" = every set of the goal');

console.log('[finish day 5 → Done ✓ · next set]');
answer(r5.set_id, 15);
G.fresh(); const sub = call('hwSubmit', ST, r5.set_id, { state: JSON.parse(C.setRow_(r5.set_id).state_json) });
check(sub && sub.submitted && sets().find(s => s.set_id === r5.set_id).status === 'submitted' && sub.title === 'Daily goal', 'Submit like any homework → the Result page');
const c5d = card();
check(c5d.done && c5d.next === C.goalDayLabel_(Dn + 5) && !c5d.set_id && c5d.result_set === r5.set_id, 'card: Done ✓ · next set ' + c5d.next);
setClock(at(Dn + 5, 7));
check(card().n === 5 && card().owed === 0, 'day 6: back to 5 (nothing owed)');

console.log('[Pause / Resume / Stop: from the next period]');
const pa = call('goalAction', T, GID, 'pause');
check(pa.from === C.goalDayLabel_(Dn + 6) && card() && card().n === 5, 'Pause → from ' + pa.from + '; today\'s set is still there');
setClock(at(Dn + 6, 9));
check(!card(), 'paused day: no card');
const pd = periods().find(p => p.period_start === C.goalDayStr_(Dn + 5));
check(pd && pd.status === 'missed' && +pd.owed_out === 5, 'day 6 (no visit) owes 5');
call('goalAction', T, GID, 'resume');
setClock(at(Dn + 7, 9));
check(card() && card().n === 10 && card().owed === 5, 'resumed: the owed 5 waited through the pause → 10');
check(periods().find(p => p.period_start === C.goalDayStr_(Dn + 6)).status === 'paused', 'Goal_Periods: the paused day is logged as paused (owes nothing)');
const tg = call('hwList', T, true).goals.find(g => g.goal_id === GID);
check(tg && tg.per === '5/day' && tg.who === 'Tess Test' && !tg.pending, 'Homework list: the goal in Daily goals (' + tg.who + ' · ' + tg.per + ')');
call('goalAction', T, GID, 'stop');
const tg2 = call('hwList', T, true).goals.find(g => g.goal_id === GID);
check(tg2 && tg2.pending && tg2.pending.state === 'stopped', 'Stop waits for the next period ("stops from ' + (tg2 && tg2.pending && tg2.pending.from) + '")');
setClock(at(Dn + 8, 9));
check(!card() && call('hwList', T, true).goals_past.some(g => g.goal_id === GID), 'after Stop: no card; the goal is in Past');

console.log('[picker]');
{
  const pick = (c, n, v, seed) => { G.fresh(); C.progressReset_(); return C.withStu_(c, C.studentFilter_(c), () => C.goalPick_(c, n, v, seed)); };
  C.dataAppend_('Level_Overrides', [{ student_code: 'FX-T03', subskill: 'TRIG.RT.LABEL', set_to: 'H', set_by: 'test', set_at: new Date(Date.now() - DAY).toISOString(), note: '', score: '' }]);
  const pk = pick('FX-T03', 6, { mode: 'choose', topics: ['TRIG.RT.LABEL'] }, 'seed-1');
  const lad = pk.qids.map(q => C.goalLadder_(qrow(q)));
  check(pk.qids.length === 6 && pk.qids.every(q => qrow(q).subskill === 'TRIG.RT.LABEL'), 'ticked sub-skill (TRIG.RT.LABEL): 6 questions, all of it');
  check(lad.every((x, i) => !i || x >= lad[i - 1]), 'the set goes easy → hard (' + pk.slots + ')');
  check(pk.slots === 'M3,H1,H2,H2,H3,H3', 'Hard student (Level_Overrides H): one step below (M3), then H1 → H2 → H3 (' + pk.slots + ')');
  const pe = pick('FX-T03', 3, { mode: 'choose', topics: ['TRIG.RT.SIDE_NUM'] }, 'seed-e');
  check(pe.slots === 'E1,E2,E3', 'Easy (not started) sub-skill: E1 → E2 → E3 (' + pe.slots + ')');
  const sk2 = {}, two = pick('FX-T03', 6, { mode: 'choose', topics: ['TRIG.RT.LABEL', 'TRIG.BR.READ'] }, 'seed-4');
  two.qids.forEach(q => { const k = qrow(q).subskill; sk2[k] = (sk2[k] || 0) + 1; });
  check(sk2['TRIG.RT.LABEL'] === 3 && sk2['TRIG.BR.READ'] === 3, 'two ticked sub-skills, 6 questions → 3 + 3 (spread evenly)');
  const skill = pick('FX-T03', 6, { mode: 'choose', topics: ['TRIG.RT'] }, 'seed-5'), us = {};
  skill.qids.forEach(q => { us[qrow(q).subskill] = 1; });
  check(skill.qids.length === 6 && skill.qids.every(q => qrow(q).skill === 'TRIG.RT') && Object.keys(us).length >= 4, 'a ticked SKILL: its sub-skills in turn (' + Object.keys(us).length + ' sub-skills in 6)');
  const rec = pick(ST, 5, { mode: 'recommended' }, 'seed-3'), per = {};
  rec.qids.forEach(q => { const k = qrow(q).skill; per[k] = (per[k] || 0) + 1; });
  check(rec.qids.length === 5 && Object.values(per).every(x => x <= 2) && Object.keys(per).length === 3, 'Recommended: over the path\'s 3 skills, at most 2 per skill in 5 (' + JSON.stringify(per) + ')');
  let off = 0, mix = 0, tot = 0;
  for (let i = 0; i < 10; i++) pick(ST, 5, { mode: 'recommended' }, 'seed-r' + i).qids.forEach(q => { tot++; if (qrow(q).skill === 'TRIG.CS') off++; if (qrow(q).skill === 'TRIG.MIX') mix++; });
  check(off === 0 && mix > 0, 'Recommended = the PATH only: 0 of ' + tot + ' from TRIG.CS (not on the path); Mixed allowed (' + mix + ')');
  C.dataAppend_('Review', [{ student_code: ST, qid: 'FX-G001', subskill: 'TRIG.BR.READ', attempt_id: 'A-test', reason: 'assignment', added_at: new Date().toISOString(), status: 'open', note: '' }]);
  const hurtSubs = [...new Set(C.openReview_(ST).map(r => r.subskill))], plan = C.goalRecPlan_(ST, 5, 'seed-h');
  check(hurtSubs.length >= 1 && hurtSubs.includes('TRIG.BR.READ') && hurtSubs.every(u => plan.slice(0, hurtSubs.length).includes(u)), 'what to practise first: the sub-skills with a wrong answer not fixed (open Review: ' + hurtSubs.join(', ') + ') come first (' + plan.join(', ') + ')');
  check(C.goalRecPlan_('FX-T02', 5, 's').length === 0, 'no path, nothing practised → Recommended has nothing (the teacher is told: no_path)');
  {                                                                                     // #236 (§5 #233) no path: the sub-skills practised in the last 30 days
    const st1 = C.dataRows_('Students').find(r => r.student_code === 'FX-T01'), np = {};
    Object.keys(st1).filter(k => k[0] !== '_').forEach(k => { np[k] = st1[k]; }); np.student_code = 'FX-NP1'; np.name = 'No Path'; C.dataAppend_('Students', [np]);
    const np2 = Object.assign({}, np, { student_code: 'FX-NP2', name: 'No Path 2' }); C.dataAppend_('Students', [np2]); G.fresh();
    const now = new Date(C.goalNowMs_()).toISOString();
    C.dataAppend_('Attempts', [{ attempt_id: 'A-NP1', student_code: 'FX-NP1', qid: 'FX-G010', subskill: 'TRIG.RT.RATIO', status: 'done', started_at: now, finished_at: now, scope: 'path', result: 'right_1' }]); G.fresh(); C.progressReset_();
    const plan = C.goalRecPlan_('FX-NP1', 5, 'np');
    check(plan.length === 5 && plan.every(u => u === 'TRIG.RT.RATIO'), 'no path → Recommended uses the sub-skills practised in the last 30 days (' + [...new Set(plan)].join(', ') + ')');
    const gN = call('createGoal', T, { target: 'st:FX-NP1', goal: 5, freq: 1, mode: 'recommended' }), gN2 = call('createGoal', T, { target: 'st:FX-NP2', goal: 5, freq: 1, mode: 'recommended' });
    check((home('FX-NP1').goals || []).some(a => a.goal_id === gN.goal_id) && !(home('FX-NP2').goals || []).some(a => a.goal_id === gN2.goal_id), 'card: shown when there is something to pick; no path and nothing practised → no card');
  }
  const xs = {}; C.questionRows_().filter(r => r.subskill === 'TRIG.RT.LABEL').forEach(r => { xs[r.qid] = 1; });
  const px = (() => { G.fresh(); C.progressReset_(); return C.withX_(xs, () => C.goalPick_('FX-T03', 10, { mode: 'choose', topics: ['TRIG.RT.LABEL', 'TRIG.RT.RATIO'] }, 'seed-x')); })();
  check(px.qids.length === 10 && px.qids.every(q => !xs[q]), 'the course\'s left-out items (#233) are never picked (10 from the rest)');
  C.dataAppend_('Level_Overrides', [{ student_code: 'FX-T03', subskill: 'TRIG.RT.CALC', set_to: 'M', set_by: 'test', set_at: new Date(Date.now() - DAY).toISOString(), note: '', score: '' }]);
  let whole = true, seenG = 0;
  for (let i = 0; i < 12; i++) {
    const p = pick('FX-T03', 5, { mode: 'choose', topics: ['TRIG.RT.CALC'] }, 'seed-g' + i), gi = p.qids.map(q => qrow(q)).filter(r => r.group_id);
    if (gi.length) { seenG++; if (gi.length !== 3 || gi.map(r => +r.group_order).join(',') !== '1,2,3' || p.qids.length !== 5) whole = false; }
  }
  const small = pick('FX-T03', 2, { mode: 'choose', topics: ['TRIG.RT.CALC'] }, 'seed-s');
  check(whole && seenG > 0 && small.qids.every(q => !qrow(q).group_id), 'a multi-part problem: all its parts, in order, only when it fits (' + seenG + ' of 12 sets had one; a set of 2 never)');
  check(C.goalTarget_('M', 0) === 2 && C.goalTarget_('M', 1) === 3 && C.goalTarget_('E', 0) === 0 && C.goalTarget_('E', 2) === 2 && C.goalTarget_('H', 0) === 5 && C.goalTarget_('H', 4) === 7, 'ramp: Medium E3 → M1 …, Easy E1 → E2 → E3, Hard M3 → …');
}

console.log('[a class goal: each member has their own periods; validation]');
{
  C.dataAppend_('Classes', [{ class_id: 'C-GT', name: 'Goal class (test)', student_codes: 'FX-T01, FX-T03', active: 'Yes' }]); G.fresh();
  const gc = call('createGoal', T, { target: 'C-GT', goal: 5, freq: 7, mode: 'recommended' });
  const a2 = (home('FX-T01').goals || []).filter(a => a.goal_id === gc.goal_id)[0];
  const o2 = call('hwStart', 'FX-T01', gc.goal_id, 'test');
  const gl = ['FX-T01', 'FX-T03'].map(c => call('studentProfile', T, c, true).goals.filter(g => g.goal_id === gc.goal_id)[0]);
  check(a2 && a2.n === 5 && a2.per === '5/week' && o2.questions.length === 5 && gl.every(Boolean) && gl.map(g => g.strip.slice(-1)[0].st).sort().join(',') === 'due,open', 'class goal 5/week: each student their own card and set; each student page has its own line (open / due)');
  let err = ''; try { call('createGoal', T, { target: 'st:' + ST, goal: 5, freq: 4 }); } catch (e) { err = e.message; }
  check(/every day, every 2 days/.test(err), 'frequency must be 1 / 2 / 3 / 7 days');
  err = ''; try { call('createGoal', T, { target: 'st:' + ST, goal: 5, freq: 1, mode: 'choose', topics: [] }); } catch (e) { err = e.message; }
  check(/Tick at least one skill/.test(err), 'ticked skills with none ticked → refused');
  err = ''; try { call('createGoal', 'NOT-TEACHER', { target: 'st:' + ST, goal: 5, freq: 1 }); } catch (e) { err = e.message; }
  check(/LOGIN/.test(err), 'a student code cannot create a goal');
  const g2 = call('createGoal', T, { target: 'st:FX-T03', goal: 10, freq: 2, mode: 'choose', topics: ['TRIG.RT.LABEL', 'TRIG.BR.READ'] });
  const c3 = (home('FX-T03').goals || []).filter(a => a.goal_id === g2.goal_id)[0];
  check(c3 && c3.n === 10 && c3.due && c3.per === '10 every 2 days', 'every 2 days: card 10, due ' + (c3 && c3.due));
  const o3 = call('hwStart', 'FX-T03', g2.goal_id, 'test');
  check(o3.questions.length === 10 && C.setQids_(C.setRow_(o3.set_id)).every(q => ['TRIG.RT.LABEL', 'TRIG.BR.READ'].includes(qrow(q).subskill)), 'ticked topics only');
  const np = call('createGoal', T, { target: 'st:FX-T02', goal: 5, freq: 1, mode: 'recommended' });
  check(np.no_path.length === 1, 'Recommended for a student with no path → the teacher is told (' + np.no_path.join(', ') + ')');
}
console.log('\n' + P + ' passed, ' + F + ' failed'); G.resetShift(); process.exit(F ? 1 : 0);
