/**
 * MSB — teacher calls (sign in with Settings.teacher_code on the same sign-in box). Skeleton (ticket #4): one overview with
 * a Refresh button: students, recent answers, wrong-twice list, hint use. Assign path + status grid = next ticket (spec §2.2);
 * until then a path is typed in the Paths tab (one row per ticked skill / sub-skill).
 */

/** Browser call. fresh = true (Refresh button): read the Sheet itself, not the snapshots. */
/** #47 (BRAIN §5 #76): the Overview shows only the Students table; "Wrong twice", "Hint use" and "Recent answers" are folded
 *  and load only when opened: part = 'recent' | 'wrong2' | 'hints' → just that list (+ counts for the folded titles). */
function teacherHome0_(code, fresh, part) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code); if (!part) hwPostIfPending_(null);
  var names = {}, studs = dataRows_(TAB.STUDENTS);
  studs.forEach(function (s) { names[normCode_(s.student_code)] = String(s.name || s.student_code); });
  var att = dataRows_(TAB.ATTEMPTS).filter(function (a) { return clean_(a.status) === 'done'; });
  var hints = dataRows_(TAB.HINTS);
  if (part === 'recent' || part === 'wrong2' || part === 'hints') return teacherHomePart_(part, att, hints, names);
  var students = studs.map(function (s) {
    var c = normCode_(s.student_code), mine = att.filter(function (a) { return normCode_(a.student_code) === c; });
    var lastMs = mine.reduce(function (m, a) { return Math.max(m, toMs_(a.finished_at)); }, 0);
    return { code: c, name: String(s.name || c), active: isYes_(s.active),
             path_n: pathSubskills_(c).length,   // #221 sub-skills on the path (rows are single sub-skills now)
             done: mine.length, right1: mine.filter(function (a) { return isYes_(a.try1_correct); }).length,
             wrong2: mine.filter(function (a) { return clean_(a.result) === 'wrong_2'; }).length,
             hints: hints.filter(function (h) { return normCode_(h.student_code) === c; }).length,
             last: lastMs ? dateStr_(new Date(lastMs)) : '' };
  });
  var hintKeys = {}; hints.forEach(function (h) { hintKeys[normCode_(h.student_code) + '|' + clean_(h.subskill)] = 1; });
  return { ok: true, version: APP_VERSION, read_at: fmtDate_(new Date(), 'HH:mm:ss'), students: students, cards: teacherCards_(),   // #191 the home = one card per student
           counts: { recent: Math.min(30, att.length), wrong2: dataRows_(TAB.REVIEW).filter(function (r) { return clean_(r.status) === 'open'; }).length, hints: Object.keys(hintKeys).length },
           n_live: livePool_().length, n_subskills: Object.keys(skillIdx_().sub).length };
}
function teacherHomePart_(part, att, hints, names) {
  var out = { ok: true, part: part, read_at: fmtDate_(new Date(), 'HH:mm:ss') };
  if (part === 'recent') out.rows = att.slice().sort(function (a, b) { return toMs_(b.finished_at) - toMs_(a.finished_at); }).slice(0, 30).map(function (a) {
    return { when: dateStr_(a.finished_at), student: names[normCode_(a.student_code)] || normCode_(a.student_code), code: normCode_(a.student_code), subskill: subskillName_(clean_(a.subskill)),
             qid: clean_(a.qid), difficulty: clean_(a.difficulty), result: clean_(a.result), tries: Number(a.n_tries) || 0,
             hint: isYes_(a.hint_used), time: Number(a.time_try1_sec) || 0, pace: clean_(a.pace), step: a.step_credit === '' ? '' : Number(a.step_credit) };
  });
  if (part === 'wrong2') out.rows = dataRows_(TAB.REVIEW).filter(function (r) { return clean_(r.status) === 'open'; }).map(function (r) {
    return { student: names[normCode_(r.student_code)] || normCode_(r.student_code), code: normCode_(r.student_code), subskill: subskillName_(clean_(r.subskill)), qid: clean_(r.qid), added: dateStr_(r.added_at) };
  });
  if (part === 'hints') {
    var hintBy = {};
    hints.forEach(function (h) { var k = normCode_(h.student_code) + '|' + clean_(h.subskill); hintBy[k] = (hintBy[k] || 0) + 1; });
    out.rows = Object.keys(hintBy).map(function (k) { var p = k.split('|'); return { student: names[p[0]] || p[0], code: p[0], subskill: subskillName_(p[1]), n: hintBy[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
  }
  return out;
}

/* ======================= Assign path (spec v0.2 §2.2) ======================= */
/** The skill-map tree with live counts: [{topic, name, skills:[{id, name, subs:[{id, name, n_live}]}]}]. */
function skillTree_(light) {             // #79 light = no Khan / Example counts (the Path editor's "?" fetches its own)
  var live = liveBySub_(), out = [], tIdx = {}, sIdx = {}, lc = {};
  livePool_().forEach(function (r) { var u = clean_(r.subskill), o = lc[u] = lc[u] || { E: 0, M: 0, H: 0, w: 0 }; o[lvIdx_(r.difficulty) === 2 ? 'H' : lvIdx_(r.difficulty) === 1 ? 'M' : 'E']++; if (clean_(r.word) === 'Yes') o.w++; });   // #172 counts per level + word problems
  dataRows_(TAB.SKILLS).filter(function (r) { return clean_(r.active || 'Yes') !== 'No' && clean_(r.subskill); })
    .sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); })
    .forEach(function (r) {
      var t = clean_(r.topic), k = clean_(r.skill), u = clean_(r.subskill);
      if (!(t in tIdx)) { tIdx[t] = out.length; out.push({ topic: t, name: clean_(r.topic_name), skills: [] }); }
      var T = out[tIdx[t]];
      if (!(k in sIdx)) { sIdx[k] = { id: k, name: clean_(r.skill_name), subs: [] }; T.skills.push(sIdx[k]); }
      var cn = lc[u] || { E: 0, M: 0, H: 0, w: 0 };
      sIdx[k].subs.push(light ? { id: u, name: clean_(r.subskill_name), n_live: live[u] || 0 } : { id: u, name: clean_(r.subskill_name), n_live: live[u] || 0, khan: khanTeacher_(u), n_ex: nExamples_(u), n: [cn.E, cn.M, cn.H], n_w: cn.w });
    });
  return out;
}
function studentList_() {
  return dataRows_(TAB.STUDENTS).filter(function (s) { return clean_(s.student_code); })
    .map(function (s) { var h = clean_(s.hidden).toLowerCase();                  // #191 hidden: "Yes" = every teacher list · "home" = the home list only (the live-check student)
      return { code: normCode_(s.student_code), name: String(s.name || s.student_code), active: isYes_(s.active), hide: h === 'yes' ? 'all' : h === 'home' ? 'home' : '' }; });
}
/** Browser call: everything the Assign path tab needs. */
/** #92 the "GCSE 0580 · Extended" / "GCSE 0580 · Core" presets: the sub-skills that have matching live items (skill-map order). */
function examPresets_() {
  var idx = skillIdx_();
  return Object.keys(POOL_FILTERS_).filter(function (k) { return POOL_FILTERS_[k].exam; }).map(function (k) {   // #172 not the "word" filter
    var f = poolFilter_(k + '|notes'), have = {};                                   // #98 notes questions count for "has items"
    withPoolF_(f, function () { livePool_().forEach(function (r) { have[clean_(r.subskill)] = 1; }); });
    var subs = Object.keys(have).filter(function (u) { return idx.sub[u]; }).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
    return { id: k, label: POOL_FILTERS_[k].label, subs: subs };
  });
}
/** #98 one entry per notes pack with live 0580 items: {id, title, subs (any tier), core (sub-skills with Core items), n}. */
function packPresets_() {
  var idx = skillIdx_(), by = {};
  withPoolF_(poolFilter_('0580:Extended|notes'), function () {
    livePool_().forEach(function (r) {
      var u = clean_(r.subskill); if (!idx.sub[u]) return;
      String(clean_(r.pack)).split(',').filter(String).forEach(function (p) {
        var o = by[p] = by[p] || { subs: {}, core: {}, n: 0 }; o.subs[u] = 1; if (clean_(r.tier) === 'Core') o.core[u] = 1; o.n++;
      });
    });
  });
  var ord = function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); };
  return Object.keys(by).sort().map(function (p) { return { id: p, title: packTitle_(p), subs: Object.keys(by[p].subs).sort(ord), core: Object.keys(by[p].core).sort(ord), n: by[p].n }; });
}
function teacherPathData0_(code, fresh) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var paths = {};
  studentList_().forEach(function (s) { paths[s.code] = pathSubskills_(s.code); });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), students: studentList_(), tree: skillTree_(), paths: paths };
}
/** Browser call: save one student's ticks (sub-skill IDs). A fully ticked skill is stored as ONE skill row (new sub-skills
 *  of that skill join the path later); otherwise one row per sub-skill. Removed ticks: row kept, active = No. */
