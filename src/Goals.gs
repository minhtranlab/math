/**
 * Math Gym — #219b "Daily goal", copied from SAT Math Lib v0.26.0 (#136, satmath @94cb05d src/Goals.gs) with SML's rules
 * unchanged (BRAIN §5 #225). The teacher sets HOW MANY questions (5 / 10 / 15 / any) and HOW OFTEN (every 1 / 2 / 3 / 7 days);
 * the topics are Recommended (from the student's path) or the teacher's ticked skills; the app picks the questions.
 *
 * Periods (Asia/Saigon days): period 1 starts at goal_start_hour (00:00) on the start day and lasts freq days; each next one
 * starts the day after. Optional end day. Every change (count, frequency, topics, students, Pause / Resume / Stop) applies from
 * the NEXT period: a version {from: first day, …} kept in Goals.versions; the period grid follows the version in force on its
 * first day.
 *
 * Owed: size_k = min(goal + owed_{k-1}, cap × goal) (cap = goal_cap_mult, 3); owed_k = size_k − answered_k (answered = right
 * or wrong; a blank does not count). No visit → owes the whole size. A paused period owes nothing and keeps what was owed.
 * Owed above the cap is not served but counted for the teacher ("missed in total").
 *
 * The set of a period is built the first time the student opens it in that period and is then FIXED — a normal homework set
 * (Sets kind 'assignment', assignment_id = the goal id), so it follows every homework rule: no hint, the answers only after
 * Submit, Result page / Go over / mistake types / ✓ Checked (#230), the full time (#230 F), one place at a time (#229), the
 * maths keypad (#228), no worked examples (#217). At the end of its period an unfinished set closes: the answered questions
 * are graded like a Submit (progress "Closed at the end of its period"), the unanswered ones are dropped from the set (never
 * marked seen); nothing answered → status expired. Done lazily the next time the student opens Home (under the lock); every
 * teacher screen works the same numbers out without writing.
 *
 * Math Gym adaptation (#219b): Recommended = from the student's PATH only (the course's left-out items stay out, #233): what to
 * practise first (wrong and not fixed, teacher-tagged mistakes, weak sub-skills), then the path's next sub-skills not yet
 * practised; ≤ 2 per skill per 5; Mixed sub-skills allowed. Levels = Math Gym's own sub-skill levels (Progress.gs).
 *
 * Tabs: Goals (one row per goal) · Goal_Periods (one row per goal × student × period: written when a set opens and when a
 * period is closed — a log for Minh; the app trusts its size + set id).
 */
var GOAL_LABEL = 'Daily goal';                                     // the one place the label lives
var GOAL_FREQS_ = [1, 2, 3, 7];
var GOAL_FREQ_NAMES_ = { 1: 'every day', 2: 'every 2 days', 3: 'every 3 days', 7: 'every week' };
var GOAL_MAX_ = 40;
var GOAL_LADDER_ = ['E1', 'E2', 'E3', 'M1', 'M2', 'M3', 'H1', 'H2', 'H3'];
var _goalNow = 0;                                                  // tests: the clock (ms); 0 = now
function goalNowMs_() { return _goalNow || Date.now(); }
function goalHour_() { var h = Number(getSettings_().goal_start_hour); return h >= 0 && h < 24 ? Math.floor(h) : 0; }
function goalCap_() { var c = Number(getSettings_().goal_cap_mult); return c >= 1 ? c : 3; }
/** Day number of a moment in Asia/Saigon (UTC+7), shifted by the period start hour. */
function goalDayOf_(ms) { return Math.floor((ms + (7 - goalHour_()) * 3600000) / 86400000); }
function goalToday_() { return goalDayOf_(goalNowMs_()); }
function goalDayFromStr_(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fmtDay_(v)); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : null; }
function goalDayStr_(d) { return new Date(d * 86400000).toISOString().slice(0, 10); }
/** "Fri 18/12" */
function goalDayLabel_(d) { var x = new Date(d * 86400000); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.getUTCDay()] + ' ' + ('0' + x.getUTCDate()).slice(-2) + '/' + ('0' + (x.getUTCMonth() + 1)).slice(-2); }
function goalFreqName_(f) { return GOAL_FREQ_NAMES_[f] || 'every ' + f + ' days'; }
function goalPer_(v) { return v.goal + (v.freq === 1 ? '/day' : v.freq === 7 ? '/week' : ' every ' + v.freq + ' days'); }

