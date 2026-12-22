/**
 * MSB — progress per student × sub-skill: the 0–9 score (#189, BRAIN §5 #183, Minh 09/12). ONE ladder for the profile AND
 * every kind of practice (Practice, Practice with teacher, homework, practice sets). Replayed from the data, oldest first:
 *   events = finished Attempts (finished_at) + teacher Level_Overrides (set_at) + Practice-with-teacher starts at M / H
 *            (Teacher_Sessions.created_at: a FLOOR for every ticked sub-skill, #189b answer 1 — old sessions too).
 *   S (score) 0 … 9 · bands E [0,3) · M [3,6) · H [6,9) · Solid = 9 (8.5 = still Solid: one wrong of grace).
 *   R (reached) E / M / H / Solid = the highest level reached; never goes down (only a teacher override sets it).
 *   T (served)  = R's level (H for Solid) while S ≥ floor(R) − 0.5, else ONE level lower until S is back at the floor.
 *   right on the FIRST try (no hint), points by time band × mode (Settings pts_*):
 *       Steady FAST +2 · NORMAL +1.5 · SLOW +1   ·   Stretch (a Practice-with-teacher session in Stretch) +3 · +2 · +1.5
 *       FAST ≤ norm × time_fast_ratio · NORMAL ≤ norm × time_normal_ratio · SLOW above (norm = Time_Norms target_sec)
 *     item at T → the points · item BELOW T → +0 · item ABOVE T → S lifts to that level's FLOOR only, R = that level, no
 *     points (#189b answer 2: the points start with the next question at that level)
 *   right only on a later try, right after a hint, a session's "right later" → 0 · skipped / revealed → 0 (not an answer)
 *   wrong (both tries): at or BELOW T → −0.5 (pts_wrong) · ABOVE T → 0; at most −1 per calendar day per sub-skill (all modes)
 *   multi-part group (Questions.group_id): at most +3 in total per group (group_max_points)
 *   crossing into the next level only when ≥ 2/3 of the last ≤ 6 answers at that level were right on the first try
 *     (at least 2 answers in Steady, 1 in Stretch), else S stops at next floor − 0.5; crossing stops EXACTLY at the floor
 *   Solid needs right answers on at least 2 DIFFERENT H questions (else S stops at 8.5, not Solid)
 *   S never goes below the floor of the level under R (one level at most)
 *   "needs help": 3+ wrongs on one sub-skill in one day (help_wrongs_per_day), cleared by the next right first try at T
 *   override set_to E/M/H → R = that level, S = its floor · solid → R = Solid, S = 9
 * Skill_Status (one row per student × sub-skill) is only a summary written after every change; the replay is the truth,
 * so gains ("this week") are the same replay cut at an earlier time.
 */

var LV_ = ['E', 'M', 'H'];
var RI_ = { E: 0, M: 1, H: 2, Solid: 3 };
function lvIdx_(d) { var i = LV_.indexOf(String(d || '').toUpperCase()); return i < 0 ? 0 : i; }

/** The numbers of the rule, from Settings. */
function p189Cfg_(s) {
  s = s || getSettings_();
  var num = function (k, d) { var v = Number(s[k]); return isNaN(v) || s[k] === '' ? d : v; };
  var frac = function (v, d) { var m = String(v || '').match(/^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/); if (m && Number(m[2])) return Number(m[1]) / Number(m[2]); var n = Number(v); return isNaN(n) || v === '' ? d : n; };
  return { fast: num('time_fast_ratio', 1), normal: num('time_normal_ratio', 1.5),
           pts: { steady: { F: num('pts_steady_fast', 2), N: num('pts_steady_normal', 1.5), S: num('pts_steady_slow', 1) },
                  stretch: { F: num('pts_stretch_fast', 3), N: num('pts_stretch_normal', 2), S: num('pts_stretch_slow', 1.5) } },
           wrong: num('pts_wrong', 0.5), dayLoss: num('max_loss_per_day', 1), groupMax: num('group_max_points', 3),
           accN: num('accuracy_last_n', 6), accRatio: frac(s.accuracy_ratio, 2 / 3) - 1e-9,
           accMin: { steady: num('accuracy_min_steady', 2), stretch: num('accuracy_min_stretch', 1) }, helpN: num('help_wrongs_per_day', 3) };
}