/** #182 (Brain answer to #164 Q3): a student's angles — 'radians' (AP Precalculus: radian items of the trig sub-skills that have
 *  them) or '' (degrees: never a radian item). Students.angles; the path is not touched. */
function teacherSetAngles(code, student, angles) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var st = findStudent_(normCode_(student)); if (!st) throw new Error('SESSION: Student not found.');
    var want = /^rad/i.test(String(angles || '')) ? 'radians' : '';
    if (clean_(st.angles) !== want) dataUpdate_(TAB.STUDENTS, st._row, { angles: want });
    return { ok: true, angles: want };
  } finally { lock.releaseLock(); }
}
/** #221 (once, at the update): every saved path row that is a whole skill → its sub-skills as they are today (exactly the
 *  same path), the skill row switched off. Run again it finds nothing. */
/** #225 the units of a course preset ({names, subs} — the Students.path_units shape), or null. */
/** #226b (Minh 12/12) grade 9 starts radians (grade 8 may not): choosing one of these courses sets Angles = Radians. By label,
 *  so a rebuilt Presets.gs (new ids) keeps it. */
var COURSE_ANGLES_ = { 'G9 Extended': 'radians', 'SSIS G9 GSP': 'radians' };
function courseAngles_(id) {
  var co = (PRESETS_.courses || []).filter(function (x) { return x.id === String(id || ''); })[0];
  return co ? COURSE_ANGLES_[co.label] || co.angles || '' : '';
}
function courseUnits_(id) {
  var co = (PRESETS_.courses || []).filter(function (x) { return x.id === String(id || ''); })[0];
  return co && co.units && Object.keys(co.units.subs || {}).length ? co.units : null;
}
/** #225 (once, at the update): a student with no units whose path is exactly a course's sub-skills gets that course's units. */
function pathUnitsFill_() {
  var who = [], sets = (PRESETS_.courses || []).filter(function (x) { return courseUnits_(x.id); })
    .map(function (x) { return { id: x.id, label: x.label, key: x.subs.slice().sort().join(' ') }; });
  dataRows_(TAB.STUDENTS).forEach(function (st) {
    if (!clean_(st.student_code) || Object.keys(plUnitsJson_(st).subs).length) return;
    var p = pathSubskills_(normCode_(st.student_code)); if (!p.length) return;
    var k = p.slice().sort().join(' '), m = sets.filter(function (x) { return x.key === k; })[0];
    if (!m) return;
    dataUpdate_(TAB.STUDENTS, st._row, { path_units: JSON.stringify(courseUnits_(m.id)) }); who.push(normCode_(st.student_code) + ' = ' + m.label);
  });
  return 'path units: ' + (who.length ? who.join(', ') : 'none to fill');
}
/** #299 (Minh 29/12 21:30, once at the update) linear inequalities join the paths of the two G9 courses, right after the
 *  linear-equation lines: every student whose path holds (nearly) the whole course as it was (≥ 90 % of its other sub-skills —
 *  the other courses share at most about half) gets the new sub-skills as Paths rows; their units follow the course's units
 *  when they were the course's units, else the new sub-skills join the unit of ALG.LIN.SUBJ right after it. ONCE (script property):
 *  a later update never adds them again, so a path Minh changes by hand stays as he left it. */