/* ---------------- rows ---------------- */
function goalTabRows_(tab) { try { return dataRows_(tab); } catch (e) { return []; } }   // before ?update=1 made the tabs: none
function goalRows_() { return goalTabRows_(TAB.GOALS).filter(function (g) { return clean_(g.goal_id) && clean_(g.status) !== 'deleted'; }); }
function isGoalId_(aid) { return /^G-/.test(String(aid || '')); }
/** A Goals row → {id, start, end, versions: [{from, goal, freq, mode, topics, target, state}]} */
function goalParse_(g) {
  var vs = []; try { vs = JSON.parse(clean_(g.versions) || '[]') || []; } catch (e) { vs = []; }
  var start = goalDayFromStr_(g.start), end = clean_(g.end) ? goalDayFromStr_(g.end) : null;
  if (!vs.length) {                                                // a row typed by hand: one version from its columns
    var tp = []; try { tp = JSON.parse(clean_(g.topics) || '[]') || []; } catch (e) {}
    vs = [{ from: start, goal: Number(g.goal) || 5, freq: Number(g.freq_days) || 1, mode: clean_(g.topics_mode) || 'recommended', topics: tp,
            target: clean_(g.target_type) === 'student' ? 'st:' + normCode_(g.target_id) : clean_(g.target_id), state: 'active' }];
  }
  vs.sort(function (a, b) { return a.from - b.from; });
  return { id: clean_(g.goal_id), row: g, start: start, end: end, versions: vs, created: g.created };
}
function goalVersionAt_(G, day) {
  var v = G.versions[0];
  for (var i = 0; i < G.versions.length; i++) if (G.versions[i].from <= day) v = G.versions[i];
  return v;
}
var _goalMem = {}, _goalMemOf = null;
function goalMembers_(target) {
  var t = String(target || ''), cls = null; try { cls = dataRows_(TAB.CLASSES); } catch (e) {}
  if (!_goalMem || _goalMemOf !== cls) { _goalMem = {}; _goalMemOf = cls; }   // a new read of Classes = a new call: worked out again
  if (_goalMem[t]) return _goalMem[t];
  var m = [];
  if (t.indexOf('st:') === 0) m = [normCode_(t.slice(3))];
  else { var c = classRows_().filter(function (x) { return clean_(x.class_id) === t; })[0]; m = c ? codesOf_(c.student_codes) : []; }
  return (_goalMem[t] = m);
}
function goalHasStudent_(G, codeN) { return G.versions.some(function (v) { return goalMembers_(v.target).indexOf(codeN) >= 0; }); }
/** Goals that have this student in any version (cheap: the Goals tab only). */
function goalsOf_(codeN) { return goalRows_().map(goalParse_).filter(function (G) { return G.start !== null && goalHasStudent_(G, codeN); }); }

/* ---------------- one student's periods (pure: reads only) ---------------- */
var _goalCtx = null, _goalCtxOf = null;
function goalAnswered_(s) {
  if (!s) return 0;
  var st = clean_(s.status);
  if (st === 'expired') return 0;
  if (isSubmitted_(s)) return Math.max(0, (Number(s.n) || 0) - (Number(s.n_blank) || 0));
  var a = (parseState_(s) || {}).ans || {};
  return setQids_(s).filter(function (q) { return a[q] !== undefined && a[q] !== null && String(a[q]) !== ''; }).length;
}
function goalFinished_(s) { return !!s && (isSubmitted_(s) || clean_(s.status) === 'expired'); }
function goalCtx_() {
  var t1 = dataRows_(TAB.SETS), t2 = null; try { t2 = dataRows_(TAB.GOAL_PERIODS); } catch (e) {}
  if (_goalCtx && _goalCtxOf && _goalCtxOf[0] === t1 && _goalCtxOf[1] === t2) return _goalCtx;   // the same reads → the same answer
  _goalCtxOf = [t1, t2];
  var recs = {}, sets = {};
  goalTabRows_(TAB.GOAL_PERIODS).forEach(function (r) { recs[clean_(r.goal_id) + '|' + normCode_(r.student_code) + '|' + fmtDay_(r.period_start)] = r; });
  dataRows_(TAB.SETS).forEach(function (s) { if (isGoalId_(clean_(s.assignment_id))) sets[clean_(s.set_id)] = s; });
  _goalCtx = {
    rec: function (gid, c, day) { return recs[gid + '|' + c + '|' + goalDayStr_(day)] || null; },
    set: function (id) { return sets[String(id)] || null; }
  };
  return _goalCtx;
}
function goalReset_() { _goalCtx = null; _goalCtxOf = null; _goalMem = {}; _goalMemOf = null; }
/**
 * The periods of goal G for one student up to now: [{no, start, end, current, goal, freq, size, owed_in, owed_out, answered,
 * dropped, set_id, set_done, status (done / partial / missed / open / due / paused)}] + owed now + missed in total.
 */
