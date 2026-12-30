/**
 * MSB — SAT-style assignments (ticket #8; BRAIN §5 #18–#19; copied in spirit from satmath @ db7dc1f: Teacher.gs
 * assignmentTree / pickAssignment / publishAssignment / assignmentsFor_, Code.gs getSet / autosave / submit / getFix /
 * checkTry / askTeacher; adapted to MSB IDs topic → skill → sub-skill and E/M/H).
 * Rules (SAT, exactly): a set of n questions, free navigation, autosave, Check Your Work → Submit; graded on Submit →
 * First Try; "Fix wrong answers": MCQ max `mcq_max_tries` (3) tries in total incl. the first, typed answers unlimited;
 * Best Score = right now. The correct answer is NEVER shown (no key in any student payload; the encoded key of ONE open
 * fix question only, for the instant ✓/✗ — obfuscation, the server re-grades). Items not right on the first try go to the
 * Review list; a fix clears that row (still wrong after fixing = stays). First tries also give path step credit: one
 * Attempts row per question (kind assignment), the same credit rule as Practice (Progress.gs replays it).
 *   Assignments  one row per published assignment (frozen qids)
 *   Sets         one row per student × assignment (state while working, First Try / Best Score)
 *   Responses    one row per question of a submitted set (first try, fixes, mistake tags)
 *   Tries        try 1 + every fix try (set_id filled, attempt_id empty)
 *   Asks         Ask teacher (assignments and practice) → teacher inbox / Go over
 */

/* =========================== shared =========================== */
function setRow_(setId) { return dataFind_(TAB.SETS, function (r) { return clean_(r.set_id) === String(setId); }); }
function asgRow_(aid) { return dataFind_(TAB.ASSIGNMENTS, function (r) { return clean_(r.assignment_id) === String(aid); }); }
function setQids_(s) { return clean_(s.qids).split(/[,\s]+/).map(function (x) { return x.trim(); }).filter(String); }
function codesOf_(v) { return String(v || '').split(/[,;\s]+/).map(normCode_).filter(String); }
function classRows_() { return dataRows_(TAB.CLASSES).filter(function (c) { return clean_(c.class_id) && clean_(c.active || 'Yes') !== 'No'; }); }
/** 'st:CODE' | '<class_id>' → {kind, id, title, members}. */
function resolveTarget_(target) {
  target = String(target || '');
  if (target.indexOf('st:') === 0) {
    var s = findStudent_(target.slice(3)); if (!s) throw new Error('SESSION: Student not found.');
    return { kind: 'student', id: normCode_(s.student_code), title: String(s.name || s.student_code), members: [normCode_(s.student_code)] };
  }
  var c = classRows_().filter(function (x) { return clean_(x.class_id) === target; })[0];
  if (!c) throw new Error('SESSION: Choose a student or a class.');
  return { kind: 'class', id: target, title: String(c.name || target), members: codesOf_(c.student_codes) };
}
function targetMembers_(a) {
  if (clean_(a.target_type) === 'student') return [normCode_(a.target_id)];
  var c = classRows_().filter(function (x) { return clean_(x.class_id) === clean_(a.target_id); })[0];
  return c ? codesOf_(c.student_codes) : [];
}
function hwTitle_(s) { if (s && isGoalId_(clean_(s.assignment_id))) return GOAL_LABEL; var a = s && asgRow_(clean_(s.assignment_id)); return a ? String(a.title) : 'Assignment'; }   // #219b
function fmtDay_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return fmtDate_(v, 'yyyy-MM-dd');
  return clean_(v).slice(0, 10);
}
function dayStr_(ymd) { var d = new Date(ymd + 'T12:00:00+07:00'); return isNaN(d.getTime()) ? ymd : fmtDate_(d, 'EEE d MMM'); }
function today_() { return fmtDate_(new Date(), 'yyyy-MM-dd'); }
function parseState_(s) { try { return s.state_json ? JSON.parse(clean_(s.state_json)) : null; } catch (e) { return null; } }
function isSubmitted_(s) { return clean_(s.status) === 'submitted'; }
function mcqMax_() { return Math.max(1, Number(getSettings_().mcq_max_tries) || 3); }
function noteMax_() { return Math.max(20, Number(getSettings_().ask_note_max) || 200); }
function choiceLetters_(q) { var l = (q.choices || []).map(function (c) { return String(c.label).toUpperCase(); }); return l.length ? l : ['A', 'B', 'C', 'D']; }
/** The answer as stored: '' = blank, null = not a valid answer for this question. */
function cleanAnswer_(q, v) {
  if (!q) return null;
  if (v === null || v === undefined || v === '') return '';
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  if (q.type === 'proof_fill') return proofClean_(q, String(v));                // #57 "id|id|id" (each one of the blank's options)
  var s = String(v).trim().slice(0, ANS_MAX_);
  if (!s) return '';
  if ((q.type || 'mcq') !== 'mcq') return s;
  s = s.toUpperCase();
  return choiceLetters_(q).indexOf(s) >= 0 ? s : null;
}
/** A set question for the browser: whitelist (no key, no hint — assignments have no Hint, SAT rules). */
function setQuestion_(q, i, who) { var o = clientQuestion_(q, who); o.no = i + 1; o.has_hint = false; return o; }
function hwTries_(setId, qid) {
  return dataFilter_(TAB.TRIES, function (t) { return clean_(t.set_id) === String(setId) && (qid === undefined || clean_(t.qid) === String(qid)); })
    .sort(function (a, b) { return Number(a.try_no) - Number(b.try_no); });
}
function responsesOf_(setId) { return dataFilter_(TAB.RESPONSES, function (r) { return clean_(r.set_id) === String(setId); }).sort(function (a, b) { return Number(a.order) - Number(b.order); }); }
function requireSet_(code, setId) {
  var st = requireStudent_(code), s = setRow_(setId);
  if (!s || normCode_(s.student_code) !== normCode_(st.student_code)) throw new Error('SESSION: This set was not found.');
  return s;
}
function hwQ_(s) { return setQids_(s).map(function (qid) { return libQuestion_(qid); }).filter(Boolean); }

/* =========================== student =========================== */
/** Home cards: published, available from today, not yet submitted by this student (newest first). */
function hwCards_(code) {
  var c = normCode_(code), t = today_(), sets = dataFilter_(TAB.SETS, function (s) { return normCode_(s.student_code) === c; });
  return dataRows_(TAB.ASSIGNMENTS).filter(function (a) { return clean_(a.status) === 'published' && fmtDay_(a.available_from) <= t && targetMembers_(a).indexOf(c) >= 0; })
    .map(function (a) {
      var s = sets.filter(function (x) { return clean_(x.assignment_id) === clean_(a.assignment_id); })[0];
      if (s && isSubmitted_(s)) return null;
      var st = s ? parseState_(s) || {} : {}, ans = st.ans || {}, n = setQids_(a).length, due = fmtDay_(a.due), pl = plIs_(a), ad = hwaIs_(a) || pl;
      if (pl) n = plSpec_(a).skills.length;                                     // #214 placement: one card, "stop and continue any time"
      if (ad) n = hwaSpec_(a).total;                                            // #190 adaptive: "about n questions", the app picks as you go
      return { assignment_id: clean_(a.assignment_id), title: String(a.title), n: n, answered: ad ? (s ? parseInt(clean_(s.progress), 10) || 0 : 0) : Object.keys(ans).filter(function (k) { return ans[k] !== ''; }).length,
               started: !!s, due: due ? dayStr_(due) : '', late: !!due && due < t, adaptive: ad, placement: pl, set_id: s ? clean_(s.set_id) : '' };
    }).filter(Boolean).reverse();
}

/** Browser call: Start / Continue an assignment → the set (questions, saved state, live-copy token). */
function hwStart(code, aid, device) {
  if (isGoalId_(aid)) return hwGet(code, startGoalCore_(code, aid, device).set_id, device, false);   // #219b today's Daily goal set (built once, then fixed)
  var lock = scriptLock_(20000);
  var setId;
  try {
    freshReads_();
    var st = requireStudent_(code), c = normCode_(st.student_code), a = asgRow_(aid);
    if (!a || clean_(a.status) !== 'published' || targetMembers_(a).indexOf(c) < 0 || fmtDay_(a.available_from) > today_()) throw new Error('SESSION: This assignment is not available.');
    if (hwaIs_(a)) return hwaStart_(c, a, device);                               // #190 adaptive: one question at a time on the question screen
    if (plIs_(a)) return plStart_(c, a, device);                                 // #214 placement: the same, the ladder picks
    var have = dataFind_(TAB.SETS, function (s) { return normCode_(s.student_code) === c && clean_(s.assignment_id) === String(aid); });
    if (have) setId = clean_(have.set_id);
    else {
      setId = newId_('S');
      var q = setQids_(a);
      dataAppend_(TAB.SETS, [{ set_id: setId, student_code: c, kind: 'assignment', assignment_id: txt_(aid), n: q.length, qids: txt_(q.join(',')),
                                created_at: nowIso_(), status: 'in_progress', state_json: '', progress: '0/' + q.length + ' answered', last_saved_at: nowIso_() }]);
    }
  } finally { lock.releaseLock(); }
  return hwGet(code, setId, device, true);
}
/** Browser call: open (or reopen) a set. This window becomes the live copy (an older window stops saving). */
function hwGet(code, setId, device, keep) {
  var copy = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), s, lock = scriptLock_(20000);
  try {
    if (!keep) freshReads_();
    s = requireSet_(code, setId);
    if (isSubmitted_(s)) return { ok: true, submitted: true, set_id: String(setId), result: hwResultView_(s) };
    if (clean_(s.status) === 'expired') throw new Error('SESSION: This set closed at the end of its day. Go back to Home for today\'s set.');   // #219b
    var f = { copy_token: copy }; if (device) f.device = txt_(String(device).slice(0, 40));
    dataUpdate_(TAB.SETS, s._row, f);
  } finally { lock.releaseLock(); }
  var qs = hwQ_(s), S = getSettings_();
  if (!qs.length) throw new Error('SESSION: The questions of this set are not available. Ask your teacher.');
  return { ok: true, set_id: String(setId), title: hwTitle_(s), copy: copy, state: parseState_(s) || {}, questions: qs.map(function (q, i) { return setQuestion_(q, i, normCode_(s.student_code)); }),
           asks: asksFor_({ set_id: String(setId) }), autosave_sec: Number(S.autosave_sec) || 20, ask_note_max: noteMax_() };
}
/** Server check of what the browser sent: answers only for the set's questions (MCQ = one of its letters). */
function cleanState_(qs, st) {
  var by = {}; qs.forEach(function (q) { by[q.qid] = q; });
  var out = { ans: {}, cur: Math.max(0, Math.min(qs.length - 1, Number(st && st.cur) || 0)), t: {}, at: {} };
  Object.keys((st && st.ans) || {}).forEach(function (k) { var v = cleanAnswer_(by[k], st.ans[k]); if (v !== null && v !== '') out.ans[k] = v; });
  ['t', 'at'].forEach(function (x) { Object.keys((st && st[x]) || {}).forEach(function (k) { if (by[k]) out[x][k] = Math.max(0, Math.min(7200, Math.round(Number(st[x][k]) || 0))); }); });
  // #19 silent leave log: [{q: question no (0 = Check Your Work), s: seconds away (≥ 2), a: the answer when the student left}]
  out.lv = ((st && st.lv) || []).slice(-300).map(function (x) { return x && { q: Math.max(0, Math.min(qs.length, Math.round(Number(x.q) || 0))), s: Math.max(0, Math.min(86400, Math.round(Number(x.s) || 0))), a: String(x.a === undefined || x.a === null ? '' : x.a).slice(0, 40) }; })
    .filter(function (x) { return x && x.s >= (Number(getSettings_().away_min_sec) || 2); });
  out.hp = {};                                                                   // #219 helper-tool signals per question {qid: {n, k: 'shot,panel', s}}
  Object.keys((st && st.hp) || {}).forEach(function (k) { var h = st.hp[k]; if (by[k] && h) { var n = Math.max(0, Math.min(50, Math.round(Number(h.n) || 0))); if (n) out.hp[k] = { n: n, k: helperKinds_(h.k), s: Math.max(0, Math.min(7200, Math.round(Number(h.s) || 0))) }; } });
  return out;
}
function leaveFlag_() { return Math.max(1, Number(getSettings_().leave_flag_sec) || 20); }
/** #19 Teacher line "Left: n× · time · at Qx": leaves ≥ leave_flag_sec count; shorter ones grey; warn = a long leave on a question that was
 *  then answered right (the answer changed after the leave). rightByNo = {no: true} (null while still working). null when nothing logged. */
