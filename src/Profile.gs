/**
 * MSB — Student profile (#45, BRAIN §5 #72; idea copied from SML's student profile, adapted: sub-skills + E/M/H/Solid, no SAT
 * score). The teacher clicks a student's name anywhere → everything about that student in ONE server call (read from the
 * snapshots, #42). Edit name / classes / active; change the code = renamed in EVERY tab in one locked operation.
 */
function studentProfile(code, student, fresh) {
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
  var ord = skillIdx_().order; subs.sort(function (a, b) { return (ord[a] || 999) - (ord[b] || 999); });
  var gpr = groupPrior_(done);                                                  // #192 group time
  var skills = subs.map(function (u) {
    var p = progressOf_(c, u), as = done.filter(function (a) { return clean_(a.subskill) === u; }), t1 = as.filter(function (a) { return !noCount_(a); });   // #88 slow-right counts nowhere
    var slow = 0, rushed = 0;
    t1.forEach(function (a) { var t = workTime_(a, gpr), ty = clean_((questionRow_(clean_(a.qid)) || {}).type) || qtype(clean_(a.qid)), sa = Number(a.slow_above_sec) || slowAbove_(clean_(a.difficulty), ty, u);
      if (t && sa && t > sa) slow++; else if (t && !isYes_(a.try1_correct) && t < normTarget_(clean_(a.difficulty), ty, u) / 2) rushed++; });   // #192 rushed = wrong first try + < ½ norm
    return { id: u, name: subskillName_(u), skill: skillName_(skillIdx_().subOf[u] || ''), topic: topicNameOf_(u), on_path: path.indexOf(u) >= 0, mix_wrong: mixW[u] || 0, level: p.level, steps: p.steps, need: p.need, solid: p.solid,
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
  tick('activity');
  // Answers log (newest 200 finished questions) + mistakes
  var log = done.slice().sort(function (a, b) { return toMs_(b.finished_at) - toMs_(a.finished_at) || b._row - a._row; }).slice(0, 200).map(function (a) {
    var tl = (tries[clean_(a.attempt_id)] || []).sort(function (x, y) { return Number(x.try_no) - Number(y.try_no); });
    return { at: dateStr_(a.finished_at), day: fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd'), qid: clean_(a.qid), sub_id: clean_(a.subskill), subskill: subskillName_(clean_(a.subskill)), difficulty: clean_(a.difficulty),
             kind: clean_(a.kind), result: clean_(a.result), n_tries: Number(a.n_tries) || tl.length, time: Math.round(Number(a.time_try1_sec) || 0), hint: isYes_(a.hint_used),
             away: Number(a.away_sec) >= away ? Math.round(Number(a.away_sec)) : 0, tag: tagName_(clean_(a.mistake_type_teacher)), answers: tl.map(function (t) { return { a: ansShow_(clean_(t.qid), clean_(t.answer)), ok: isYes_(t.correct) }; }) };
  });
  tick('log');
  var mt = {}, wk = Date.now() - 7 * 864e5, wk2 = wk - 7 * 864e5;
  var addM = function (k, ms, src) { if (!k || k === 'Not A Mistake') return; var o = mt[k] = mt[k] || { tag: k, text: tagName_(k), n: 0, last7: 0, prev7: 0, auto: 0, teacher: 0 }; o.n++; if (ms >= wk) o.last7++; else if (ms >= wk2) o.prev7++; o[src]++; };
  Object.keys(tries).forEach(function (k) { tries[k].forEach(function (t) { if (!isYes_(t.correct)) addM(clean_(t.mistake_type), toMs_(t.at), 'auto'); }); });
  done.forEach(function (a) { addM(clean_(a.mistake_type_teacher), toMs_(a.finished_at), 'teacher'); });
  resp.forEach(function (r) { addM(clean_(r.mistake_type), toMs_(r.tagged_at || r.submitted_at), 'teacher'); });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'),
           student: { code: c, name: String(st.name || c), active: isYes_(st.active), angles: /^rad/i.test(clean_(st.angles)) ? 'radians' : '', classes: classes, classes_raw: clean_(st.classes), note: clean_(st.note), last: last ? dateStr_(new Date(last)) : '',
                      path_n: path.length, session: ts ? clean_(ts.session_id) : '' },
           all_classes: classRows_().map(function (k) { return { id: clean_(k.class_id), name: String(k.name || k.class_id) }; }),
           path: { on: clean_(st.path_on) !== 'No', subs: path, tree: (tick('mistakes'), skillTree_(true)), presets: PRESETS_.grades, exam: examPresets_(), packs: packPresets_(),                       // #92 GCSE 0580 presets · #98 notes packs
           filter: poolFilter_(st.path_filter) ? poolFilter_(st.path_filter).base : '', notes: !!(poolFilter_(st.path_filter) || {}).notes, packs_on: (poolFilter_(st.path_filter) || {}).packs || [] }, _t: (tick('tree'), TT),   // #79 Path editor (grades, tree, On / Off)
           skills: skills, tips: rep ? rep.tips : [], review: review, asks: asks, days: days, sessions: sessions, assignments: asg, log: log,
           mistakes: Object.keys(mt).map(function (k) { return mt[k]; }).sort(function (a, b) { return b.n - a.n; }),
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
    return studentProfile(code, c, true);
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
    var out = studentProfile(code, b, true); out.renamed = n; out.old_code = a;
    return out;
  } finally { lock.releaseLock(); }
}
/** Browser call (teacher): a practice day ({day}) or a Practice-with-teacher session ({session}) — the student's summary. */
function studentSummary(code, student, opts) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student); if (!findStudent_(c)) throw new Error('SESSION: Student not found.');
  return practiceSummaryCore_(c, opts || {}, true);
}