function goalTimeline_(G, codeN, nowMs) {
  var ctx = goalCtx_(), today = goalDayOf_(nowMs || goalNowMs_()), cap = goalCap_();
  var out = [], owed = 0, missed = 0, day = G.start, k = 0, cur = null;
  if (day === null) return { periods: [], owed: 0, missed: 0, current: null, next_day: null };
  while (day <= today && (G.end === null || day <= G.end) && k < 3000) {
    var v = goalVersionAt_(G, day);
    if (v.state === 'stopped') break;
    var len = Math.max(1, Number(v.freq) || 1), end = day + len - 1, isCur = today <= end;
    k++;
    if (goalMembers_(v.target).indexOf(codeN) < 0) { day = end + 1; continue; }        // not in the goal then: no period
    var p = { no: k, start: day, end: end, current: isCur, goal: Number(v.goal) || 0, freq: len, owed_in: owed, dropped: 0, answered: 0, set_id: '', set_done: false };
    if (v.state === 'paused') {
      p.paused = true; p.size = 0; p.owed_out = owed; p.status = 'paused';
    } else {
      var rec = ctx.rec(G.id, codeN, day), want = p.goal + owed, capN = cap * p.goal;
      if (rec && clean_(rec.set_id)) { p.size = Number(rec.size) || 0; p.set_id = clean_(rec.set_id); p.dropped = Number(rec.missed) || 0; p.owed_in = Number(rec.owed_in) || 0; }
      else { p.size = Math.min(want, capN); p.dropped = Math.max(0, want - capN); }
      var s = p.set_id ? ctx.set(p.set_id) : null;
      if (s) { p.answered = goalAnswered_(s); p.set_done = goalFinished_(s); p.set_open = !p.set_done; }
      if (isCur) { p.status = p.set_done ? 'done' : s ? 'open' : 'due'; p.owed_out = null; if (s) missed += p.dropped; }
      else {
        p.owed_out = Math.max(0, p.size - p.answered);
        p.status = p.size && p.answered >= p.size ? 'done' : p.answered > 0 ? 'partial' : 'missed';
        owed = p.owed_out; missed += p.dropped;
      }
    }
    out.push(p); if (isCur) cur = p;
    day = end + 1;
  }
  // owed now: still in today's set while it is not done; once done, only what was left blank
  return { periods: out, owed: cur ? (cur.set_done ? Math.max(0, cur.size - cur.answered) : cur.owed_in) : owed, missed: missed, current: cur, next_day: cur ? goalNextDay_(G, cur.end + 1, codeN) : null };
}
/** The first day of the next period that will have a set for this student (null: paused / stopped / ended / not in it). */
function goalNextDay_(G, day, codeN) {
  if (G.end !== null && day > G.end) return null;
  var v = goalVersionAt_(G, day);
  if (v.state !== 'active' || goalMembers_(v.target).indexOf(codeN) < 0) return null;
  return day;
}
/** First day of the period after the one running now (changes start there); before the start: the start day. */
function goalNextStart_(G, nowMs) {
  var today = goalDayOf_(nowMs || goalNowMs_()), day = G.start, k = 0;
  if (today < G.start) return G.start;
  while (day <= today && k < 3000) { var v = goalVersionAt_(G, day); day += Math.max(1, Number(v.freq) || 1); k++; }
  return day;
}

/* ---------------- the picker ---------------- */
/** E1 … H3 → 0 … 8 (the item's difficulty + its level 1–3). */
function goalLadder_(r) {
  var d = clean_(r.difficulty).toUpperCase(), b = { E: 0, M: 3, H: 6 }[d]; if (b === undefined) b = 3;
  return b + Math.min(3, Math.max(1, Number(r.level) || 2)) - 1;
}
/** j-th item of a sub-skill for a student at level E / M / H: one step BELOW the level, then up to it (Hard: M3 → H1 → H2 →
 *  H3, then H2 / H3; Medium: E3 → M1 → M2 → M3; Easy: E1 → E2 → E3). */
function goalTarget_(level, j) {
  var base = { E: 0, M: 3, H: 6 }[String(level || 'E').toUpperCase()]; if (base === undefined) base = 0;
  if (j <= 3) return Math.min(base + 2, Math.max(0, base - 1) + j);
  return base + 1 + (j % 2);
}
/** The student's level of a sub-skill (Math Gym's own: Progress.gs; Solid = H). */
function goalLevelOf_(codeN, u) { var p = progressOf_(codeN, u); return p.solid ? 'H' : /^[EMH]$/.test(String(p.level)) ? String(p.level) : 'E'; }
/**
 * Recommended (Math Gym): the path's sub-skills with live questions, in this order — (1) to practise first: wrong and not
 * fixed (open Review), teacher-tagged mistakes (30 days), newest first; (2) weak: practised, not Solid, < 60 % right on the
 * first try or "needs help"; (3) the path's next sub-skills not yet practised (rank, then skill-map order); (4) the rest not
 * Solid; (5) Solid ones (a little review). Returns the n slots (sub-skill ids), ≤ 2 per skill per 5.
 */
