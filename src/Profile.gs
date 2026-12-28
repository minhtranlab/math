/**
 * MSB — Student profile (#45, BRAIN §5 #72; idea copied from SML's student profile, adapted: sub-skills + E/M/H/Solid, no SAT
 * score). The teacher clicks a student's name anywhere → everything about that student in ONE server call (read from the
 * snapshots, #42). Edit name / classes / active; change the code = renamed in EVERY tab in one locked operation.
 */
var PF_LOG_N_ = 200;
/** #226 the answers log rows (newest first), from offset, n rows. */
function profileLog_(done, tries, away, offset, n) {
  return done.slice().sort(function (a, b) { return toMs_(b.finished_at) - toMs_(a.finished_at) || b._row - a._row; }).slice(offset, offset + n).map(function (a) {
    var tl = (tries[clean_(a.attempt_id)] || []).sort(function (x, y) { return Number(x.try_no) - Number(y.try_no); });
    return { at: dateStr_(a.finished_at), day: fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd'), qid: clean_(a.qid), sub_id: clean_(a.subskill), subskill: subskillName_(clean_(a.subskill)), difficulty: clean_(a.difficulty),
             kind: clean_(a.kind), result: clean_(a.result), n_tries: Number(a.n_tries) || tl.length, time: Math.round(Number(a.time_try1_sec) || 0), hint: isYes_(a.hint_used),
             away: Number(a.away_sec) >= away ? Math.round(Number(a.away_sec)) : 0, tag: tagName_(clean_(a.mistake_type_teacher)), mtype: clean_(a.mistake_type_teacher), mnote: clean_(a.mistake_note), aid: clean_(a.attempt_id), auto: (tl.filter(function (t) { return !isYes_(t.correct); })[0] || {}).mistake_type ? tagName_(clean_((tl.filter(function (t) { return !isYes_(t.correct); })[0] || {}).mistake_type)) : '', answers: tl.map(function (t) { return { a: ansShow_(clean_(t.qid), clean_(t.answer), clean_(t.answer_shown)), ok: isYes_(t.correct) }; }) };
  });
}
/** #226 Browser call: more of a student's answers log (offset = how many the page has). */
function studentLogMore(code, student, offset) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student); if (!findStudent_(c)) throw new Error('SESSION: Student not found.');
  var away = Number(getSettings_().away_flag_sec) || 20, done = dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'done'; });
  var tries = {}; dataFilter_(TAB.TRIES, function (t) { return normCode_(t.student_code) === c; }).forEach(function (t) { var k = clean_(t.attempt_id); if (k) (tries[k] = tries[k] || []).push(t); });
  var off = Math.max(0, Math.round(Number(offset) || 0));
  return { ok: true, log: profileLog_(done, tries, away, off, PF_LOG_N_), more: done.length > off + PF_LOG_N_ };
}
function studentProfile0_(code, student, fresh) {
  var T0 = Date.now(), TT = {}, tick = function (k) { TT[k] = Date.now() - T0; };    // #79 server timing (teacher only)
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var c = normCode_(student), st = findStudent_(c); if (!st) throw new Error('SESSION: Student not found.');
  hwPostIfPending_([c]);                                         // a submitted assignment's answers join the log (like the other teacher pages)
  var S = getSettings_(), away = Number(S.away_flag_sec) || 20;
  var mine = dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c; });
  var done = mine.filter(function (a) { return clean_(a.status) === 'done'; });
  var tries = {}; dataFilter_(TAB.TRIES, function (t) { return normCode_(t.student_code) === c; }).forEach(function (t) { (tries[clean_(t.attempt_id) || ('s|' + clean_(t.set_id) + '|' + clean_(t.qid))] = tries[clean_(t.attempt_id) || ('s|' + clean_(t.set_id) + '|' + clean_(t.qid))] || []).push(t); });
  var sets = dataFilter_(TAB.SETS, function (s) { return normCode_(s.student_code) === c; });
  var resp = dataFilter_(TAB.RESPONSES, function (r) { return normCode_(r.student_code) === c; });
  var last = 0; mine.forEach(function (a) { last = Math.max(last, toMs_(a.finished_at) || toMs_(a.started_at)); }); sets.forEach(function (s) { last = Math.max(last, toMs_(s.last_saved_at) || toMs_(s.submitted_at)); });
  libPrefetch_(mine.map(function (a) { return clean_(a.qid); }).filter(function (q) { var r = questionRow_(q); return r && (clean_(r.type) === 'proof_fill' || isMixedSub_(clean_(r.subskill))); }));   // #79 only the questions the page needs whole (proof answers, Mixed), one cache read
  tick('reads'); var path = pathSubskills_(c), ts = tsOpenFor_(c);
  var classes = classRows_().filter(function (k) { return codesOf_(k.student_codes).indexOf(c) >= 0; }).map(function (k) { return String(k.name || k.class_id); });
  // Skills (#71 C, Minh 02/12: no more Assign path): every sub-skill the student has worked on, grouped topic → skill
  var subs = []; done.forEach(function (a) { var u = clean_(a.subskill); if (u && subs.indexOf(u) < 0) subs.push(u); });
  var mixW = {};                                                                // #51 wrong Mixed items count against their components too
  done.forEach(function (a) { var u = clean_(a.subskill); if (!isMixedSub_(u) || clean_(a.result) === 'right_1' || noCount_(a)) return;
    mixComps_(libQuestion_(clean_(a.qid)), u).forEach(function (cpt) { mixW[cpt] = (mixW[cpt] || 0) + 1; if (subs.indexOf(cpt) < 0) subs.push(cpt); }); });
  Object.keys(progressEvents_()).forEach(function (k) { var i = k.indexOf('|'); if (k.slice(0, i) === c && subs.indexOf(k.slice(i + 1)) < 0 && skillIdx_().sub[k.slice(i + 1)]) subs.push(k.slice(i + 1)); });   // #189 a start level (floor) counts too
  var qt = {}, qtype = function (q) { if (!(q in qt)) { var x = questionRow_(q) || {}; qt[q] = (clean_(x.type) || 'mcq') === 'mcq' ? 'mcq' : 'num'; } return qt[q]; };   // #79 the type from the Questions row (was one cache read per question: ~25 s)
  path.forEach(function (u) { if (subs.indexOf(u) < 0 && skillIdx_().sub[u]) subs.push(u); });   // #216 1D: the path's sub-skills not started yet show too ("Not started")
  var ord = skillIdx_().order; subs.sort(function (a, b) { return (ord[a] || 999) - (ord[b] || 999); });
  var gpr = groupPrior_(done);                                                  // #192 group time
  var skills = subs.map(function (u) {
    var p = progressOf_(c, u), as = done.filter(function (a) { return clean_(a.subskill) === u; }), t1 = as.filter(function (a) { return !noCount_(a); });   // #88 slow-right counts nowhere
    var slow = 0, rushed = 0;
    t1.forEach(function (a) { var t = workTime_(a, gpr), ty = clean_((questionRow_(clean_(a.qid)) || {}).type) || qtype(clean_(a.qid)), sa = Number(a.slow_above_sec) || slowAbove_(clean_(a.difficulty), ty, u);
      if (t && sa && t > sa) slow++; else if (t && !isYes_(a.try1_correct) && t < normTarget_(clean_(a.difficulty), ty, u) / 2) rushed++; });   // #192 rushed = wrong first try + < ½ norm
    var ev0 = ((progressEvents_()[c + '|' + u] || [])[0] || {}).t || 0, tw = Date.now() - 7 * 864e5, tm = Date.now() - 30 * 864e5;   // #191 vs last week / month
    var pw = ev0 && ev0 < tw ? progressOf_(c, u, tw) : null, pm = ev0 && ev0 < tm ? progressOf_(c, u, tm) : null;
    return { id: u, name: subskillName_(u), skill: skillName_(skillIdx_().subOf[u] || ''), skill_id: skillIdx_().subOf[u] || '', topic: topicNameOf_(u), on_path: path.indexOf(u) >= 0, mix_wrong: mixW[u] || 0, level: p.level, steps: p.steps, need: p.need, solid: p.solid,
             pos_w: pw ? pw.position : null, pos_m: pm ? pm.position : null, first_ms: ev0,
             position: p.position, reach: p.reach, help: p.help || '', started: !!(p.touched || p.n), n: t1.length, first_pc: t1.length ? Math.round(100 * t1.filter(function (a) { return clean_(a.result) === 'right_1'; }).length / t1.length) : null,
             hints: as.filter(function (a) { return isYes_(a.hint_used); }).length, wrong2: as.filter(function (a) { return clean_(a.result) === 'wrong_2'; }).length,
             slow: slow, rushed: rushed, last: p.last ? dateStr_(new Date(p.last)) : '' };
  });
  tick('skills');
  // What to go over: the result-page tips over the last 30 days + open Review + open Asks (incl. key problems)
  var since = Date.now() - 30 * 864e5, recent = done.filter(function (a) { return practiceKinds_(a) && toMs_(a.finished_at) >= since; })
    .sort(function (a, b) { return toMs_(a.started_at) - toMs_(b.started_at); });
  var repItems = recent.length ? practiceReportItems_(recent.slice(-120)) : null; tick('rep_items');
  var rep = repItems ? buildReport_(repItems) : null; tick('rep_build');
  var review = openReview_(c).map(function (r) { return { qid: clean_(r.qid), subskill: subskillName_(clean_(r.subskill)), added: dateStr_(r.added_at) }; });
  var asks = dataFilter_(TAB.ASKS, function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'open'; }).map(function (a) {
    return { ask_id: clean_(a.ask_id), qid: clean_(a.qid), note: clean_(a.note), when: askWhen_(a.at), key_problem: clean_(a.kind) === 'key_skip', where: clean_(a.kind) === 'assignment' ? 'Assignment' : clean_(a.kind) === 'key_skip' ? 'Key problem · Practice with teacher' : 'Practice' };
  });
  tick('go_over');
  // Activity: practice days, sessions, assignments (+ time)
  var dayMin = {}; done.forEach(function (a) { if (!practiceKinds_(a)) return; var d = fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd'); dayMin[d] = (dayMin[d] || 0) + (Number(a.time_total_sec) || 0); });
  var days = practiceDays_(c).map(function (d) { d.min = Math.round((dayMin[d.day] || 0) / 60); return d; });
  var sessions = dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c; }).sort(function (a, b) { return toMs_(b.created_at) - toMs_(a.created_at); }).slice(0, 30).map(function (r) {
    var sid = clean_(r.session_id), as = done.filter(function (a) { return clean_(a.session_id) === sid; });
    return { session_id: sid, date: dateStr_(r.created_at), status: clean_(r.status), n: as.length, right1: as.filter(function (a) { return clean_(a.result) === 'right_1'; }).length,
             skipped: mine.filter(function (a) { return clean_(a.session_id) === sid && clean_(a.result) === 'key_skip'; }).length,
             min: Math.round(as.reduce(function (s, a) { return s + (Number(a.time_total_sec) || 0); }, 0) / 60), subs: tsSubs_(r).map(subskillName_).join(', ') };
  });
  var asg = sets.sort(function (a, b) { return toMs_(b.created_at) - toMs_(a.created_at); }).map(function (s) {
    var rows = resp.filter(function (r) { return clean_(r.set_id) === clean_(s.set_id); });
    return { set_id: clean_(s.set_id), assignment_id: clean_(s.assignment_id), title: hwTitle_(s), status: clean_(s.status), date: dateStr_(s.submitted_at || s.created_at), n: rows.length || Number(s.n) || 0,
             first_try: s.first_try === '' ? rows.filter(function (r) { return isYes_(r.try1_correct); }).length : Number(s.first_try) || 0,
             best: s.best_score === '' ? rows.filter(function (r) { return isYes_(r.best_correct); }).length : Number(s.best_score) || 0,
             min: Math.round(rows.reduce(function (x, r) { return x + (Number(r.time_total_sec) || 0); }, 0) / 60), progress: clean_(s.progress) };
  });
  // #226 the assignments still open for this student (a Close button on the student page; the student no longer sees a closed one)
  var asgOpen = dataRows_(TAB.ASSIGNMENTS).filter(function (a) { return clean_(a.assignment_id) && clean_(a.status) === 'published' && targetMembers_(a).indexOf(c) >= 0; })
    .sort(function (a, b) { return toMs_(b.created_at) - toMs_(a.created_at); }).map(function (a) {
      var set = sets.filter(function (x) { return clean_(x.assignment_id) === clean_(a.assignment_id); })[0];
      return { assignment_id: clean_(a.assignment_id), title: clean_(a.title) || 'Assignment', from: fmtDay_(a.available_from), due: fmtDay_(a.due), placement: plIs_(a),
               cls: clean_(a.target_type) !== 'student', started: !!set, progress: set ? clean_(set.progress) || clean_(set.status) : 'not started' };
    });
  tick('activity');
  // Answers log (newest 200 finished questions) + mistakes
  var log = profileLog_(done, tries, away, 0, PF_LOG_N_), log_more = done.length > PF_LOG_N_;   // #226 the rest comes with "Load more"
  tick('log');
  var mt = {}, wk = Date.now() - 7 * 864e5, wk2 = wk - 7 * 864e5;
  var addM = function (k, ms, src) { if (!k || k === 'Not A Mistake') return; var o = mt[k] = mt[k] || { tag: k, text: tagName_(k), n: 0, last7: 0, prev7: 0, auto: 0, teacher: 0 }; o.n++; if (ms >= wk) o.last7++; else if (ms >= wk2) o.prev7++; o[src]++; };
  Object.keys(tries).forEach(function (k) { tries[k].forEach(function (t) { if (!isYes_(t.correct)) addM(clean_(t.mistake_type), toMs_(t.at), 'auto'); }); });
  done.forEach(function (a) { addM(clean_(a.mistake_type_teacher), toMs_(a.finished_at), 'teacher'); });
  resp.forEach(function (r) { addM(clean_(r.mistake_type), toMs_(r.tagged_at || r.submitted_at), 'teacher'); });
  // #230 E15 SML's 7 mistake types (the teacher's pick per wrong answer) — counted per type; the auto type stays a hint
  var T7 = String(getSettings_().mistake_types || '').split(/\s*;\s*/).filter(String), m7 = {}, untagged = 0;
  T7.forEach(function (t) { m7[t] = { type: t, n: 0, last7: 0, prev7: 0 }; });
  var add7 = function (t, ms) { var o = m7[t]; if (!o) return; o.n++; if (ms >= wk) o.last7++; else if (ms >= wk2) o.prev7++; };
  done.forEach(function (a) { var t = clean_(a.mistake_type_teacher), wrong = !/^right_(1|slow)$/.test(clean_(a.result)) && clean_(a.result) !== 'key_skip'; if (m7[t]) add7(t, toMs_(a.finished_at)); else if (wrong) untagged++; });
  resp.forEach(function (r) { var t = clean_(r.mistake_type); if (m7[t]) add7(t, toMs_(r.tagged_at || r.submitted_at)); });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'),
           student: { code: c, name: String(st.name || c), active: isYes_(st.active), angles: /^rad/i.test(clean_(st.angles)) ? 'radians' : '', classes: classes, classes_raw: clean_(st.classes), note: clean_(st.note), last: last ? dateStr_(new Date(last)) : '',
                      path_n: path.length, session: ts ? clean_(ts.session_id) : '' },
           all_classes: classRows_().map(function (k) { return { id: clean_(k.class_id), name: String(k.name || k.class_id) }; }),
           path: { on: clean_(st.path_on) !== 'No', subs: path, units: plUnitsJson_(st), name: pathName_(st, path), /* #230 B5 the current path's name + its units */ tree: (tick('mistakes'), skillTree_(true)), presets: PRESETS_.grades, courses: PRESETS_.courses || [], copy: copyFromList_(c), exam: examPresets_(), packs: packPresets_(),                       // #92 GCSE 0580 presets · #98 notes packs
           filter: poolFilter_(st.path_filter) ? poolFilter_(st.path_filter).base : '', notes: !!(poolFilter_(st.path_filter) || {}).notes, packs_on: (poolFilter_(st.path_filter) || {}).packs || [] }, _t: (tick('tree'), TT),   // #79 Path editor (grades, tree, On / Off)
           goals: goalLines_([c]),   // #219b Daily goal line(s) + strip
           skills: skills, tips: rep ? rep.tips : [], review: review, asks: asks, days: days, sessions: sessions, assignments: asg, asg_open: asgOpen, log: log, log_more: log_more, log_total: done.length,
           week: periodStats_(c, 7, done), month: periodStats_(c, 30, done), prog: profileProgress_(c, done),   // #216 the two cards (This week · Focus now)
            sets: recentSets_(c, done, dataFilter_(TAB.SETS, function (s) { return normCode_(s.student_code) === c; })), now_ms: Date.now(),   // #191
           mistakes: Object.keys(mt).map(function (k) { return mt[k]; }).sort(function (a, b) { return b.n - a.n; }),
           mtypes: T7, mistakes7: T7.map(function (t) { return m7[t]; }), untagged: untagged,
           totals: { done: done.length, right1: done.filter(function (a) { return clean_(a.result) === 'right_1'; }).length, min: Math.round(done.reduce(function (s, a) { return s + (Number(a.time_total_sec) || 0); }, 0) / 60) } };
}
/** Browser call: edit name / classes (class ids) / active. */
function studentEdit(code, student, f) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), st = findStudent_(c); if (!st) throw new Error('SESSION: Student not found.');
    f = f || {}; var up = {};
    if (f.name !== undefined) { var n = String(f.name).trim().slice(0, 60); if (!n) throw new Error('FORM: Type a name.'); up.name = txt_(n); }
    if (f.active !== undefined) up.active = f.active ? 'Yes' : 'No';
    if (Object.keys(up).length) dataUpdate_(TAB.STUDENTS, st._row, up);
    if (Array.isArray(f.classes)) classRows_().forEach(function (k) {
      var m = codesOf_(k.student_codes), want = f.classes.indexOf(clean_(k.class_id)) >= 0, has = m.indexOf(c) >= 0;
      if (want !== has) dataUpdate_(TAB.CLASSES, k._row, { student_codes: txt_((want ? m.concat([c]) : m.filter(function (x) { return x !== c; })).join(', ')) });
    });
    return studentProfile0_(code, c, true);
  } finally { lock.releaseLock(); }
}
/** Browser call: change a student's code — renamed in EVERY tab (student_code columns, a student assignment's target,
 *  class member lists) in one locked operation; all history kept. Refuses a code already used or the teacher code. */