function leaveSummary_(lv, rightByNo, finalByNo) {
  if (!lv || !lv.length) return null;
  var F = leaveFlag_(), long = lv.filter(function (x) { return x.s >= F; }), short = lv.filter(function (x) { return x.s < F; }), at = [];
  long.forEach(function (x) { var k = x.q ? 'Q' + x.q : 'Check'; if (at.indexOf(k) < 0) at.push(k); });
  var warn = !!rightByNo && long.some(function (x) { return x.q && rightByNo[x.q] && String(finalByNo[x.q] || '') !== x.a; });
  return { n: long.length, sec: long.reduce(function (t, x) { return t + x.s; }, 0), at: at, short_n: short.length, short_sec: short.reduce(function (t, x) { return t + x.s; }, 0), warn: warn };
}
/** Browser call: autosave. payload {state: {ans, cur, t (seconds on each question), at (seconds to its last change)}, copy}. */
function hwSave(code, setId, payload) {
  payload = payload || {};
  // #263/#265 (#253 review 15) the autosave: the answers are tidied BEFORE the lock (the set's own copy of the data); under the
  // lock only the set row is checked again (the version-checked snapshot, not the whole Sets tab read from the Sheet) and written.
  var s0 = requireSet_(code, setId), qs = hwQ_(s0), st = cleanState_(qs, payload.state), n = Object.keys(st.ans).length, json = txt_(JSON.stringify(st));
  var lock = scriptLock_(20000);
  try {
    cachedReads_();                                         // snapshots carry a version token bumped by every write → safe under the lock (as hwSubmit)
    var s = requireSet_(code, setId);
    if (isSubmitted_(s) || clean_(s.status) === 'expired') return { ok: false, submitted: true };   // #219b a closed Daily goal set
    if (clean_(s.copy_token) && payload.copy && clean_(s.copy_token) !== String(payload.copy)) return { ok: false, other_copy: true, msg: 'This set is open in another window. Close this one.' };
    dataUpdate_(TAB.SETS, s._row, { state_json: json, progress: n + '/' + qs.length + ' answered', last_saved_at: nowIso_() });
    return { ok: true, answered: n, n: qs.length, saved_at: nowIso_().slice(11, 16) };
  } finally { lock.releaseLock(); }
}
/** Browser call: Submit — graded here (first try). FAST PART (#16 speed): only Responses + the Sets row are written and the
 *  result goes back; the rest (Tries, Attempts = step credit, Review, Skill_Status) is "post" work done by hwSubmitPost —
 *  called by the browser right after, and by every later call that needs it (hwPostPending_), so it is never lost.
 *  Idempotent: a second Submit returns the stored result. */
function hwSubmit(code, setId, payload) {
  payload = payload || {};
  var lock = scriptLock_(30000);
  try {
    cachedReads_();                                         // snapshots carry a version token bumped by every write → safe here
    var s = requireSet_(code, setId), c = normCode_(s.student_code);
    if (isSubmitted_(s)) return hwResultView_(s);
    if (clean_(s.status) === 'expired') throw new Error('SESSION: This set closed at the end of its day. Go back to Home for today\'s set.');   // #219b
    if (clean_(s.copy_token) && payload.copy && clean_(s.copy_token) !== String(payload.copy)) return { ok: false, other_copy: true, msg: 'This set is open in another window. Close this one.' };
    var g = hwGrade_(s, payload.state || parseState_(s) || {}, 'Submitted');
    var done = {}; Object.keys(s).forEach(function (k) { done[k] = s[k]; }); done.status = 'submitted'; done.submitted_at = g.now; done.first_try = g.right;
    var resp = g.resp;
    var out = hwResultView_(done, resp); out.post = true;
    return out;
  } finally { lock.releaseLock(); }
}
/** #219b the grading of a Submit (Responses + the Sets row), shared by hwSubmit and a Daily goal set closed at the end of its
 *  period (goalExpireSet_). Caller holds the lock. → {resp, right, now} */
function hwGrade_(s, state0, progress) {
  var qs = hwQ_(s), st = cleanState_(qs, state0 || {}), now = nowIso_(), resp = [], right = 0, blank = 0, F = leaveFlag_(), setId = clean_(s.set_id), c = normCode_(s.student_code);
  qs.forEach(function (q, i) {
    var lq = st.lv.filter(function (x) { return x.q === i + 1; });
    var row = questionRow_(q.qid) || {}, sub = clean_(row.subskill) || clean_((q.tags || {}).subskill), diff = clean_(row.difficulty) || clean_((q.tags || {}).difficulty);
    var ans = st.ans[q.qid] || '', ok = ans ? gradeItem_(q, ans).ok : false, tSec = st.t[q.qid] || 0, aSec = ans ? Math.min(tSec || 7200, st.at[q.qid] || tSec) : tSec;
    var screen = Math.max(0, Math.round(tSec * 10) / 10);   // #231 (#230 F) the full time on the question; time away stays a note (left_sec) — rule 3
    var slowAt = slowAbove_(diff, q.type, sub), band = bandOfTime_(screen, diff, q.type, sub);   // #189 FAST / NORMAL / SLOW
    if (ok) right++; if (!ans) blank++;
    resp.push({ set_id: txt_(setId), student_code: c, qid: q.qid, order: i + 1, skill: txt_(clean_(row.skill)), subskill: txt_(sub), difficulty: diff, level: row.level || '',
                type: (q.type || 'mcq') === 'mcq' ? 'mcq' : 'num', try1_answer: txt_(ans), try1_correct: ans ? (ok ? 1 : 0) : '', final_answer: txt_(ans), best_correct: ok ? 1 : 0,
                n_tries: ans ? 1 : 0, locked: '', fixed_at: '', time_try1_sec: aSec, time_total_sec: tSec, slow_above_sec: slowAt, pace: ok ? paceWord_(band) : '',
                mistake_auto: txt_(ok || !ans ? '' : mistakeOf_(q, ans)), attempt_id: txt_(newId_('A')), submitted_at: now,
                left_n: lq.length || '', left_sec: lq.reduce(function (t, x) { return t + x.s; }, 0) || '', left_max_sec: lq.reduce(function (m, x) { return Math.max(m, x.s); }, 0) || '',
                left_warn: ok && lq.some(function (x) { return x.s >= F && x.a !== ans; }) ? 1 : '', time_rule: 3, time_screen_sec: screen,
                helper_n: (st.hp[q.qid] || {}).n || '', helper_kinds: (st.hp[q.qid] || {}).k || '', helper_sec: (st.hp[q.qid] || {}).n ? st.hp[q.qid].s : '' });   // #219
  });
  var gp = groupPrior_(resp, null, true);                                  // #192 parts 2+ of a multi-part question: the group's time so far
  resp.forEach(function (r) { if (gp[r.qid] && Number(r.try1_correct) === 1) { var qr = questionRow_(r.qid) || {}; r.pace = paceWord_(bandOfTime_(Number(r.time_screen_sec) + gp[r.qid], r.difficulty, clean_(qr.type) || r.type, r.subskill)); } });
  dataAppend_(TAB.RESPONSES, resp);
  var used = resp.reduce(function (t, r) { return t + (Number(r.time_total_sec) || 0); }, 0);
  dataUpdate_(TAB.SETS, s._row, { status: 'submitted', submitted_at: now, state_json: txt_(JSON.stringify(st)), progress: txt_(progress || 'Submitted'), last_saved_at: now,
                                  first_try: right, best_score: right, n_blank: blank, time_used_min: round_(used / 60, 1), post_done: '',
                                  leave_log: st.lv.length ? txt_(JSON.stringify(st.lv)) : '' });
  return { resp: resp, right: right, now: now };
}
/** The post work of one submitted set (from its Responses rows): Tries (first tries), Attempts (step credit by the Practice
 *  rule), Review (wrong first tries), Skill_Status. Safe to call twice (post_done + existing rows are checked). Caller holds the lock. */