function goalRecPlan_(codeN, n, seed) {
  var path = goalRecSubs_(codeN), live = liveBySub_(), idx = skillIdx_();
  if (!path.length) return [];
  var onP = {}; path.forEach(function (u) { onP[u] = 1; });
  var hurt = {}, since = goalNowMs_() - 30 * 864e5;
  openReview_(codeN).forEach(function (r) { var u = clean_(r.subskill); if (onP[u]) hurt[u] = Math.max(hurt[u] || 0, toMs_(r.added_at) || 1); });
  attemptsOf_(codeN).forEach(function (a) {
    var u = clean_(a.subskill), t = clean_(a.mistake_type_teacher), ms = toMs_(a.finished_at);
    if (onP[u] && t && t !== 'Not A Mistake' && ms >= since) hurt[u] = Math.max(hurt[u] || 0, ms);
  });
  dataRows_(TAB.RESPONSES).forEach(function (r) {
    if (normCode_(r.student_code) !== codeN) return;
    var u = clean_(r.subskill), t = clean_(r.mistake_type), ms = toMs_(r.tagged_at || r.submitted_at);
    if (onP[u] && t && t !== 'Not A Mistake' && ms >= since) hurt[u] = Math.max(hurt[u] || 0, ms);
  });
  var rk = idx.rank, ord = idx.order, rnd = {};
  shuffle_(path.slice(), seedOf_(String(seed))).forEach(function (u, i) { rnd[u] = i; });
  var byRank = function (a, b) { var ra = rk[a] === undefined ? 999 : rk[a], rb = rk[b] === undefined ? 999 : rk[b]; return ra - rb || (ord[a] || 999) - (ord[b] || 999); };
  var P = {}; path.forEach(function (u) { P[u] = progressOf_(codeN, u); });
  var g1 = path.filter(function (u) { return hurt[u]; }).sort(function (a, b) { return hurt[b] - hurt[a] || rnd[a] - rnd[b]; }).slice(0, Math.ceil(n / 2));
  var used = {}; g1.forEach(function (u) { used[u] = 1; });
  var g2 = path.filter(function (u) { var p = P[u]; return !used[u] && (p.n || p.touched) && !p.solid && (p.help || (p.n >= 2 && p.right1 / p.n < 0.6)); })
    .sort(function (a, b) { return (P[a].position || 0) - (P[b].position || 0) || byRank(a, b); });
  g2.forEach(function (u) { used[u] = 1; });
  var g3 = path.filter(function (u) { var p = P[u]; return !used[u] && !p.n && !p.touched; }).sort(byRank);
  g3.forEach(function (u) { used[u] = 1; });
  var g4 = path.filter(function (u) { return !used[u] && !P[u].solid; }).sort(byRank);
  g4.forEach(function (u) { used[u] = 1; });
  var g5 = path.filter(function (u) { return !used[u]; }).sort(function (a, b) { return rnd[a] - rnd[b]; });
  var order = g1.concat(g2, g3, g4, g5), perSkill = Math.max(1, Math.floor(2 * n / 5)), cnt = {}, plan = [], inPlan = {};
  // pass 1: each sub-skill once, ≤ perSkill per skill · pass 2: repeats, still ≤ perSkill · pass 3: any (a short path)
  order.forEach(function (u) { var k = idx.subOf[u] || u; if (plan.length < n && (cnt[k] || 0) < perSkill) { plan.push(u); inPlan[u] = 1; cnt[k] = (cnt[k] || 0) + 1; } });
  for (var g = 0; plan.length < n && g < n; g++) {
    var before = plan.length;
    order.forEach(function (u) { var k = idx.subOf[u] || u; if (plan.length < n && (cnt[k] || 0) < perSkill * (g + 1)) { plan.push(u); cnt[k] = (cnt[k] || 0) + 1; } });
    if (plan.length === before) break;
  }
  return plan;
}
/** Ticked topics (skills or sub-skills) → n slots spread evenly (round robin; a skill's turns rotate over its sub-skills). */
function goalChosenPlan_(topics, n, seed) {
  var idx = skillIdx_(), live = liveBySub_(), tps = [];
  topics.forEach(function (c) {
    if (idx.sub[c]) { if (live[c]) tps.push({ code: c, subs: [c] }); return; }
    var subs = Object.keys(idx.subOf).filter(function (u) { return idx.subOf[u] === c && live[u]; }).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
    if (subs.length) tps.push({ code: c, subs: subs });
  });
  if (!tps.length) return [];
  tps = shuffle_(tps, seedOf_(String(seed)));                      // which topic gets the extra items when n does not divide
  var plan = [], turn = {};
  for (var i = 0; i < n; i++) { var t = tps[i % tps.length], j = turn[t.code] || 0; plan.push(t.subs[j % t.subs.length]); turn[t.code] = j + 1; }
  return plan;
}
/** #236 (§5 #233) Recommended's sub-skills: the path (live ones); no path → the sub-skills practised in the last 30 days; none → [] (no card). */
function goalRecSubs_(codeN) {
  var live = liveBySub_(), path = pathActive_(codeN).filter(function (u) { return live[u]; });
  if (path.length || pathActive_(codeN).length) return path;
  var since = goalNowMs_() - 30 * 864e5, seen = {}, out = [];
  attemptsOf_(codeN).forEach(function (a) {
    var u = clean_(a.subskill);
    if (u && live[u] && !seen[u] && clean_(a.status) === 'done' && toMs_(a.finished_at) >= since) { seen[u] = 1; out.push(u); }
  });
  return out;
}
/**
 * n questions for one student (call inside withStu_: the student's filter, angles and left-out items). v.mode 'choose' → the
 * ticked skills / sub-skills, spread evenly; otherwise Recommended (goalRecPlan_). Each item: its ladder step (goalTarget_
 * from the sub-skill's level), live, version A, never seen in the last block_days first, unseen first, one per family; a
 * multi-part problem only whole and only when it fits. The set goes easy → hard.
 */