var PATH_ADD_299_ = { after: 'ALG.LIN.SUBJ', add: ['ALG.INEQ.SOLVE', 'ALG.INEQ.DOUBLE', 'ALG.INEQ.FORM'], courses: ['G9 Extended', 'SSIS G9 GSP'] };
function pathAdd299_() {
  var pr = PropertiesService.getScriptProperties(), DONE = 'MSB_PATH_ADD_299';
  if (pr.getProperty(DONE)) return 'paths #299: done before (' + pr.getProperty(DONE) + ')';   // once only: a later hand change of a path stays
  var A = PATH_ADD_299_, isAdd = function (x) { return A.add.indexOf(x) >= 0; }, idx = skillIdx_();
  if (A.add.some(function (x) { return !idx.sub[x]; })) return 'paths #299: inequality sub-skills not in the skill map — nothing done';
  var cs = (PRESETS_.courses || []).filter(function (c) { return A.courses.indexOf(c.label) >= 0 && A.add.every(function (x) { return c.subs.indexOf(x) >= 0; }); });
  var add = [], n = {}, units = 0;
  dataRows_(TAB.STUDENTS).forEach(function (st) {
    var code = normCode_(st.student_code); if (!code) return;
    var path = pathSubskills_(code), has = {}; path.forEach(function (x) { has[x] = 1; });
    var co = cs.filter(function (c) { var old = c.subs.filter(function (x) { return !isAdd(x); }); return old.filter(function (x) { return has[x]; }).length >= 0.9 * old.length; })[0];
    if (!co) return;
    var miss = A.add.filter(function (x) { return !has[x]; }); if (!miss.length) return;
    var off = {}; dataRows_(TAB.PATHS).forEach(function (r) { if (normCode_(r.student_code) === code && isAdd(clean_(r.target_id))) off[clean_(r.target_id)] = r; });
    miss.forEach(function (x) {
      if (off[x]) dataUpdate_(TAB.PATHS, off[x]._row, { active: 'Yes', note: 'linear inequalities (#299, Minh 29/12)' });
      else add.push({ student_code: code, target_type: 'subskill', target_id: txt_(x), active: 'Yes', added_at: nowIso_(), added_by: 'update #299', note: 'linear inequalities right after the linear-equation lines (Minh 29/12)' });
    });
    var u = plUnitsJson_(st), cu = co.units || { names: {}, subs: {} };
    if (Object.keys(u.subs).length) {
      var oldU = {}; Object.keys(cu.subs).forEach(function (k) { if (!isAdd(k)) oldU[k] = cu.subs[k]; });
      var same = Object.keys(oldU).length === Object.keys(u.subs).filter(function (k) { return !isAdd(k); }).length && Object.keys(oldU).every(function (k) { return u.subs[k] && String(u.subs[k][0]) === String(oldU[k][0]) && Number(u.subs[k][1]) === Number(oldU[k][1]); });
      var nu;
      if (same) nu = JSON.parse(JSON.stringify(cu));
      else if (u.subs[A.after]) { nu = { names: u.names, subs: {} }; Object.keys(u.subs).forEach(function (k) { nu.subs[k] = u.subs[k]; if (k === A.after) A.add.forEach(function (x, i) { if (!u.subs[x]) nu.subs[x] = [String(u.subs[k][0]), Math.round((Number(u.subs[k][1]) + (i + 1) / 10) * 10) / 10]; }); }); }
      if (nu) { dataUpdate_(TAB.STUDENTS, st._row, { path_units: JSON.stringify(nu) }); units++; }
    }
    n[co.label] = (n[co.label] || 0) + 1;
  });
  dataAppend_(TAB.PATHS, add);
  pr.setProperty(DONE, nowIso_());
  var who = Object.keys(n).map(function (k) { return k + ' ' + n[k]; }).join(', ');
  return 'paths #299: inequalities added for ' + (who || 'no student') + ' (' + add.length + ' row(s), ' + units + ' unit list(s))';
}
function pathsExpand_() {
  var idx = skillIdx_(), bySt = {}, n = 0, add = [];
  dataRows_(TAB.PATHS).forEach(function (r) {
    var id = clean_(r.target_id), type = clean_(r.target_type).toLowerCase();
    if (clean_(r.active || 'Yes') === 'No' || !(type === 'skill' || (!idx.sub[id] && idx.skill[id]))) return;
    (bySt[normCode_(r.student_code)] = bySt[normCode_(r.student_code)] || []).push(r);
  });
  Object.keys(bySt).forEach(function (c) {
    var subs = pathSubskills_(c), have = {};
    dataRows_(TAB.PATHS).forEach(function (r) { if (normCode_(r.student_code) === c && clean_(r.target_type).toLowerCase() !== 'skill' && idx.sub[clean_(r.target_id)]) have[clean_(r.target_id)] = r; });
    subs.forEach(function (u) {
      var h = have[u];
      if (!h) add.push({ student_code: c, target_type: 'subskill', target_id: txt_(u), active: 'Yes', added_at: nowIso_(), added_by: 'update #221', note: 'from a whole-skill row' });
      else if (clean_(h.active || 'Yes') === 'No') dataUpdate_(TAB.PATHS, h._row, { active: 'Yes', note: 'from a whole-skill row (#221)' });
    });
    bySt[c].forEach(function (r) { dataUpdate_(TAB.PATHS, r._row, { active: 'No', note: 'expanded to sub-skills (#221) ' + nowIso_().slice(0, 10) }); n++; });
  });
  dataAppend_(TAB.PATHS, add);
  return 'paths: ' + n + ' whole-skill row(s) of ' + Object.keys(bySt).length + ' student(s) → sub-skills (' + add.length + ' added)';
}
function teacherSetPath(code, student, subIds, on, filter, course) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), st = findStudent_(c);
    if (!st) throw new Error('SESSION: Student not found.');
    if (on === true || on === false) { var want0 = on ? 'Yes' : 'No'; if (clean_(st.path_on || 'Yes') !== want0) dataUpdate_(TAB.STUDENTS, st._row, { path_on: want0 }); }   // #79 Path On / Off
    if (filter !== undefined && filter !== null) {                                    // #92 '' = every question · 0580:Extended · 0580:Core
      var fk = poolFilter_(filter) ? poolFilter_(filter).key : '';                  // #98 may end with |notes · #102 |p:46,47
      if (String(filter).trim() && !fk) throw new Error('FORM: Unknown question filter.');
      if (clean_(st.path_filter) !== fk) dataUpdate_(TAB.STUDENTS, st._row, { path_filter: fk });
    }
    var idx = skillIdx_(), want = {}, rows = [];
    (subIds || []).forEach(function (u) { u = String(u); if (idx.sub[u]) want[u] = 1; });
    // #221 a path always stores single sub-skills (a whole skill is never stored, so a new map row never joins a path by itself)
    var offSub = {}; dataRows_(TAB.SKILLS).forEach(function (r) { if (clean_(r.subskill) && clean_(r.active || 'Yes') === 'No') offSub[clean_(r.subskill)] = 1; });
    Object.keys(idx.subOf).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); })
      .forEach(function (u) { if (want[u] && !offSub[u]) rows.push({ type: 'subskill', id: u }); });
    var key = function (t, i) { return t + '|' + i; }, wantKey = {}; rows.forEach(function (r) { wantKey[key(r.type, r.id)] = 1; });
    var have = {}, off = 0, on2 = 0, add = [];
    dataFilter_(TAB.PATHS, function (r) { return normCode_(r.student_code) === c; }).forEach(function (r) {
      var k = key(clean_(r.target_type).toLowerCase() === 'skill' ? 'skill' : 'subskill', clean_(r.target_id)), active = clean_(r.active || 'Yes') !== 'No';
      if (wantKey[k]) { if (!active) { dataUpdate_(TAB.PATHS, r._row, { active: 'Yes', note: 'ticked again ' + nowIso_().slice(0, 10) }); on2++; } have[k] = 1; }
      else if (active) { dataUpdate_(TAB.PATHS, r._row, { active: 'No', note: 'unticked ' + nowIso_().slice(0, 10) }); off++; }
    });
    rows.forEach(function (r) { if (!have[key(r.type, r.id)]) add.push({ student_code: c, target_type: r.type, target_id: txt_(r.id), active: 'Yes', added_at: nowIso_(), added_by: 'teacher', note: '' }); });
    dataAppend_(TAB.PATHS, add);
    var cu = courseUnits_(course);                                                // #225 Path → Course → Save: the course's units come with it (as Copy path)
    if (cu) dataUpdate_(TAB.STUDENTS, st._row, { path_units: JSON.stringify(cu) });
    var ang = courseAngles_(course);                                              // #226b a grade 9 course: Angles = Radians (still editable in Path)
    if (ang && clean_(st.angles) !== ang) dataUpdate_(TAB.STUDENTS, st._row, { angles: ang });
    var subs = pathSubskills_(c);
    var st2 = findStudent_(c), f2 = st2 && poolFilter_(st2.path_filter);
    return { ok: true, student: c, path: subs, on: on === true || on === false ? on : clean_(st.path_on) !== 'No', filter: f2 ? f2.base : '', angles: ang || clean_(st.angles), notes: !!(f2 && f2.notes), packs: f2 ? f2.packs : [], added: add.length, removed: off, back: on2 };
  } finally { lock.releaseLock(); }
}

