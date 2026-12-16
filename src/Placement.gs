/**
 * MSB — #214 Unit placement (replaces #193; Minh 10/12 09:42 + 09:52, Brain §5 #194). The teacher ASSIGNS a placement
 * like a homework (#190): one unit of the student's path. The student does it alone at home (Home card "Placement — <unit>",
 * one question at a time, may stop and continue; homework rules: no hint, the correct answer never shown, no topic / skill
 * name while answering, the source line only after the answer #208b). No Practice-with-teacher mode for placement.
 *
 *   Units       Students.path_units JSON {names: {"2": "Trigonometry"}, subs: {"TRIG.RT.SIDE": ["2", 57]}} — the path's
 *               "unit" column (+ its order) from the project path file; copied with "Copy path from another student".
 *   Probe       per SKILL of the unit (path order), one representative sub-skill: live items at E, M and H, the most items,
 *               ties → the middle of the skill's path order.
 *   Ladder      start E (M when a skill that needs this one was placed H) · right 1st try not slow → up · slow right = half
 *               a step (a 2nd right at that level → up) · 2nd try / hint / wrong → down · wrong at E → Not learned yet ·
 *               right at H → H · wrong at H → M · right at E then wrong at M → E · max 4 questions a skill (at the cap:
 *               the highest level passed; none → E if a right at E, else Not learned yet).
 *   Skip        a skill whose prerequisite skill (inside this unit) is Not learned yet is not asked: "Not learned yet (skipped)".
 *   Result      teacher: skill · representative · questions (level, right / wrong, time) · placed level → Apply (nothing
 *               changes before Apply). Apply = Level_Overrides (teacher) with a score: E = S 1.5 · M = S 3 · H = S 6 on the
 *               representative; the skill's other sub-skills of the unit one level lower (H → M, M → E S 1.5, E → E S 0);
 *               Not learned yet: nothing.
 *   Data        Assignments mode 'placement', spec {unit, unit_name, skills: [{skill, rep, subs, prereq}]} · Sets kind
 *               'placement' (state_json {applied_at, levels}) · Attempts kind 'placement', scope "hw:<set_id>" — never
 *               counted in the score (Progress.gs ansKind_), so nothing changes before Apply; no Stretch.
 */
var PL_LV = ['E', 'M', 'H'], PL_S = { E: 1.5, M: 3, H: 6 };
function plIs_(a) { return !!a && clean_(a.mode) === 'placement'; }
/** An attempt of a homework-like set (adaptive homework or placement): the homework rules apply. */
function hwKind_(a) { var k = clean_(a && a.kind); return k === 'homework' || k === 'placement'; }

/* ---------------- units of a path ---------------- */
function plUnitsJson_(st) { var o = {}; try { o = JSON.parse(clean_(st && st.path_units) || '{}') || {}; } catch (e) { o = {}; } o.names = o.names || {}; o.subs = o.subs || {}; return o; }
/** The units of a student's active path: [{unit, name, subs: [ids, path order]}] (units in number order; sub-skills of the
 *  path without a unit are left out). */