/** #189 the time norm (target seconds) of a question: Time_Norms row of its level × kind. Kind: "mixed" for a Mixed
 *  sub-skill (…MIX.*), "proof_fill" for a proof, "mcq", else "num". A missing row: Mixed = 1.5 × num, proof_fill = 2 × num
 *  (#189b answer 3), num/mcq = fallback_target_sec. */
var _normIdx = null, _normOf = null, _normN = -1;
function normTarget_(difficulty, qtype, sub) {
  var rows = dataRows_(TAB.TIME_NORMS);
  if (_normOf !== rows || _normN !== rows.length) { _normIdx = {}; _normN = rows.length; rows.forEach(function (r) { var t = Number(r.target_sec); if (t > 0) _normIdx[clean_(r.difficulty).toUpperCase() + '|' + clean_(r.qtype).toLowerCase()] = t; }); _normOf = rows; }
  var d = LV_[lvIdx_(difficulty)], t = String(qtype || '').toLowerCase(), k = /\.MIX\./.test(String(sub || '')) || (typeof isMixedSub_ === 'function' && sub && isMixedSub_(String(sub))) ? 'mixed' : t === 'proof_fill' ? 'proof_fill' : t === 'mcq' ? 'mcq' : 'num';
  var fb = Number(getSettings_().fallback_target_sec) || 90, num = _normIdx[d + '|num'] || fb;
  if (_normIdx[d + '|' + k]) return _normIdx[d + '|' + k];
  return k === 'mixed' ? 1.5 * num : k === 'proof_fill' ? 2 * num : k === 'mcq' ? (_normIdx[d + '|mcq'] || fb) : num;
}
/** FAST / NORMAL / SLOW of a time against a question's norm. */
function bandOfTime_(sec, difficulty, qtype, sub, cfg) {
  cfg = cfg || p189Cfg_(); var n = normTarget_(difficulty, qtype, sub);
  return sec <= n * cfg.fast ? 'F' : sec <= n * cfg.normal ? 'N' : 'S';
}
function paceWord_(b) { return b === 'F' ? 'fast' : b === 'N' ? 'normal' : b === 'S' ? 'slow' : ''; }
/** #192 (Minh 09/12) the WORKING time of one answer: time on screen (time_rule 2: minus time away) — in Practice with
 *  teacher the time away counts too (the student works on paper; the iPad locks). Practice and homework: unchanged. */
function ownWork_(a) {
  var t = timeOf_(a);
  if (clean_(a.kind) === 'teacher' && Number(a.time_rule) === 2) t += Number(a.away_sec) || 0;
  return t;
}
/** #192 parts 2, 3… of a multi-part question use the time of the whole group so far: {key → seconds of the EARLIER parts}.
 *  rows = Attempts (key attempt_id; a chain = student + session / scope + group, in start order) or Responses of one set
 *  (key qid; chain = the set, in question order). A part 1 starts a new chain. look(qid) → the Questions row. */