function hwPostOne_(s) {
  if (!isSubmitted_(s) || clean_(s.post_done)) return false;
  var sid = clean_(s.set_id), c = normCode_(s.student_code), rows = responsesOf_(sid), now = nowIso_(), subs = {};
  if (!rows.length) return false;
  var haveA = {}; dataRows_(TAB.ATTEMPTS).forEach(function (a) { if (clean_(a.scope) === 'hw:' + sid) haveA[clean_(a.attempt_id)] = 1; });
  var haveT = {}; hwTries_(sid).forEach(function (t) { if (Number(t.try_no) === 1) haveT[clean_(t.qid)] = 1; });
  var tries = [], atts = [];
  rows.forEach(function (r) {
    var sub = clean_(r.subskill), diff = clean_(r.difficulty), ans = clean_(r.try1_answer), ok = Number(r.try1_correct) === 1, at = toMs_(r.submitted_at) ? new Date(toMs_(r.submitted_at)).toISOString() : now;   // #45: ISO, not the Date's toString()
    var lvl = sub ? progressOf_(c, sub).level : '';                                       // #189 the points come from the replay (Progress.gs)
    if (sub) subs[sub] = 1;
    if (ans && !haveT[clean_(r.qid)]) tries.push({ attempt_id: '', student_code: c, qid: clean_(r.qid), try_no: 1, answer: txt_(ans), correct: ok ? 'Yes' : 'No', mistake_type: txt_(clean_(r.mistake_auto)),
                                                 time_sec: Number(r.time_total_sec) || 0, client_said: '', at: at, time_answer_sec: Number(r.time_try1_sec) || 0, set_id: txt_(sid), answer_shown: clean_((questionRow_(clean_(r.qid)) || {}).type) === 'mcq' ? mcqTry_(libQuestion_(clean_(r.qid)) || {}, ans, c) : '' });   // #286
    if (!haveA[clean_(r.attempt_id)]) atts.push({ attempt_id: clean_(r.attempt_id), student_code: c, kind: 'assignment', scope: txt_('hw:' + sid), qid: clean_(r.qid), subskill: txt_(sub),
                  skill: txt_(clean_(r.skill)), difficulty: diff, started_at: at, finished_at: at, status: 'done', n_tries: ans ? 1 : 0, try1_correct: ok ? 'Yes' : 'No',
                  correct: ok ? 'Yes' : 'No', result: ok ? 'right_1' : ans ? 'wrong_1' : 'blank', answer_shown: '', hint_used: '', n_hints: 0,
                  time_try1_sec: Number(r.time_try1_sec) || 0, time_total_sec: Number(r.time_total_sec) || 0, slow_above_sec: Number(r.slow_above_sec) || '', pace: clean_(r.pace),
                  time_rule: clean_(r.time_rule), time_screen_sec: clean_(r.time_screen_sec),
                  step_credit: '', device: txt_(clean_(s.device)), note: '', level_at_start: lvl, counted: '',
                  time_answer_sec: Number(r.time_try1_sec) || 0, session_id: '', away_n: Number(r.left_n) || '', away_sec: Number(r.left_sec) || '' });
  });
  dataAppend_(TAB.TRIES, tries);
  dataAppend_(TAB.ATTEMPTS, atts);
  var open = {}; openReview_(c).forEach(function (r) { open[clean_(r.qid)] = 1; });
  var rev = {}; dataRows_(TAB.REVIEW).forEach(function (r) { rev[clean_(r.attempt_id)] = 1; });
  dataAppend_(TAB.REVIEW, rows.filter(function (r) { return Number(r.try1_correct) !== 1 && Number(r.best_correct) !== 1 && !open[clean_(r.qid)] && !rev[clean_(r.attempt_id)]; }).map(function (r) {
    return { student_code: c, qid: clean_(r.qid), subskill: txt_(clean_(r.subskill)), attempt_id: txt_(clean_(r.attempt_id)), reason: 'assignment', added_at: now, status: 'open', note: '' };
  }));
  refreshStatuses_(c, Object.keys(subs));
  dataUpdate_(TAB.SETS, s._row, { post_done: now });
  return true;
}
/** Post work still pending for these students (or everyone when codes is null). Caller holds the lock and read fresh. */
function hwPostPending_(codes) {
  var m = null; if (codes) { m = {}; codes.forEach(function (c) { m[normCode_(c)] = 1; }); }
  var n = 0;
  dataRows_(TAB.SETS).filter(function (s) { return isSubmitted_(s) && !clean_(s.post_done) && clean_(s.kind) !== 'adaptive' && clean_(s.kind) !== 'placement' && (!m || m[normCode_(s.student_code)]); })
    .forEach(function (s) { if (hwPostOne_(s)) n++; });
  return n;
}
/** Same, for read calls that hold no lock: only when something is pending (one cheap check on the snapshot). */
function hwPostIfPending_(codes) {
  var m = null; if (codes) { m = {}; codes.forEach(function (c) { m[normCode_(c)] = 1; }); }
  var any = dataRows_(TAB.SETS).some(function (s) { return isSubmitted_(s) && !clean_(s.post_done) && clean_(s.kind) !== 'adaptive' && clean_(s.kind) !== 'placement' && (!m || m[normCode_(s.student_code)]); });   // #190 an adaptive set has nothing to post
  if (!any) return 0;
  var lock = scriptLock_(30000);
  try { var mode = _readMode; freshReads_(); var n = hwPostPending_(codes); if (mode === 'cached') cachedReads_(); return n; } finally { lock.releaseLock(); }
}
/** Browser call: right after Submit (background) — the post work of this set. */
function hwSubmitPost(code, setId) {
  var lock = scriptLock_(30000);
  try { freshReads_(); var s = requireSet_(code, setId); return { ok: true, done: hwPostOne_(s) || !!clean_(s.post_done) }; }
  finally { lock.releaseLock(); }
}
/** The ONE result view (lesson 10): header + First Try / Best Score + by sub-skill + mistake types + the question list. */
function hwResultView_(s, rowsIn, teacher) {   // #219 teacher: the ⚠ marks stay (a student's view drops them)
  var rows = rowsIn || responsesOf_(s.set_id), by = {}, mist = {}, tmist = {}, open = 0;
  rows.forEach(function (r) {
    var u = clean_(r.subskill), o = by[u] = by[u] || { subskill: u, name: subskillName_(u), n: 0, right1: 0, best: 0 };
    o.n++; if (Number(r.try1_correct) === 1) o.right1++; if (Number(r.best_correct) === 1) o.best++;
    var m = clean_(r.mistake_auto); if (m) mist[m] = (mist[m] || 0) + 1;
    var tt = clean_(r.mistake_type); if (tt && tt !== 'Not A Mistake') { var o2 = tmist[tt] = tmist[tt] || { n: 0, nos: [] }; o2.n++; o2.nos.push('Q' + Number(r.order)); }
    if (Number(r.best_correct) !== 1 && !isYes_(r.locked)) open++;
  });
  var tags = (typeof SKILLMAP_ !== 'undefined' && SKILLMAP_.mistakes) || {};
  return { ok: true, kind: 'assignment', submitted: true, set_id: clean_(s.set_id), title: hwTitle_(s), date: dateStr_(s.submitted_at), n: rows.length,
           report: (function (rp) { return teacher ? rp : helperStrip_(rp); })(buildReport_(hwReportItems_(rows.slice().sort(function (a, b) { return Number(a.order) - Number(b.order); })))),          // #20 the result report
           first_try: Number(s.first_try) || 0, best: rows.filter(function (r) { return Number(r.best_correct) === 1; }).length, to_fix: open,
           subskills: Object.keys(by).map(function (k) { return by[k]; }),
           mistakes: Object.keys(mist).sort(function (a, b) { return mist[b] - mist[a]; }).map(function (m) { return { tag: m, text: tags[m] || m, n: mist[m] }; }),
           teacher_notes: Object.keys(tmist).sort(function (a, b) { return tmist[b].n - tmist[a].n; }).map(function (m) { return { tag: m, text: tags[m] || m, n: tmist[m].n, nos: tmist[m].nos }; }),
           questions: rows.map(function (r) {
             return { no: Number(r.order), qid: clean_(r.qid), subskill: subskillName_(clean_(r.subskill)), tag: teacherTagText_(r.mistake_type),
                      status: Number(r.try1_correct) === 1 ? 'right' : Number(r.best_correct) === 1 ? 'fixed' : clean_(r.final_answer) === '' ? 'blank' : isYes_(r.locked) ? 'locked' : 'wrong' };
           }) };
}
/** Browser call: a submitted set's result (My history → Open, or after Submit). */
function hwResult(code, setId) {
  cachedReads_();
  var s = requireSet_(code, setId);
  if (clean_(s.kind) === 'adaptive') return practiceSummaryCore_(normCode_(s.student_code), { hw: clean_(s.set_id) }, false);   // #190
  if (clean_(s.kind) === 'placement') return plDoneView_(s);                     // #214b
  hwPostIfPending_([s.student_code]); s = setRow_(setId);
  if (!isSubmitted_(s)) return { ok: false, msg: 'This set has not been submitted yet.' };
  return hwResultView_(s);
}