/* ======================= Status grid (spec v0.2 §2.2) ======================= */
function cellOf_(c, u, onPath) {
  var p = progressOf_(c, u);
  return { on: onPath, status: p.status, level: p.level, steps: p.steps, need: p.need, solid: p.solid, position: p.position, reach: p.reach, help: p.help || '', n: p.n, right1: p.right1, wrong2: p.wrong2, hints: p.hints,
           override: p.override, last: p.last ? dateStr_(new Date(p.last)) : '' };
}
/** Browser call: students × the sub-skills of their paths (union, skill-map order). */
function teacherGrid0_(code, fresh) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code); hwPostIfPending_(null);
  // #71 C (Minh 02/12: Assign path removed): every sub-skill each student has WORKED ON (a finished question), topic → skill → sub-skill
  var idx = skillIdx_(), studs = studentList_().filter(function (s) { return s.active && s.hide !== 'all'; }), union = {}, worked = {};   // #191 hidden test accounts
  studs.forEach(function (s) { worked[s.code] = {}; });
  dataFilter_(TAB.ATTEMPTS, function (a) { return clean_(a.status) === 'done'; }).forEach(function (a) {
    var c = normCode_(a.student_code), u = clean_(a.subskill); if (!worked[c] || !u) return; worked[c][u] = 1; union[u] = 1; });
  var subs = Object.keys(union).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); })
    .map(function (u) { return { id: u, name: subskillName_(u), skill: skillName_(idx.subOf[u]), topic: topicNameOf_(u) }; });
  var cells = {};
  studs.forEach(function (s) { subs.forEach(function (u) { if (worked[s.code][u.id]) cells[s.code + '|' + u.id] = cellOf_(s.code, u.id, false); }); });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), students: studs.filter(function (s) { return Object.keys(worked[s.code]).length; }), subs: subs, cells: cells };
}
/** #71 a sub-skill's topic name ("Trigonometry", "Geometry · Angles & polygons") from the skill map. */
function topicNameOf_(u) {
  var rows = (typeof SKILLMAP_ !== 'undefined' && SKILLMAP_.rows) || [];
  for (var i = 0; i < rows.length; i++) if (rows[i].subskill === String(u)) return rows[i].topic_name || rows[i].topic || '';
  return '';
}
/** Browser call: one student's answers for one sub-skill (newest first) + the cell. */
/** A teacher tag as words (a skill-map tag id → its text; Settings types are words already). */
function tagName_(t) { var m = (typeof SKILLMAP_ !== 'undefined' && SKILLMAP_.mistakes) || {}; return t ? m[t] || t : ''; }
function teacherCell(code, student, sub, fresh) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var c = normCode_(student), u = String(sub), st = findStudent_(c);
  if (!st) throw new Error('SESSION: Student not found.');
  var tries = {};
  dataFilter_(TAB.TRIES, function (t) { return normCode_(t.student_code) === c; }).forEach(function (t) { (tries[clean_(t.attempt_id)] = tries[clean_(t.attempt_id)] || []).push(t); });
  var hwTag = {}; dataFilter_(TAB.RESPONSES, function (r) { return normCode_(r.student_code) === c; }).forEach(function (r) { hwTag[clean_(r.attempt_id)] = clean_(r.mistake_type); });
  var rows = dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.subskill) === u && clean_(a.status) === 'done'; })
    .sort(function (a, b) { return toMs_(b.finished_at) - toMs_(a.finished_at) || b._row - a._row; })
    .map(function (a) {
      var ts = (tries[clean_(a.attempt_id)] || []).sort(function (x, y) { return Number(x.try_no) - Number(y.try_no); });
      return { when: dateStr_(a.finished_at), qid: clean_(a.qid), difficulty: clean_(a.difficulty), level: clean_(a.level_at_start), result: clean_(a.result),
               answers: ts.map(function (t) { return { a: ansShow_(clean_(t.qid), clean_(t.answer), clean_(t.answer_shown)), ok: isYes_(t.correct), mt: clean_(t.mistake_type) }; }),
               n_tries: Number(a.n_tries) || ts.length, hint: isYes_(a.hint_used), time: Number(a.time_try1_sec) || 0, pace: clean_(a.pace), step: a.step_credit === '' ? '' : Number(a.step_credit),
               mt_teacher: tagName_(clean_(a.kind) === 'assignment' ? (hwTag[clean_(a.attempt_id)] || '') : clean_(a.mistake_type_teacher)),
               counted: clean_(a.counted), away: Number(a.away_sec) >= (Number(getSettings_().away_flag_sec) || 20) ? Number(a.away_sec) : 0 };
    });
  var p = progressOf_(c, u);
  return { ok: true, student: { code: c, name: String(st.name || c) }, sub: { id: u, name: subskillName_(u) }, cell: cellOf_(c, u, pathSubskills_(c).indexOf(u) >= 0),
           history: p.hist, attempts: rows };
}
/** Browser call: teacher override — set_to E / M / H (steps 0) or SOLID. Logged in Level_Overrides; Skill_Status rewritten. */
function teacherSetLevel(code, student, sub, setTo) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), u = String(sub), to = String(setTo || '').toUpperCase();
    if (!findStudent_(c) || !skillIdx_().sub[u] || !/^(E|M|H|SOLID)$/.test(to)) throw new Error('SESSION: Not a valid change.');
    dataAppend_(TAB.LEVEL_OVERRIDES, [{ student_code: c, subskill: txt_(u), set_to: to === 'SOLID' ? 'solid' : to, set_by: 'teacher', set_at: nowIso_(), note: '' }]);
    refreshStatus_(c, u);
    return teacherCell(code, c, u, true);
  } finally { lock.releaseLock(); }
}
