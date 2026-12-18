/**
 * MSB — My skills (idea copied from SAT Math Lib My skills v3, satmath@ee1484a MySkills.gs; per SUB-SKILL here).
 * The student always sees how good they are now: for every sub-skill of their path a 9-block ladder
 *   E E E · M M M · H H H  then Solid  — position = the #189 0–9 score (Progress.gs replay; ½ point = half block; Solid = 9)
 * + first-try % over the last `ms_window_days` (all kinds of practice, n answers) + this week's gain = position now − position
 * at the end of the day 7 days ago (same replay, cut there; shown only when > 0). Grouped by skill with "x of y solid".
 * Only this student's rows go into the payload (no keys, no codes, nobody else).
 */

function mySkills0_(code) {
  cachedReads_();
  var st = requireStudent_(code); hwPostIfPending_([st.student_code]);
  return withStu_(st.student_code, studentFilter_(st.student_code), function () { return mySkillsOf_(normCode_(st.student_code)); });   // #164 angles   // #92 GCSE path: only its items
}

function mySkillsOf_(c) {
  var s = getSettings_(), now = Date.now(), win = (Number(s.ms_window_days) || 60) * 86400000;
  var weekAgo = new Date(fmtDate_(new Date(now - 7 * 86400000), 'yyyy-MM-dd') + 'T23:59:59+07:00').getTime();
  var monthAgo = new Date(fmtDate_(new Date(now - 30 * 86400000), 'yyyy-MM-dd') + 'T23:59:59+07:00').getTime();   // #216 vs last month
  var att = dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'done'; });
  // #46 (BRAIN §5 #73): every practised sub-skill + the path ones ("From your teacher"), skill-map order, grouped by skill
  var idx = skillIdx_(), live = liveBySub_(), onPath = {}, want = {};
  pathSubskills_(c).forEach(function (u) { onPath[u] = 1; want[u] = 1; });
  att.forEach(function (a) { var u = clean_(a.subskill); if (u && idx.sub[u] && clean_(a.result) !== 'key_skip') want[u] = 1; });
  Object.keys(progressEvents_()).forEach(function (k) { var i = k.indexOf('|'), u = k.slice(i + 1); if (k.slice(0, i) === c && idx.sub[u]) want[u] = 1; });   // #189 a teacher start level (floor) counts too
  var subs = Object.keys(want).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
  var skills = [], byId = {};
  subs.forEach(function (u) {
    var k = idx.subOf[u], K = byId[k]; if (!K) { K = byId[k] = { id: k, name: skillName_(k), topic: idx.topic[idx.topicOf[k]] || '', n: 0, solid: 0, subs: [] }; skills.push(K); }   // #216 topic heading
    var p = progressOf_(c, u), recent = att.filter(function (a) { return clean_(a.subskill) === u && now - toMs_(a.finished_at) <= win && !noCount_(a); });   // #88
    var r1 = recent.filter(function (a) { return isYes_(a.try1_correct); }).length;
    var then = progressOf_(c, u, weekAgo), gain = Math.round((p.position - then.position) * 2) / 2, gainM = Math.round((p.position - progressOf_(c, u, monthAgo).position) * 2) / 2;
    K.n++; if (p.solid) K.solid++;
    K.subs.push({ id: u, name: subskillName_(u), level: p.level, steps: p.steps, need: p.need, solid: p.solid, position: p.position, label: progressLabel_(p),
                  status: p.status, ft_n: recent.length, ft_pct: recent.length ? Math.round(100 * r1 / recent.length) : null,
                  gain: gain > 0 ? gain : 0, gain_m: gainM > 0 ? gainM : 0, n_live: live[u] || 0, khan: khanStudent_(u), n_ex: nExamples_(u), from_teacher: !!onPath[u], started: !!(p.touched || p.n) });
  });
  var all = []; skills.forEach(function (k) { all = all.concat(k.subs); });
  var gains = all.reduce(function (t, x) { return t + x.gain; }, 0);
  // #79 two tabs: "My path" (the active path's sub-skills; none → the practised ones) + "All maths" (every topic with questions)
  var act = pathActive_(c), actSet = {}; act.forEach(function (u) { actSet[u] = 1; });
  if (act.length) att.forEach(function (a) { if (clean_(a.kind) === 'teacher' || clean_(a.kind) === 'homework') actSet[clean_(a.subskill)] = 1; });   // #215 path only (+ what the teacher gave: practice with teacher, homework)
  var pathSkills = act.length ? skills.map(function (k) { var x = Object.assign({}, k); x.subs = k.subs.filter(function (u) { return actSet[u.id]; }); x.n = x.subs.length; x.solid = x.subs.filter(function (u) { return u.solid; }).length; return x; })
    .filter(function (k) { return k.n; }) : skills;
  var pAll = []; pathSkills.forEach(function (k) { pAll = pAll.concat(k.subs); });
  var units = act.length ? msUnits_(c, skills, actSet) : null;   // #250 a path with units: My path goes by its units
  if (units) { pAll = []; units.units.concat(units.loose ? [units.loose] : []).forEach(function (U) { U.skills.forEach(function (k) { pAll = pAll.concat(k.subs); }); }); }
  return { ok: true, skills: skills, week_gain: gains, n_solid: all.filter(function (p) { return p.solid; }).length, n: all.length,
           path_on: act.length > 0, path: { skills: pathSkills, units: units, n: pAll.length, n_solid: pAll.filter(function (p) { return p.solid; }).length }, all: act.length ? null : allMaths_(c, byId, idx, live) };   // #215 a path: no "All maths" (only the path)
}
/** #79 "All maths": every topic → skill → sub-skill that has live questions (or was practised), each with its level (not
 *  started = grey) + a short summary: strongest / weakest skills (of the started ones) and what is not started yet. */