function studentRenameCode(code, oldCode, newCode) {
  var lock = scriptLock_(30000);
  try {
    freshReads_(); requireTeacher_(code);
    var a = normCode_(oldCode), b = normCode_(newCode);
    if (!findStudent_(a)) throw new Error('SESSION: Student not found.');
    if (!/^[A-Z0-9][A-Z0-9-]{3,19}$/.test(b)) throw new Error('FORM: A code is 4–20 letters, digits or "-".');
    if (b === a) throw new Error('FORM: That is the same code.');
    if (findStudent_(b)) throw new Error('FORM: That code is already used by another student.');
    if (isTeacherCode_(b)) throw new Error('FORM: That code is the teacher code.');
    var n = dataRenameStudentCode_(a, b);
    var row = findStudent_(b); if (row) dataUpdate_(TAB.STUDENTS, row._row, { note: txt_((clean_(row.note) ? clean_(row.note) + '; ' : '') + 'code changed from ' + a + ' (' + fmtDate_(new Date(), 'dd/MM/yyyy') + ')') });   // #46: the old code tells a signed-in student
    tsTypDel_(a);
    var out = studentProfile0_(code, b, true); out.renamed = n; out.old_code = a;
    return out;
  } finally { lock.releaseLock(); }
}
/** Browser call (teacher): a practice day ({day}) or a Practice-with-teacher session ({session}) — the student's summary. */
function studentSummary0_(code, student, opts) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student); if (!findStudent_(c)) throw new Error('SESSION: Student not found.');
  if (opts && opts.set) {                                                        // #191 View result of a fixed homework: its result view
    var hs = setRow_(String(opts.set)); if (!hs || normCode_(hs.student_code) !== c) throw new Error('SESSION: This set was not found.');
    if (clean_(hs.kind) === 'adaptive') return practiceSummaryCore_(c, { hw: clean_(hs.set_id) }, true);
    var v = hwResultView_(hs, null, true); v.set_id = clean_(hs.set_id); return v;
  }
  return practiceSummaryCore_(c, opts || {}, true);
}