function groupPrior_(rows, look, responses) {
  look = look || questionRow_;
  var chains = {}, out = {};
  rows.forEach(function (r) {
    var q = look(clean_(r.qid)), gid = q ? clean_(q.group_id) : ''; if (!gid) return;
    var k = responses ? clean_(r.set_id) + '|' + gid : normCode_(r.student_code) + '|' + (clean_(r.session_id) || clean_(r.scope)) + '|' + gid;
    (chains[k] = chains[k] || []).push({ r: r, o: Number(q.group_order) || 1 });
  });
  Object.keys(chains).forEach(function (k) {
    var c = chains[k].sort(function (x, y) { return responses ? Number(x.r.order) - Number(y.r.order) : toMs_(x.r.started_at) - toMs_(y.r.started_at) || (x.r._row || 0) - (y.r._row || 0); }), sum = 0, last = 0;
    c.forEach(function (x) {
      if (x.o <= last || x.o === 1) sum = 0;                                // a new copy of the problem
      var id = responses ? clean_(x.r.qid) : clean_(x.r.attempt_id);
      if (x.o > 1 && sum) out[id] = sum;
      sum += responses ? timeOf_(x.r) : ownWork_(x.r); last = x.o;
    });
  });
  return out;
}
/** #192 seconds of the earlier parts of an attempt's group (this student, same session / scope); 0 when it is not part 2+. */
function groupPriorFor_(code, a) {
  var q = questionRow_(clean_(a.qid)); if (!q || !clean_(q.group_id) || (Number(q.group_order) || 1) < 2) return 0;
  var rows = attemptsOf_(code).filter(function (x) { return clean_(x.status) === 'done' || clean_(x.attempt_id) === clean_(a.attempt_id); });
  return groupPrior_(rows)[clean_(a.attempt_id)] || 0;
}
/** #192 working time of one attempt with its group's earlier parts (prior = groupPrior_ map, optional). */
function workTime_(a, prior) { return ownWork_(a) + ((prior && prior[clean_(a.attempt_id)]) || 0); }
/** What a finished attempt says for the score: {k: 'right' | 'zero' | 'wrong' | 'skip', band}. */
function ansKind_(a, cfg, look, wt) {
  var res = clean_(a.result);
  if (res === 'key_skip' || clean_(a.kind) === 'sample' || clean_(a.kind) === 'placement') return { k: 'skip' };   // #214 a placement never moves the score (only Apply does)
  if (res === 'revealed' || res === 'blank') return { k: 'skip', weak: true };          // skipped / "I don't know": 0, weak for the rotation
  if (res === 'wrong_2' || res === 'wrong_1') return { k: 'wrong' };
  if (res === 'right_2' || res === 'right_later') return { k: 'zero' };
  if (res !== 'right_1' && res !== 'right_slow') return { k: 'skip' };
  if (isYes_(a.hint_used)) return { k: 'zero' };                         // a hint opened, then right → 0 (like a 2nd try)
  if (res === 'right_slow') return { k: 'right', band: 'S' };            // a session's "right but > 2 × norm" = SLOW
  var q = (look || questionRow_)(clean_(a.qid));                         // the band is always read from the time on screen and today's norms
  return { k: 'right', band: bandOfTime_(wt === undefined ? ownWork_(a) : wt, a.difficulty, q ? clean_(q.type) : '', clean_(a.subskill), cfg) };   // #192 working time
}

/** Events of every student × sub-skill, grouped once per call: {"CODE|SUB": [ev…]} (session starts, then attempts, on equal times).
 *  #257 (#253 review 3) only: ONE student's events (progressOf_, the save under the lock): the same events for that student
 *  (every source is per student: group times are chained per student) without replaying the whole class. */
