/**
 * MSB — smart picking (#47, BRAIN §5 #76; Minh approved the design after the Su lesson 01/12).
 * Used by Practice with teacher and by Home practice sets of ≥ 2 sub-skills.
 *  a. ORDER: the ticked sub-skills easy → hard by `rank` (skill map, #48), else skill-map order; same rank → a random order
 *     that stays the same for the whole session / set (seeded by its id).
 *  b. ROUND 1 (sweep): one question per sub-skill, in that order. The first at the start level. After an answer: right on
 *     the FIRST try and not slow → the next sub-skill starts ONE level higher (E→M→H, max H); right on the first try but
 *     SLOW → the next sub-skill stays at the SAME level (#49); wrong (or right only later) → the SAME sub-skill again one
 *     level lower (min E), once, then the sweep goes on.
 *  c. ROUND 2+: keep rotating; weak sub-skills (wrong, right only later) come back more often; each new wrong drops that
 *     sub-skill one more level (down to E), a right first try brings a dropped sub-skill back up one level (#49); a
 *     sub-skill right on the first try at H twice = strong → rare; never the same sub-skill 3 times in a row.
 * Everything is REPLAYED from the history (the answers + what is already planned), so the plan on Control and what the
 * student gets come from the same rule. A served question whose answer is not in yet counts as neutral (no jump, no retest).
 */
var SM_LV = ['E', 'M', 'H'];
function smUp_(l) { return SM_LV[Math.min(2, Math.max(0, SM_LV.indexOf(l)) + 1)]; }
function smDown_(l) { return SM_LV[Math.max(0, Math.max(0, SM_LV.indexOf(l)) - 1)]; }
function smHash_(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; } return h; }
/** a. the sub-skills easy → hard (rank, else skill-map order); ties in a fixed random order (seed). */
function smOrder_(subs, seed) {
  var idx = skillIdx_(), rk = idx.rank || {}, hasRank = subs.some(function (u) { return rk[u] !== undefined; });
  return subs.slice().sort(function (a, b) {
    var ra = hasRank ? (rk[a] !== undefined ? rk[a] : 999) : (idx.order[a] || 999), rb = hasRank ? (rk[b] !== undefined ? rk[b] : 999) : (idx.order[b] || 999);
    return ra - rb || smHash_(seed + '|' + a) - smHash_(seed + '|' + b);
  });
}
/** Replay: events = [{sub, level, result?, slow?}] in order (result missing = not answered yet).
 *  opts = {order, start (level of the first question), own (sub → the student's own level, sets only)}. */