/* ======================= #191 teacher home cards · key numbers · recent sets · skills vs last week / month ======================= */
/** The sub-skills with a score event for this student (answers, start floors, overrides), skill-map order. */
function scoredSubs_(c) {
  var idx = skillIdx_(), out = [];
  Object.keys(progressEvents_()).forEach(function (k) { var i = k.indexOf('|'); if (k.slice(0, i) === c && idx.sub[k.slice(i + 1)]) out.push(k.slice(i + 1)); });
  return out.sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
}
/** Numbers of the last `days` days (rolling, now − days): questions, right first try (count + %), bars gained (the 0–9 score:
 *  the sum of the rises, a sub-skill started in the period from 0), Solid now / new, needs-help sub-skills now. */
function periodStats_(c, days, done) {
  var t0 = Date.now() - days * 864e5, ev = progressEvents_();
  var mine = (done || dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'done'; }))
    .filter(function (a) { return toMs_(a.finished_at) >= t0 && clean_(a.kind) !== 'sample' && clean_(a.result) !== 'key_skip'; });
  var r1 = mine.filter(function (a) { return clean_(a.result) === 'right_1'; }).length, bars = 0, solidNow = 0, solidNew = 0, help = 0;
  scoredSubs_(c).forEach(function (u) {
    var now = progressOf_(c, u), first = ((ev[c + '|' + u] || [])[0] || {}).t || 0, then = first && first < t0 ? progressOf_(c, u, t0) : null;
    var was = then ? then.position : 0; if (now.position > was) bars += now.position - was;
    if (now.solid) { solidNow++; if (!(then && then.solid)) solidNew++; }
    if (now.help) help++;
  });
  return { days: days, q: mine.length, right1: r1, pct: mine.length ? Math.round(100 * r1 / mine.length) : null, bars: Math.round(bars * 2) / 2, solid: solidNow, solid_new: solidNew, help: help };
}
/** #216 (Minh picked mockup 2B, like SML): the student page's two cards.
 *  weeks  = 4 buckets of 7 days ending now (3 wk ago … this week): questions + right-first-try % (a % only with 5+ answers).
 *  focus  = the weakest sub-skills on the path: 5+ answers in the last 30 days, under 80 % right first try, lowest first (3).
 *  ups    = sub-skills whose level went up in the last 7 days (Easy → Medium → Hard → Solid), from the progress rule. */