var _progEv = null, _progEvOne = {};
function progressEvents_(only) {
  if (_progEv) return _progEv;
  var oc = only ? normCode_(only) : '';
  if (oc && _progEvOne[oc]) return _progEvOne[oc];
  var by = {}, modeOf = {};
  function add(k, e) { if (oc && k.slice(0, k.indexOf('|')) !== oc) return; (by[k] = by[k] || []).push(e); }
  dataRows_(TAB.TEACHER_SESSIONS).forEach(function (s) {
    var sid = clean_(s.session_id); modeOf[sid] = tsModeOf_(s);
    if (oc && normCode_(s.student_code) !== oc) return;
    var lv = clean_(s.level).toUpperCase(); if (lv !== 'M' && lv !== 'H') return;
    clean_(s.subskills).split(',').map(function (x) { return x.trim(); }).filter(String).forEach(function (u) {
      add(normCode_(s.student_code) + '|' + u, { t: toMs_(s.created_at), k: 0, row: s._row, floor: lv, sid: sid });
    });
  });
  hwaFloors_().forEach(function (f) { add(f.code + '|' + f.sub, { t: f.t, k: 0, row: f.row, floor: f.floor, sid: f.set_id }); });   // #190 an adaptive homework's start level = a floor too
  var done = dataRows_(TAB.ATTEMPTS).filter(function (a) { return clean_(a.status) === 'done' && (!oc || normCode_(a.student_code) === oc) && !/dup_kept_254/.test(clean_(a.note)); }), prior = groupPrior_(done);   // #192 group time · #254 a question served twice by the "kept" bug: kept in the Sheet, not scored
  done.forEach(function (a) {
    add(normCode_(a.student_code) + '|' + clean_(a.subskill), { t: toMs_(a.finished_at), k: 1, row: a._row, a: a, mode: modeOf[clean_(a.session_id)] || 'steady', wt: workTime_(a, prior) });
    spillComps_(a).forEach(function (u) { add(normCode_(a.student_code) + '|' + u, { t: toMs_(a.finished_at), k: 3, row: a._row, spill: 0.5, qid: clean_(a.qid), aid: clean_(a.attempt_id) }); });   // #215 Mixed spillover
  });
  dataRows_(TAB.LEVEL_OVERRIDES).forEach(function (o) {
    var to = clean_(o.set_to).toUpperCase();
    if (!/^(E|M|H|SOLID)$/.test(to)) return;
    var sc = clean_(o.score) === '' ? NaN : Number(o.score);                 // #214 Apply of a placement: the score inside the level (E 1.5 · E 0 · M 3 · H 6)
    add(normCode_(o.student_code) + '|' + clean_(o.subskill), { t: toMs_(o.set_at), k: 2, row: o._row, set: to, by: clean_(o.set_by), score: sc });
  });
  var ord = { 0: 0, 1: 1, 3: 1.5, 2: 2 };                                  // same second: session start, answers (+ their Mixed spillover), then a teacher override
  Object.keys(by).forEach(function (k) { by[k].sort(function (x, y) { return x.t - y.t || ord[x.k] - ord[y.k] || x.row - y.row; }); });
  if (oc) return (_progEvOne[oc] = by);
  return (_progEv = by);
}
function progressReset_() { _progEv = null; _progEvOne = {}; }
/** #215 (Minh 10/12) MIXED SPILLOVER: a RIGHT first try (no hint; Fast / Normal / Slow all count) on an item whose
 *  tags.components lists sub-skills (Questions.components) → +0.5 on each component the student has already started, capped
 *  inside the level served now (spillover never changes a level by itself). A wrong Mixed answer changes nothing for them. */
function spillComps_(a) {
  var res = clean_(a.result);
  if ((res !== 'right_1' && res !== 'right_slow') || isYes_(a.hint_used) || /^(sample|placement)$/.test(clean_(a.kind))) return [];
  var q = questionRow_(clean_(a.qid)), raw = q ? clean_(q.components) : ''; if (!raw) return [];
  var own = clean_(a.subskill), idx = skillIdx_();
  return raw.split(',').map(function (x) { return x.trim(); }).filter(function (u, i, arr) { return u && u !== own && idx.sub[u] && arr.indexOf(u) === i; });
}
/** A Teacher_Sessions row's mode: 'stretch', else 'steady' (#189: old 'revise' and 'master' sessions read as Steady). */
function tsModeOf_(ts) { return clean_(ts && ts.mode).toLowerCase() === 'stretch' ? 'stretch' : 'steady'; }

/** #102 / #192 (Q1, Brain) the LOWEST level that has live items, per sub-skill: {sub: 'M' | 'H'} (E is the default and is
 *  not listed). A sub-skill with no E item starts at the floor of that level (no E → S 3, R M), so no question is wasted.
 *  Read on the whole live library (no path filter), so the teacher and the student see the same replay. */