function smState_(events, opts) {
  var st = { ptr: 0, carry: opts.start || 'E', lvl: {}, steps: {}, drop: {}, last: {}, weak: {}, strongH: {}, retest: null, retested: {}, recent: [], swept: {}, n: 0 };
  events.forEach(function (e) {
    var s = e.sub, L = SM_LV.indexOf(e.level) >= 0 ? e.level : 'E';
    st.n++; st.recent.push(s); st.last[s] = st.n;
    if (st.retest && st.retest.sub === s) st.retest = null;
    if (!st.swept[s] && opts.order[st.ptr] === s) { st.swept[s] = 1; st.ptr++; }
    else if (!st.swept[s]) st.swept[s] = 1;
    while (st.ptr < opts.order.length && st.swept[opts.order[st.ptr]]) st.ptr++;
    if (!e.result || e.result === 'key_skip' || e.result === 'right_slow') { st.carry = L; st.lvl[s] = st.lvl[s] || L; if (st.ptr >= opts.order.length && !st.retest) st.round2 = true; return; }   // not answered yet / skipped / #88 slow-right: neutral
    var first = e.result === 'right_1', good = first && !e.slow, need = opts.need || 3;
    if (!st.lvl[s]) st.lvl[s] = L;
    if (first && st.round2 && st.drop[s]) {         // #49 round 2+: a right first try brings a dropped sub-skill back up one level
      st.weak[s] = 0; st.carry = good ? smUp_(L) : L; st.lvl[s] = smUp_(st.lvl[s]); st.drop[s]--; st.steps[s] = 0;
      if (good && L === 'H') st.strongH[s] = (st.strongH[s] || 0) + 1;
    } else if (good) {                              // within a sub-skill the level moves like Practice: `need` right first tries → one up
      st.weak[s] = 0; st.carry = smUp_(L);
      if (SM_LV.indexOf(L) >= SM_LV.indexOf(st.lvl[s])) { st.steps[s] = (st.steps[s] || 0) + 1; if (st.steps[s] >= need) { st.lvl[s] = smUp_(st.lvl[s]); st.steps[s] = 0; } }
      if (L === 'H') st.strongH[s] = (st.strongH[s] || 0) + 1;
    } else if (first) {                             // #49 right on the first try but SLOW: the next sub-skill stays at the same level; no retest
      st.weak[s] = 0; st.carry = L;
    } else {
      st.weak[s] = (st.weak[s] || 0) + 1; st.carry = L;
      if (!st.round2 && !st.retested[s]) {
        st.retest = { sub: s, level: smDown_(L) }; st.retested[s] = 1;                                   // round 1: test again one lower
        if (st.lvl[s] !== smDown_(L)) st.drop[s] = (st.drop[s] || 0) + 1;
        st.lvl[s] = smDown_(L); st.steps[s] = 0;
      } else if (st.round2) {                       // #49 round 2+: each new wrong drops it one more level (min E)
        var lo = smDown_(st.lvl[s]); if (lo !== st.lvl[s]) { st.lvl[s] = lo; st.drop[s] = (st.drop[s] || 0) + 1; } st.steps[s] = 0;
      }
    }
    if (st.ptr >= opts.order.length && !st.retest) st.round2 = true;
  });
  return st;
}
/** The next free pick {sub, level, why} after these events. */
function smNext_(events, opts) {
  var order = opts.order; if (!order.length) return null;
  var st = smState_(events, opts), own = opts.own || {};
  var first = function (s) { var l = st.carry; if (own[s] && SM_LV.indexOf(own[s]) > SM_LV.indexOf(l)) l = own[s]; return l; };
  if (st.retest) return { sub: st.retest.sub, level: st.retest.level, why: 'retest' };
  if (st.ptr < order.length) { var s0 = order[st.ptr]; return { sub: s0, level: events.length ? first(s0) : (own[s0] && !opts.teacher ? own[s0] : opts.start || 'E'), why: 'sweep' }; }
  var r = st.recent, ban = order.length > 1 && r.length >= 2 && r[r.length - 1] === r[r.length - 2] ? r[r.length - 1] : '';
  var best = null, bestV = -1;
  order.forEach(function (s, i) {
    if (s === ban) return;
    var since = st.n - (st.last[s] || 0) + 1, w = st.weak[s] ? 3 : (st.strongH[s] || 0) >= 2 ? 0.25 : 1;
    if (order.length > 1 && r[r.length - 1] === s) w *= 0.5;                 // just had it: less likely again
    var v = since * w + (order.length - i) * 1e-6;
    if (v > bestV) { bestV = v; best = s; }
  });
  var lv = st.lvl[best] || first(best);            // #49: a drop in round 2 may go below the student's own level (down to E)
  return { sub: best, level: lv, why: st.weak[best] ? 'weak' : (st.strongH[best] || 0) >= 2 ? 'strong' : 'rotate' };
}
/** History of a teacher session / practice set as events (oldest first). */
function smEvents_(rows) {
  return rows.slice().sort(function (a, b) { return toMs_(a.started_at) - toMs_(b.started_at) || a._row - b._row; }).map(function (a) {
    var done = clean_(a.status) === 'done';
    return { sub: clean_(a.subskill), level: clean_(a.difficulty).toUpperCase(), result: done ? clean_(a.result) : '', slow: done && clean_(a.pace) === 'slow', qid: clean_(a.qid) };
  });
}
/** One question for {sub, level}: a live one not used in this session / set (else the least recent), nearest level. */
function smQuestion_(sub, level, mine, soft, hard) {
  hard = hard || {};                                                        // hard = the open question + planned slots; soft = done in this session / set
  var pool = orderPool_(livePool_().filter(function (r) { return clean_(r.subskill) === sub && startable_(r); }), mine, level, '');   // #51 never start on part 2+   // level first, then not done, then least recent
  var at = function (r) { return clean_(r.difficulty).toUpperCase() === level; }, ok = function (r) { return !hard[clean_(r.qid)]; }, fr = function (r) { return !soft[clean_(r.qid)]; };
  var p = pool.filter(function (r) { return at(r) && ok(r) && fr(r); })[0] || pool.filter(function (r) { return at(r) && ok(r); })[0] ||
          pool.filter(function (r) { return ok(r) && fr(r); })[0] || pool.filter(ok)[0] || pool[0];
  return p ? { qid: clean_(p.qid), sub: sub, level: clean_(p.difficulty).toUpperCase() } : null;
}