function allMaths_(c, practised, idx, live) {
  var done = {}; Object.keys(practised).forEach(function (k) { practised[k].subs.forEach(function (u) { done[u.id] = u; }); });
  var subs = Object.keys(idx.sub).filter(function (u) { return live[u] || (done[u] && done[u].started); })   // no questions + never practised → left out.sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
  var topics = [], byT = {}, byS = {};
  subs.forEach(function (u) {
    var s = idx.subOf[u], t = idx.topicOf[s] || '';
    var T = byT[t]; if (!T) { T = byT[t] = { id: t, name: idx.topic[t] || t, n: 0, solid: 0, started: 0, skills: [] }; topics.push(T); }
    var K = byS[s]; if (!K) { K = byS[s] = { id: s, name: idx.skill[s] || s, n: 0, solid: 0, started: 0, pos: 0, subs: [] }; T.skills.push(K); }
    var x = done[u];
    if (!x) { var p = progressOf_(c, u); x = { id: u, name: subskillName_(u), level: p.level, steps: p.steps, need: p.need, solid: p.solid, position: p.position, status: p.status, ft_n: 0, ft_pct: null, gain: 0,
                                             n_live: live[u] || 0, khan: khanStudent_(u), n_ex: nExamples_(u), started: !!(p.touched || p.n) }; }
    K.subs.push(x); K.n++; T.n++; if (x.solid) { K.solid++; T.solid++; } if (x.started) { K.started++; T.started++; K.pos += x.position; }
  });
  var sk = []; topics.forEach(function (T) { T.skills.forEach(function (K) { K.avg = K.started ? K.pos / K.n : 0; sk.push({ name: K.name, topic: T.name, avg: K.avg, started: K.started }); delete K.pos; }); });
  var st = sk.filter(function (k) { return k.started; }).sort(function (a, b) { return b.avg - a.avg; });
  var strong = st.slice(0, Math.min(3, Math.ceil(st.length / 2))), weak = st.slice(strong.length).reverse().slice(0, 3);
  return { topics: topics, summary: { strong: strong.map(function (k) { return k.name; }), weak: weak.map(function (k) { return k.name; }),
           not_started: topics.filter(function (T) { return !T.started; }).map(function (T) { return T.name; }),
           n_skills: sk.length, n_started: st.length } };
}

/** #250 (Minh 18/12) a student whose path has units: My skills goes by those units, in path order — "Unit 1 · name", "Unit 2 …"
 *  (the units and names the teacher's Path page shows), each sub-skill once, its skill rows inside the unit (a skill split over
 *  two units shows in each with its own sub-skills); path sub-skills with no unit → "Not in a unit"; sub-skills practised that are
 *  not on the path → one last group "Other skills" (shown closed). A path with no units (or no path): null → as before. */
function msUnits_(c, skills, actSet) {
  var U = plUnits_(c); if (!U.length || U[0].by === 'topic') return null;
  var sub = {}, skOf = {}; skills.forEach(function (k) { k.subs.forEach(function (x) { sub[x.id] = x; skOf[x.id] = k; }); });
  var inPath = {}; pathSubskills_(c).forEach(function (u) { inPath[u] = 1; });
  var placed = {};
  var group = function (ids) {
    var out = [], by = {};
    ids.forEach(function (u) { var x = sub[u]; if (!x || placed[u]) return; placed[u] = 1; var k = skOf[u], K = by[k.id];
      if (!K) { K = by[k.id] = { id: k.id, name: k.name, topic: k.topic, n: 0, solid: 0, subs: [] }; out.push(K); }
      K.subs.push(x); K.n++; if (x.solid) K.solid++; });
    return out;
  };
  var units = U.map(function (u) { return { unit: u.unit, name: u.name, skills: group(u.subs.filter(function (id) { return actSet[id]; })) }; }).filter(function (u) { return u.skills.length; });
  var rest = Object.keys(sub).filter(function (u) { return !placed[u]; }).sort(function (a, b) { return (skillIdx_().order[a] || 999) - (skillIdx_().order[b] || 999); });
  var loose = group(rest.filter(function (u) { return inPath[u] && actSet[u]; }));
  var other = group(rest.filter(function (u) { return !inPath[u] && (sub[u].started || actSet[u]); }));
  return { units: units, loose: loose.length ? { unit: '', name: 'Not in a unit', skills: loose } : null, other: other.length ? { unit: '', name: 'Other skills', skills: other } : null };
}