var _lowL = null, _lowOf = null, _lowB = null;
function lowLevels_() {
  var rows = questionRows_(), bl = batchLive_();
  if (_lowL && _lowOf === rows && _lowB === bl) return _lowL;
  var lo = {};
  withPoolF_(null, function () { livePool_().forEach(function (r) { var u = clean_(r.subskill), i = lvIdx_(r.difficulty); lo[u] = lo[u] === undefined ? i : Math.min(lo[u], i); }); });
  _lowL = {}; Object.keys(lo).forEach(function (u) { if (lo[u] > 0) _lowL[u] = LV_[lo[u]]; });
  _lowOf = rows; _lowB = bl; return _lowL;
}
function noEasySubs_() { var o = {}; Object.keys(lowLevels_()).forEach(function (u) { o[u] = 1; }); return o; }
/** The level served by the rule for a score S and reached level R. */
function servedLevel_(R, S) {
  if (R === 'Solid') return 'H';
  var F = 3 * RI_[R]; return S >= F - 0.5 ? R : LV_[Math.max(0, RI_[R] - 1)];
}
function p189Day_(ms) { return ms ? new Date(ms + 7 * 3600e3).toISOString().slice(0, 10) : ''; }   // the calendar day in Vietnam (UTC+7, no DST)

var P189_MON_ = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function p189Lbl_(ms) { var d = new Date(ms + 7 * 3600e3); return ('0' + d.getUTCDate()).slice(-2) + ' ' + P189_MON_[d.getUTCMonth()]; }   // "05 Dec" (history)
/** Replay one student × sub-skill up to untilMs (default now). */
function progressOf_(code, sub, untilMs) {
  return p189Run_(progressEvents_(code)[normCode_(code) + '|' + String(sub)] || [], untilMs, p189Cfg_(), function (qid) { return questionRow_(qid); }, lowLevels_()[String(sub)]);
}
/** The replay itself (pure: events in, state out — the #189 tests and the simulation port call it directly).
 *  evs = [{t, k: 0 floor | 1 attempt | 2 override, …}] oldest first · look(qid) → the Questions row (type, group_id) or null. */