/* ---- Fix wrong answers ---- */
function fixState_(q, r, tries) {
  var mcq = (q.type || 'mcq') === 'mcq' || q.type === 'proof_fill', n = Number(r.n_tries) || 0;   // #57 proof_fill: choices → the MCQ fix rule (mcq_max_tries)
  var status = Number(r.try1_correct) === 1 ? 'right' : Number(r.best_correct) === 1 ? 'fixed' : isYes_(r.locked) ? 'locked' : 'open';
  return { status: status, n_tries: n, tries_left: mcq ? Math.max(0, mcqMax_() - n) : null, mcq: mcq,
           tried: mcq && q.type !== 'proof_fill' ? tries.filter(function (t) { return !isYes_(t.correct); }).map(function (t) { return clean_(t.answer).toUpperCase(); }) : [],
           tried_num: mcq && q.type !== 'proof_fill' ? [] : tries.filter(function (t) { return !isYes_(t.correct); }).map(function (t) { return clean_(t.answer); }).slice(-5),
           answer: clean_(r.final_answer) };
}
function fixKeyFor_(s, q) { return { qid: q.qid, k: encKey_(answerSpec_(q), clean_(s.set_id) + '|' + q.qid) }; }
/** Browser call: the questions not right on the first try (never the key) + the encoded key of the first open one. */
function hwFix(code, setId) {
  cachedReads_();
  var s = requireSet_(code, setId); hwPostIfPending_([s.student_code]); s = setRow_(setId);
  if (!isSubmitted_(s)) throw new Error('SESSION: Submit the set first.');
  var rows = responsesOf_(setId), all = hwTries_(setId), qs = {};
  hwQ_(s).forEach(function (q) { qs[q.qid] = q; });
  var items = rows.filter(function (r) { return Number(r.try1_correct) !== 1 && qs[clean_(r.qid)]; }).map(function (r) {
    var q = qs[clean_(r.qid)], ts = all.filter(function (t) { return clean_(t.qid) === q.qid; }), o = setQuestion_(q, Number(r.order) - 1, mcqWho_(normCode_(s.student_code), ts)), fx = fixState_(q, r, ts);
    Object.keys(fx).forEach(function (k) { o[k] = fx[k]; }); o.tag = teacherTagText_(r.mistake_type);
    return o;
  });
  var first = items.filter(function (o) { return o.status === 'open'; })[0];
  return { ok: true, set_id: String(setId), title: hwTitle_(s), items: items, max_tries: mcqMax_(), ask_note_max: noteMax_(), asks: asksFor_({ set_id: String(setId) }),
           best: rows.filter(function (r) { return Number(r.best_correct) === 1; }).length, n: rows.length, fk: first ? fixKeyFor_(s, qs[first.qid]) : null };
}
/** Browser call: the encoded key of ONE open fix question (fetched while the student thinks). */
function hwFixKey(code, setId, qid) {
  cachedReads_();
  var s = requireSet_(code, setId); if (!isSubmitted_(s)) return { ok: false };
  var r = responsesOf_(setId).filter(function (x) { return clean_(x.qid) === String(qid); })[0], q = r && libQuestion_(String(qid));
  if (!q || fixState_(q, r, hwTries_(setId, qid)).status !== 'open') return { ok: false };
  var k = fixKeyFor_(s, q); k.ok = true; return k;
}
/** Browser call: one fix try — graded here (truth); returns right / wrong + tries left, never the key. */
function hwFixTry(code, setId, qid, answer, sec, clientSaid) {
  var lock = scriptLock_(20000);
  try {
    freshReads_();
    var s = requireSet_(code, setId), c = normCode_(s.student_code);
    if (!isSubmitted_(s)) throw new Error('SESSION: Submit the set first.');
    if (hwPostOne_(s)) s = setRow_(setId);                 // Review rows must exist before a fix can clear them
    var r = responsesOf_(setId).filter(function (x) { return clean_(x.qid) === String(qid); })[0], q = r && libQuestion_(String(qid));
    if (!q) throw new Error('SESSION: Question not found.');
    var tries = hwTries_(setId, qid), fx = fixState_(q, r, tries), best = function () { return responsesOf_(setId).filter(function (x) { return Number(x.best_correct) === 1; }).length; };
    if (fx.status !== 'open') return { ok: true, qid: q.qid, correct: fx.status !== 'locked', status: fx.status, tries_left: fx.tries_left, tried: fx.tried, best: best() };
    var a = cleanAnswer_(q, answer);
    if (a === null) return { ok: false, msg: 'Choose one of the answers.' };
    if (a === '') return { ok: false, msg: q.type === 'proof_fill' ? 'Fill every blank first.' : (q.type || 'mcq') === 'mcq' ? 'Choose an answer first.' : 'Type your answer first.' };
    if (fx.mcq && fx.tried.indexOf(a) >= 0) return { ok: false, msg: 'You already tried ' + mcqShown_(q, a, mcqWho_(c, tries)) + '.' };
    var gx = gradeItem_(q, a);                              // #306 the one grader (= practice)
    if (gx.form) return { ok: true, qid: q.qid, correct: false, form_retry: true, msg: formMsg_(q, gx), status: 'open', tries_left: fx.tries_left, tried: fx.tried, best: best() };   // #73 not a try
    var n = fx.n_tries + 1, ok = gx.ok, now = nowIso_(), locked = !ok && fx.mcq && n >= mcqMax_();
    var t = Math.max(0, Math.min(3600, Math.round(Number(sec) || 0)));
    dataAppend_(TAB.TRIES, [{ attempt_id: '', student_code: c, qid: q.qid, try_no: n, answer: txt_(a), correct: ok ? 'Yes' : 'No', mistake_type: ok ? '' : txt_(mistakeOf_(q, a)),
                              time_sec: t, client_said: clientSaid === undefined || clientSaid === null ? '' : (clientSaid ? 'Yes' : 'No'), at: now, time_answer_sec: t, set_id: txt_(setId),
                              answer_shown: mcqWho_(c, tries) ? mcqTry_(q, a, c) : '' }]);   // #286
    var f = { n_tries: n, final_answer: txt_(a), time_total_sec: (Number(r.time_total_sec) || 0) + t };
    if (ok) { f.best_correct = 1; f.fixed_at = now; }
    if (locked) f.locked = 1;
    dataUpdate_(TAB.RESPONSES, r._row, f);
    if (ok) dataFilter_(TAB.REVIEW, function (x) { return normCode_(x.student_code) === c && clean_(x.qid) === q.qid && clean_(x.status) === 'open' && clean_(x.attempt_id) === clean_(r.attempt_id); })
      .forEach(function (x) { dataUpdate_(TAB.REVIEW, x._row, { status: 'cleared', cleared_at: now, cleared_by: 'fixed' }); });
    var b = best(); dataUpdate_(TAB.SETS, s._row, { best_score: b });
    var tried = fx.tried.slice(); if (!ok && fx.mcq) tried.push(a);
    return { ok: true, qid: q.qid, correct: ok, status: ok ? 'fixed' : locked ? 'locked' : 'open', n_tries: n, tries_left: fx.mcq ? Math.max(0, mcqMax_() - n) : null,
             tried: tried, best: b, mismatch: clientSaid !== undefined && clientSaid !== null && !!clientSaid !== ok };
  } finally { lock.releaseLock(); }
}

/* ---- History + read-only review ---- */
/** Browser call: My history — every submitted set (newest first). */
function hwHistory(code) {
  cachedReads_();
  var c = normCode_(requireStudent_(code).student_code); hwPostIfPending_([c]);
  return { ok: true, sets: dataFilter_(TAB.SETS, function (s) { return normCode_(s.student_code) === c && isSubmitted_(s); })
    .sort(function (a, b) { return toMs_(b.submitted_at) - toMs_(a.submitted_at); }).map(function (s) {
      var rows = responsesOf_(s.set_id), ad = clean_(s.kind) === 'adaptive' || clean_(s.kind) === 'placement';   // #214
      return { set_id: clean_(s.set_id), title: hwTitle_(s), date: dateStr_(s.submitted_at), n: ad ? parseInt(clean_(s.progress), 10) || 0 : rows.length || Number(s.n) || 0, first_try: Number(s.first_try) || 0,
               best: ad ? Number(s.best_score) || 0 : rows.filter(function (r) { return Number(r.best_correct) === 1; }).length, adaptive: ad,
               to_fix: rows.filter(function (r) { return Number(r.best_correct) !== 1 && !isYes_(r.locked); }).length,
               tagged: rows.filter(function (r) { return !!teacherTagText_(r.mistake_type); }).length, placement: clean_(s.kind) === 'placement' };
    }), practice: practiceDays_(c), psets: psHistory_(c), sessions: tsHistory_(c) };
}
/** #46 My history: practice sets (newest first) and Practice-with-teacher sessions, with date + result. */
function psHistory_(c) {
  return dataFilter_(TAB.PRACTICE_SETS, function (r) { return normCode_(r.student_code) === c; }).sort(function (a, b) { return toMs_(b.created_at) - toMs_(a.created_at) || b._row - a._row; }).map(function (r) {
    var d = psDone_(c, clean_(r.pset_id));
    return { pset_id: clean_(r.pset_id), date: dateStr_(r.created_at), title: psSubs_(r).map(subskillName_).join(', '), n: Number(r.n) || 0, done: d.length,
             right1: d.filter(function (a) { return clean_(a.result) === 'right_1'; }).length, status: clean_(r.status) };
  }).filter(function (x) { return x.done || x.status === 'open'; });
}
function tsHistory_(c) {
  return dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c; }).sort(function (a, b) { return toMs_(b.created_at) - toMs_(a.created_at); }).map(function (r) {
    var sid = clean_(r.session_id), d = dataFilter_(TAB.ATTEMPTS, function (a) { return clean_(a.session_id) === sid && clean_(a.status) === 'done' && clean_(a.result) !== 'key_skip'; });
    return { session_id: sid, date: dateStr_(r.created_at), n: d.length, right1: d.filter(function (a) { return clean_(a.result) === 'right_1'; }).length, open: clean_(r.status) === 'open' };
  }).filter(function (x) { return x.n || x.open; });
}
/** Browser call: Open (read-only): the questions + the student's answer, right / wrong — NEVER the key. */
function hwReview(code, setId) {
  cachedReads_();
  var s = requireSet_(code, setId);
  if (!isSubmitted_(s)) throw new Error('SESSION: This set has not been submitted yet.');
  var qs = {}, all = hwTries_(setId); hwQ_(s).forEach(function (q) { qs[q.qid] = q; });
  return { ok: true, set_id: String(setId), title: hwTitle_(s), date: dateStr_(s.submitted_at), items: responsesOf_(setId).filter(function (r) { return qs[clean_(r.qid)]; }).map(function (r) {
    var o = setQuestion_(qs[clean_(r.qid)], Number(r.order) - 1, mcqWho_(normCode_(s.student_code), all.filter(function (t) { return clean_(t.qid) === clean_(r.qid); })));
    o.answer = clean_(r.final_answer); o.first = clean_(r.try1_answer);
    o.status = Number(r.try1_correct) === 1 ? 'right' : Number(r.best_correct) === 1 ? 'fixed' : o.answer === '' ? 'blank' : 'wrong';
    o.tag = teacherTagText_(r.mistake_type);
    o.form = o.status !== 'right' && o.status !== 'blank' && formOnly_(qs[clean_(r.qid)], o.first);   // #85 (BRAIN #73 q3) right value, not simplest form
    return o;
  }) };
}

