/**
 * Math Gym (MSB) — the result report (#20, copied from Test Zone v1.17.1 c48830c "result report", adapted to
 * topic → skill → sub-skill, E/M/H). ONE report for every result (lesson 10): an assignment result and a practice summary
 * use the same object and the same view (Client.html reportHtml).
 *   - Results by sub-skill: skill rows (green bar on a grey track + x/y right on the first try), sub-skill rows with the
 *     missed question numbers.
 *   - What to practice first: 3–4 tips (Needs work / Quick win / Slow down / Speed up / Check your method / Well done);
 *     a tip that names a sub-skill carries it (+ its Learn on Khan links) for the hidden "Practice: … in Math Gym" line.
 *   - Types of mistakes: rushed and wrong, slow and wrong, slow but right, left blank, "Could be a lucky guess" (MCQ right
 *     on the first try in < lucky_guess_sec), + the skill-map mistake tags + the teacher's notes (#19).
 *   - Cells: per question ✓ / ✗, time to the first answer, S (slow: > slow_above_sec) / R (rushed: < half the target time)
 *     and the try badge (#20, BRAIN §5 #42): right on the 2nd / 3rd try = orange circle "2" / "3".
 * No score estimate (SAT only).
 */
// normTarget_(difficulty, type, sub) lives in Progress.gs (#189: also proof_fill and Mixed rows)
/** items: [{no, qid, subskill, type ('mcq'|'num'), difficulty, first (true/false), right (true/false), try_n (try of the right
 *  answer; 0 = never right), blank, open (fix not finished), time (s to the first answer), slow_above, auto (skill-map tag),
 *  teacher (raw teacher tag)}] */