function p189Run_(evs, untilMs, cfg, look, start) {
  start = start === 'M' || start === 'H' ? start : 'E';                    // #192 Q1: no E items → start at the floor of the lowest level
  var st = { S: 3 * lvIdx_(start), R: start, n: 0, right1: 0, wrong2: 0, hints: 0, last: 0, hist: [], override: '', touched: false, help: '', recent: [], spills: [] };
  var hq = {}, nH = 0, lost = {}, wrongs = {}, win = { E: [], M: [], H: [] }, grp = {};
  var until = untilMs || Infinity;
  function clampR() {
    var below = st.R === 'Solid' ? 'H' : LV_[Math.max(0, RI_[st.R] - 1)];
    st.S = Math.min(9, Math.max(st.S, st.R === 'E' ? 0 : 3 * lvIdx_(below), 0));
  }
  function climb(day) {
    if (st.R === 'Solid') return;
    if (st.S >= 3 && st.R === 'E') { st.R = 'M'; st.hist.push('→M ' + day); }
    if (st.S >= 6 && (st.R === 'E' || st.R === 'M')) { st.R = 'H'; st.hist.push('→H ' + day); }
    if (st.S >= 9) { st.R = 'Solid'; st.hist.push('→Solid ' + day); }
  }
  evs.forEach(function (e) {
    if (e.t > until) return;
    var day = e.t ? p189Lbl_(e.t) : '';
    if (e.k === 0) {                                                       // teacher start level M / H = a floor
      st.touched = true;
      var f = 3 * lvIdx_(e.floor);
      if (st.S < f) { st.S = f; st.hist.push('start ' + e.floor + ' ' + day); }
      if (st.R !== 'Solid' && RI_[e.floor] > RI_[st.R]) st.R = e.floor;
      return;
    }
    if (e.k === 3) {                                                       // #215 Mixed spillover: only a started sub-skill, never across a band
      if (!st.touched || st.R === 'Solid') return;
      var Ts = servedLevel_(st.R, st.S), cap = 3 * lvIdx_(Ts) + 2.5, add = Math.max(0, Math.min(e.spill, cap - st.S));
      if (add > 0) { st.S += add; st.spills.push({ t: e.t, qid: e.qid, aid: e.aid, pts: add }); }
      return;
    }
    if (e.k === 2) {                                                       // teacher override
      st.touched = true;
      if (e.set === 'SOLID') { st.R = 'Solid'; st.S = 9; st.hist.push('set Solid ' + day); st.override = 'Solid'; }
      else { st.R = e.set; st.S = isFinite(e.score) ? Math.max(3 * lvIdx_(e.set), Math.min(3 * lvIdx_(e.set) + 2.5, e.score)) : 3 * lvIdx_(e.set); st.hist.push('set ' + e.set + (isFinite(e.score) ? ' S ' + e.score : '') + ' ' + day); st.override = e.set; }
      return;
    }
    var a = e.a, ak = ansKind_(a, cfg, look, e.wt);
    st.touched = true; st.n++; st.last = Math.max(st.last, e.t);
    if (isYes_(a.try1_correct)) st.right1++;
    if (clean_(a.result) === 'wrong_2' || clean_(a.result) === 'wrong_1') st.wrong2++;
    if (isYes_(a.hint_used)) st.hints++;
    if (ak.k === 'skip') { if (ak.weak) st.recent.push('Z'); return; }
    var d = LV_[lvIdx_(a.difficulty)], T = servedLevel_(st.R, st.S), dk = p189Day_(e.t), mode = e.mode || 'steady';
    st.recent.push(ak.k === 'right' ? (ak.band === 'F' ? 'F' : 'R') : ak.k === 'wrong' ? 'W' : 'Z');
    if (ak.k === 'wrong') {
      wrongs[dk] = (wrongs[dk] || 0) + 1; if (wrongs[dk] >= cfg.helpN) st.help = dk;
      win[d].push(false);
      if (lvIdx_(d) <= lvIdx_(T) && (lost[dk] || 0) < cfg.dayLoss) { var x = Math.min(cfg.wrong, cfg.dayLoss - (lost[dk] || 0)); st.S -= x; lost[dk] = (lost[dk] || 0) + x; }
    } else if (ak.k === 'zero') {
      win[d].push(false);
    } else {
      win[d].push(true);
      if (st.help && lvIdx_(d) >= lvIdx_(T)) st.help = '';
      if (d === 'H' && !hq[clean_(a.qid)]) { hq[clean_(a.qid)] = 1; nH++; }
      if (lvIdx_(d) > lvIdx_(T)) {                                         // above: lift to that level's floor only (#189b)
        st.S = Math.max(st.S, 3 * lvIdx_(d));
        if (st.R !== 'Solid' && RI_[d] > RI_[st.R]) st.R = d;
      } else if (lvIdx_(d) === lvIdx_(T)) {
        var pts = cfg.pts[mode][ak.band], g = look(clean_(a.qid)), gid = g ? clean_(g.group_id) : '';
        if (gid) { var gk = gid; pts = Math.min(pts, Math.max(0, cfg.groupMax - (grp[gk] || 0))); grp[gk] = (grp[gk] || 0) + pts; }
        st.S += pts;
        var nxt = 3 * lvIdx_(d) + 3, ww = win[d].slice(-cfg.accN), ok = ww.length >= cfg.accMin[mode] && ww.filter(Boolean).length / ww.length >= cfg.accRatio;
        if (st.S >= nxt) { if (!ok) st.S = nxt - 0.5; else if (d !== 'H') st.S = nxt; }
        if (d === 'H' && st.S >= 9 && nH < 2) st.S = 8.5;
      }                                                                    // below: +0
    }
    clampR(); climb(day);
  });
  if (!st.touched) { st.S = 0; st.R = 'E'; }                               // nothing yet: shown as 0 / not started (served: the start level)
  var S = Math.round(st.S * 100) / 100, T = st.touched ? servedLevel_(st.R, S) : start;
  st.S = S; st.score = S; st.reach = st.R; st.level = T; st.nH = nH;
  st.solid = st.R === 'Solid' && S >= 8.5;
  st.dip = st.R !== 'Solid' ? S < 3 * RI_[st.R] : S < 8.5;
  st.status = st.solid ? 'solid' : st.n || st.touched ? 'practising' : 'not started';
  st.position = S;
  st.steps = st.solid ? 0 : Math.max(0, Math.min(2.5, S - 3 * lvIdx_(T)));   // points inside the served band (old screens)
  st.need = st.solid ? 0 : 3;
  st.recent = st.recent.slice(-3);
  return st;
}
/** Would a right first try at this difficulty earn points at the served level? (an easier item gives 0) */
function creditCounts_(difficulty, level) { return lvIdx_(difficulty) >= lvIdx_(level); }