/* ---- Ask teacher (assignments and practice) ---- */
function asksFor_(ref) {
  var o = {};
  dataFilter_(TAB.ASKS, function (a) { return clean_(a.status) === 'open' && (ref.set_id ? clean_(a.set_id) === ref.set_id : clean_(a.attempt_id) === ref.attempt_id); })
    .forEach(function (a) { o[clean_(a.qid)] = clean_(a.note); });
  return o;
}
/** Browser call: Ask teacher on / off (+ note ≤ ask_note_max). ref = {set_id, qid} (assignment) or {attempt_id} (practice). */
function askTeacher(code, ref, on, note) {
  ref = ref || {};
  var lock = scriptLock_(20000);
  try {
    freshReads_();
    var st = requireStudent_(code), c = normCode_(st.student_code), qid, kind;
    if (ref.set_id) { var s = requireSet_(code, ref.set_id); qid = String(ref.qid || ''); kind = 'assignment'; if (setQids_(s).indexOf(qid) < 0) throw new Error('SESSION: Question not found.'); }
    else { var a = attemptRow_(code, ref.attempt_id); qid = clean_(a.qid); kind = 'practice'; }
    var mine = dataFilter_(TAB.ASKS, function (x) { return normCode_(x.student_code) === c && clean_(x.qid) === qid && (ref.set_id ? clean_(x.set_id) === String(ref.set_id) : clean_(x.attempt_id) === String(ref.attempt_id)); });
    var open = mine.filter(function (x) { return clean_(x.status) === 'open'; })[0], text = String(note || '').slice(0, noteMax_());
    if (on) {
      if (open) dataUpdate_(TAB.ASKS, open._row, { note: txt_(text), at: nowIso_() });
      else dataAppend_(TAB.ASKS, [{ ask_id: newId_('Q'), student_code: c, kind: kind, set_id: txt_(ref.set_id || ''), attempt_id: txt_(ref.attempt_id || ''), qid: qid,
                                     note: txt_(text), at: nowIso_(), status: 'open', resolved_at: '', resolved_by: '' }]);
    } else if (open) dataUpdate_(TAB.ASKS, open._row, { status: 'withdrawn', resolved_at: nowIso_(), resolved_by: 'student' });
    return { ok: true, qid: qid, asked: !!on, note: on ? text : '' };
  } finally { lock.releaseLock(); }
}

/* =========================== teacher =========================== */
function targetsList_() {
  return { students: studentList_().filter(function (s) { return s.active; }).map(function (s) { var o = { id: 'st:' + s.code, name: s.name }; if (s.hide) o.test = 1; return o; }),   // #220 B7 hidden (test) students: in the list but marked, shown only with "Show test students" (was: hidden "Yes" left out, "home" shown)
           classes: classRows_().map(function (c) { return { id: clean_(c.class_id), name: String(c.name || c.class_id), n: codesOf_(c.student_codes).length }; }) };
}
/** qids any of these students has met (practice or assignments). */
function seenBy_(mem) {
  var m = {}, out = {}; mem.forEach(function (c) { m[c] = 1; });
  dataRows_(TAB.ATTEMPTS).forEach(function (a) { if (m[normCode_(a.student_code)]) { var o = out[clean_(a.qid)] = out[clean_(a.qid)] || { ms: 0, who: {} }; o.ms = Math.max(o.ms, toMs_(a.started_at)); o.who[normCode_(a.student_code)] = 1; } });
  dataRows_(TAB.SETS).forEach(function (s) { if (m[normCode_(s.student_code)] && !isSubmitted_(s)) setQids_(s).forEach(function (q) { var o = out[q] = out[q] || { ms: 0, who: {} }; o.ms = Math.max(o.ms, toMs_(s.created_at)); o.who[normCode_(s.student_code)] = 1; }); });
  return out;
}
/** Browser call: Assignment builder data — targets + the tree with live counts per E/M/H (and how many are new for the target). */
/** #92 / #98 an item for a "0580 only" set: that exam, the chosen pack (if any), and not in the paper notes unless notes. */
function hwExamOk_(r, exam, pack, notes) {
  if (clean_(r.exam) !== String(exam)) return false;
  var p = packId_(pack); if (p && String(clean_(r.pack)).split(',').indexOf(p) < 0) return false;
  return !!notes || !clean_(r.in_notes);
}
/** #182 (Brain answer to #164 Q4): an assignment for students all in radians picks radian items as Practice does; any member in
 *  degrees → degrees (the same questions go to everyone, and a degree student never gets a radian item). */
function angOfMembers_(mem) { mem = (mem || []).map(function (m) { return typeof m === 'object' ? (m.code || m.student_code) : m; }).filter(String);
  return mem.length && mem.every(function (c) { return angOf_(c) === 'rad'; }) ? 'rad' : 'deg'; }