function buildReport_(items) {
  var lucky = Math.max(0, Number(getSettings_().lucky_guess_sec) || 5), tags = (typeof SKILLMAP_ !== 'undefined' && SKILLMAP_.mistakes) || {};
  var sk = {}, skOrder = [], types = { rushed_wrong: [], slow_wrong: [], slow_right: [], blank: [], lucky: [] }, auto = {}, tnotes = {}, cells = [], mixWrong = [];
  items.forEach(function (it) {
    var u = it.subskill, skill = skillIdx_().subOf[u] || u.split('.').slice(0, -1).join('.'), T = normTarget_(it.difficulty, it.qtype || it.type, u);
    var slowAt = Number(it.slow_above) > 0 ? Number(it.slow_above) : slowAbove_(it.difficulty, it.qtype || it.type, u), t = Number(it.time) || 0;
    var pace = it.blank ? '' : t > slowAt ? 'S' : !it.first && t < T / 2 ? 'R' : '';   // #192 (Minh 09/12) R = WRONG on the first try and < ½ the norm; a right answer is never R
    var isLucky = !!it.first && it.type === 'mcq' && t < lucky;                // 0 s = under a second
    if (!sk[skill]) { sk[skill] = { skill: skill, name: skillName_(skill), n: 0, right: 0, subs: {}, order: [] }; skOrder.push(skill); }
    var S = sk[skill], o = S.subs[u];
    if (!o) { o = S.subs[u] = { subskill: u, name: subskillName_(u), n: 0, right: 0, missed: [], rushed_wrong: 0, slow_right: 0, khan: khanStudent_(u) }; S.order.push(u); }
    S.n++; o.n++; if (it.first) { S.right++; o.right++; } else o.missed.push(it.no);
    var Q = 'Q' + it.no;
    if (it.blank) types.blank.push(Q);
    else if (!it.first && pace === 'R') { types.rushed_wrong.push(Q); o.rushed_wrong++; }
    else if (!it.first && pace === 'S') types.slow_wrong.push(Q);
    else if (it.first && pace === 'S') { types.slow_right.push(Q); o.slow_right++; }
    if (isLucky) types.lucky.push(Q);
    if (it.auto) { var a = auto[it.auto] = auto[it.auto] || []; a.push(Q); }
    if (!it.first && it.comps && it.comps.length) mixWrong.push({ Q: Q, comps: it.comps });   // #51: also against its components
    var tt = clean_(it.teacher); if (tt && tt !== 'Not A Mistake') { var b = tnotes[tt] = tnotes[tt] || []; b.push(Q); }
    cells.push({ no: it.no, qid: it.qid, subskill: subskillName_(u), status: it.first ? 'right' : it.right ? 'later' : it.blank ? 'blank' : it.open ? 'open' : 'wrong',
                 try_n: !it.first && it.right ? Number(it.try_n) || 2 : 0, pace: pace, time: t, lucky: isLucky, tag: teacherTagText_(it.teacher), aid: it.aid || '', ask: !!it.ask, ck: !!it.ck,
                 hint: !!it.hint, fast: !!it.fast, helper: it.helper || null });   // #219 ⚠ (the teacher's views only)   // #191 View result: hint / fast marks (teacher)   // #88 "A" = an open Ask · ck = Checked ✓ (teacher)
  });
  mixWrong.forEach(function (m) {                                               // #51 a wrong Mixed item counts against each component ("in a mixed problem")
    m.comps.forEach(function (u) {
      var skill = skillIdx_().subOf[u] || u.split('.').slice(0, -1).join('.');
      if (!sk[skill]) { sk[skill] = { skill: skill, name: skillName_(skill), n: 0, right: 0, subs: {}, order: [] }; skOrder.push(skill); }
      var S = sk[skill], o = S.subs[u];
      if (!o) { o = S.subs[u] = { subskill: u, name: subskillName_(u), n: 0, right: 0, missed: [], rushed_wrong: 0, slow_right: 0, khan: khanStudent_(u) }; S.order.push(u); }
      o.mix = o.mix || []; if (o.mix.indexOf(m.Q) < 0) o.mix.push(m.Q);
    });
  });
  var skills = skOrder.map(function (k) { var S = sk[k]; return { skill: S.skill, name: S.name, n: S.n, right: S.right, subs: S.order.map(function (u) { return S.subs[u]; }) }; });
  var subs = []; skills.forEach(function (S) { subs = subs.concat(S.subs); });
  var pick = function (o, kind, label, text) { return { kind: kind, label: label, text: text, subskill: o ? o.subskill : '', name: o ? o.name : '', khan: o ? o.khan || [] : [] }; };
  var tips = [], used = {};
  var weak = subs.filter(function (o) { return o.n && o.missed.length && o.right / o.n < 0.6; }).sort(function (a, b) { return a.right / a.n - b.right / b.n || b.n - a.n; })[0];
  if (weak) { used[weak.subskill] = 1; tips.push(pick(weak, 'work', 'Needs work', weak.right + ' of ' + weak.n + ' right on the first try.')); }
  var quick = subs.filter(function (o) { return !used[o.subskill] && o.missed.length === 1 && o.n >= 2; }).sort(function (a, b) { return b.right / b.n - a.right / a.n; })[0];
  if (quick) { used[quick.subskill] = 1; tips.push(pick(quick, 'quick', 'Quick win', 'only Q' + quick.missed[0] + ' missed — one more look and it is yours.')); }
  if (types.rushed_wrong.length) {
    var r = subs.slice().sort(function (a, b) { return b.rushed_wrong - a.rushed_wrong; })[0];
    tips.push(pick(r.rushed_wrong ? r : null, 'slow', 'Slow down', types.rushed_wrong.length + ' quick answer' + (types.rushed_wrong.length > 1 ? 's were' : ' was') + ' wrong (' + types.rushed_wrong.join(', ') + ') — read again and check before you answer.'));
  }
  if (types.slow_right.length >= 2 && tips.length < 4) {
    var sr = subs.slice().sort(function (a, b) { return b.slow_right - a.slow_right; })[0];
    tips.push(pick(sr, 'speed', 'Speed up', 'right but slow (' + types.slow_right.join(', ') + ') — practice for speed.'));
  }
  if (types.lucky.length && tips.length < 4) tips.push(pick(null, 'lucky', 'Check your method', types.lucky.join(', ') + ' right in under ' + lucky + ' s — could be a lucky guess; make sure you can explain it.'));
  if (!tips.length) tips.push(pick(null, 'good', 'Well done', 'everything right on the first try — keep going on your path.'));
  var TYPE_TEXT = { rushed_wrong: 'Rushed and wrong', slow_wrong: 'Slow and wrong', slow_right: 'Slow but right', blank: 'Left blank', lucky: 'Could be a lucky guess' };
  return {
    skills: skills, tips: tips.slice(0, 4), cells: cells, lucky_sec: lucky, app: String(getSettings_().app_name || APP_NAME),
    types: Object.keys(TYPE_TEXT).filter(function (k) { return types[k].length; }).map(function (k) { return { kind: k, text: TYPE_TEXT[k], n: types[k].length, nos: types[k] }; }),
    mistakes: Object.keys(auto).sort(function (a, b) { return auto[b].length - auto[a].length; }).map(function (m) { return { tag: m, text: tags[m] || m, n: auto[m].length, nos: auto[m] }; }),
    teacher_notes: Object.keys(tnotes).sort(function (a, b) { return tnotes[b].length - tnotes[a].length; }).map(function (m) { return { tag: m, text: tags[m] || m, n: tnotes[m].length, nos: tnotes[m] }; })
  };
}
/** #88 (SML v0.24.1 #129) open Asks by answer: 's|set|qid' (an assignment) or 'a|attempt' (practice). */
/** #219 a question's helper-tool signals → {n, kinds: 'shot,panel', sec} or null (an Attempts or a Responses row). */
function helperOf_(r) { var n = Number(r && r.helper_n) || 0; return n ? { n: n, kinds: helperKinds_(r.helper_kinds), sec: Number(r.helper_sec) || 0 } : null; }
/** #219 only the teacher sees ⚠: a student's own result never carries it. */
function helperStrip_(rep) { ((rep && rep.cells) || []).forEach(function (c) { delete c.helper; }); return rep; }
function openAskIdx_() {
  var m = {}; dataRows_(TAB.ASKS).forEach(function (a) { if (clean_(a.status) === 'open') m[clean_(a.set_id) ? 's|' + clean_(a.set_id) + '|' + clean_(a.qid) : 'a|' + clean_(a.attempt_id)] = 1; });
  return m;
}
/** Assignment → report items (Responses rows). */
function hwReportItems_(rows) {
  var asks = openAskIdx_(), gp = groupPrior_(rows, null, true);              // #192 parts 2+: the group's time so far
  return rows.map(function (r) {
    var ans = clean_(r.try1_answer), first = Number(r.try1_correct) === 1, right = Number(r.best_correct) === 1;
    return { ask: !!asks['s|' + clean_(r.set_id) + '|' + clean_(r.qid)], ck: !!clean_(r.checked_at), no: Number(r.order), qid: clean_(r.qid), subskill: clean_(r.subskill), type: clean_(r.type) === 'mcq' ? 'mcq' : 'num', difficulty: clean_(r.difficulty),
             first: first, right: right, try_n: right && !first ? Number(r.n_tries) || 2 : 0, blank: ans === '', open: !right && !isYes_(r.locked) && ans !== '',
             time: timeOf_(r) + (gp[clean_(r.qid)] || 0), qtype: clean_((questionRow_(clean_(r.qid)) || {}).type), slow_above: Number(r.slow_above_sec) || 0, auto: clean_(r.mistake_auto), teacher: clean_(r.mistake_type),   // #88 time on screen (rule 2) · #192 group time
             comps: isMixedSub_(clean_(r.subskill)) ? mixComps_(libQuestion_(clean_(r.qid)), clean_(r.subskill)) : [], helper: helperOf_(r) };   // #51 · #219
  });
}
/** Practice → report items (finished Attempts of practice / review / Practice with teacher, oldest first). */
function practiceReportItems_(attempts, plainSlow) {
  var asks = openAskIdx_(), codes = {}; attempts.forEach(function (a) { codes[normCode_(a.student_code)] = 1; });
  var all = dataRows_(TAB.ATTEMPTS).filter(function (a) { return codes[normCode_(a.student_code)] && clean_(a.status) === 'done'; }), gp = groupPrior_(all);   // #192 group time
  return attempts.map(function (a, i) {
    var res = clean_(a.result); if (plainSlow && res === 'right_slow') res = 'right_1';   // #90 (SML v0.25.1) the student sees a slow-right as a plain Right
    var mixed = isMixedSub_(clean_(a.subskill)), q = mixed ? (libQuestion_(clean_(a.qid)) || {}) : {}, qr = questionRow_(clean_(a.qid)) || {};   // #79: the type from the Questions row; the whole question only for Mixed (a cache miss loaded whole batch files: ~16 s)
    return { ask: !!asks['a|' + clean_(a.attempt_id)], ck: !!clean_(a.checked_at), no: i + 1, qid: clean_(a.qid), subskill: clean_(a.subskill), type: (clean_(qr.type) || q.type || 'mcq') === 'mcq' ? 'mcq' : 'num', difficulty: clean_(a.difficulty),
             first: res === 'right_1', right: res === 'right_1' || res === 'right_2' || res === 'right_later', try_n: res === 'right_2' || res === 'right_later' ? Number(a.n_tries) || 2 : 0, blank: false, open: false,   // #42 right_later (a session: no credit) = ✓ + try badge
             time: workTime_(a, gp), qtype: clean_(qr.type), slow_above: Number(a.slow_above_sec) || 0,     // #88 time on screen − away (rule 2) · #192 working time (away in a session + group)
             auto: (function () { var t = dataFind_(TAB.TRIES, function (x) { return clean_(x.attempt_id) === clean_(a.attempt_id) && !isYes_(x.correct) && clean_(x.mistake_type); }); return t ? clean_(t.mistake_type) : ''; })(),
             teacher: clean_(a.mistake_type_teacher), aid: clean_(a.attempt_id), comps: mixComps_(q, clean_(a.subskill)), hint: isYes_(a.hint_used), fast: clean_(a.pace) === 'fast', helper: helperOf_(a) };   // #219 ⚠   // #47 aid: tap the cell → review · #51 comps
  });
}
function practiceKinds_(a) { var k = clean_(a.kind); return k === 'practice' || k === 'review' || k === 'teacher' || k === ''; }
/** Practice days of a student (newest first, last 30 days): for My history. */
function practiceDays_(code) {
  var c = normCode_(code), by = {}, since = Date.now() - 30 * 864e5;
  dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'done' && practiceKinds_(a) && toMs_(a.finished_at) >= since; })
    .forEach(function (a) { var d = fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd'), o = by[d] = by[d] || { day: d, n: 0, right1: 0 }; o.n++; if (clean_(a.result) === 'right_1') o.right1++; });
  return Object.keys(by).sort().reverse().map(function (d) { var o = by[d]; o.date = fmtDate_(new Date(toMs_(d + ' 12:00:00')), 'EEE dd/MM'); return o; });
}
/** Browser call: the practice summary — a day ('yyyy-MM-dd', default today) or one Practice-with-teacher session. Same view as an assignment result. */
function practiceSummary(code, opts) {
  cachedReads_();
  var st = requireStudent_(code), c = normCode_(st.student_code), o = opts || {};
  if (o.hw) { var ps = setRow_(String(o.hw)); if (ps && clean_(ps.kind) === 'placement' && normCode_(ps.student_code) === c) return plDoneView_(ps); }   // #214b the student sees only "Placement done"
  return practiceSummaryCore_(c, o, false);
}
/** The summary itself (student page, and #42 the teacher's Present after Close). A session lists the teacher's
 *  "Skip — key problem" questions on their own line (codes for the teacher, a count for the student); they count nowhere. */
function practiceSummaryCore_(c, opts, teacher) {
  var pset = String(opts.pset || ''), psr = pset ? dataFind_(TAB.PRACTICE_SETS, function (r) { return clean_(r.pset_id) === pset && normCode_(r.student_code) === c; }) : null;   // #46 one practice set
  var sess = String(opts.session || ''), day = /^\d{4}-\d\d-\d\d$/.test(String(opts.day || '')) ? String(opts.day) : fmtDate_(new Date(), 'yyyy-MM-dd');
  var hw = String(opts.hw || ''), hws = hw ? dataFind_(TAB.SETS, function (r) { return clean_(r.set_id) === hw && normCode_(r.student_code) === c; }) : null;   // #190 an adaptive homework
  var own = !!opts.own;                                                         // #191 own practice of a day (no set, no session)
  var list = dataFilter_(TAB.ATTEMPTS, function (a) {
    if (normCode_(a.student_code) !== c || clean_(a.status) !== 'done') return false;
    if (hw) return hwKind_(a) && clean_(a.scope) === 'hw:' + hw;                 // #214 a placement too
    if (!practiceKinds_(a)) return false;
    if (own && (clean_(a.session_id) || /^ps:/.test(clean_(a.scope)))) return false;
    return pset ? clean_(a.scope) === 'ps:' + pset : sess ? clean_(a.session_id) === sess : fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd') === day;
  }).sort(function (a, b) { return toMs_(a.started_at) - toMs_(b.started_at) || a._row - b._row; });
  // #88 "Right but very slow" (#189: +1 point on the score): out of the report counts — #90 (SML v0.25.1) for the TEACHER only; the student's own summary shows
  // a plain Right and counts it (no line under the scores). The data is unchanged: right_slow still counts nothing for skills / levels.
  var slowR = teacher ? list.filter(function (a) { return clean_(a.result) === 'right_slow'; }) : [];
  var items = teacher ? practiceReportItems_(list.filter(function (a) { return clean_(a.result) !== 'right_slow'; })) : practiceReportItems_(list, true);
  if (psr) day = fmtDate_(new Date(toMs_(psr.created_at)), 'yyyy-MM-dd');
  if (hws) day = fmtDate_(new Date(toMs_(hws.created_at)), 'yyyy-MM-dd');
  return { ok: true, kind: 'practice', title: sess ? 'Practice with teacher' : psr ? 'Practice · ' + psSubs_(psr).map(subskillName_).join(', ') : hws ? hwTitle_(hws) : 'Practice', day: day, session: sess, pset: pset, hw: hw,
           date: psr ? dateStr_(psr.created_at) : hws ? dateStr_(hws.created_at) : fmtDate_(new Date(toMs_(day + ' 12:00:00')), 'EEE dd/MM'), n: items.length, planned: psr ? Number(psr.n) || 0 : hws ? Number(hws.n) || 0 : 0,
           hw_done: hws ? isSubmitted_(hws) : undefined,
           first_try: items.filter(function (x) { return x.first; }).length, best: items.filter(function (x) { return x.right; }).length,
           report: teacher ? buildReport_(items) : helperStrip_(buildReport_(items)),
           skipped: sess ? dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.session_id) === sess && clean_(a.result) === 'key_skip'; })
                             .map(function (a) { return teacher ? clean_(a.qid) : ''; }) : [],
           slow_right: slowR.map(function (a) { return clean_(a.qid); }), mixed: mixedGains_(c, list),
           examples: hw ? 0 : examplesSeen_(c, { pset: pset, session: sess, day: day }) };   // #217 "looked at 2 examples"
}
/** #215 "+0.5 from mixed": the points a right Mixed answer of this report gave to its component sub-skills. */
function mixedGains_(c, list) {
  var by = {}, out = [];
  list.forEach(function (a) {
    spillComps_(a).forEach(function (u) {
      var p = progressOf_(c, u), got = (p.spills || []).filter(function (x) { return x.aid === clean_(a.attempt_id); }).reduce(function (t, x) { return t + x.pts; }, 0);
      if (!got) return; if (!by[u]) { by[u] = { id: u, name: subskillName_(u), pts: 0 }; out.push(by[u]); } by[u].pts += got;
    });
  });
  return out;
}