function plUnits_(code) {
  var st = findStudent_(code), u = plUnitsJson_(st), path = pathSubskills_(normCode_(code)), by = {};
  if (!path.some(function (id) { return !!u.subs[id]; })) return plTopics_(path);   // #225 a path with no units: by topic (never a dead end)
  path.forEach(function (id) { var x = u.subs[id]; if (!x) return; var k = String(x[0]); (by[k] = by[k] || []).push({ id: id, o: Number(x[1]) || 9999 }); });
  return Object.keys(by).sort(function (a, b) { return (Number(a) - Number(b)) || (a < b ? -1 : 1); }).map(function (k) {
    return { unit: k, name: String(u.names[k] || ''), subs: by[k].sort(function (a, b) { return a.o - b.o || ((skillIdx_().order[a.id] || 999) - (skillIdx_().order[b.id] || 999)); }).map(function (x) { return x.id; }) };
  });
}
/** #225 the topics of a path as "units" (topic order of the map, sub-skills in path order): {unit: 'T:<topic>', name, subs, by: 'topic'}. */
function plTopics_(path) {
  var idx = skillIdx_(), by = {};
  path.forEach(function (id, i) { var t = idx.topicOf[idx.subOf[id]]; if (!t) return; (by[t] = by[t] || []).push(id); });
  return idx.tOrder.filter(function (t) { return by[t]; }).map(function (t) { return { unit: 'T:' + t, name: String(idx.topic[t] || t), subs: by[t], by: 'topic' }; });
}
/** Live items per sub-skill × level for this student (their angles, every question): {sub: {E: n, M: n, H: n}}. */
function plLiveLv_(code) {
  return withStu_(code, null, function () {
    var o = {}; livePool_().forEach(function (r) { if (!startable_(r)) return; var u = clean_(r.subskill), d = clean_(r.difficulty).toUpperCase(); if (!/^[EMH]$/.test(d)) return; o[u] = o[u] || { E: 0, M: 0, H: 0 }; o[u][d]++; });
    return o;
  });
}
/** The skills of a unit (path order), each with its representative sub-skill and its prerequisite skills inside the unit. */
function plSkills_(code, subs) {
  var idx = skillIdx_(), live = plLiveLv_(code), by = {}, order = [], inUnit = {};
  subs.forEach(function (u) { var k = idx.subOf[u]; if (!k) return; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(u); inUnit[u] = k; });
  return plOrder_(order.map(function (k) {
    var list = by[k], mid = (list.length - 1) / 2;
    var cand = list.map(function (u, i) { var L = live[u] || { E: 0, M: 0, H: 0 }; return { u: u, i: i, full: L.E > 0 && L.M > 0 && L.H > 0, nLv: (L.E > 0) + (L.M > 0) + (L.H > 0), n: L.E + L.M + L.H, L: L }; })
      .filter(function (c) { return c.n > 0; });
    var firstFull = cand.filter(function (c) { return c.full; })[0];                // #214b the FIRST sub-skill in path order with E, M and H (the basic one)
    cand.sort(function (a, b) { return (b.full - a.full) || (b.nLv - a.nLv) || (b.n - a.n) || (Math.abs(a.i - mid) - Math.abs(b.i - mid)) || (a.i - b.i); });
    var rep = firstFull || cand[0] || null, pre = {}, skp = {};
    list.forEach(function (u) { (idx.pre[u] || []).forEach(function (p) { var pk = inUnit[p]; if (pk && pk !== k) pre[pk] = 1; }); });   // (order of asking + the level carried: every sub-skill, as #214c)
    if (rep) (idx.pre[rep.u] || []).forEach(function (p) { var pk = inUnit[p]; if (pk && pk !== k) skp[pk] = 1; });   // #228b skip only for what the ASKED question needs (BRAIN §5 #208)
    return { skill: k, name: skillName_(k), subs: list, rep: rep ? rep.u : '', low: rep ? (rep.L.E ? 'E' : rep.L.M ? 'M' : 'H') : 'E', rep_name: rep ? subskillName_(rep.u) : '', full: !!(rep && rep.full), live: rep ? rep.L : { E: 0, M: 0, H: 0 },
             prereq: order.filter(function (x) { return pre[x]; }), skip_pre: order.filter(function (x) { return skp[x]; }) };
  }));
}
/** #214b the order of asking: a prerequisite always before the skills that need it (ties → path order).
 *  #214c every "Mixed problems" skill (*.MIX) is left out (no question, no level written). ks = skills in path order, each with prereq (skills of the unit). */
function plOrder_(ks) {
  var isMix = function (k) { return /\.MIX$/.test(k.skill); };
  var rest = ks.filter(function (k) { return !isMix(k); }), mix = ks.filter(isMix), out = [], done = {};
  while (rest.length) {
    var i = 0;
    for (; i < rest.length; i++) if (rest[i].prereq.every(function (p) { return done[p] || !rest.some(function (r) { return r.skill === p; }); })) break;
    if (i >= rest.length) i = 0;                                                  // a loop in the map: path order
    var k = rest.splice(i, 1)[0]; done[k.skill] = 1; out.push(k);
  }
  return out;                                                                    // #214c every *.MIX skill is left out of placement
}