function hwBuilder(code, target, fresh, exam, pack, notes) {   // #92 exam '0580' = count / build from the 0580 items only · #98 pack '24', notes = include notes questions
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var mem = target ? resolveTarget_(target).members : [], seen = mem.length ? seenBy_(mem) : {}, cnt = {};
  withAng_(mem.length ? angOfMembers_(mem) : null, function () { return withX_(excludeOfMembers_(mem), livePool_); }).forEach(function (r) {   // #233 left-out items   // #182 the target's angles
    if (exam && !hwExamOk_(r, exam, pack, notes)) return;
    var u = clean_(r.subskill), d = clean_(r.difficulty).toUpperCase(), o = cnt[u] = cnt[u] || { E: 0, M: 0, H: 0, fE: 0, fM: 0, fH: 0 };
    if (o[d] !== undefined) { o[d]++; if (!seen[clean_(r.qid)]) o['f' + d]++; }
  });
  var tree = skillTree_().map(function (t) {
    return { topic: t.topic, name: t.name, skills: t.skills.map(function (k) {
      return { id: k.id, name: k.name, subs: k.subs.map(function (u) { return { id: u.id, name: u.name, count: cnt[u.id] || null }; }) };
    }) };
  });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), targets: targetsList_(), tree: tree, members: mem.length, today: today_(), exam: exam ? String(exam) : '',
           has_exam: questionRows_().some(function (r) { return clean_(r.exam) === '0580'; }), pack: packId_(pack), notes: !!notes,
           packs: exam ? packPresets_().map(function (p) { return { id: p.id, title: p.title, n: p.n }; }) : [],   // #98
           tree2: skillTree_(), path: pathUnion_(mem),   // #190 the Practice-with-teacher picker · #215 a class: every member's path (pickers show only these)
           filters: examPresets_().map(function (x) { return { id: x.id, label: x.label }; }),
           levels: hwLevels_(mem), path_filter: mem.length === 1 ? clean_((findStudent_(memCode_(mem[0])) || {}).path_filter) : '' };   // #226 each row's default level · the 0580 choice only for a 0580 path
}
function memCode_(m) { return normCode_(typeof m === 'object' ? (m.code || m.student_code) : m); }
/** #226 one student: the level of each sub-skill they have started (E / M / H), for the default level of a homework row. */
function hwLevels_(mem) {
  if (!mem || mem.length !== 1) return {};
  var c = memCode_(mem[0]), out = {}, ev = progressEvents_();
  Object.keys(ev).forEach(function (k) { var i = k.indexOf('|'); if (k.slice(0, i) !== c) return; var u = k.slice(i + 1), p = progressOf_(c, u); if (p && (p.n || p.touched)) out[u] = p.level; });
  return out;
}
/** #215 the sub-skills on the paths of these students (a class: all of them), skill-map order. */
function pathUnion_(mem) {
  var on = {}, out = [];
  (mem || []).forEach(function (m) { pathSubskills_(typeof m === 'object' ? (m.code || m.student_code) : m).forEach(function (u) { if (!on[u]) { on[u] = 1; out.push(u); } }); });
  return out;
}
function spread_(n, diffs) { var o = {}; diffs.forEach(function (d, i) { o[d] = Math.floor(n / diffs.length) + (i < n % diffs.length ? 1 : 0); }); return o; }
function seedOf_(str) { var h = 7; String(str).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 2147483646; }); return h + 1; }
function shuffle_(a, seed) { var s = seed; for (var i = a.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
/** Browser call: Pick questions. spec = {target, topics: [{code: sub-skill ID, n, diffs: 'E,M'}]} → per sub-skill: picked +
 *  queue (for Swap). New for every target student first, then met longest ago; n spread over the ticked difficulties; a
 *  difficulty with too few items is filled from the neighbouring one (said in notes). */
function hwPick(code, spec) {
  cachedReads_(); requireTeacher_(code);
  spec = spec || {};
  var T = resolveTarget_(spec.target), seen = seenBy_(T.members), names = {}, pool = withAng_(angOfMembers_(T.members), function () { return withX_(excludeOfMembers_(T.members), livePool_); }), used = {}, usedFam = {},   // #182 radian items for a radians target (as Practice)
       seed = seedOf_(JSON.stringify(spec) + Date.now());
  if (spec.exam) pool = pool.filter(function (r) { return hwExamOk_(r, spec.exam, spec.pack, spec.notes); });   // #92 "0580 only" · #98 pack + notes questions
  studentList_().forEach(function (s) { names[s.code] = String(s.name).split(/\s+/)[0]; });
  var NAME = { E: 'Easy', M: 'Medium', H: 'Hard' }, NB = { E: ['M', 'H'], M: ['E', 'H'], H: ['M', 'E'] };
  var topics = (spec.topics || []).map(function (t) {
    var tc = String(t.code || ''), n = Math.max(1, Math.min(30, Number(t.n) || 1));
    var diffs = String(t.diffs || '').toUpperCase().split(/[^EMH]+/).filter(function (d, i, a) { return d && a.indexOf(d) === i; });
    if (!diffs.length) throw new Error('SESSION: Tick Easy, Medium or Hard for ' + subskillName_(tc) + '.');
    var inT = pool.filter(function (r) { return clean_(r.subskill) === tc && startable_(r); }), rnd = {};   // #51 multi-part: pick whole problems (part 1 = the head)
    shuffle_(inT.slice(), seed).forEach(function (r, i) { rnd[clean_(r.qid)] = i; });
    var queueFor = function (d) {
      return inT.filter(function (r) { return clean_(r.difficulty).toUpperCase() === d && !used[clean_(r.qid)] && !(clean_(r.family) && usedFam[clean_(r.family)]); }).sort(function (a, b) {   // #215 (#213) one item per params.family
        var la = seen[clean_(a.qid)], lb = seen[clean_(b.qid)];
        return (la ? 1 : 0) - (lb ? 1 : 0) || (la ? la.ms : 0) - (lb ? lb.ms : 0) || rnd[clean_(a.qid)] - rnd[clean_(b.qid)];
      });
    };
    var picked = [], take = function (d, k) {
      var q = [], src = queueFor(d); for (var i = 0; i < src.length && q.length < k; i++) { var f = clean_(src[i].family); if (f && usedFam[f]) continue; if (f) usedFam[f] = 1; q.push(src[i]); }
      q.forEach(function (r) { groupRows_(r).forEach(function (x) { used[clean_(x.qid)] = 1; picked.push(x); }); }); return q.length; };
    var want = spread_(n, diffs), got = {}, notes = [];
    diffs.forEach(function (d) { got[d] = take(d, want[d]); });
    diffs.forEach(function (d) {
      var miss = want[d] - got[d], adds = []; if (miss <= 0) return;
      NB[d].forEach(function (nd) { if (miss <= 0) return; var k = take(nd, miss); if (k) { adds.push(k + ' ' + NAME[nd]); miss -= k; } });
      notes.push('only ' + got[d] + ' ' + NAME[d] + ' available' + (adds.length ? ' — ' + adds.join(' + ') + ' added' : '') + (miss > 0 ? ' — ' + miss + ' missing' : ''));
    });
    var item = function (r) {
      var l = seen[clean_(r.qid)], who = l ? Object.keys(l.who).map(function (c) { return names[c] || c; }) : [];
      var g = groupOf_(r);
      return { qid: clean_(r.qid), difficulty: clean_(r.difficulty), type: clean_(r.type), status: l ? 'met by ' + who.join(', ') : 'new for all', preview: qPreview_(clean_(r.qid)),
               part: g ? { k: g.k, n: g.n, group: g.id } : null };   // #51
    };
    var queue = []; diffs.concat(['E', 'M', 'H'].filter(function (d) { return diffs.indexOf(d) < 0; })).forEach(function (d) { queueFor(d).forEach(function (r) { queue.push(item(r)); }); });
    return { code: tc, name: subskillName_(tc), n: n, diffs: diffs.join(','), notes: notes, picked: picked.map(item), queue: queue.slice(0, 20) };
  });
  return { ok: true, target: { id: String(spec.target), title: T.title, members: T.members.length }, topics: topics };
}
function qPreview_(qid) {
  var q = libQuestion_(qid);
  return q ? String(q.stem_html || '').replace(/<svg[\s\S]*?<\/svg>/g, ' [figure] ').replace(/<[^>]+>/g, ' ').replace(/\\[()]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110) : '';
}
/** Browser call: Publish with the frozen list of questions. a = {title, target, topics, qids, available_from, due}. */
function hwPublish(code, a) {
  a = a || {};
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    if (a.mode === 'adaptive') return hwaPublish_(a);                           // #190
    var T = resolveTarget_(a.target), live = {}; livePool_().forEach(function (r) { live[clean_(r.qid)] = 1; });
    var qids = (a.qids || []).map(String).filter(function (q, i, arr) { return live[q] && arr.indexOf(q) === i; });
    if (!qids.length) throw new Error('SESSION: Pick the questions first.');
    var title = String(a.title || '').trim().slice(0, 80) || 'Homework – ' + fmtDate_(new Date(), 'd MMM');
    var from = /^\d{4}-\d{2}-\d{2}$/.test(String(a.available_from || '')) ? String(a.available_from) : today_();
    var due = /^\d{4}-\d{2}-\d{2}$/.test(String(a.due || '')) ? String(a.due) : '';
    if (due && due < from) throw new Error('SESSION: Due is before "available from".');
    var id = newId_('H');
    dataAppend_(TAB.ASSIGNMENTS, [{ assignment_id: id, title: txt_(title), target_type: T.kind, target_id: txt_(T.id), topics: txt_(JSON.stringify(a.topics || [])), qids: txt_(qids.join(',')),
                                     available_from: txt_(from), due: txt_(due), status: 'published', created_at: nowIso_(), created_in: 'app', note: '' }]);
    return { ok: true, assignment_id: id, n: qids.length, title: title, list: hwListCore_() };
  } finally { lock.releaseLock(); }
}
function hwListCore_() {
  var names = {}, hid = {}; studentList_().forEach(function (s) { names[s.code] = s.name; if (s.hide) hid[s.code] = 1; });   // #215 hidden (test) students: their assignments never show here
  var cls = {}; classRows_().forEach(function (c) { cls[clean_(c.class_id)] = String(c.name || c.class_id); });
  var sets = dataRows_(TAB.SETS), resp = {};
  dataRows_(TAB.RESPONSES).forEach(function (r) { (resp[clean_(r.set_id)] = resp[clean_(r.set_id)] || []).push(r); });
  var leftOf = function (s) {                                              // #19 teacher only: the silent leave log of this set
    if (!s) return null;
    if (!isSubmitted_(s)) { var st = parseState_(s); return leaveSummary_(st && st.lv, null, {}); }
    var lv = []; try { lv = clean_(s.leave_log) ? JSON.parse(clean_(s.leave_log)) : []; } catch (e) { lv = []; }
    var right = {}, fin = {}; (resp[clean_(s.set_id)] || []).forEach(function (r) { right[Number(r.order)] = Number(r.try1_correct) === 1; fin[Number(r.order)] = clean_(r.try1_answer); });
    return leaveSummary_(lv, right, fin);
  };
  var list = dataRows_(TAB.ASSIGNMENTS).filter(function (a) { return clean_(a.assignment_id) && clean_(a.status) !== 'deleted' && !plIs_(a) && targetMembers_(a).some(function (c) { return !hid[c]; }); }).map(function (a) {   // #214 placements: on the student's page · #215 not only hidden students
    var aid = clean_(a.assignment_id), mine = sets.filter(function (s) { return clean_(s.assignment_id) === aid; }), ad = hwaIs_(a), sp = ad ? hwaSpec_(a) : null;
    var studs = targetMembers_(a).filter(function (c) { return !hid[c]; }).map(function (c) {
      var s = mine.filter(function (x) { return normCode_(x.student_code) === c; })[0], done = s && isSubmitted_(s);
      var o = { code: c, name: names[c] || c, state: !s ? 'not started' : done ? 'done' : 'in progress', progress: s ? clean_(s.progress) : '',
               first_try: done ? Number(s.first_try) || 0 : null, best: done ? Number(s.best_score) || 0 : null, set_id: s ? clean_(s.set_id) : '', left: ad ? null : leftOf(s) };
      if (ad && s) { o.n = parseInt(clean_(s.progress), 10) || 0; o.subs = hwaTeacherRows_(s); }   // #190 per sub-skill: level reached, score before → after
      return o;
    });
    return { assignment_id: aid, title: String(a.title), n: ad ? sp.total : setQids_(a).length, adaptive: ad, level: ad ? sp.level : '', rows: ad && sp.rows ? sp.rows.length : 0, word: ad && /(^|\|)word$/.test(sp.filter), who: clean_(a.target_type) === 'student' ? names[normCode_(a.target_id)] || clean_(a.target_id) : cls[clean_(a.target_id)] || clean_(a.target_id),
             from: fmtDay_(a.available_from), due: fmtDay_(a.due), status: clean_(a.status), started: mine.length, students: studs,
             done: studs.filter(function (x) { return x.state === 'done'; }).length };
  }).reverse();
  var goals = teacherGoals_().filter(function (g) { return goalMembers_(g.target).some(function (c) { return !hid[c]; }); });   // #219b Daily goals (hidden test students: not here)
  return { current: list.filter(function (a) { return a.status === 'published'; }), past: list.filter(function (a) { return a.status === 'closed'; }),
           goals: goals.filter(function (g) { return !g.ended; }), goals_past: goals.filter(function (g) { return g.ended; }) };
}
/** Browser call: the Assignments list (Current · Past). */
function hwList0_(code, fresh) { if (fresh) freshReads_(); else cachedReads_(); requireTeacher_(code); hwPostIfPending_(null); var l = hwListCore_(); l.ok = true; l.read_at = fmtDate_(new Date(), 'HH:mm:ss'); return l; }
/** Browser call: Close (hidden for students; sets and history stay) · reopen · delete (only while nobody has started it; row kept). */
function hwSetStatus(code, aid, action) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var a = asgRow_(aid); if (!a || clean_(a.status) === 'deleted') throw new Error('SESSION: Assignment not found.');
    if (action === 'delete' && dataFilter_(TAB.SETS, function (s) { return clean_(s.assignment_id) === String(aid); }).length) throw new Error('SESSION: Someone has started it: close it instead.');
    var to = { close: 'closed', reopen: 'published', 'delete': 'deleted' }[action];
    if (!to) throw new Error('SESSION: Unknown action.');
    dataUpdate_(TAB.ASSIGNMENTS, a._row, { status: to });
    var l = hwListCore_(); l.ok = true; l.read_at = fmtDate_(new Date(), 'HH:mm:ss'); return l;
  } finally { lock.releaseLock(); }
}

/* ---- Asked inbox ---- */
function askRef_(x) { return clean_(x.set_id) ? { set_id: clean_(x.set_id), qid: clean_(x.qid) } : { attempt_id: clean_(x.attempt_id), qid: clean_(x.qid) }; }
/** #19 "Mon 30/11 09:12" */
function askWhen_(v) { var ms = toMs_(v); return ms ? fmtDate_(new Date(ms), 'EEE dd/MM HH:mm') : ''; }
function teacherTagText_(v) { var t = clean_(v); if (!t || t === 'Not A Mistake') return ''; var m = (typeof SKILLMAP_ !== 'undefined' && SKILLMAP_.mistakes) || {}; return m[t] || t; }
/** Browser call: open asks, newest first (#19: with the time asked; showDone = also the ones marked Done, newest first). */
function asksInbox0_(code, fresh, showDone) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var names = {}; studentList_().forEach(function (s) { names[s.code] = s.name; });
  var sets = {}; dataRows_(TAB.SETS).forEach(function (s) { sets[clean_(s.set_id)] = s; });
  var row = function (a) {
    var r = questionRow_(clean_(a.qid)) || {}, s = sets[clean_(a.set_id)];
    return { ask_id: clean_(a.ask_id), student: names[normCode_(a.student_code)] || clean_(a.student_code), student_code: normCode_(a.student_code), qid: clean_(a.qid),
             subskill: subskillName_(clean_(r.subskill)), difficulty: clean_(r.difficulty), note: clean_(a.note), date: dateStr_(a.at), ms: toMs_(a.at),
             where: clean_(a.kind) === 'assignment' ? hwTitle_(s) : clean_(a.kind) === 'key_skip' ? 'Key problem · Practice with teacher' : 'Practice', ref: askRef_(a), when: askWhen_(a.at),
             done: clean_(a.status) === 'resolved', done_when: askWhen_(a.resolved_at), done_ms: toMs_(a.resolved_at) };
  };
  var all = dataRows_(TAB.ASKS), out = { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), show_done: !!showDone,
    asks: all.filter(function (a) { return clean_(a.status) === 'open'; }).map(row).sort(function (x, y) { return y.ms - x.ms; }),
    n_done: all.filter(function (a) { return clean_(a.status) === 'resolved'; }).length };
  if (showDone) out.done = all.filter(function (a) { return clean_(a.status) === 'resolved'; }).map(row).sort(function (x, y) { return y.done_ms - x.done_ms || y.ms - x.ms; }).slice(0, 100);
  return out;
}
/** Browser call: Done ✓ (or reopen) one ask — kept in the Sheet (status resolved, resolved_by teacher). */
function resolveAsk(code, askId, reopen, showDone) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var a = dataFind_(TAB.ASKS, function (x) { return clean_(x.ask_id) === String(askId); }); if (!a) throw new Error('SESSION: Not found.');
    dataUpdate_(TAB.ASKS, a._row, reopen ? { status: 'open', resolved_at: '', resolved_by: '' } : { status: 'resolved', resolved_at: nowIso_(), resolved_by: 'teacher' });
    return asksInbox(code, true, showDone);
  } finally { lock.releaseLock(); }
}