/* ---- #47 (BRAIN §5 #76) student review: tap a question on the result page → this question in review mode ---- */
/** Browser call: one finished question, read-only. ref = {set_id, qid} (an assignment) or {attempt_id} (practice / Practice with teacher).
 *  The question + figure, the student's answer(s) and tries, right / wrong, the teacher's tag. The CORRECT ANSWER only for
 *  practice and sessions — an assignment never shows it (SML rule: "Correct answers are never shown"). */
function reviewQuestion(code, ref) { cachedReads_(); return reviewQuestion_(code, ref, false); }
/** #216 (Minh picked 3A, like Bluebook) the board of this practice: every question of the session in order — a multi-part
 *  question is one number with its parts (a, b, c) — with how it went and the student's ⚑ mark. Practice with teacher / a
 *  practice set: the whole session; own practice (a sub-skill, the path): today's questions in it. Read-only. */
function sessionBoard(code, opts) {
  cachedReads_(); opts = opts || {};
  var st = requireStudent_(code), c = normCode_(st.student_code);
  var scope = opts.teacher ? 'teacher:' + String(opts.teacher) : opts.pset ? 'ps:' + String(opts.pset) : opts.subskill ? 'sub:' + String(opts.subskill) : opts.hw || opts.review ? '' : 'path';
  if (!scope) return { ok: true, list: [] };
  var day = fmtDate_(new Date(), 'yyyy-MM-dd'), own = /^(sub:|path$)/.test(scope);
  var rows = attemptsOf_(c).filter(function (a) {
    if (clean_(a.scope) !== scope) return false;
    var s0 = clean_(a.status), r = clean_(a.result);
    if (s0 === 'skipped' && (r === 'pre_replaced' || !triesOf_(a.attempt_id).length)) return false;   // handed out but never seen
    if (s0 === 'open' && /^pre:/.test(clean_(a.device)) && clean_(a.attempt_id) !== String(opts.cur || '')) return false;   // the next one, not shown yet (the one on screen may still say pre:)
    if (own && fmtDate_(new Date(toMs_(a.started_at) || toMs_(a.finished_at)), 'yyyy-MM-dd') !== day) return false;
    return s0 === 'done' || s0 === 'open' || s0 === 'skipped';
  }).sort(function (a, b) { return (toMs_(a.started_at) || 0) - (toMs_(b.started_at) || 0) || a._row - b._row; });
  var list = [], no = 0, lastG = '';
  rows.forEach(function (a) {
    var qr = questionRow_(clean_(a.qid)) || {}, g = clean_(qr.group_id), r = clean_(a.result), s0 = clean_(a.status);
    var part = g ? Number(qr.group_order) || 1 : 0;
    if (!g || g !== lastG || part === 1) no++;
    lastG = g;
    list.push({ no: no, part: g ? String.fromCharCode(96 + part) : '', aid: clean_(a.attempt_id), qid: clean_(a.qid),
                status: s0 === 'open' ? 'now' : s0 === 'skipped' ? 'skipped' : r === 'right_1' || r === 'right_slow' ? 'right' : /^right/.test(r) ? 'later' : 'wrong',
                marked: isYes_(a.marked) });
  });
  return { ok: true, scope: scope, list: list, n_done: list.filter(function (x) { return x.status !== 'now'; }).length };
}
/** #216 the student's "⚑ Mark for review" on one of their questions (on / off). */
function markAttempt(code, attemptId, on) {
  var st = requireStudent_(code), a = attemptRow_(st.student_code, attemptId);
  dataUpdate_(TAB.ATTEMPTS, a._row, { marked: on ? 'Yes' : '' });
  return { ok: true, attempt_id: String(attemptId), marked: !!on };
}
/** #71 A4 browser call (teacher): the same review for one of the teacher's students — with the key (assignments too). */
function teacherReviewQuestion(tcode, studentCode, ref) {
  cachedReads_(); requireTeacher_(tcode);
  var st = findStudent_(studentCode); if (!st) throw new Error('FORM: Student not found.');
  var out = reviewQuestion_(clean_(st.student_code), ref, true); out.name = String(clean_(st.name)).split(' ')[0]; return out;
}
/** #254 one try for a review: the answer as typed (+ the LaTeX the student saw, the teacher's time per try). */
function tryOut_(t, teacher) { var o = { a: clean_(t.answer), ok: isYes_(t.correct) }; if (teacher) { o.sec = Math.round(Number(t.time_answer_sec) || Number(t.time_sec) || 0); o.tex = clean_(t.answer_tex); } return o; }
function reviewQuestion_(code, ref, teacher) {
  ref = ref || {};
  var c = normCode_(teacher ? code : requireStudent_(code).student_code), q, tries, o, status, tag, key = null, kind, level, sub = '', who = '';
  if (ref.set_id) {
    var s = teacher ? setRow_(ref.set_id) : requireSet_(code, ref.set_id), qid = String(ref.qid || '');
    if (!s || normCode_(s.student_code) !== c) throw new Error('SESSION: This set was not found.');
    if (!isSubmitted_(s)) throw new Error('SESSION: This set has not been submitted yet.');
    var r = responsesOf_(ref.set_id).filter(function (x) { return clean_(x.qid) === qid; })[0];
    q = r && setQids_(s).indexOf(qid) >= 0 ? libQuestion_(qid) : null;
    if (!q) throw new Error('SESSION: Question not found.');
    var raw = dataFilter_(TAB.TRIES, function (t) { return clean_(t.set_id) === String(ref.set_id) && clean_(t.qid) === qid && normCode_(t.student_code) === c; })
      .sort(function (a, b) { return Number(a.try_no) - Number(b.try_no); });
    tries = raw.map(function (t) { return tryOut_(t, teacher); }); who = mcqWho_(c, raw);   // #286
    if (!tries.length && clean_(r.try1_answer)) tries = [{ a: clean_(r.try1_answer), ok: Number(r.try1_correct) === 1 }];
    status = Number(r.try1_correct) === 1 ? 'right' : Number(r.best_correct) === 1 ? 'later' : clean_(r.try1_answer) === '' ? 'blank' : 'wrong';
    if (teacher) key = answerText_(q, who);                                            // #71 the teacher always sees the key
    tag = teacherTagText_(r.mistake_type); kind = 'assignment'; sub = clean_(r.subskill); level = clean_(r.difficulty); o = setQuestion_(q, Number(r.order) - 1, who);
    if (teacher) var ex254 = { time_s: Math.round(timeOf_(r)), away_s: Number(r.away_sec) || 0, helper: helperOf_(r), pace: clean_(r.pace) };   // #254 the teacher's review: time and notes
  } else {
    var a = attemptRow_(code, ref.attempt_id), res = clean_(a.result);
    if (clean_(a.status) !== 'done') throw new Error('SESSION: This question is not finished yet.');
    q = libQuestion_(clean_(a.qid)); if (!q) throw new Error('SESSION: Question not found.');
    kind = clean_(a.kind) === 'assignment' || hwKind_(a) ? 'assignment' : clean_(a.session_id) ? 'session' : 'practice';   // #190 a homework never shows the key to the student
    tries = triesOf_(a.attempt_id).map(function (t) { return tryOut_(t, teacher); }); who = mcqWho_(c, triesOf_(a.attempt_id));
    if (teacher) var ex254 = { time_s: Math.round(timeOf_(a)), away_s: Number(a.away_sec) || 0, helper: helperOf_(a), pace: clean_(a.pace), hint: isYes_(a.hint_used), n_hints: Number(a.n_hints) || 0,   // #254 the teacher's review
      example_s: dataFilter_(TAB.EXAMPLES_LOG, function (x) { return clean_(x.attempt_id) === clean_(a.attempt_id); }).reduce(function (m, x) { return m + (Number(x.sec) || 0); }, 0),
      shown: isYes_(a.answer_shown), result: res };
    status = res === 'right_1' ? 'right' : res === 'right_slow' ? (teacher ? 'slow' : 'right') : /^right/.test(res) ? 'later' : res === 'key_skip' ? 'skipped' : 'wrong';   // #88 slow: "Right (slow — not counted)" — #90 the teacher only; the student: "Right on the first try"
    tag = teacherTagText_(a.mistake_type_teacher); level = clean_(a.difficulty); sub = clean_(a.subskill); o = clientQuestion_(q, who);
    if (kind !== 'assignment' || teacher) key = answerText_(q, who);
    o.shown = isYes_(a.answer_shown);
  }
  tries.forEach(function (t) { t.txt = proofOf_(q) ? proofAnsText_(q, t.a) : String(mcqShown_(q, t.a, who)); if (!t.ok && formOnly_(q, t.a)) t.form = true; });   // #85 "right value — not simplest form"                 // #57 proof ids → words (other types unchanged)
  if (key && q.type === 'proof_fill') o.key_ids = answerSpec_(q).k[0].split('|');  // practice / sessions only (never an assignment)
  o.kind = kind; o.tries = tries; o.status = status; o.tag = tag || ''; o.key = key; o.level = level; o.subskill = subskillName_(sub || clean_(q.subskill));
  o.has_hint = false;
  if (teacher && ex254) { o.rv = ex254; o.hint_html = q.hint_html && ex254.hint ? String(q.hint_html) : ''; }   // #254 time, example, away, hint, ⚠
  return { ok: true, q: o };
}