/* ---------------- #214c the rule: one question per skill, the level carries over (pure: the tests call it) ----------------
 * Port of 01_Brain/research/214c_sim.py run_new (Minh OK 10/12 15:45), replacing the per-skill ladder of #214 / #214b.
 *  · *.MIX skills are left out (no question, no level written) · running level L starts at E
 *  · a skill whose DIRECT in-unit prerequisite was asked and is Not learned yet → skipped (no chain, #214b)
 *  · ONE question at start = min(L, lowest placed level of its direct prerequisites + 1), never below E
 *  · right 1st try not slow → that level, L one up (max H); on the FIRST TWO skills, if a spare is left and the level is
 *    below H: one more question a level up; right → one level higher
 *  · right but slow → that level; L unchanged (= that level)
 *  · wrong (2nd try / hint) → if a spare is left: one more a level lower (at E: another E); right → that lower level
 *    (at E: E), wrong → one more level lower (at E: Not learned yet); no spare → one level lower (at E: Not learned yet).
 *    L = the placed level (Not learned yet → E)
 *  · 4 SPARE questions per unit in all (the extra ones) → at most skills + 4 questions. */
var PL_SPARE = 4;
/** One question's answer: 'R' right 1st try not slow · 'S' right 1st try slow · 'W' wrong (2nd try, hint, wrong,
 *  "I don't know") · '' not counted (skipped by the key). */
function plAns_(a) {
  var res = clean_(a.result);
  if (res === 'key_skip' || !res) return '';
  if ((res === 'right_1' || res === 'right_slow') && !isYes_(a.hint_used)) return res === 'right_slow' || clean_(a.pace) === 'slow' ? 'S' : 'R';
  return 'W';
}
function plIsMix_(skill) { return /\.MIX$/.test(String(skill)); }
/** The state of a placement: per skill (spec order, *.MIX left out) the questions, start, placed level, skipped; and
 *  what is next. rows = the set's attempts (done ones count) · avail(sub, level) → a new question there? (null = yes) */
