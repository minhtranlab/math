/**
 * MSB — smart picking (#47, rebuilt for the 0–9 score in #189, BRAIN §5 #183). Used by Practice with teacher (Steady /
 * Stretch) and by Home practice sets of ≥ 2 sub-skills. The LEVEL of every pick comes from the score (Progress.gs):
 *  a. ORDER: the ticked sub-skills easy → hard by `rank` (skill map, #48), else skill-map order; same rank → a random order
 *     that stays the same for the whole session / set (seeded by its id).
 *  b. ROUND 1 (sweep): one question per sub-skill, in that order — Steady: at the HIGHER of the teacher's start level and
 *     the level the score serves (#192 Q2: the teacher's level is a floor; a set: the score's level); Stretch: at the level the sub-skill has REACHED (H for Solid). Stretch probe-up: after 2 right
 *     first tries FAST in a row in this session, the first question of a sub-skill the student has never done is served
 *     one level up.
 *  c. ROUND 2+: rotation at the level the score serves; sub-skills in a dip (score under the floor of the level reached)
 *     or with a wrong in their last 3 answers come back more often (× 3); Solid ones rarely (× ¼); never the same
 *     sub-skill 3 times in a row.
 * Everything is replayed from the history (the answers + what is already planned), so the plan on Control and what the
 * student gets come from the same rule. A served question whose answer is not in yet counts as neutral.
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
/** The score state of a sub-skill for picking: opts.prog(sub) (cached), else a fresh student (S 0, E). */
function smProg_(opts, s) {
  var c = opts._pc = opts._pc || {};
  if (!c[s]) c[s] = opts.prog ? opts.prog(s) : { level: 'E', reach: 'E', solid: false, dip: false, recent: [], n: 0, touched: false };
  return c[s];
}
/** Replay of this session / set: events = [{sub, level, result?, fast?}] in order (result missing = not answered yet). */
function smState_(events, opts) {
  var st = { ptr: 0, swept: {}, last: {}, recent: [], n: 0, fastRun: 0, wrongHere: {} };
  events.forEach(function (e) {
    var s = e.sub;
    st.n++; st.recent.push(s); st.last[s] = st.n;
    st.swept[s] = 1;
    while (st.ptr < opts.order.length && st.swept[opts.order[st.ptr]]) st.ptr++;
    if (!e.result || e.result === 'key_skip') return;                      // not answered yet / the teacher skipped it: neutral
    st.fastRun = e.result === 'right_1' && e.fast ? st.fastRun + 1 : 0;
    st.wrongHere[s] = e.result === 'right_1' || e.result === 'right_slow' ? 0 : (st.wrongHere[s] || 0) + 1;
  });
  return st;
}
/** Is this sub-skill weak now? (a dip, a wrong / later / skipped answer in its last 3, or a wrong in this session) */
function smWeak_(p, st, s) { return !!(p.dip || (p.recent || []).some(function (x) { return x === 'W' || x === 'Z'; }) || st.wrongHere[s]); }
/** The next free pick {sub, level, why} after these events. opts = {order, start ('' = the score's level), mode, prog, teacher}. */
function smNext_(events, opts) {
  var order = opts.order; if (!order.length) return null;
  var st = smState_(events, opts), stretch = opts.mode === 'stretch';
  if (st.ptr < order.length) {                                             // b. round 1 (sweep)
    var s0 = order[st.ptr], p0 = smProg_(opts, s0), lv;
    if (stretch) lv = p0.reach === 'Solid' ? 'H' : SM_LV.indexOf(p0.reach) >= 0 ? p0.reach : p0.level;
    else { var st0 = typeof opts.start === 'function' ? opts.start(s0) : opts.start;   // #226 a start level per sub-skill (homework rows)
      lv = st0 && /^[EMH]$/.test(st0) && SM_LV.indexOf(st0) > SM_LV.indexOf(p0.level) ? st0 : p0.level; }   // #192 Q2: the HIGHER of the teacher's level and the score's
    if (stretch && st.fastRun >= 2 && !p0.n && !p0.touched && lv !== 'H') return { sub: s0, level: smUp_(lv), why: 'probe' };
    return { sub: s0, level: lv, why: 'sweep' };
  }
  var r = st.recent, ban = order.length > 1 && r.length >= 2 && r[r.length - 1] === r[r.length - 2] ? r[r.length - 1] : '';
  var best = null, bestV = -1;
  order.forEach(function (s, i) {                                          // c. round 2+ (rotation)
    if (s === ban) return;
    var p = smProg_(opts, s), since = st.n - (st.last[s] || 0) + 1, w = smWeak_(p, st, s) ? 3 : p.solid ? 0.25 : 1;
    if (order.length > 1 && r[r.length - 1] === s) w *= 0.5;                 // just had it: less likely again
    var v = since * w + (order.length - i) * 1e-6;
    if (v > bestV) { bestV = v; best = s; }
  });
  var pb = smProg_(opts, best);
  return { sub: best, level: pb.level, why: smWeak_(pb, st, best) ? 'weak' : pb.solid ? 'strong' : 'rotate' };
}
/** History of a teacher session / practice set as events (oldest first). */
function smEvents_(rows) {
  return rows.slice().sort(function (a, b) { return toMs_(a.started_at) - toMs_(b.started_at) || a._row - b._row; }).map(function (a) {
    var done = clean_(a.status) === 'done';
    return { sub: clean_(a.subskill), level: clean_(a.difficulty).toUpperCase(), result: done ? clean_(a.result) : '', fast: done && clean_(a.pace) === 'fast', qid: clean_(a.qid) };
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