function goalPick_(codeN, n, v, seed) {
  var plan = String(v.mode) === 'choose' ? goalChosenPlan_((v.topics || []).map(String).filter(String), n, seed) : goalRecPlan_(codeN, n, seed);
  var pool = livePool_().filter(startable_), bySub = {};
  pool.forEach(function (r) { (bySub[clean_(r.subskill)] = bySub[clean_(r.subskill)] || []).push(r); });
  var seen = seenBy_([codeN]), now = goalNowMs_(), block = Math.max(0, Number(getSettings_().goal_block_days) || 7) * 864e5;
  var lvl = {}, levelOf = function (u) { return lvl[u] || (lvl[u] = goalLevelOf_(codeN, u)); };
  var sd = seedOf_(String(seed)), used = {}, fam = {}, cnt = {}, units = [], total = 0;
  var take = function (u, pi) {
    var j = cnt[u] || 0, target = goalTarget_(levelOf(u), j), left = n - total;
    var cands = (bySub[u] || []).filter(function (r) {
      var f = clean_(r.family), g = groupOf_(r);
      return !used[clean_(r.qid)] && !(f && fam[f]) && (g ? g.n : 1) <= left;
    });
    if (!cands.length) return false;
    var rnd = {}; shuffle_(cands.slice(), sd + pi + 1).forEach(function (r, i) { rnd[clean_(r.qid)] = i; });
    var key = function (r) {
      var h = seen[clean_(r.qid)], dist = Math.abs(goalLadder_(r) - target);
      return [h && now - h.ms < block ? 1 : 0, dist > 1 ? 1 : 0, h ? 1 : 0, dist, rnd[clean_(r.qid)]];
    };
    cands.sort(function (a, b) { var x = key(a), y = key(b); for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
    var r0 = cands[0], rows = groupRows_(r0).filter(function (x) { return clean_(x.status || 'live') === 'live' || x === r0; });
    rows.forEach(function (x) { used[clean_(x.qid)] = 1; });
    if (clean_(r0.family)) fam[clean_(r0.family)] = 1;
    cnt[u] = j + 1; total += rows.length;
    units.push({ rows: rows, lad: goalLadder_(r0), i: units.length });
    return true;
  };
  plan.forEach(function (u, pi) { if (total < n) take(u, pi); });
  // a sub-skill that ran out: the others fill (same order), so the set still has n questions when the library allows it
  for (var round = 0; total < n && plan.length && round < n; round++) {
    var before = total;
    for (var q = 0; q < plan.length && total < n; q++) take(plan[q], 1000 + round * 50 + q);
    if (total === before) break;
  }
  units.sort(function (a, b) { return a.lad - b.lad || a.i - b.i; });                       // easy → hard (a problem's parts stay together)
  var qids = [], slots = [];
  units.forEach(function (x) { x.rows.forEach(function (r) { qids.push(clean_(r.qid)); slots.push(GOAL_LADDER_[goalLadder_(r)]); }); });   // the step each item really is
  return { qids: qids, slots: slots.join(','), subs: Object.keys(cnt) };
}

/* ---------------- writes: close past periods, log them (caller holds the lock, fresh reads) ---------------- */
/** Close a set whose period is over: answered questions graded (like a Submit), the rest dropped; nothing → expired. */
function goalExpireSet_(s) {
  var st = parseState_(s) || {}, a = st.ans || {}, q = setQids_(s);
  var done = q.filter(function (x) { return a[x] !== undefined && a[x] !== null && String(a[x]) !== ''; });
  if (!done.length) { dataUpdate_(TAB.SETS, s._row, { status: 'expired', progress: 'Closed at the end of its period: nothing answered', last_saved_at: nowIso_() }); return 0; }
  dataUpdate_(TAB.SETS, s._row, { qids: txt_(done.join(',')), n: done.length });
  var s2 = {}; Object.keys(s).forEach(function (k) { s2[k] = s[k]; }); s2.qids = done.join(','); s2.n = done.length;
  hwGrade_(s2, st, 'Closed at the end of its period: ' + done.length + ' of ' + q.length + ' answered');
  return done.length;
}
/** Does this student need goalSync_ (a past period not closed / not logged, or today's finished set not logged)? Read-only. */
function goalNeedsSync_(codeN, gs) {
  if (!gs.length) return false;
  var ctx = goalCtx_();
  return gs.some(function (G) {
    return goalTimeline_(G, codeN).periods.some(function (p) {
      if (p.paused) return !p.current && !ctx.rec(G.id, codeN, p.start);
      var rec = ctx.rec(G.id, codeN, p.start);
      if (p.current) return !!(rec && p.set_done && clean_(rec.status) !== 'done');
      return !rec || clean_(rec.status) === 'open' || !!p.set_open || String(rec.status) !== p.status;
    });
  });
}
/** Close every past period of this student's goals: open sets → graded / expired; Goal_Periods rows written. */
function goalSync_(codeN) {
  goalReset_();
  var gs = goalsOf_(codeN), n = 0;
  gs.forEach(function (G) {
    goalTimeline_(G, codeN).periods.forEach(function (p) {
      if (p.current || !p.set_open) return;
      goalExpireSet_(goalCtx_().set(p.set_id)); n++;
    });
  });
  if (n) goalReset_();
  var at = nowIso_(), add = [];
  gs.forEach(function (G) {
    var tl = goalTimeline_(G, codeN);
    tl.periods.forEach(function (p) {
      var rec = goalCtx_().rec(G.id, codeN, p.start);
      if (p.current && !(rec && p.set_done)) return;
      var f = { goal_id: G.id, student_code: codeN, period_no: p.no, period_start: txt_(goalDayStr_(p.start)), period_end: txt_(goalDayStr_(p.end)),
                size: p.size, owed_in: p.owed_in, set_id: p.set_id || '', answered: p.answered, owed_out: p.owed_out === null ? '' : p.owed_out,
                status: p.status, missed: p.dropped || 0, updated: at };
      if (!rec) { add.push(f); return; }
      var ch = {}; ['size', 'owed_in', 'answered', 'owed_out', 'status', 'missed'].forEach(function (k) { if (String(rec[k]) !== String(f[k])) ch[k] = f[k]; });
      if (Object.keys(ch).length) { ch.updated = at; dataUpdate_(TAB.GOAL_PERIODS, rec._row, ch); }
    });
  });
  if (add.length) dataAppend_(TAB.GOAL_PERIODS, add);
  goalReset_();
  return n + add.length;
}
/** Home: close past periods first when needed (fresh reads + the lock) — once per period; nothing to do = one cheap read. */
function goalSyncIfNeeded_(codeN) {
  var gs; try { gs = goalsOf_(codeN); if (!gs.length || !goalNeedsSync_(codeN, gs)) return false; } catch (e) { return false; }
  var mode = _readMode, lock = scriptLock_(20000);
  try { freshReads_(); goalReset_(); goalSync_(codeN); } finally { lock.releaseLock(); }
  if (mode === 'cached') cachedReads_();
  goalReset_();
  return true;
}

/* ---------------- student ---------------- */
/** Home cards: one per goal with a period running now (not paused). Done → "Done ✓ · next set Wed 23/12". */
function goalCardsFor_(codeN) {
  var out = [];
  goalsOf_(codeN).forEach(function (G) {
    var tl = goalTimeline_(G, codeN), p = tl.current;
    if (!p || p.paused) return;
    var s = p.set_id ? goalCtx_().set(p.set_id) : null, v = goalVersionAt_(G, p.start);
    if (!s && String(v.mode) !== 'choose' && !withStu_(codeN, studentFilter_(codeN), function () { return goalRecSubs_(codeN).length; })) return;   // #236 Recommended with nothing to pick from: no card
    out.push({ goal: true, goal_id: G.id, title: GOAL_LABEL, n: s ? Number(s.n) || p.size : p.size, owed: Math.min(p.owed_in, s ? Number(s.n) || p.size : p.size),
               set_id: s && !p.set_done ? clean_(s.set_id) : '', result_set: s && p.set_done && isSubmitted_(s) ? clean_(s.set_id) : '', answered: p.answered,
               done: p.set_done, left_blank: p.set_done ? Math.max(0, p.size - p.answered) : 0,
               next: tl.next_day !== null ? goalDayLabel_(tl.next_day) : '', due: p.freq > 1 ? goalDayLabel_(p.end) : '', per: goalPer_(p), when: goalFreqName_(p.freq) });
  });
  return out.sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0); });
}
/** Start / continue today's set (called by hwStart for a goal id; takes the lock) → {set_id, n, owed}. */
function startGoalCore_(code, gid, device) {
  var st = requireStudent_(code), c = normCode_(st.student_code);
  var lock = scriptLock_(20000);
  try {
    freshReads_();
    goalSync_(c);                                                   // close the past periods first (owed is then right)
    var g = goalRows_().filter(function (x) { return clean_(x.goal_id) === String(gid); })[0];
    if (!g) throw new Error('SESSION: This goal is not available.');
    var G = goalParse_(g);
    if (!goalHasStudent_(G, c)) throw new Error('SESSION: This goal is not available.');
    var tl = goalTimeline_(G, c), p = tl.current;
    if (!p || p.paused) throw new Error('SESSION: There is no set for today. Come back ' + (tl.next_day !== null ? 'on ' + goalDayLabel_(tl.next_day) : 'later') + '.');
    if (p.set_id) return { ok: true, set_id: p.set_id, resumed: true };
    var v = goalVersionAt_(G, p.start), setId = newId_('S');
    var pk = withStu_(c, studentFilter_(c), function () { return goalPick_(c, p.size, v, setId); });
    if (!pk.qids.length) throw new Error('SESSION: There are no questions for this goal yet. Tell your teacher.');
    dataAppend_(TAB.SETS, [{ set_id: setId, student_code: c, kind: 'assignment', assignment_id: txt_(G.id), n: pk.qids.length, qids: txt_(pk.qids.join(',')),
                              created_at: nowIso_(), status: 'in_progress', state_json: '', progress: '0/' + pk.qids.length + ' answered', last_saved_at: nowIso_(),
                              device: txt_(String(device || '').slice(0, 40)), note: txt_('goal ' + goalDayStr_(p.start) + ' · ' + pk.slots) }]);
    var rec = goalCtx_().rec(G.id, c, p.start), f = { goal_id: G.id, student_code: c, period_no: p.no, period_start: txt_(goalDayStr_(p.start)), period_end: txt_(goalDayStr_(p.end)),
      size: pk.qids.length, owed_in: p.owed_in, set_id: setId, answered: 0, owed_out: '', status: 'open', missed: p.dropped, updated: nowIso_() };   // fewer in the library than asked: not owed (size = what was served)
    if (rec) dataUpdate_(TAB.GOAL_PERIODS, rec._row, f); else dataAppend_(TAB.GOAL_PERIODS, [f]);
    goalReset_();
    return { ok: true, set_id: setId, n: pk.qids.length, owed: p.owed_in };
  } finally { lock.releaseLock(); }
}