function plState_(spec, rows, avail) {
  var done = rows.filter(function (a) { return clean_(a.status) === 'done'; }).sort(function (x, y) { return toMs_(x.finished_at) - toMs_(y.finished_at) || x._row - y._row; });
  var placed = {}, skipped = {}, out = [], next = null, L = 0, B = PL_SPARE, idx = 0;
  var lvI = function (x) { return x === 'N' ? -1 : PL_LV.indexOf(x); };
  spec.skills.filter(function (k) { return !plIsMix_(k.skill); }).forEach(function (k) {
    var o = { skill: k.skill, rep: k.rep, prereq: (k.prereq || []).filter(function (p) { return !plIsMix_(p); }), qs: [], start: '', placed: '', skipped: false, extra: '' };
    var skipOn = (k.skip_pre || k.prereq || []).filter(function (p) { return !plIsMix_(p); });   // #228b a placement assigned before keeps its saved spec (no skip_pre → as before)
    out.push(o);
    if (next) return;                                                          // a skill before this one is still being asked
    var i = idx++;                                                             // the place of the skill in the order ("first two skills")
    if (!k.rep) { o.placed = 'N'; o.skipped = true; o.no_items = true; placed[k.skill] = 'N'; skipped[k.skill] = 1; return; }
    if (skipOn.some(function (p) { return placed[p] === 'N' && !skipped[p]; })) { o.placed = 'N'; o.skipped = true; placed[k.skill] = 'N'; skipped[k.skill] = 1; return; }
    var subs = (k.subs || []).indexOf(k.rep) >= 0 ? k.subs : [k.rep].concat(k.subs || []), mine = {};
    subs.forEach(function (u) { mine[u] = 1; });
    var subAt = function (lv) {                                                // the representative; else another sub-skill of the skill (Brain, Bao_cao/214b Q2)
      if (!avail) return k.rep;
      if (avail(k.rep, PL_LV[lv])) return k.rep;
      return subs.filter(function (u) { return u !== k.rep && avail(u, PL_LV[lv]); })[0] || '';
    };
    o.qs = done.filter(function (a) { return mine[clean_(a.subskill)]; }).map(function (a) {
      return { qid: clean_(a.qid), sub: clean_(a.subskill), lv: clean_(a.difficulty).toUpperCase(), ans: plAns_(a), result: clean_(a.result), pace: clean_(a.pace), sec: timeOf_(a), hint: isYes_(a.hint_used), helper: helperOf_(a) };   // #219 ⚠ (the teacher's result)
    }).filter(function (q) { return q.ans; });
    var start = L;
    o.prereq.forEach(function (p) { if (placed[p] !== undefined) start = Math.min(start, lvI(placed[p]) + 1); });
    var capped = !o.prereq.length && Math.max(0, Math.min(2, start)) === 2;   // #226c the running level was H, the rule below starts it at M
    if (!o.prereq.length) start = Math.min(start, 1);                          // #226 no prerequisite in the unit: never start at H (at most M)
    start = Math.max(0, Math.min(2, start));
    var q1 = o.qs[0];
    if (!q1) {                                                                 // the first question of this skill: at start; none there → the nearest level that has one
      var tryL = [start, start - 1, start - 2, start + 1, start + 2].filter(function (x) { return x >= 0 && x <= 2; }), got = -1, sub = '';
      for (var t = 0; t < tryL.length && got < 0; t++) { sub = subAt(tryL[t]); if (sub) got = tryL[t]; }
      o.start = PL_LV[start];
      if (got < 0) { o.placed = 'N'; o.skipped = true; o.no_items = true; placed[k.skill] = 'N'; skipped[k.skill] = 1; return; }
      next = { skill: k.skill, sub: sub, level: PL_LV[got] }; o.now = PL_LV[got]; return;
    }
    start = Math.max(0, PL_LV.indexOf(q1.lv)); o.start = PL_LV[start];
    var q2 = o.qs[1], lv, need = -1;
    if (q1.ans === 'R') {
      lv = start;
      var upOk = i < 2 || (capped && lv === 1 && q1.pace === 'fast');          // calibrate on the first two skills · #226c a FAST right at the capped M may try H (spare)
      if (lv < 2 && upOk && B > 0 && (q2 || subAt(lv + 1))) {
        if (!q2) need = lv + 1;
        else { B--; o.extra = 'up'; if (q2.ans === 'R' || q2.ans === 'S') lv = lv + 1; }
      }
      if (need < 0) { o.placed = PL_LV[lv]; L = Math.min(lv + 1, 2); }
    } else if (q1.ans === 'S') {
      o.placed = PL_LV[start]; L = start;
    } else {
      var low = Math.max(start - 1, 0), pv;
      if (B > 0 && (q2 || subAt(low))) {
        if (!q2) need = low;
        else { B--; o.extra = 'down'; var ok2 = q2.ans === 'R' || q2.ans === 'S'; pv = start === 0 ? (ok2 ? 0 : -1) : (ok2 ? low : low - 1); }
      } else pv = start > 0 ? start - 1 : -1;
      if (need < 0) { o.placed = pv < 0 ? 'N' : PL_LV[pv]; L = Math.max(pv, 0); }
    }
    if (need >= 0) { var s2 = subAt(need); next = { skill: k.skill, sub: s2 || k.rep, level: PL_LV[need] }; o.now = PL_LV[need]; return; }
    placed[k.skill] = o.placed;
  });
  return { skills: out, next: next, done: !next, spare_left: B };
}

/* ---------------- the student side (called from Practice.gs / Homework.gs) ---------------- */
function plSpec_(a) { var o = {}; try { o = JSON.parse(clean_(a.spec) || '{}') || {}; } catch (e) { o = {}; } o.skills = o.skills || []; return o; }
/** The next question of a placement set (inside withStu_): {sub, level, qid} · {done} · {empty}. */
function plPick_(code, s, mine) {
  var a = asgRow_(clean_(s.assignment_id)); if (!a) return { empty: true };
  var sp = plSpec_(a), id = clean_(s.set_id), rows = hwaRows_(mine, id), used = {};
  rows.forEach(function (x) { used[clean_(x.qid)] = 1; });
  var pool = livePool_().filter(function (r) { return startable_(r) && !used[clean_(r.qid)]; });
  function cands(sub, lv) { return pool.filter(function (r) { return clean_(r.subskill) === sub && clean_(r.difficulty).toUpperCase() === lv; }); }
  var st = plState_(sp, rows, function (sub, lv) { return cands(sub, lv).length > 0; });
  if (st.done) return rows.length ? { done: true, state: st } : (sp.skills.some(function (k) { return k.rep; }) ? { done: true, state: st } : { empty: true });
  var c = cands(st.next.sub, st.next.level), single = c.filter(function (r) { return !clean_(r.group_id); });   // a one-part question first (a multi-part one runs on)
  var pick = orderPool_(single.length ? single : c, mine, st.next.level, '')[0];
  return pick ? { sub: st.next.sub, level: st.next.level, qid: clean_(pick.qid), state: st } : { done: true, state: st };
}
/** #214b what the STUDENT sees at the end (and from My history): only "Placement done — your teacher will look at it."
 *  No sub-skill names, no right / wrong list (the teacher's Result + Apply is unchanged). */