var PF_WEEK_MIN_ = 5;
function profileProgress_(c, done) {
  var now = Date.now(), DAY = 864e5, cnt = function (a) { return clean_(a.kind) !== 'sample' && clean_(a.result) !== 'key_skip'; };
  var weeks = [3, 2, 1, 0].map(function (k) {
    var t1 = now - k * 7 * DAY, t0 = t1 - 7 * DAY, x = done.filter(function (a) { var t = toMs_(a.finished_at); return t > t0 && t <= t1 && cnt(a); });
    var r1 = x.filter(function (a) { return clean_(a.result) === 'right_1'; }).length;
    return { q: x.length, right1: r1, pct: x.length >= PF_WEEK_MIN_ ? Math.round(100 * r1 / x.length) : null };
  });
  var on = {}; pathActive_(c).forEach(function (u) { on[u] = 1; });
  var by = {}; done.forEach(function (a) { if (!cnt(a) || now - toMs_(a.finished_at) > 30 * DAY) return; var u = clean_(a.subskill); if (!u || (Object.keys(on).length && !on[u])) return;
    var o = by[u] = by[u] || { id: u, n: 0, r1: 0 }; o.n++; if (clean_(a.result) === 'right_1') o.r1++; });
  var focus = Object.keys(by).map(function (u) { var o = by[u]; o.pct = Math.round(100 * o.r1 / o.n); o.name = subskillName_(u); return o; })
    .filter(function (o) { return o.n >= 5 && o.pct < 80; }).sort(function (a, b) { return a.pct - b.pct || b.n - a.n; }).slice(0, 3);
  var rank = function (p) { return p.solid ? 3 : ({ E: 0, M: 1, H: 2 })[p.level] || 0; }, NM = ['Easy', 'Medium', 'Hard', 'Solid'], ev = progressEvents_(), wk = now - 7 * DAY, ups = [];
  scoredSubs_(c).forEach(function (u) {
    var first = ((ev[c + '|' + u] || [])[0] || {}).t || 0; if (!first || first >= wk) return;   // started this week: not a level-up
    var p = progressOf_(c, u), q = progressOf_(c, u, wk);
    if (rank(p) > rank(q)) ups.push({ id: u, name: subskillName_(u), from: NM[rank(q)], to: NM[rank(p)] });
  });
  return { weeks: weeks, focus: focus, ups: ups };
}
/** Browser call (teacher home, #191): one card per student (hidden test accounts left out). */
function teacherCards_() {
  var asks = {}; dataRows_(TAB.ASKS).forEach(function (a) { if (clean_(a.status) === 'open' && clean_(a.kind) !== 'key_skip') asks[normCode_(a.student_code)] = (asks[normCode_(a.student_code)] || 0) + 1; });
  var att = dataRows_(TAB.ATTEMPTS), sets = dataRows_(TAB.SETS);
  return studentList_().filter(function (s) { return !s.hide; }).map(function (s) {
    var c = s.code, done = att.filter(function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'done'; }), last = 0;
    att.forEach(function (a) { if (normCode_(a.student_code) === c) last = Math.max(last, toMs_(a.finished_at) || toMs_(a.started_at)); });
    sets.forEach(function (x) { if (normCode_(x.student_code) === c) last = Math.max(last, toMs_(x.last_saved_at) || toMs_(x.submitted_at)); });
    var w = periodStats_(c, 7, done);
    return { code: c, name: s.name, active: s.active, last: last ? dateStr_(new Date(last)) : '', last_ms: last, week: w, asks: asks[c] || 0, open_ts: !!tsOpenFor_(c) };
  });
}
/** #191 every set of a student, newest first: homework (fixed / adaptive), Practice with teacher, practice sets, own practice by day. */
function recentSets_(c, done, sets) {
  var out = [];
  sets.forEach(function (s) {
    var ad = clean_(s.kind) === 'adaptive' || clean_(s.kind) === 'placement', rows = ad ? done.filter(function (a) { return clean_(a.scope) === 'hw:' + clean_(s.set_id) && hwKind_(a); }) : [];   // #214 placement
    var resp = ad ? [] : responsesOf_(clean_(s.set_id)), sub = isSubmitted_(s);
    var n = ad ? rows.length : resp.length || 0, r1 = ad ? rows.filter(function (a) { return clean_(a.result) === 'right_1'; }).length : Number(s.first_try) || resp.filter(function (r) { return Number(r.try1_correct) === 1; }).length;
    var sec = ad ? rows.reduce(function (t, a) { return t + timeOf_(a); }, 0) : resp.reduce(function (t, r) { return t + (Number(r.time_total_sec) || 0); }, 0);
    if ((!n && !sub && !clean_(s.progress)) || clean_(s.status) === 'expired') return;   // #219b a Daily goal set closed with nothing answered
    out.push({ kind: clean_(s.kind) === 'placement' ? 'placement' : 'homework', id: clean_(s.set_id), ms: toMs_(s.submitted_at) || toMs_(s.last_saved_at) || toMs_(s.created_at), title: hwTitle_(s), n: n || Number(s.n) || 0, right1: r1, min: Math.round(sec / 60),
               status: sub ? 'done' : 'in progress', view: ad ? { hw: clean_(s.set_id) } : sub ? { set: clean_(s.set_id) } : null, adaptive: ad });   // #214 kind "placement" = "Placement" in Recent sets
  });
  dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c; }).forEach(function (r) {
    var sid = clean_(r.session_id), as = done.filter(function (a) { return clean_(a.session_id) === sid && clean_(a.result) !== 'key_skip'; });
    if (!as.length && clean_(r.status) === 'closed') return;
    out.push({ kind: 'teacher', id: sid, ms: as.reduce(function (m, a) { return Math.max(m, toMs_(a.finished_at)); }, toMs_(r.created_at)), title: tsSubs_(r).map(subskillName_).slice(0, 3).join(', ') + (tsSubs_(r).length > 3 ? ' …' : ''),
               n: as.length, right1: as.filter(function (a) { return clean_(a.result) === 'right_1'; }).length, min: Math.round(as.reduce(function (t, a) { return t + timeOf_(a); }, 0) / 60),
               status: clean_(r.status) === 'closed' ? 'done' : 'now', view: { session: sid } });
  });
  dataFilter_(TAB.PRACTICE_SETS, function (r) { return normCode_(r.student_code) === c; }).forEach(function (r) {
    var id = clean_(r.pset_id), as = done.filter(function (a) { return clean_(a.scope) === 'ps:' + id; }); if (!as.length) return;
    out.push({ kind: 'set', id: id, ms: as.reduce(function (m, a) { return Math.max(m, toMs_(a.finished_at)); }, 0), title: psSubs_(r).map(subskillName_).join(', '), n: as.length,
               right1: as.filter(function (a) { return clean_(a.result) === 'right_1'; }).length, min: Math.round(as.reduce(function (t, a) { return t + timeOf_(a); }, 0) / 60),
               status: clean_(r.status) === 'open' ? 'in progress' : 'done', view: { pset: id } });
  });
  var byDay = {};
  done.forEach(function (a) {
    var k = clean_(a.kind); if (!(k === 'practice' || k === 'review' || k === '') || clean_(a.session_id) || /^ps:/.test(clean_(a.scope))) return;
    var d = fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd'), o = byDay[d] = byDay[d] || { kind: 'own', id: d, ms: 0, n: 0, right1: 0, sec: 0, subs: {} };
    o.ms = Math.max(o.ms, toMs_(a.finished_at)); o.n++; if (clean_(a.result) === 'right_1') o.right1++; o.sec += timeOf_(a); o.subs[clean_(a.subskill)] = 1;
  });
  Object.keys(byDay).forEach(function (d) { var o = byDay[d], u = Object.keys(o.subs).filter(String);
    out.push({ kind: 'own', id: d, ms: o.ms, title: u.slice(0, 3).map(subskillName_).join(', ') + (u.length > 3 ? ' …' : ''), n: o.n, right1: o.right1, min: Math.round(o.sec / 60), status: 'done', view: { day: d, own: true } }); });
  return out.sort(function (a, b) { return b.ms - a.ms; }).map(function (x) { x.date = x.ms ? dateStr_(new Date(x.ms)) : ''; return x; });
}

/** #214.1 the students whose path can be copied onto this one (active, not hidden, with a path): [{code, name, n, units}]. */
function copyFromList_(c) {
  return studentList_().filter(function (s) { return s.active && s.hide !== 'all' && s.code !== normCode_(c); }).map(function (s) {
    var st = findStudent_(s.code), u = plUnitsJson_(st);
    return { code: s.code, name: s.name, n: pathSubskills_(s.code).length, units: Object.keys(u.names).length };
  }).filter(function (x) { return x.n > 0; });
}

/** #230 B5 the name of a student's path: the course it was set from (its units are the course's, or its sub-skills are exactly
 *  the course's) · "" = a path of its own (Custom). */
function pathName_(st, path) {
  var co = pathCourse_(st, path || []); if (!co) return '';                      // #233 one rule with the course's left-out items
  var set = {}; path.forEach(function (x) { set[x] = 1; });
  return co.subs.length === path.length && co.subs.every(function (x) { return set[x]; }) ? co.label : co.label + ' (customized)';
}
