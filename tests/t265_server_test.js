// #265 (§5 #264) own practice gets prepared branches like homework (#226c): for each outcome of the open question the server
// prepares the next question with the REAL pick (the score replay sees that outcome in the call's own copy only), the page shows the
// branch of its outcome at once and the save ACCEPTS it. Checked here on two identical copies of the app run side by side:
//   A = the page sends the branch of its outcome (want), B = no branches (as before #265).
// For every answer (right fast / normal / slow, right on the 2nd try, wrong twice, with a hint) and every solo scope (a sub-skill,
// the path, a practice set): A's next question = the branch = B's own pick; the attempt rows (result, pace, points) and the scores
// (Skill_Status) are the same in A and B; nothing is written by nextBranches; the open attempt is never left changed.
const { makeGas } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const mk = () => { const g = makeGas(); const call = (fn, ...a) => { const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); return g.call(fn, a); }; return { g, call }; };
const A = mk(), B = mk(), code = 'FX-T03';
const key = (x, qid) => { x.g.fresh(); return String(x.g.ctx.answerSpec_(x.g.ctx.libQuestion_(qid)).k[0]); };
const wrongOf = k => /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '9.99';
const rowsN = x => ['Attempts', 'Tries', 'Skill_Status', 'Review'].map(t => x.g.table(t).length).join('/');
[A, B].forEach(x => x.call('login', code, 'd', true));
// one answer in both copies; plan = { sec, wrongFirst, wrongTwice, hint }
function step(scope, plan, label) {
  const qa = A.call('nextQuestion', code, Object.assign({ device: 'a' }, scope)), qb = B.call('nextQuestion', code, Object.assign({ device: 'b' }, scope));
  if (!qa.ok || !qb.ok) { check(qa.ok === qb.ok, label + ': both copies end the same way (' + (qa.msg || qa.set_done || '') + ')'); return null; }
  check(qa.q.qid === qb.q.qid, label + ': the same question in both copies (' + qa.q.qid + ')');
  if (plan.hint) { A.call('useHint', code, qa.attempt_id); B.call('useHint', code, qb.attempt_id); }
  const n0 = rowsN(A), att0 = JSON.stringify(A.g.table('Attempts').find(r => r.attempt_id === qa.attempt_id));
  const br = A.call('nextBranches', code, Object.assign({ after: qa.q.qid, device: 'a' }, scope));
  check(br.ok && rowsN(A) === n0 && JSON.stringify(A.g.table('Attempts').find(r => r.attempt_id === qa.attempt_id)) === att0, label + ': nextBranches wrote nothing, the open attempt unchanged');
  const k = key(A, qa.q.qid), tm = { sec: plan.sec, answer_sec: plan.sec };
  let cls;
  if (plan.wrongTwice) { [A, B].forEach((x, i) => { const aid = i ? qb.attempt_id : qa.attempt_id; x.call('submitTry', code, aid, wrongOf(k), tm, false, i ? Object.assign({ device: 'b' }, scope) : null); }); cls = 'W'; }
  else if (plan.wrongFirst) { [A, B].forEach((x, i) => { const aid = i ? qb.attempt_id : qa.attempt_id; x.call('submitTry', code, aid, wrongOf(k), tm, false, null); }); cls = 'R2'; }
  else cls = plan.sec <= br.band.f ? 'F' : plan.sec <= br.band.n ? 'N' : 'S';
  const last = plan.wrongTwice ? wrongOf(k) : k, okLast = !plan.wrongTwice;
  const bq = br.b[cls], bItem = (br.list || []).find(x => x.q.qid === bq);
  const want = bItem ? { qid: bq, aid: bItem.attempt_id } : null;
  const ra = A.call('submitTry', code, qa.attempt_id, last, tm, okLast, Object.assign({ device: 'a', have: (br.list || []).map(x => x.q.qid) }, scope, want ? { want } : {}));
  const rb = B.call('submitTry', code, qb.attempt_id, last, tm, okLast, Object.assign({ device: 'b' }, scope));
  const na = ra.next && ra.next.ok ? (ra.next.q ? ra.next.q.qid : ra.next.slim) : '', nb = rb.next && rb.next.ok ? rb.next.q.qid : '';
  check(na === nb && (!want || (ra.next.attempt_id === want.aid && na === want.qid)) && !(ra.next && ra.next.br_disagree), label + ': outcome ' + cls + ' → branch ' + (bq || '—') + ' = the server\'s own pick ' + (nb || '—') + ' (accepted, same attempt id, no disagreement)');
  const ra1 = A.g.table('Attempts').find(r => r.attempt_id === qa.attempt_id), rb1 = B.g.table('Attempts').find(r => r.attempt_id === qb.attempt_id);
  const same = ['status', 'result', 'pace', 'step_credit', 'counted', 'n_tries', 'level_at_start', 'subskill'].every(f => String(ra1[f]) === String(rb1[f]));
  check(same && JSON.stringify(ra.progress) === JSON.stringify(rb.progress), label + ': the attempt (result ' + ra1.result + ', pace ' + (ra1.pace || '—') + ', points ' + ra1.step_credit + ') and the score are the same as without branches');
  return ra;
}
console.log('a sub-skill (TRIG.RT.LABEL)');
const S1 = { subskill: 'TRIG.RT.LABEL' };
step(S1, { sec: 5 }, '1 right fast'); step(S1, { sec: 5 }, '2 right fast'); step(S1, { sec: 5 }, '3 right fast');
step(S1, { sec: 5, wrongFirst: true }, '4 right on try 2'); step(S1, { sec: 5, wrongTwice: true }, '5 wrong twice');
step(S1, { sec: 40, hint: true }, '6 right with a hint'); step(S1, { sec: 200 }, '7 right slow'); step(S1, { sec: 5 }, '8 right fast');
console.log('the path');
step({}, { sec: 5 }, 'P1 right fast'); step({}, { sec: 5, wrongTwice: true }, 'P2 wrong'); step({}, { sec: 5 }, 'P3 right fast');
console.log('a practice set (2 sub-skills, 4 questions)');
const pa = A.call('psStart', code, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 4, 'a'), pb = B.call('psStart', code, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 4, 'b');
check(pa.ok && pb.ok, 'the set starts in both copies');
if (pa.ok && pb.ok) {
  // the two copies give the set different ids: map B's id per call
  for (let i = 0; i < 4; i++) {
    const qa = A.call('nextQuestion', code, { pset: pa.pset_id, device: 'a' }), qb = B.call('nextQuestion', code, { pset: pb.pset_id, device: 'b' });
    if (!qa.ok || !qb.ok) { check(qa.ok === qb.ok, 'set ' + (i + 1) + ': both end'); break; }
    check(qa.q.qid === qb.q.qid, 'set ' + (i + 1) + ': the same question (' + qa.q.qid + ')');
    const br = A.call('nextBranches', code, { pset: pa.pset_id, after: qa.q.qid }), k = key(A, qa.q.qid), cls = 5 <= br.band.f ? 'F' : 'N';
    const bq = br.b[cls], it = (br.list || []).find(x => x.q.qid === bq), want = it ? { qid: bq, aid: it.attempt_id } : null;
    const ra = A.call('submitTry', code, qa.attempt_id, k, { sec: 5, answer_sec: 5 }, true, Object.assign({ pset: pa.pset_id, device: 'a' }, want ? { want } : {}));
    const rb = B.call('submitTry', code, qb.attempt_id, k, { sec: 5, answer_sec: 5 }, true, { pset: pb.pset_id, device: 'b' });
    const na = ra.next && ra.next.ok ? ra.next.q.qid : '', nb = rb.next && rb.next.ok ? rb.next.q.qid : '';
    check(na === nb && (!want || ra.next.attempt_id === want.aid) && (!na || !!want), 'set ' + (i + 1) + ': branch ' + (bq || 'none (the set ends)') + ' = server ' + (nb || 'end'));
  }
}
// scores at the end: every Skill_Status row of the student the same in A and B
const ss = x => x.g.table('Skill_Status').filter(r => r.student_code === code).map(r => [r.subskill, r.position, r.level, r.attempts, r.right1].join(':')).sort().join(' | ');
check(ss(A) === ss(B), 'Skill_Status at the end is the same in both copies');
// a shown branch the server would not pick (a stale branch): still accepted, logged
const q = A.call('nextQuestion', code, { subskill: 'TRIG.RT.LABEL', device: 'a' }), other = A.g.ctx.livePool_().filter(r => r.subskill === 'TRIG.RT.LABEL' && r.qid !== q.q.qid)[0].qid;
const r = A.call('submitTry', code, q.attempt_id, key(A, q.q.qid), { sec: 5, answer_sec: 5 }, true, { subskill: 'TRIG.RT.LABEL', device: 'a', want: { qid: other, aid: 'A' + 'ZZTEST265X1' } });
check(r.next && r.next.ok && r.next.q.qid === other && r.next.attempt_id === 'AZZTEST265X1', 'a branch the server would not choose (stale) is still kept — a shown question never changes' + (r.next && r.next.br_disagree ? ' (logged: ' + r.next.br_disagree + ')' : ''));
const bad = A.call('nextQuestion', code, { subskill: 'TRIG.RT.LABEL', device: 'a' }), r2 = A.call('submitTry', code, bad.attempt_id, key(A, bad.q.qid), { sec: 5, answer_sec: 5 }, true, { subskill: 'TRIG.RT.LABEL', device: 'a', want: { qid: 'FX-NOPE', aid: 'AZZTEST265X2' } });
check(r2.next && r2.next.ok && r2.next.q.qid !== 'FX-NOPE', 'an unknown / out-of-scope branch is never accepted (the server\'s own pick)');
// #253 review 17: a swap on the page → one Perf_Log row
A.call('perfNote', code, { fn: 'swap', path: 'branch practice' }); A.g.fresh(); A.g.ctx.perfWrite_(JSON.parse(A.g.cache.get('msb_perf_buf') || '[]'));
check(A.g.table('Perf_Log').some(r => r.fn === 'swap' && /branch practice/.test(r.path)), 'a swap reported by the page is counted in Perf_Log (fn swap)');
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