function plDoneView_(s) { return { ok: true, placement_done: true, set_id: clean_(s.set_id), title: hwTitle_(s), date: dateStr_(s.submitted_at || s.last_saved_at), submitted: isSubmitted_(s) }; }
/** Browser call (student) body: start / continue a placement → {adaptive, placement, set_id, title}. */
function plStart_(code, a, device) {
  var c = normCode_(code), aid = clean_(a.assignment_id), sp = plSpec_(a);
  var have = dataFind_(TAB.SETS, function (s) { return normCode_(s.student_code) === c && clean_(s.assignment_id) === aid; }), setId;
  if (have) setId = clean_(have.set_id);
  else {
    setId = newId_('S');
    dataAppend_(TAB.SETS, [{ set_id: setId, student_code: c, kind: 'placement', assignment_id: txt_(aid), n: sp.skills.length, qids: '', created_at: nowIso_(), status: 'in_progress',
                              state_json: '', progress: '0 answered', last_saved_at: nowIso_(), device: txt_(String(device || '').slice(0, 40)) }]);
  }
  return { ok: true, adaptive: true, placement: true, set_id: setId, title: String(a.title) };
}

/* ---------------- the teacher side ---------------- */
function plRequireStudent_(student) { var st = findStudent_(student); if (!st) throw new Error('SESSION: Student not found.'); return st; }
/** Browser call: the units of the student's path with their skills and representatives + this student's placements. */
function plSetup(code, student) {
  cachedReads_(); requireTeacher_(code);
  var st = plRequireStudent_(student), c = normCode_(st.student_code);
  var units = plUnits_(c).map(function (u) { var ks = plSkills_(c, u.subs); return { unit: u.unit, name: u.name, n_subs: u.subs.length, skills: ks.map(function (k) { return { skill: k.skill, name: k.name, rep: k.rep, rep_name: k.rep_name, full: k.full, live: k.live, n_subs: k.subs.length, prereq: k.prereq.map(skillName_) }; }) }; });
  return { ok: true, student: c, name: String(st.name || c), units: units, by: units.length && plUnits_(c)[0].by === 'topic' ? 'topic' : 'unit', list: plList_(c) };   // #225 by topic when the path has no units
}
/** This student's placements, newest first. */
function plList_(c) {
  var asg = {}; dataRows_(TAB.ASSIGNMENTS).forEach(function (a) { if (plIs_(a) && clean_(a.status) !== 'deleted') asg[clean_(a.assignment_id)] = a; });
  var sets = {}; dataRows_(TAB.SETS).forEach(function (s) { if (clean_(s.kind) === 'placement' && normCode_(s.student_code) === c) sets[clean_(s.assignment_id)] = s; });
  return Object.keys(asg).map(function (k) { return asg[k]; }).filter(function (a) { return clean_(a.target_type) === 'student' && normCode_(a.target_id) === c; }).map(function (a) {
    var s = sets[clean_(a.assignment_id)], sp = plSpec_(a), stt = s ? parseState_(s) || {} : {};
    return { assignment_id: clean_(a.assignment_id), title: String(a.title), unit: String(sp.unit || ''), unit_name: String(sp.unit_name || ''), from: fmtDay_(a.available_from), status: clean_(a.status),
             state: !s ? 'not started' : isSubmitted_(s) ? 'done' : 'in progress', progress: s ? clean_(s.progress) : '', set_id: s ? clean_(s.set_id) : '', applied: stt.applied_at || '', ms: toMs_(a.created_at) };
  }).sort(function (x, y) { return y.ms - x.ms; });
}
/** Browser call: assign a placement of one unit to one student (published now, like a homework). */
function plAssign(code, student, unit, due) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var st = plRequireStudent_(student), c = normCode_(st.student_code);
    var u = plUnits_(c).filter(function (x) { return x.unit === String(unit); })[0];
    if (!u) throw new Error('SESSION: This unit is not on the student\'s path.');
    var ks = plSkills_(c, u.subs).filter(function (k) { return k.rep; });
    if (!ks.length) throw new Error('SESSION: No questions for this unit yet.');
    var open = plList_(c).filter(function (p) { return p.unit === u.unit && p.status === 'published' && p.state !== 'done'; })[0];
    if (open) throw new Error('SESSION: A placement of this unit is already waiting for ' + String(st.name || c) + '.');
    var d = /^\d{4}-\d{2}-\d{2}$/.test(String(due || '')) ? String(due) : '';
    var id = newId_('H'), title = 'Placement — ' + (u.name || 'Unit ' + u.unit);
    var spec = { unit: u.unit, unit_name: u.name, skills: plSkills_(c, u.subs).map(function (k) { return { skill: k.skill, rep: k.rep, low: k.low, subs: k.subs, prereq: k.prereq, skip_pre: k.skip_pre }; }) };
    dataAppend_(TAB.ASSIGNMENTS, [{ assignment_id: id, title: txt_(title), target_type: 'student', target_id: txt_(c), topics: '', qids: '', available_from: today_(), due: txt_(d),
                                     status: 'published', created_at: nowIso_(), created_in: 'app', note: '', mode: 'placement', level: '', spec: txt_(JSON.stringify(spec)), filter: '' }]);
    return { ok: true, assignment_id: id, title: title, list: plList_(c) };
  } finally { lock.releaseLock(); }
}
/** The result table of a placement set (teacher). */
function plResultCore_(s) {
  var a = asgRow_(clean_(s.assignment_id)), sp = plSpec_(a), c = normCode_(s.student_code), rows = hwaRows_(attemptsOf_(c), clean_(s.set_id));
  var st = withStu_(c, null, function () {
    var used = {}; rows.forEach(function (x) { used[clean_(x.qid)] = 1; });
    var pool = livePool_().filter(function (r) { return startable_(r) && !used[clean_(r.qid)]; });
    return plState_(sp, rows, isSubmitted_(s) ? function (sub, lv) { return pool.some(function (r) { return clean_(r.subskill) === sub && clean_(r.difficulty).toUpperCase() === lv; }); } : null);
  });
  var stt = parseState_(s) || {}, lv = stt.levels || {};
  return { ok: true, set_id: clean_(s.set_id), title: String(a ? a.title : 'Placement'), unit: String(sp.unit || ''), unit_name: String(sp.unit_name || ''), student: c, name: (findStudent_(c) || {}).name || c,
           done: isSubmitted_(s), applied: stt.applied_at || '', n_q: rows.filter(function (x) { return clean_(x.status) === 'done'; }).length,
           min: Math.round(rows.reduce(function (t, x) { return t + timeOf_(x); }, 0) / 60),
           skills: st.skills.map(function (o) {
             var k = sp.skills.filter(function (x) { return x.skill === o.skill; })[0] || {};   // #214c *.MIX left out: match by skill
             return { skill: o.skill, name: skillName_(o.skill), rep: o.rep, rep_name: subskillName_(o.rep), n_others: (k.subs || []).filter(function (u) { return u !== o.rep; }).length,
                      qs: o.qs, start: o.start, placed: o.placed, skipped: o.skipped, extra: o.extra || '', no_items: !!o.no_items, now: o.now || '', applied_as: lv[o.skill] || '',
                      prereq: (o.prereq || []).map(skillName_) };
           }) };
}
function plSetFor_(setId) { var s = setRow_(setId); if (!s || clean_(s.kind) !== 'placement') throw new Error('SESSION: Placement not found.'); return s; }
/** Browser call: the result table. */
function plResult(code, setId) { freshReads_(); requireTeacher_(code); return plResultCore_(plSetFor_(setId)); }
/** Level_Overrides rows for Apply: levels = {skill: 'E'|'M'|'H'|'N'} → [{sub, set, score}]. */
function plOverrides_(spec, levels) {
  var out = [];
  spec.skills.forEach(function (k) {
    var L = String(levels[k.skill] || '').toUpperCase(); if (!/^[EMH]$/.test(L)) return;
    if (k.rep) out.push({ sub: k.rep, set: L, score: PL_S[L] });
    var low = L === 'H' ? { set: 'M', score: PL_S.M } : L === 'M' ? { set: 'E', score: PL_S.E } : { set: 'E', score: 0 };   // the skill's other sub-skills: one level lower (Minh)
    (k.subs || []).forEach(function (u) { if (u !== k.rep) out.push({ sub: u, set: low.set, score: low.score }); });
  });
  return out;
}
/** Browser call: Apply the placement (the teacher may have changed rows): writes Level_Overrides, keeps the levels on the set. */
function plApply(code, setId, levels) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var s = plSetFor_(setId), a = asgRow_(clean_(s.assignment_id)), sp = plSpec_(a), c = normCode_(s.student_code), want = {};
    sp.skills.forEach(function (k) { var L = String((levels || {})[k.skill] || '').toUpperCase(); want[k.skill] = /^[EMHN]$/.test(L) ? L : 'N'; });
    var ov = plOverrides_(sp, want), at = nowIso_(), note = 'placement ' + clean_(s.set_id);
    dataAppend_(TAB.LEVEL_OVERRIDES, ov.map(function (o) { return { student_code: c, subskill: txt_(o.sub), set_to: o.set, set_by: 'teacher', set_at: at, note: note, score: o.score }; }));
    var stt = parseState_(s) || {}; stt.applied_at = at; stt.levels = want;
    dataUpdate_(TAB.SETS, s._row, { state_json: JSON.stringify(stt) });
    progressReset_();
    ov.forEach(function (o) { try { refreshStatus_(c, o.sub); } catch (e) { } });
    return { ok: true, written: ov.length, result: plResultCore_(setRow_(setId)) };
  } finally { lock.releaseLock(); }
}