/** #88 (SML v0.24.1 #129) Browser call: Checked ✓ — ONE per question per student. on = true writes checked_at / checked_by on
 *  EVERY answer of the student to that question (practice Attempts + assignment Responses) and resolves the open Asks
 *  (resolved_by = checked); on = false (Undo) clears them and opens again only the Asks the check resolved. A newer answer
 *  after the check has no checked_at → shows unchecked. */
function checkQuestion(code, student, qid, on) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), q = String(qid || ''); if (!findStudent_(c)) throw new Error('SESSION: Student not found.');
    var at = on ? nowIso_() : '', by = on ? 'teacher' : '', n = 0, asks = 0;
    dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.qid) === q && clean_(a.status) === 'done' && clean_(a.kind) !== 'assignment'; })
      .forEach(function (a) { if (!!clean_(a.checked_at) !== !!on) { dataUpdate_(TAB.ATTEMPTS, a._row, { checked_at: at, checked_by: by }); n++; } });
    dataFilter_(TAB.RESPONSES, function (r) { return normCode_(r.student_code) === c && clean_(r.qid) === q; })
      .forEach(function (r) { if (!!clean_(r.checked_at) !== !!on) { dataUpdate_(TAB.RESPONSES, r._row, { checked_at: at, checked_by: by }); n++; } });
    dataFilter_(TAB.ASKS, function (a) { return normCode_(a.student_code) === c && clean_(a.qid) === q; }).forEach(function (a) {
      if (on && clean_(a.status) === 'open') { dataUpdate_(TAB.ASKS, a._row, { status: 'resolved', resolved_at: nowIso_(), resolved_by: 'checked' }); asks++; }
      if (!on && clean_(a.status) === 'resolved' && clean_(a.resolved_by) === 'checked') { dataUpdate_(TAB.ASKS, a._row, { status: 'open', resolved_at: '', resolved_by: '' }); asks++; }
    });
    return { ok: true, on: !!on, student: c, qid: q, n: n, asks: asks };
  } finally { lock.releaseLock(); }
}
/** #88 checked state of (student, question): the NEWEST answer carries checked_at (a newer answer after the check = unchecked). */
function checkedMap_(codes) {
  var mem = {}, last = {}; (codes || []).forEach(function (c) { mem[c] = 1; });
  var see = function (c, qid, ms, ck) { var k = c + '|' + qid; if (!last[k] || ms >= last[k].ms) last[k] = { ms: ms, ck: ck }; };
  dataRows_(TAB.ATTEMPTS).forEach(function (a) { var c = normCode_(a.student_code); if (mem[c] && clean_(a.status) === 'done' && clean_(a.kind) !== 'assignment') see(c, clean_(a.qid), toMs_(a.finished_at), !!clean_(a.checked_at)); });
  dataRows_(TAB.RESPONSES).forEach(function (r) { var c = normCode_(r.student_code); if (mem[c]) see(c, clean_(r.qid), toMs_(r.fixed_at) || toMs_(r.submitted_at), !!clean_(r.checked_at)); });
  var out = {}; Object.keys(last).forEach(function (k) { out[k] = last[k].ck; }); return out;
}
/** Browser call (#42, from SML #111): Resolve / Resolve all in the Go over bar — many asks at once (reopen = Undo). */
function resolveAsks(code, ids, reopen) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var want = {}, n = 0; (ids || []).slice(0, 500).forEach(function (x) { want[String(x)] = 1; });
    dataRows_(TAB.ASKS).forEach(function (a) {
      if (!want[clean_(a.ask_id)]) return;
      var st = clean_(a.status);
      if (!reopen && st === 'open') { dataUpdate_(TAB.ASKS, a._row, { status: 'resolved', resolved_at: nowIso_(), resolved_by: 'teacher' }); n++; }
      if (reopen && st === 'resolved') { dataUpdate_(TAB.ASKS, a._row, { status: 'open', resolved_at: '', resolved_by: '' }); n++; }
    });
    return { ok: true, n: n, reopen: !!reopen };
  } finally { lock.releaseLock(); }
}

/* ---- Go over ---- */
/** The order rule of "What to go over" (SAT spec §9) — the ONE place to change it: questions somebody got wrong on the
 *  first try first (most students wrong first; one student: still wrong before fixed), then asked, then slow, then the rest. */
function priorityOrder_(rows, single) {
  rows.forEach(function (r) { r.group = r.wrong1 > 0 ? 1 : r.asks > 0 ? 2 : r.slow > 0 ? 3 : 4; });
  return rows.sort(function (a, b) {                                      // #88 (SML #129) newest first inside a group (a class: most wrong first, then newest)
    return a.group - b.group || (single ? 0 : b.wrong1 - a.wrong1) || (b.date_ms || 0) - (a.date_ms || 0) || (single ? b.still - a.still : 0) || b.asks - a.asks || b.extra - a.extra || b.slow - a.slow || (a.qid < b.qid ? -1 : 1);
  });
}
/** Browser call: Go over — target = 'all' | class id | 'st:CODE'; scope = 'a:<assignment id>' | 'd7' | 'd30' | 'all'.
 *  Assignments: each student's answer (first try + fixes). Date scopes add Practice answers (path, review, with teacher). */