function statusFields_(c, sub, p) {
  return { student_code: c, subskill: txt_(sub), level: p.solid ? 'H' : p.level, steps: p.steps, status: p.status, n_attempts: p.n, n_right1: p.right1,
           n_wrong2: p.wrong2, n_hints: p.hints, last_at: p.last ? fmtDate_(new Date(p.last), 'yyyy-MM-dd HH:mm:ss') : '', updated_at: nowIso_(),
           position: p.position, history: txt_(p.hist.join(' · ')), override: p.override, reached: p.reach, needs_help: p.help ? 'Yes' : '' };
}
/** Write the Skill_Status summary row of one student × sub-skill (read the row right before writing it). */
function writeStatus_(code, sub, p) {
  var c = normCode_(code), row = dataFind_(TAB.SKILL_STATUS, function (r) { return normCode_(r.student_code) === c && clean_(r.subskill) === String(sub); });
  var f = statusFields_(c, sub, p);
  if (row && clean_(row.level) === String(f.level) && clean_(row.status) === String(f.status) && String(row.position) === String(f.position) && clean_(row.override) === String(f.override || '')
      && clean_(row.reached) === String(f.reached) && clean_(row.needs_help) === String(f.needs_help) && Number(row.n_attempts) + 3 > p.n) return;   // #51 speed
  if (row) dataUpdate_(TAB.SKILL_STATUS, row._row, f); else dataAppend_(TAB.SKILL_STATUS, [f]);
}
/** Several sub-skills of one student at once (assignment Submit): Skill_Status read once, one write per row. */
function refreshStatuses_(code, subs) {
  progressReset_();
  var c = normCode_(code), have = {}, add = [];
  dataRows_(TAB.SKILL_STATUS).forEach(function (r) { if (normCode_(r.student_code) === c) have[clean_(r.subskill)] = r._row; });
  subs.forEach(function (u) {
    var f = statusFields_(c, u, progressOf_(c, u));
    if (have[u]) dataUpdate_(TAB.SKILL_STATUS, have[u], f); else add.push(f);
  });
  dataAppend_(TAB.SKILL_STATUS, add);
}
/** #189 on every update: Skill_Status rebuilt from the replay for every student × sub-skill (one write; the Sheet view of
 *  the 0–9 score — the app itself always replays). */
function rebuildStatuses_() {
  progressReset_();
  var rows = Object.keys(progressEvents_()).sort().map(function (k) {
    var i = k.indexOf('|'), c = k.slice(0, i), u = k.slice(i + 1); return c && u ? statusFields_(c, u, progressOf_(c, u)) : null;
  }).filter(Boolean);
  dataRewrite_(TAB.SKILL_STATUS, function () { return false; }, rows);
  return 'scores: ' + rows.length + ' Skill_Status rows (0–9), ' + rows.filter(function (r) { return r.needs_help; }).length + ' needs help';
}
function refreshStatus_(code, sub) { progressReset_(); var p = progressOf_(code, sub); writeStatus_(code, sub, p); return p; }

/** Short student-facing words for a progress state: "★★ · 4½ / 9" (stars, never Easy / Medium / Hard — #46). */
function progressLabel_(p) {
  if (p.solid) return 'Solid ✓';
  var names = { E: '★', M: '★★', H: '★★★' }, s = p.position, w = Math.floor(s), h = s - w >= 0.5;
  return names[p.level] + ' · ' + ((w || !h ? w : '') + (h ? '½' : '')) + ' / 9';
}
/** #189 the score of a sub-skill for screens: {score, reach, level, solid, help, dip}. */
function scoreView_(p) { return { score: p.position, reach: p.reach, served: p.level, solid: p.solid, help: p.help || '', dip: !!p.dip }; }