/* ---------------- #214.1 a new student on an existing path ---------------- */
/** Browser call: Add student {name, code} (code default = the name without spaces). → the new code. */
function teacherAddStudent(code, name, newCode) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var nm = String(name || '').trim().slice(0, 40); if (!nm) throw new Error('FORM: Type the student\'s name.');
    var c = String(newCode || '').trim() || nm.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,23}$/.test(c)) throw new Error('FORM: The code: 2–24 letters or digits (no spaces).');
    if (findStudent_(c)) throw new Error('FORM: This code is already used. Choose another.');
    dataAppend_(TAB.STUDENTS, [{ student_code: txt_(c), name: txt_(nm), active: 'Yes', classes: '', created_in: 'app', created_at: today_(), note: '', path_on: 'Yes', path_filter: '', angles: '', hidden: '' }]);
    return { ok: true, code: normCode_(c), name: nm };
  } finally { lock.releaseLock(); }
}
/** Browser call: copy another student's path (ticks, On / Off, question filter, units) onto this student; angles stay
 *  as they are (default degrees). */
function teacherCopyPath(code, student, fromStudent) {
  var st = plRequireStudent_(student), fr = plRequireStudent_(fromStudent);
  if (normCode_(st.student_code) === normCode_(fr.student_code)) throw new Error('FORM: Choose another student.');
  var subs = pathSubskills_(normCode_(fr.student_code));
  if (!subs.length) throw new Error('FORM: ' + String(fr.name || fr.student_code) + ' has no path.');
  var r = teacherSetPath(code, st.student_code, subs, clean_(fr.path_on) !== 'No', clean_(fr.path_filter));
  var lock = scriptLock_(20000);
  try { freshReads_(); var st2 = findStudent_(st.student_code); dataUpdate_(TAB.STUDENTS, st2._row, { path_units: clean_(fr.path_units) }); } finally { lock.releaseLock(); }
  r.units = plUnits_(normCode_(st.student_code)).map(function (u) { return { unit: u.unit, name: u.name, n: u.subs.length }; });
  r.from = String(fr.name || fr.student_code);
  return r;
}