function goOver0_(code, target, scope, fresh) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code); hwPostIfPending_(null);
  target = String(target || 'all');
  var T = target === 'all' ? { kind: 'all', id: 'all', title: 'All students', members: studentList_().filter(function (s) { return s.active && s.hide !== 'all'; }).map(function (s) { return s.code; }) } : resolveTarget_(target);
  var mem = {}, names = {}; T.members.forEach(function (c) { mem[c] = 1; }); studentList_().forEach(function (s) { names[s.code] = s.name; });
  var asg = dataRows_(TAB.ASSIGNMENTS).filter(function (a) { return clean_(a.status) !== 'deleted' && targetMembers_(a).some(function (c) { return mem[c]; }); });
  scope = String(scope || (asg.length ? 'a:' + clean_(asg[asg.length - 1].assignment_id) : 'd7'));
  var now = Date.now(), days = scope === 'all' ? 1e6 : Number(scope.replace(/\D/g, '')) || 7, inDays = function (ms) { return now - ms <= days * 86400000; };
  var byA = scope.indexOf('a:') === 0 ? scope.slice(2) : '', byX = scope.indexOf('x:') === 0 ? scope.slice(2) : '';   // #230 E14 one set: x:hw:<set> · x:ps:<pset> · x:teacher:<session> · x:day:<yyyy-MM-dd> (own practice)
  var sets = {}; dataRows_(TAB.SETS).forEach(function (s) { if (mem[normCode_(s.student_code)] && (isSubmitted_(s) || (byA && clean_(s.kind) === 'adaptive')) && (byA ? clean_(s.assignment_id) === byA : inDays(toMs_(s.submitted_at)))) sets[clean_(s.set_id)] = s; });
  var asks = {}; dataRows_(TAB.ASKS).forEach(function (a) { if (clean_(a.status) === 'open') asks[clean_(a.set_id) ? 's|' + clean_(a.set_id) + '|' + clean_(a.qid) : 'a|' + clean_(a.attempt_id)] = a; });
  var tries = {}; dataRows_(TAB.TRIES).forEach(function (t) { var k = clean_(t.set_id) ? 's|' + clean_(t.set_id) + '|' + clean_(t.qid) : 'a|' + clean_(t.attempt_id); (tries[k] = tries[k] || []).push(t); });
  var byQ = {}, add = function (qid, st) {
    var Q = questionRow_(qid) || {}, o = byQ[qid] = byQ[qid] || { qid: qid, subskill: clean_(Q.subskill), difficulty: clean_(Q.difficulty), type: clean_(Q.type),
                                                                  n: 0, wrong1: 0, still: 0, asks: 0, extra: 0, slow: 0, students: [] };
    if (st.ref && o.students.some(function (x) { return x.code === st.code && JSON.stringify(x.ref) === JSON.stringify(st.ref); })) return;   // #88 the same answer once
    o.n++; if (!st.open && !st.right1) o.wrong1++; if (!st.open && !st.best) o.still++; if (st.ask) o.asks++; o.extra += Math.max(0, st.n_tries - 1); if (st.pace === 'slow') o.slow++;
    st.ck = !!ckm[st.code + '|' + qid]; o.date_ms = Math.max(o.date_ms || 0, st.date_ms || 0);
    o.students.push(st);
  };
  var ckm = checkedMap_(T.members);
  var tl = function (k) { return (tries[k] || []).sort(function (a, b) { return Number(a.try_no) - Number(b.try_no); }).map(function (t) { return { a: ansShow_(clean_(t.qid), clean_(t.answer)), ok: isYes_(t.correct), tag: clean_(t.mistake_type) }; }); };   // #57 proof ids → words
  var addResp = function (r, s) {
    var k = 's|' + clean_(r.set_id) + '|' + clean_(r.qid), ask = asks[k];
    add(clean_(r.qid), { code: normCode_(r.student_code), name: names[normCode_(r.student_code)] || clean_(r.student_code), where: hwTitle_(s), date: dateStr_(r.submitted_at), date_ms: toMs_(r.submitted_at), day: shortDay_(r.submitted_at),
                         ref: { set_id: clean_(r.set_id), qid: clean_(r.qid) }, tries: tl(k), right1: Number(r.try1_correct) === 1, best: Number(r.best_correct) === 1,
                         n_tries: Number(r.n_tries) || 0, locked: isYes_(r.locked), time_s: Math.round(timeOf_(r)), pace: clean_(r.pace),
                         ask: !!ask, ask_note: ask ? clean_(ask.note) : '', ask_id: ask ? clean_(ask.ask_id) : '', ask_when: ask ? askWhen_(ask.at) : '', auto: clean_(r.mistake_auto),
                         mistake_type: clean_(r.mistake_type), mistake_note: clean_(r.mistake_note),
                         left: Number(r.left_n) ? { n: Number(r.left_n), sec: Number(r.left_sec) || 0, long: (Number(r.left_max_sec) || 0) >= leaveFlag_(), warn: Number(r.left_warn) === 1 } : null });
  };
  if (!byX) dataRows_(TAB.RESPONSES).forEach(function (r) { var s = sets[clean_(r.set_id)]; if (s) addResp(r, s); });
  var addAtt = function (a) {
    var k = 'a|' + clean_(a.attempt_id), ask = asks[k], res = clean_(a.result), open = clean_(a.status) === 'open';
    add(clean_(a.qid), { code: normCode_(a.student_code), name: names[normCode_(a.student_code)] || clean_(a.student_code), where: (clean_(a.kind) === 'teacher' ? 'Practice with teacher' : clean_(a.kind) === 'homework' ? 'Homework' : 'Practice') + (open ? ' · still working' : ''),
                         date: dateStr_(open ? a.started_at : a.finished_at), date_ms: toMs_(open ? a.started_at : a.finished_at), day: shortDay_(open ? a.started_at : a.finished_at), ref: { attempt_id: clean_(a.attempt_id), qid: clean_(a.qid) }, tries: tl(k), right1: res === 'right_1' || res === 'right_slow', best: res !== 'wrong_2', open: open,
                         n_tries: Number(a.n_tries) || 0, locked: res === 'wrong_2', time_s: Math.round(timeOf_(a)), pace: clean_(a.pace),
                         ask: !!ask, ask_note: ask ? clean_(ask.note) : '', ask_id: ask ? clean_(ask.ask_id) : '', ask_when: ask ? askWhen_(ask.at) : '', auto: (tl(k).filter(function (t) { return !t.ok; })[0] || {}).tag || '',
                         mistake_type: clean_(a.mistake_type_teacher), mistake_note: clean_(a.mistake_note), away: Math.round(Number(a.away_sec) || 0) });   // #230 F away as a note
  };
  if (byA) dataRows_(TAB.ATTEMPTS).forEach(function (a) {                       // #190 an adaptive homework: its answers are Attempts
    var m = /^hw:(.+)$/.exec(clean_(a.scope));
    if (m && sets[m[1]] && clean_(a.kind) === 'homework' && clean_(a.status) === 'done') addAtt(a);
  });
  var inX = function (a) {
    if (/^day:/.test(byX)) { var k = clean_(a.kind); return (k === 'practice' || k === 'review' || k === '') && !clean_(a.session_id) && !/^ps:/.test(clean_(a.scope)) && fmtDate_(new Date(toMs_(a.finished_at)), 'yyyy-MM-dd') === byX.slice(4); }
    return clean_(a.scope) === byX;
  };
  if (byX) dataRows_(TAB.ATTEMPTS).forEach(function (a) {                         // #230 one set's answers (wrong / asked / slow, as below)
    if (!mem[normCode_(a.student_code)] || clean_(a.status) !== 'done' || !inX(a)) return;
    if (clean_(a.result) === 'right_1' && !asks['a|' + clean_(a.attempt_id)] && clean_(a.pace) !== 'slow') return;
    addAtt(a);
  });
  if (!byA && !byX) dataRows_(TAB.ATTEMPTS).forEach(function (a) {
    var ask = asks['a|' + clean_(a.attempt_id)], res = clean_(a.result), open = clean_(a.status) === 'open';
    if (!mem[normCode_(a.student_code)] || clean_(a.kind) === 'assignment' || (open ? !ask : clean_(a.status) !== 'done') || !inDays(toMs_(open ? a.started_at : a.finished_at))) return;
    if (res === 'right_1' && !ask && clean_(a.pace) !== 'slow') return;                      // practice: only what needs explaining
    addAtt(a);
  });
  // #88 (SML #129) every OPEN Ask of these students, whatever the scope / a later answer: only that question, its own set for Resolve
  if (!byX) Object.keys(asks).forEach(function (k) {
    var x = asks[k]; if (!mem[normCode_(x.student_code)] || clean_(x.kind) === 'key_skip') return;   // a key problem is the teacher's note (Asked list), not the student's question
    if (clean_(x.set_id)) { var s = setRow_(clean_(x.set_id)); if (!s || !isSubmitted_(s)) return;
      var r = dataFind_(TAB.RESPONSES, function (y) { return clean_(y.set_id) === clean_(x.set_id) && clean_(y.qid) === clean_(x.qid); }); if (r) addResp(r, s); }
    else { var a = dataFind_(TAB.ATTEMPTS, function (y) { return clean_(y.attempt_id) === clean_(x.attempt_id); }); if (a && clean_(a.kind) !== 'assignment') addAtt(a); }
  });
  var rows = priorityOrder_(Object.keys(byQ).map(function (k) { return byQ[k]; }), T.members.length === 1);
  rows.forEach(function (r) {
    r.subskill_name = subskillName_(r.subskill); r.day = r.date_ms ? shortDay_(new Date(r.date_ms)) : ''; r.ck = r.students.length > 0 && r.students.every(function (s) { return s.ck; });   // #88
    var b = [r.wrong1 + ' of ' + r.n + ' wrong'];
    if (r.asks) b.push(r.asks + ' asked'); if (r.extra) b.push(r.extra + ' extra tries'); if (r.slow) b.push(r.slow + ' slow');
    r.summary = b.join(' · ');
  });
  var scopes = [{ id: 'd7', label: 'Last 7 days' }, { id: 'd30', label: 'Last 30 days' }, { id: 'all', label: 'All time' }];
  asg.slice().reverse().forEach(function (a) { scopes.push({ id: 'a:' + clean_(a.assignment_id), label: 'Assignment · ' + String(a.title) }); });
  teacherGoals_().forEach(function (g) { if (goalMembers_(g.target).some(function (c) { return mem[c]; })) scopes.push({ id: 'a:' + g.goal_id, label: GOAL_LABEL + ' · ' + g.per + ' · ' + g.who }); });   // #219b every set of the goal
  var targets = targetsList_(); targets.students = targets.students.filter(function (s) { return !s.test; });   // Go over: as before #220 (test students only through their own target)
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), target: { id: T.id === 'all' ? 'all' : (T.kind === 'student' ? 'st:' + T.id : T.id), title: T.title },
           targets: targets, scope: scope, scopes: scopes, rows: rows };
}
/** Browser call: the question panel of Go over — the question as students saw it + key + hint (teacher only; Show answer is
 *  instant from this) + the mistake options (Settings mistake_types, then the sub-skill's skill-map tags). */
function goQuestion(code, qid, student) {
  cachedReads_(); requireTeacher_(code);
  var q = libQuestion_(String(qid)); if (!q) throw new Error('SESSION: Question not found.');
  var r = questionRow_(q.qid) || {}, sub = clean_(r.subskill), c = student ? normCode_(student) : '';   // #286 one student's row: the choices as that student saw them
  var who = c ? mcqWho_(c, dataFilter_(TAB.TRIES, function (t) { return clean_(t.qid) === q.qid && normCode_(t.student_code) === c; }).slice(-1)) : '';
  return { ok: true, q: clientQuestion_(q, who), qid: q.qid, subskill: subskillName_(sub), difficulty: clean_(r.difficulty), answer: answerText_(q, who), hint_html: q.hint_html || '',
           mistakes: mistakeOptions_(sub), khan: khanTeacher_(sub) };
}
function mistakeOptions_(sub) {
  var types = String(getSettings_().mistake_types || '').split(/\s*;\s*/).filter(String), map = (typeof SKILLMAP_ !== 'undefined' && SKILLMAP_) || { rows: [], mistakes: {} };
  var row = map.rows.filter(function (x) { return x.subskill === sub; })[0], tags = ((row && row.mistakes) || []).map(function (k) { return { id: k, text: (map.mistakes || {})[k] || k }; });
  return { types: types, tags: tags };
}
/** Browser call: tag one wrong answer with a mistake type (or '' to clear). ref = {set_id, qid} | {attempt_id}. A tag resolves
 *  the open Ask of that answer (Undo = tag '' with undo_ask); a real mistake (not "Not A Mistake") puts the item in Review. */
function tagMistake(code, ref, type, note, undoAsk) {
  ref = ref || {};
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    type = String(type || '').trim();
    var row, tab, c, qid, sub, aid;
    if (ref.set_id) { row = dataFind_(TAB.RESPONSES, function (r) { return clean_(r.set_id) === String(ref.set_id) && clean_(r.qid) === String(ref.qid); }); tab = TAB.RESPONSES; }
    else { row = dataFind_(TAB.ATTEMPTS, function (r) { return clean_(r.attempt_id) === String(ref.attempt_id); }); tab = TAB.ATTEMPTS; }
    if (!row) throw new Error('SESSION: Answer not found.');
    c = normCode_(row.student_code); qid = clean_(row.qid); sub = clean_(row.subskill); aid = tab === TAB.RESPONSES ? clean_(row.attempt_id) : clean_(row.attempt_id);
    var ok = mistakeOptions_(sub);
    if (type && ok.types.indexOf(type) < 0 && !ok.tags.some(function (t) { return t.id === type; })) throw new Error('SESSION: Unknown mistake type.');
    var f = { mistake_note: txt_(String(note === undefined || note === null ? clean_(row.mistake_note) : note).slice(0, 300)), tagged_at: type ? nowIso_() : '' };
    if (tab === TAB.RESPONSES) { f.mistake_type = txt_(type); f.tagged_in = type ? 'app' : ''; } else f.mistake_type_teacher = txt_(type);
    dataUpdate_(tab, row._row, f);
    var askRows = dataFilter_(TAB.ASKS, function (x) { return ref.set_id ? clean_(x.set_id) === String(ref.set_id) && clean_(x.qid) === qid : clean_(x.attempt_id) === String(ref.attempt_id); });
    var resolved = false, reopened = false;
    askRows.forEach(function (x) {
      if (type && clean_(x.status) === 'open') { dataUpdate_(TAB.ASKS, x._row, { status: 'resolved', resolved_at: nowIso_(), resolved_by: 'tag' }); resolved = true; }
      if (undoAsk && clean_(x.status) === 'resolved' && clean_(x.resolved_by) === 'tag') { dataUpdate_(TAB.ASKS, x._row, { status: 'open', resolved_at: '', resolved_by: '' }); reopened = true; }
    });
    var added = false;
    if (type && type !== 'Not A Mistake' && !openReview_(c).some(function (r) { return clean_(r.qid) === qid; })) {
      dataAppend_(TAB.REVIEW, [{ student_code: c, qid: qid, subskill: txt_(sub), attempt_id: txt_(aid), reason: 'tagged', added_at: nowIso_(), status: 'open', note: txt_(type) }]);
      added = true;
    }
    return { ok: true, type: type, review_added: added, ask_resolved: resolved, ask_reopened: reopened };
  } finally { lock.releaseLock(); }
}