/* ---------------- teacher ---------------- */
function goalSpec_(f, base) {
  var o = {}; base = base || {};
  var n = f.goal !== undefined && f.goal !== '' ? Math.round(Number(f.goal)) : base.goal;
  if (!(n >= 1 && n <= GOAL_MAX_)) throw new Error('SESSION: The goal is 1 to ' + GOAL_MAX_ + ' questions.');
  var fr = f.freq !== undefined && f.freq !== '' ? Number(f.freq) : base.freq;
  if (GOAL_FREQS_.indexOf(fr) < 0) throw new Error('SESSION: Choose every day, every 2 days, every 3 days or every week.');
  var mode = String(f.mode !== undefined ? f.mode : base.mode || 'recommended') === 'choose' ? 'choose' : 'recommended', idx = skillIdx_();
  var tps = (f.topics !== undefined ? f.topics : base.topics || []).map(String).filter(function (c) { return !!(idx.sub[c] || idx.skill[c]); });
  if (mode === 'choose' && !tps.length) throw new Error('SESSION: Tick at least one skill, or choose Recommended.');
  var target = f.target !== undefined && f.target !== '' ? f.target : base.target;
  var T = resolveTarget_(target);
  o.goal = n; o.freq = fr; o.mode = mode; o.topics = mode === 'choose' ? tps : []; o.target = T.kind === 'student' ? 'st:' + T.id : T.id; o.T = T;
  return o;
}
function goalRowFields_(vs) {
  var last = vs[vs.length - 1], T = resolveTarget_(last.target);
  return { goal: last.goal, freq_days: last.freq, topics_mode: last.mode, topics: txt_(JSON.stringify(last.topics || [])),
           target_type: T.kind, target_id: txt_(T.id), status: last.state, versions: txt_(JSON.stringify(vs)), updated: nowIso_() };
}
/** Students of the target with no path (Recommended picks from the path only). */
function goalNoPath_(T, mode) {
  if (mode !== 'recommended') return [];
  return T.members.filter(function (c) { return !pathActive_(c).length; })   // Recommended then uses what they practised (30 days), else no card.map(function (c) { var s = findStudent_(c); return s ? String(s.name || c) : c; });
}
/** Browser call (teacher): a new daily goal {target, goal, freq, mode, topics, start (yyyy-mm-dd), end}. */
function createGoal(code, spec) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code); spec = spec || {};
    var o = goalSpec_(spec, {});
    var today = goalToday_(), start = /^\d{4}-\d{2}-\d{2}$/.test(String(spec.start || '')) ? goalDayFromStr_(spec.start) : today;
    var end = /^\d{4}-\d{2}-\d{2}$/.test(String(spec.end || '')) ? goalDayFromStr_(spec.end) : null;
    if (start < today) start = today;                                 // never owes for days before it was set
    if (end !== null && end < start) throw new Error('SESSION: The end date is before the start.');
    var day = goalDayStr_(today).replace(/-/g, ''), k = goalTabRows_(TAB.GOALS).filter(function (x) { return clean_(x.goal_id).indexOf('G-' + day + '-') === 0; }).length;
    var id = 'G-' + day + '-' + (k + 1);
    var vs = [{ from: start, goal: o.goal, freq: o.freq, mode: o.mode, topics: o.topics, target: o.target, state: 'active' }];
    var f = goalRowFields_(vs);
    f.goal_id = id; f.title = GOAL_LABEL; f.start = txt_(goalDayStr_(start)); f.end = end === null ? '' : txt_(goalDayStr_(end)); f.created = nowIso_();
    dataAppend_(TAB.GOALS, [f]);
    return { ok: true, goal_id: id, per: goalPer_(o), who: o.T.title, starts: goalDayLabel_(start), no_path: goalNoPath_(o.T, o.mode) };
  } finally { lock.releaseLock(); }
}
function goalRowById_(gid) {
  var g = goalTabRows_(TAB.GOALS).filter(function (x) { return clean_(x.goal_id) === String(gid); })[0];
  if (!g || clean_(g.status) === 'deleted') throw new Error('SESSION: Goal not found.');
  return g;
}
/** A new version from the next period (or from the start, before it). */
function goalNewVersion_(gid, change) {
  var g = goalRowById_(gid), G = goalParse_(g), from = goalNextStart_(G);
  var cur = goalVersionAt_(G, from), nv = {};                       // a change already waiting for that day is the base
  Object.keys(cur).forEach(function (k) { nv[k] = cur[k]; });
  Object.keys(change).forEach(function (k) { nv[k] = change[k]; });
  nv.from = from;
  var vs = G.versions.filter(function (v) { return v.from < from; }).concat([nv]);
  dataUpdate_(TAB.GOALS, g._row, goalRowFields_(vs));
  return { ok: true, from: goalDayLabel_(from), state: nv.state };
}
/** Browser call (teacher) Edit: count, frequency, topics, students (from the next period); the end date at once. */
function editGoal(code, gid, f) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code); f = f || {};
    var G = goalParse_(goalRowById_(gid)), last = G.versions[G.versions.length - 1];
    var o = goalSpec_(f, last);
    var r = goalNewVersion_(gid, { goal: o.goal, freq: o.freq, mode: o.mode, topics: o.topics, target: o.target });
    if (f.end !== undefined) {
      var end = /^\d{4}-\d{2}-\d{2}$/.test(String(f.end || '')) ? goalDayFromStr_(f.end) : null;
      if (end !== null && end < G.start) throw new Error('SESSION: The end date is before the start.');
      dataUpdate_(TAB.GOALS, goalRowById_(gid)._row, { end: end === null ? '' : txt_(goalDayStr_(end)) });
    }
    r.per = goalPer_(o); r.no_path = goalNoPath_(o.T, o.mode);
    return r;
  } finally { lock.releaseLock(); }
}
/** Browser call (teacher): Pause / Resume / Stop (from the next period). */
function goalAction(code, gid, action) {
  var st = { pause: 'paused', resume: 'active', stop: 'stopped' }[String(action)];
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    if (!st) throw new Error('SESSION: Unknown action.');
    return goalNewVersion_(gid, { state: st });
  } finally { lock.releaseLock(); }
}
/** One goal for the teacher's screens: who / count / frequency / topics, its state now and the change waiting. */
function goalInfo_(G) {
  var today = goalToday_(), now = goalVersionAt_(G, today), last = G.versions[G.versions.length - 1], T = null;
  try { T = resolveTarget_(last.target); } catch (e) { T = { title: String(last.target), members: [], kind: '' }; }
  var ended = (G.end !== null && today > G.end) || (now.state === 'stopped' && now.from <= today);
  var pend = last.from > today && (last.state !== now.state || last.goal !== now.goal || last.freq !== now.freq || last.mode !== now.mode || String(last.target) !== String(now.target) || JSON.stringify(last.topics) !== JSON.stringify(now.topics));
  var idx = skillIdx_();
  return { goal_id: G.id, title: GOAL_LABEL, who: T.title, target: last.target, n_students: T.members.length, goal: last.goal, freq: last.freq,
           per: goalPer_(now.from <= today ? now : last), when: goalFreqName_(last.freq), mode: last.mode, topics: last.topics || [],
           topic_names: (last.topics || []).map(function (c) { return idx.sub[c] ? subskillName_(c) : skillName_(c); }),
           start: goalDayStr_(G.start), end: G.end === null ? '' : goalDayStr_(G.end), start_label: goalDayLabel_(G.start), end_label: G.end === null ? '' : goalDayLabel_(G.end),
           state: today < G.start ? 'starts ' + goalDayLabel_(G.start) : ended ? 'ended' : now.state,
           pending: pend ? { state: last.state, from: goalDayLabel_(last.from), per: goalPer_(last) } : null, ended: ended,
           paused: now.state === 'paused' && now.from <= today, created: dateStr_(G.created) };
}
/** The teacher's goal list (Homework tab): current first, then past. */
function teacherGoals_() {
  try { return goalRows_().map(goalParse_).filter(function (G) { return G.start !== null; }).map(goalInfo_).reverse(); } catch (e) { return []; }
}
/** Per student: "Daily goal 5/day · last 7 days 5/7 done · owed 2 · missed 0" + the last 14 periods. */
function goalLines_(members) {
  var out = [];
  try {
    var names = {}; dataRows_(TAB.STUDENTS).forEach(function (r) { names[normCode_(r.student_code)] = String(r.name || r.student_code); });
    var today = goalToday_(), gs = goalRows_().map(goalParse_).filter(function (G) { return G.start !== null; });
    members.forEach(function (c) {
      gs.forEach(function (G) {
        if (!goalHasStudent_(G, c)) return;
        var tl = goalTimeline_(G, c), info = goalInfo_(G);
        if (info.ended && !tl.periods.length) return;
        var ps = tl.periods.filter(function (p) { return !p.paused; });
        var wk = ps.filter(function (p) { return p.start >= today - 6 && (!p.current || p.status === 'done'); });
        out.push({ code: c, name: names[c] || c, goal_id: G.id, per: info.per, state: info.state, info: info,
                   week: { done: wk.filter(function (p) { return p.status === 'done'; }).length, total: wk.length }, owed: tl.owed, missed: tl.missed,
                   strip: tl.periods.slice(-14).map(function (p) {
                     var s = p.set_id ? goalCtx_().set(p.set_id) : null;
                     return { day: goalDayLabel_(p.start), st: p.status, answered: p.answered, size: p.size, set_id: s && isSubmitted_(s) ? clean_(s.set_id) : '', current: p.current };
                   }) });
      });
    });
  } catch (e) { console.error('GOAL LINES ' + (e && e.stack || e)); }
  return out;
}
