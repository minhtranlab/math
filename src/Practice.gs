/**
 * MSB — student calls (spec §2.1, §5). One question at a time:
 *   nextQuestion → an Attempts row (status open) + the question (whitelisted) + its answer spec ENCODED for this attempt
 *   → the browser shows ✓/✗ at once (same rules: Grade.gs) → submitTry stores the try and re-grades it (truth)
 *   → after a right try or the 2nd wrong try the attempt is done: step credit (pilot progression), review list.
 * useHint logs every hint press (Hints tab + Attempts.hint_used); a hint never changes the step (Settings.hint_counts).
 * Levels / mastery status per sub-skill come in the next ticket; the step credit of each attempt is already stored.
 */

/* ---------------- path ---------------- */
/** Sub-skill IDs on the student's path (ticked skill → all its sub-skills), in skill-map order. */
function pathSubskills_(code) {
  var idx = skillIdx_(), want = {};
  dataFilter_(TAB.PATHS, function (r) { return normCode_(r.student_code) === normCode_(code) && clean_(r.active || 'Yes') !== 'No'; }).forEach(function (r) {
    var id = clean_(r.target_id), type = clean_(r.target_type).toLowerCase();
    if (type === 'skill' || (!idx.sub[id] && idx.skill[id])) Object.keys(idx.subOf).forEach(function (u) { if (idx.subOf[u] === id) want[u] = 1; });
    else if (idx.sub[id]) want[id] = 1;
  });
  return Object.keys(want).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
}
/** #79 Path v2: the path is ON unless the teacher switched it off (Students.path_on = No). Active = on AND something ticked;
 *  an empty path behaves like Off (Home shows every topic). */
function pathOn_(code) { var st = findStudent_(code); return !st || clean_(st.path_on) !== 'No'; }
function pathActive_(code) {
  var subs = pathOn_(code) ? pathSubskills_(code) : [];
  if (POOL_F && subs.length) { var live = liveBySub_(); subs = subs.filter(function (u) { return live[u]; }); }   // #92 filter on: a sub-skill with no matching live item is hidden
  return subs;
}
function attemptsOf_(code) { var c = normCode_(code); return dataFilter_(TAB.ATTEMPTS, function (r) { return normCode_(r.student_code) === c; }); }
function openReview_(code) {
  var c = normCode_(code);
  return dataFilter_(TAB.REVIEW, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'open'; });
}

/** Live items per sub-skill: {sub: n}. */
function liveBySub_() { var o = {}; livePool_().forEach(function (r) { var u = clean_(r.subskill); o[u] = (o[u] || 0) + 1; }); return o; }
/** The path with each sub-skill's progress, in skill-map order, and per-skill "x of y solid". */
function pathProgress_(code) {
  var subs = pathActive_(code), live = liveBySub_(), idx = skillIdx_();
  var path = subs.map(function (u) {
    var p = progressOf_(code, u);
    return { id: u, name: subskillName_(u), skill_id: idx.subOf[u], skill: skillName_(idx.subOf[u]), n_live: live[u] || 0, n_done: p.n, n_right1: p.right1,
             status: p.status, level: p.level, steps: p.steps, need: p.need, solid: p.solid, position: p.position, label: progressLabel_(p), khan: khanStudent_(u), n_ex: nExamples_(u) };
  });
  var skills = [], last = null;
  path.forEach(function (p) { if (!last || last.id !== p.skill_id) { last = { id: p.skill_id, name: p.skill, n: 0, solid: 0 }; skills.push(last); } last.n++; if (p.solid) last.solid++; });
  return { path: path, skills: skills };
}
/** Home Practice = one sub-skill at a time: the first sub-skill of the path (skill-map order) that is not solid and has
 *  live questions. null when every such sub-skill is solid (or none has questions). */
function nextPathSub_(path) {
  var rk = skillIdx_().rank, ord = skillIdx_().order;                 // #79: by rank (easy → hard), then skill-map order
  var p = path.filter(function (x) { return !x.solid && x.n_live; }).sort(function (a, b) {
    var ra = rk[a.id] === undefined ? 999 : rk[a.id], rb = rk[b.id] === undefined ? 999 : rk[b.id];
    return ra - rb || (ord[a.id] || 999) - (ord[b.id] || 999); });
  return p.length ? p[0].id : null;
}
/** #79 Path off (or empty): Continue = the sub-skill practised last (with live questions). */
function lastPracticedSub_(att) {
  var live = liveBySub_(), a = att.filter(function (x) { return practiceKinds_(x) && live[clean_(x.subskill)]; })
    .sort(function (x, y) { return toMs_(y.finished_at) - toMs_(x.finished_at) || y._row - x._row; })[0];
  return a ? clean_(a.subskill) : null;
}

/** Browser call: the home page data. #92: with the student's path filter (GCSE 0580) — the tree, Continue and the path. */
function homeData0_(code) { cachedReads_(); return withStu_(code, studentFilter_(code), function () { return homeData_(code); }); }   // #164 angles
function homeData_(code) {
  var st = requireStudent_(code); goalSyncIfNeeded_(normCode_(st.student_code)); hwPostIfPending_([st.student_code]);   // #219b close past Daily goal periods first
  var pp = pathProgress_(code), att = attemptsOf_(code).filter(function (a) { return clean_(a.status) === 'done'; });
  var rv = openReview_(code).map(function (r) { return { qid: clean_(r.qid), subskill: subskillName_(clean_(r.subskill)), added: dateStr_(r.added_at) }; });
  var on = pp.path.length > 0, nx = on ? nextPathSub_(pp.path) : lastPracticedSub_(att), ts = tsOpenFor_(code);
  var po = psOpenFor_(code);
  return { teacher_open: ts ? tsCard_(ts, code) : null, goals: goalCardsFor_(normCode_(st.student_code)), assigned: hwCards_(code),   // #219b the Daily goal card(s)
           name: String(st.name || ''), path: pp.path, skills: pp.skills, next: nx, next_name: nx ? subskillName_(nx) : '',
           path_on: on, cont: nx ? { id: nx, name: subskillName_(nx), why: on ? 'path' : 'last', all_solid: false } : (on ? { id: '', name: '', why: 'path', all_solid: true } : null),   // #79
           review: rv, n_done: att.length, pset_open: po ? psCard_(po, code) : null, tree: practiceTree_(code, on ? pp.path.map(function (p) { return p.id; }) : null), sizes: PS_SIZES };   // #46: no "sample questions" home
}

/* ---------------- one question ---------------- */
function attemptRow_(code, attemptId) {
  var a = dataFind_(TAB.ATTEMPTS, function (r) { return clean_(r.attempt_id) === String(attemptId); });
  if (!a || normCode_(a.student_code) !== normCode_(code)) throw new Error('SESSION: This question was not found. Go back to Home.');
  return a;
}
/** #263 (#253 review 7) an index attempt_id → its tries, built once per copy of the Tries tab (it was a scan of the whole tab
 *  per call, inside loops over a student's attempts). A new copy (re-read) or a new row (append) → built again. */
var _triesIdx = null;
function triesOf_(attemptId) {
  var rows = dataRows_(TAB.TRIES);
  if (!_triesIdx || _triesIdx.rows !== rows || _triesIdx.n !== rows.length) {
    var m = {}; rows.forEach(function (r) { var k = clean_(r.attempt_id); (m[k] = m[k] || []).push(r); });
    _triesIdx = { rows: rows, n: rows.length, m: m };
  }
  return (_triesIdx.m[String(attemptId)] || []).slice().sort(function (a, b) { return Number(a.try_no) - Number(b.try_no); });
}
/** Tries per question: Practice 2 (max_tries) · Practice with teacher: no limit (#42, BRAIN §5 #69 — Next only after a right
 *  answer, the teacher's Show answer or Skip; MCQ: each choice once). */
var TS_TRIES = 99;
function maxTries_(a) {
  var st = getSettings_();
  if (a && clean_(a.kind) === 'teacher') return TS_TRIES;                     // #42 (SML #112/#114): in a session the question stays open until right
  return Math.max(1, Number(st.max_tries) || 2);
}

/** #172 (Minh 08/12) Practice with teacher: the student's question card never names the topic / skill / sub-skill (it is
 *  almost a hint) — no sub-skill line, no radian variant name, no Example / Learn on Khan (their titles name the skill). */
function hideSkill_(p) {
  p.ex_a = p.n_ex ? 1 : 0;                                                   // #217 C an example exists (opened by the attempt, never by name)
  p.subskill = ''; p.khan = []; p.n_ex = 0; p.sub_id = ''; p.hide_skill = true;
  if (p.q) { delete p.q.rad_name; }
  return p;
}
/** The open question payload (also used to resume after a reload). */
function questionPayload_(a, q, scope) {
  if (clean_(a.kind) === 'teacher') return hideSkill_(questionPayload0_(a, q, scope));
  if (hwKind_(a)) return hwaPayload_(questionPayload0_(a, q, scope));   // #190 / #207b-2 · #214 placement
  return questionPayload0_(a, q, scope);
}
/** #190 an adaptive homework question: no skill names while answering (#207b-2), no hint (an assignment's rule). */
function hwaPayload_(p) { hideSkill_(p); p.hw = true; if (p.q) p.q.has_hint = false; p.hint_html = ''; p.hint_pre = ''; return p;
}
function questionPayload0_(a, q, scope) {
  var t0 = triesOf_(a.attempt_id), who = mcqWho_(clean_(a.student_code), t0), tries = t0.map(function (t) { return { try_no: Number(t.try_no), answer: clean_(t.answer), correct: isYes_(t.correct) }; });
  return { ok: true, attempt_id: clean_(a.attempt_id), scope: scope, q: clientQuestion_(q, who), subskill: subskillName_(clean_(a.subskill)),
           k: encKey_(answerSpec_(q), clean_(a.attempt_id) + '|' + q.qid), max_tries: maxTries_(a), tries: tries,
           marked: isYes_(a.marked),   // #216 ⚑
           hint_used: isYes_(a.hint_used), hint_html: isYes_(a.hint_used) ? (q.hint_html || '') : '', hint_pre: q.hint_html || '', khan: khanStudent_(clean_(a.subskill)),   // #215 the hint comes with the question (shown on Hint, every press still logged)
           sub_id: clean_(a.subskill), n_ex: nExamples_(clean_(a.subskill)), lv: clean_(a.difficulty).toUpperCase() };   // #46 lv → ★ on the question bar            // #23 Example box + "See example"
}

/** #77: what a save / Next always needs and never writes — the open spreadsheet + the reference snapshots (Questions,
 *  Skills, Settings, Students: versioned, safe without the lock) — BEFORE the lock, so the lock is held for less time when
 *  several students press Check together. The per-answer tabs (Attempts, Tries, …) are still read under the lock (#37). */
function preLock_() {
  try { dataOpen_(); getSettings_(); skillIdx_(); questionRows_(); batchLive_(); dataRows_(TAB.STUDENTS); } catch (e) {}
}

/** Browser call. opts: {subskill: id} one sub-skill · {review: true} the review list · {} the path (or the samples).
 *  An attempt still open in the same scope is returned again (reload / back button never makes a new one). */
function nextQuestion(code, opts) {
  figHave_(opts);                                                             // #275 the images the page holds
  profStart_(); var t0 = Date.now(); _lockWait = 0;
  preLock_(); profMark_('prelock');
  var lock = scriptLock_(20000); profMark_('lock');
  try { var out = nextQuestion_(code, opts || {}); out._ms = Date.now() - t0; out._t = profOut_();
        perfLog_({ role: 'server', fn: 'nextQuestion', ms: out._ms, lock_ms: _lockWait, path: perfScope_(opts) + (opts && opts.confirm ? ' confirm' : opts && opts.show ? ' show' : out.ok ? '' : ' none'), session: opts && opts.teacher || '' });   // #239
        return out; } finally { lock.releaseLock(); }   // _ms: server time (speed checks)
}
/** #239 the scope of a call for Perf_Log */
function perfScope_(o) { o = o || {}; return o.teacher ? 'teacher' : o.hw ? 'hw' : o.pset ? 'practice set' : o.review ? 'review' : 'practice'; }
/** Browser call (#71, the SML #123 pattern): the CONTENT of the question Next would open — no key, no attempt, nothing
 *  written, no lock — so the page can show it at once on Next. The real Next (nextQuestion) still decides under the lock;
 *  the page swaps if it picks something else. opts = the scope + after (the open question's qid). */
function peekNext(code, opts) {
  figHave_(opts);                                                             // #275
  var o = {}; Object.keys(opts || {}).forEach(function (k) { o[k] = opts[k]; }); o.dry = true; delete o.from; var t0 = Date.now();
  try { var pv = o.teacher ? tsPlanV_(code) : 0, r = nextQuestion_(code, o); if (o.teacher && r && r.ok) r.pv = pv; if (o.teacher) perfLog_({ role: 'server', fn: 'peekNext', ms: Date.now() - t0, path: 'teacher', session: o.teacher }); return r; }   // #239
  catch (e) { return { ok: false, msg: String(e && e.message || e) }; }
}
/** #226b / #226c (Minh 12/12 22:40 — FAST AND CORRECT, NEVER SWAP) placement + adaptive homework: the SERVER prepares the
 *  next question with the real algorithm for EACH outcome of the open one — right 1st try fast / normal / slow, right on a later
 *  try, wrong or don't know (PRE_BR_: exactly the inputs the placement ladder and the homework rule read). Each branch comes
 *  with its content, its encoded key and the attempt id it will get, so the page shows the branch of its own outcome at once
 *  (the page grades with the same Grade.gs code and decides the pace band with its own timer; the save sends both and the
 *  server uses the page's band) and the save ACCEPTS that branch (want) — a shown question is never replaced.
 *  stamp = what the branches depend on (the student's attempts in this set, the teacher's level / path / assignment edits,
 *  the item list): the page asks again every so often with its stamp; same stamp → {same: true}, nothing recomputed.
 *  band = the pace limits of the open question for the page's timer {f, n (seconds of working time), prior}. Nothing written. */
var PRE_BR_ = { F: { result: 'right_1', pace: 'fast' }, N: { result: 'right_1', pace: 'normal' }, S: { result: 'right_1', pace: 'slow' },
                R2: { result: 'right_2', pace: '' }, W: { result: 'wrong_2', pace: '' } };
/** what the branches depend on, read from the data itself (stable across calls): this set's attempts, the student's row
 *  (path, angles, filter), the set + its assignment (teacher edits / Close), the student's level overrides + skill status
 *  (teacher level changes / Apply), and the live item list (an item retired / added). */
function brStamp_(code, scope) {
  var c = normCode_(code), hw = /^hw:/.test(scope), sid = scope.replace(/^hw:/, ''), set = hw ? setRow_(sid) : null, asg = set ? asgRow_(clean_(set.assignment_id)) : null, st = findStudent_(c);
  var rowTxt = function (r) { if (!r) return ''; var o = {}; Object.keys(r).filter(function (k) { return k !== '_row'; }).sort().forEach(function (k) { o[k] = clean_(r[k]); }); return JSON.stringify(o); };
  var mineOf = function (tab) { return dataRows_(tab).filter(function (r) { return normCode_(r.student_code) === c; }).map(rowTxt).join(''); };
  var t = attemptsOf_(c).filter(function (a) { return clean_(a.scope) === scope; }).map(function (a) { return clean_(a.attempt_id) + ':' + clean_(a.status) + ':' + clean_(a.result) + (hw ? '' : ':' + clean_(a.hint_used)); }).join(',') +   // #265 solo practice: a hint used changes the score → asked again
          '#' + rowTxt(st) + '#' + rowTxt(set && { status: set.status, n: set.n }) + '#' + rowTxt(asg && { status: asg.status, spec: asg.spec, filter: asg.filter, level: asg.level }) +
          '#' + mineOf(TAB.LEVEL_OVERRIDES) + '#' + mineOf(TAB.SKILL_STATUS) + '#' + livePool_().length +
          (/^ps:/.test(scope) ? '#' + rowTxt(psRow_(c, scope.slice(3))) : '') + (scope === 'review' ? '#' + openReview_(c).map(function (r) { return clean_(r.qid); }).join(',') : '');
  var h = 5381; for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36) + '.' + t.length.toString(36);
}
/** #265 (§5 #264, Minh 24/12) solo practice (a sub-skill, the path, the review list, a practice set) gets the same branches: the
 *  pick there also reads the student's SCORE (progress replay over the Attempts rows, not the copy above), so for each outcome the
 *  open attempt is marked done with that outcome IN THIS CALL'S COPY ONLY while the branch is picked, then put back (nothing is
 *  written). The hint the student really used stays. The save keeps scoring from its own clock (no page band). */
function soloScope_(opts) { return !opts.hw && !opts.teacher && !opts.like; }
function scopeOf_(opts) { return opts.hw ? 'hw:' + String(opts.hw) : opts.pset ? 'ps:' + String(opts.pset) : opts.review ? 'review' : opts.subskill ? 'sub:' + String(opts.subskill) : 'path'; }
function nextBranches(code, opts) {
  figHave_(opts);                                                             // #275
  opts = opts || {}; if (!opts.after || opts.teacher) return { ok: false, msg: 'Only for a homework or your own practice.' };
  requireStudent_(code);
  var scope = scopeOf_(opts), stamp = brStamp_(code, scope), solo = !opts.hw;
  if (opts.stamp && String(opts.stamp) === stamp) return { ok: true, same: true, stamp: stamp, after: String(opts.after) };
  var out = { ok: true, after: String(opts.after), stamp: stamp, b: {}, list: [] }, seen = {};
  var openRow = solo ? attemptsOf_(code).filter(function (a) { return clean_(a.status) === 'open' && clean_(a.scope) === scope && clean_(a.qid) === String(opts.after); })[0] : null;
  Object.keys(PRE_BR_).forEach(function (c) {
    var o = {}; Object.keys(opts).forEach(function (k) { o[k] = opts[k]; }); o.dry = true; o.as = c; ['from', 'have', 'stamp', 'want', 'band'].forEach(function (k) { delete o[k]; });
    var undo = null;
    if (openRow) { var br = PRE_BR_[c], set = { status: 'done', finished_at: nowIso_(), result: br.result, pace: br.pace, n_tries: br.result === 'right_1' ? 1 : 2, try1_correct: br.result === 'right_1' ? 'Yes' : 'No', correct: br.result === 'wrong_2' ? 'No' : 'Yes' };
                   undo = {}; Object.keys(set).forEach(function (k) { undo[k] = openRow[k]; openRow[k] = set[k]; }); progressReset_(); }   // #265 this outcome, in this call's copy only
    try {
      var p = nextQuestion_(code, o);
      if (p && p.ok && p.q) {
        out.b[c] = p.q.qid;
        if (!seen[p.q.qid]) {
          var lq = libQuestion_(p.q.qid); if (!lq) { out.b[c] = ''; return; }
          var bid = newId_('A'); seen[p.q.qid] = 1;
          p.attempt_id = bid; p.k = encKey_(answerSpec_(lq), bid + '|' + lq.qid); p.branch = true; delete p.peek;
          out.list.push(p);
        }
      } else out.b[c] = '';
    } catch (e) { out.b[c] = ''; }
    finally { if (undo) { Object.keys(undo).forEach(function (k) { openRow[k] = undo[k]; }); progressReset_(); } }
  });
  var open = attemptsOf_(code).filter(function (a) { return clean_(a.status) === 'open' && clean_(a.scope) === scope && clean_(a.qid) === String(opts.after); })[0];
  if (open) {
    var oq = libQuestion_(clean_(open.qid)), cfg = p189Cfg_(), n = normTarget_(open.difficulty, oq ? oq.type : '', clean_(open.subskill));   // = submitTry's own band
    out.band = { f: n * cfg.fast, n: n * cfg.normal, prior: groupPriorFor_(code, open), aid: clean_(open.attempt_id) };
  }
  return out;
}
/** #226c Practice with teacher: while the student reads the feedback, the page asks every few seconds whether the question
 *  that came with the save (held, not shown yet) is still the teacher's Up next 1. Same → {same}. The teacher changed it →
 *  the held one is dropped (never seen) and the teacher's pick comes back as the new held question — so the teacher's pick is
 *  shown when it arrives before Next. Read-only unless it changed. */
function tsHeldCheck(code, aid, device) {
  var t0 = Date.now(); _lockWait = 0;
  var r = tsHeldCheck0_(code, aid, device);
  perfLog_({ role: 'server', fn: 'tsHeldCheck', ms: Date.now() - t0, lock_ms: _lockWait, path: r && r.same ? 'same' : 'changed', session: '' });   // #239
  return r;
}
function tsHeldCheck0_(code, aid, device) {
  requireStudent_(code);
  var chk = function () {
    var ts = tsActiveFor_(code); if (!ts) return { ok: true, same: true };
    var mine = attemptsOf_(code), h = mine.filter(function (x) { return clean_(x.attempt_id) === String(aid); })[0];
    if (!h || clean_(h.session_id) !== clean_(ts.session_id) || !/^pre:/.test(clean_(h.device)) || triesOf_(h.attempt_id).length) return { ok: true, same: true };
    if (clean_(h.status) === 'skipped') return { ok: true, same: false, ts: ts, h: h, gone: true };   // the teacher's Assign next dropped it already
    if (!tsHeld_(h)) return { ok: true, same: true };
    var hk = tsPick_(ts, code, mine);
    return { ok: true, same: !hk.qid || hk.qid === clean_(h.qid), ts: ts, h: h };
  };
  var c0 = chk(); if (c0.same) return { ok: true, same: true };
  var lock = scriptLock_(20000);
  try {
    var c1 = chk(); if (c1.same) return { ok: true, same: true };
    if (!c1.gone) dataUpdate_(TAB.ATTEMPTS, c1.h._row, { status: 'skipped', result: 'pre_replaced', finished_at: nowIso_(), step_credit: 0, counted: 'No' });
    var nt = nextQuestion_(code, { teacher: clean_(c1.ts.session_id), after: clean_(c1.h.qid), prefetch: true, device: 'pre:' + String(device || '').slice(0, 30) });
    return nt && nt.ok ? { ok: true, same: false, next: nt } : { ok: true, same: false, next: null };
  } finally { lock.releaseLock(); }
}
/** The body of nextQuestion (call it under the lock). #35: also used by submitTry to hand back the next question with the save.
 *  #92 the pool: a Practice with teacher → the session's filter; review → every question; else the student's path filter. */
function nextQuestion_(code, opts) {
  var ts0 = opts && opts.teacher ? tsActiveFor_(code) : null, hs0 = opts && opts.hw && !ts0 ? hwaSetOf_(code, opts.hw) : null;
  var f = ts0 ? tsFilter_(ts0) : hs0 ? hwaFilter_(hs0) : opts && opts.review ? null : studentFilter_(code);   // #190 the homework's own filter
  var away = false;                                                          // #229 one place at a time: opening work → this page holds it;
  if (opts && opts.place && !opts.dry && !opts.prefetch) { if (!opts.from && !opts.confirm) placeSet_(code, opts.place); else away = placeOther_(code, opts); }   // Next → told when another page holds it
  var r = withStu_(code, f, function () { return nextQuestionF_(code, opts); });   // #164 the student's angles (radian items or not)
  if (away && r && typeof r === 'object') r.elsewhere = true;
  if (ts0 && r && r.ok && r.q && lnOn_(ts0)) { r.learn = true; if (!opts.dry && !opts.prefetch) lnTouch_(ts0, r.attempt_id); }   // #287
  if (!(opts && opts.dry)) try { firstMeet_(code, r); } catch (e) { console.warn('first meet: ' + e); }   // #217 A
  return r;
}
/** #217 B: the question the student just missed (this scope, finished, not right): the example's "a new question like it" comes from it. */
function likeOf_(mine, scope, aid) {
  var a = mine.filter(function (x) { return clean_(x.attempt_id) === aid && clean_(x.scope) === scope; })[0];
  return a && clean_(a.status) === 'done' && !/^right/.test(clean_(a.result)) ? a : null;
}
/** #217 A: the first question of a sub-skill the student has never answered (no other attempt of it with a try or an end) →
 *  "See an example first?" — own practice and Practice with teacher only (never homework, placement, review), and only when
 *  the sub-skill has an example. */
function firstMeet_(code, r) {
  if (!r || !r.ok || !r.q || !(r.n_ex || r.ex_a) || !r.attempt_id) return;
  if (!/^(path|sub:|ps:|teacher:)/.test(String(r.scope || ''))) return;
  var mine = attemptsOf_(code), me = mine.filter(function (x) { return clean_(x.attempt_id) === String(r.attempt_id); })[0], sub = r.sub_id || (me ? clean_(me.subskill) : '');
  if (!sub) return;
  var any = mine.some(function (x) {
    return clean_(x.subskill) === sub && clean_(x.attempt_id) !== String(r.attempt_id) && (clean_(x.status) === 'done' || Number(x.n_tries) > 0 || triesOf_(x.attempt_id).length);
  });
  if (!any) r.first_meet = true;
}
function nextQuestionF_(code, opts) {
  {
    requireStudent_(code);
    var ts = opts.teacher ? tsActiveFor_(code) : null;                       // #172 a closing practice: only the question on screen
    if (opts.teacher && (!ts || clean_(ts.session_id) !== String(opts.teacher))) return { ok: false, empty: true, msg: 'Your teacher has closed this practice.' };
    if (ts && lnOn_(ts) && !tsClosing_(ts)) {                                  // #287 Learn new
      var lst = lnState_(ts);
      if (lst.turn === 'teacher' && !opts.dry && !opts.prefetch) { var lcv = lnCached_(code); if (lcv && lcv.pend && lcv.ln && lcv.ln.turn === 'student') return { ok: false, wait: true, msg: 'One moment …' }; }   // #296 the switch is not in the Sheet yet
      if (lst.turn === 'teacher') return opts.dry || opts.prefetch ? { ok: false, empty: true, nopre: true } : { ok: false, demo: true, session: clean_(ts.session_id) };
      if (opts.dry && !opts.ln_first && lnRight_(ts, lst, attemptsOf_(code)) + 1 >= lnNeed_(ts)) return { ok: false, empty: true, nopre: true };   // this answer may end the round: Next waits for the save
    }
    var ps = !ts && opts.pset ? psRow_(code, opts.pset) : null;                    // #46 a practice set from Home
    if (opts.pset && !ts && !ps) return { ok: false, empty: true, msg: 'This practice was not found. Go back to Home.' };
    var hs = !ts && !ps && opts.hw ? hwaSetOf_(code, opts.hw) : null;               // #190 an adaptive homework
    if (opts.hw && !ts && !ps && !hs) return { ok: false, empty: true, msg: 'This homework was not found. Go back to Home.' };
    var scope = ts ? 'teacher:' + clean_(ts.session_id) : ps ? 'ps:' + clean_(ps.pset_id) : hs ? 'hw:' + clean_(hs.set_id) : opts.review ? 'review' : opts.subskill ? 'sub:' + String(opts.subskill) : 'path';
    var mine = attemptsOf_(code); profMark_('attempts');
    var open = mine.filter(function (a) { return clean_(a.status) === 'open' && clean_(a.scope) === scope; })[0];
    if (opts.as && opts.dry && open && clean_(open.qid) !== String(opts.after || '')) return { ok: false, empty: true, msg: 'not yet' };   // #226c branches asked for a question the server has not opened yet: none
    if (opts.dry && open && clean_(open.qid) === String(opts.after || '')) {     // #71 peek: the open question counts as done (nothing is written)
      var was = open, br = PRE_BR_[opts.as] || null; mine = mine.map(function (a) { if (a !== was) return a; var c = {}; Object.keys(a).forEach(function (k) { c[k] = a[k]; }); c.status = 'done'; c.finished_at = nowIso_(); if (br) { c.result = br.result; c.pace = br.pace; c.hint_used = ''; } return c; }); open = null;   // #226b as = one possible outcome of the open question
    }
    if (open && !opts.dry && !opts.from && !opts.prefetch && !ts && /^pre:/.test(clean_(open.device)) && !isYes_(open.hint_used) && !triesOf_(open.attempt_id).length) {
      var pAct = scope === 'path' ? pathActive_(code) : [];
      if (scope === 'path' && pAct.length && pAct.indexOf(clean_(open.subskill)) < 0) {        // #35: handed out with a save, not started, and the path
        dataUpdate_(TAB.ATTEMPTS, open._row, { status: 'skipped', finished_at: nowIso_() });   // changed since → pick again now
        mine = attemptsOf_(code); open = null;
      } else {                                                                                 // #229 otherwise it may be on a screen (another page, the
        dataUpdate_(TAB.ATTEMPTS, open._row, { device: txt_(clean_(open.device).replace(/^pre:/, '')) });   // branch shown at once): handed out as it is
        open.device = clean_(open.device).replace(/^pre:/, '');                               // (same qid, numbers, seed) — never replaced
      }
    }
    var likeA = !ts && !hs && !opts.review && opts.like ? likeOf_(mine, scope, String(opts.like)) : null;   // #217 B: after the example, a new question like the one missed
    if (likeA && open && !opts.dry && /^pre:/.test(clean_(open.device)) && !triesOf_(open.attempt_id).length && !isYes_(open.hint_used) && !groupDue_(mine.filter(function (x) { return clean_(x.scope) === scope && x !== open; }))) {
      dataUpdate_(TAB.ATTEMPTS, open._row, { status: 'skipped', result: 'pre_replaced', finished_at: nowIso_(), step_credit: 0, counted: 'No', note: txt_('replaced: a question like ' + clean_(likeA.qid) + ' after its example') });
      mine = attemptsOf_(code); open = null;                                   // (handed out with the save, never shown: the question like it comes instead)
    }
    var heldOpened = false, replaced = false, brNote = '', kept = false;
    if (opts.confirm && ts && !opts.dry) {                                       // #221 the page tells: the question that came with the save is on screen
      var ca = mine.filter(function (x) { return clean_(x.attempt_id) === String(opts.confirm); })[0];
      if (ca && opts.shown && clean_(ca.status) === 'skipped' && /^pre:/.test(clean_(ca.device)) && (!clean_(ca.result) || clean_(ca.result) === 'pre_replaced') && clean_(ca.session_id) === clean_(ts.session_id) && !triesOf_(ca.attempt_id).length) {   // #226c it was replaced by the
        mine.filter(function (x) { return x !== ca && clean_(x.status) === 'open' && tsHeld_(x) && clean_(x.session_id) === clean_(ts.session_id); }).forEach(function (x) {   // teacher's pick (tsHeldCheck) just as
          dataUpdate_(TAB.ATTEMPTS, x._row, { status: 'skipped', result: 'pre_replaced', finished_at: nowIso_(), step_credit: 0, counted: 'No' });   // the student pressed Next: the shown one stays,
        });                                                                                                                                         // the teacher's pick stays Up next 1
        dataUpdate_(TAB.ATTEMPTS, ca._row, { status: 'open', result: '', finished_at: '', counted: '' }); mine = attemptsOf_(code);
        ca = mine.filter(function (x) { return clean_(x.attempt_id) === String(opts.confirm); })[0];
      }
      if (!ca || !tsHeld_(ca)) return { ok: true, attempt_id: String(opts.confirm), confirmed: true };   // already opened by its save (or gone): nothing to do, nothing new
      open = ca;
    }
    if (ts && opts.show && !opts.dry && !opts.prefetch) {                       // #239 the page already shows this question (from the peek): it is opened, never replaced
      opts.shown = true;
      if (open && tsHeld_(open) && clean_(open.qid) !== String(opts.show) && !triesOf_(open.attempt_id).length) {   // the held one was never shown: it goes (the teacher's pick stays Up next 1)
        dataUpdate_(TAB.ATTEMPTS, open._row, { status: 'skipped', result: 'pre_replaced', finished_at: nowIso_(), step_credit: 0, counted: 'No' });
        mine = attemptsOf_(code); open = null;
      }
    }
    if (ts && open && !opts.dry && !opts.prefetch && tsHeld_(open)) {            // #221 the question handed out with the save: the student opens it now
      var hk = tsPick_(ts, code, mine);                                         // what the practice would give now (the teacher may have changed it meanwhile)
      if (hk.qid && hk.qid === clean_(open.qid)) {
        dataUpdate_(TAB.ATTEMPTS, open._row, { device: txt_(clean_(open.device).replace(/^pre:/, '')), started_at: nowIso_() });
        tsUsed_(ts, clean_(open.qid)); heldOpened = true;                        // the plan moves up only now (Control saw it as Up next 1 until here)
      } else if (opts.shown && clean_(open.qid) !== tsLastDone_(ts, mine)) {   // #226c it is already on the student's screen: it stays; the teacher's pick (Up next 1) comes after it   (#254 never a repeat of one done in this session)
        dataUpdate_(TAB.ATTEMPTS, open._row, { device: txt_(clean_(open.device).replace(/^pre:/, '')), started_at: nowIso_(), note: txt_('kept: on screen before the teacher changed Up next') });
        heldOpened = true; kept = true;                                          // (the plan is not moved: the teacher's pick stays Up next 1)
      } else {
        dataUpdate_(TAB.ATTEMPTS, open._row, { status: 'skipped', result: 'pre_replaced', finished_at: nowIso_(), step_credit: 0, counted: 'No' });
        mine = attemptsOf_(code); open = null; replaced = true;                  // → the teacher's choice below, with a line for the student
      }
    }
    if (ts && !open && opts.prefetch && (tsClosing_(ts) || (tsNMax_(ts) && tsLen_(ts, mine).done >= tsNMax_(ts)))) return { ok: false, empty: true, nopre: true };   // #221 nothing handed out early: Next ends it as before (#172 · #215)
    if (ts && !open && tsClosing_(ts)) { if (!opts.dry) tsEnd_(ts, ''); return { ok: false, empty: true, ended: true, msg: 'Your teacher has closed this practice.' }; }   // #172 the last question is done
    if (ts && !open && tsNMax_(ts) && tsLen_(ts, mine).done >= tsNMax_(ts) && !groupDue_(mine.filter(function (x) { return clean_(x.scope) === scope; }))) {   // #215 all N questions done → the practice ends, the report opens
      if (!opts.dry) tsEnd_(ts, 'all ' + tsNMax_(ts) + ' questions done');
      return { ok: false, empty: true, ended: true, ts_done: true, session: clean_(ts.session_id), msg: 'Practice finished — ' + tsNMax_(ts) + ' questions.' };
    }
    if (ps && !open && clean_(ps.status) !== 'open') return { ok: false, empty: true, set_done: true, pset_id: clean_(ps.pset_id), msg: 'This practice is finished.' };
    if (hs && !open && isSubmitted_(hs)) return { ok: false, empty: true, hw_done: true, hw_set_id: clean_(hs.set_id), msg: 'This homework is finished.' };
    if (open) { var oq = libQuestion_(clean_(open.qid)); if (oq) { var op = questionPayload_(open, oq, scope);
      if (ps) { op.n = Number(ps.n) || 5; op.pos = psDone_(code, clean_(ps.pset_id)).length + 1; op.pset_id = clean_(ps.pset_id); }
      if (hs) hwaPos_(op, hs, mine);
      if (ts && tsNMax_(ts)) tsPos_(op, ts, mine, open);   // #215 k / N
      if (kept) op.kept = true;
      if (opts.dry) return peekOut_(op);                                       // #71 peek: already handed out (with the save) → its content
      if (opts.from && String(opts.from) !== clean_(open.attempt_id) && !/^pre:/.test(clean_(open.device)) && !heldOpened && movedOn_(mine, scope, String(opts.from), open)) op.changed = true;   // (#35: not for the question handed out with the save)   // #37: the page was on another question → box
      return op; } }
    // pool for this scope (path = one sub-skill at a time: the first not-solid sub-skill with questions)
    var pool = livePool_(), kind = 'practice', sub = '', level = '', forced = null; profMark_('pool');
    if (likeA) {                                                               // #217 B: the same sub-skill and level, a question not used in this scope
      sub = clean_(likeA.subskill); level = clean_(likeA.difficulty).toUpperCase();
      var usedL = {}; mine.forEach(function (x) { if (clean_(x.scope) === scope && clean_(x.result) !== 'pre_replaced') usedL[clean_(x.qid)] = 1; });   // (a question handed out but never shown is free)
      var subP = pool.filter(function (r) { return clean_(r.subskill) === sub && !usedL[clean_(r.qid)]; }), lvP = subP.filter(function (r) { return clean_(r.difficulty).toUpperCase() === level; });
      pool = lvP.length ? lvP : subP; if (!lvP.length) level = progressOf_(code, sub).level;   // (none left at that level: the sub-skill's own level)
      if (ps && pool.length) var pp = { pos: psDone_(code, clean_(ps.pset_id)).length + 1 };
    }
    if (likeA && pool.length) {} else if (ts) {                                // Practice with teacher (#9 v2)
      var pk = tsPick_(ts, code, mine), slot1 = pk.qid || '';
      if (opts.dry && slot1 && slot1 === String(opts.after || '')) {            // #254 the peek while the question on screen is still Up next 1 (its open call not
        var pl2 = tsPlan_(ts, code, mine)[1];                                   // in yet): the question AFTER it is slot 2 — never the one on screen (Khang 21/12)
        pk = pl2 && pl2.qid ? { sub: pl2.sub || clean_((questionRow_(pl2.qid) || {}).subskill), level: pl2.level || clean_((questionRow_(pl2.qid) || {}).difficulty).toUpperCase(), qid: pl2.qid } : { msg: 'No questions here yet.' };
        slot1 = pk.qid || '';
      }
      var wantQ = !opts.dry ? String(opts.prefetch ? opts.peek || '' : opts.show || '') : '';   // #239 the page may already show it (from the peek)
      if (wantQ && wantQ !== slot1) {
        var wr2 = pool.filter(function (r) { return clean_(r.qid) === wantQ; })[0], subsT = String(ts.subskills || '').split(',').map(function (x) { return x.trim(); });
        var usedT = mine.some(function (x) { return clean_(x.session_id) === clean_(ts.session_id) && clean_(x.qid) === wantQ && clean_(x.status) === 'open'; }) || wantQ === String(opts.after || '') || wantQ === tsLastDone_(ts, mine);   // never one open · #254 never the question just finished (only the teacher's own pick = slot 1 may repeat it)
        if (wr2 && subsT.indexOf(clean_(wr2.subskill)) >= 0 && !usedT && libQuestion_(wantQ)) { pk = { sub: clean_(wr2.subskill), level: clean_(wr2.difficulty).toUpperCase(), qid: wantQ }; brNote = 'peek kept: Up next 1 was ' + (slot1 || 'none'); }
      }
      var notSlot1 = !!(pk.qid && pk.qid !== slot1);
      if (!pk.sub) return { ok: false, empty: true, done_all: pk.done_all, msg: pk.msg };
      kind = 'teacher'; sub = pk.sub; level = pk.level; forced = pk.qid;
      pool = pool.filter(function (r) { return clean_(r.subskill) === sub; });
    } else if (ps) {                                                           // #46 mixed over the ticked sub-skills, the app picks the level
      var pp = psPick_(code, ps, mine);
      if (pp.done) return { ok: false, empty: true, set_done: true, pset_id: clean_(ps.pset_id), msg: 'This practice is finished.' };
      if (pp.empty) return { ok: false, empty: true, msg: 'No questions here yet.' };
      sub = pp.sub; level = pp.level || progressOf_(code, sub).level; pool = pool.filter(function (r) { return clean_(r.subskill) === sub; });
    } else if (hs) {                                                           // #190 adaptive homework: Steady rotation until each sub-skill has its n
      var hdue = groupDue_(mine.filter(function (x) { return clean_(x.scope) === scope; }));   // #51 a started multi-part problem is finished first
      var hpl = clean_(hs.kind) === 'placement';
      var hp = hdue ? { sub: clean_(hdue.subskill), level: clean_(hdue.difficulty).toUpperCase(), qid: clean_(hdue.qid) } : (hpl ? plPick_ : hwaPick_)(code, hs, mine);   // #214
      if (opts.want && !opts.dry && (!hp.qid || hp.qid !== opts.want.qid)) {    // #226c the page already shows its branch: the server ACCEPTS it (never replaces a shown question) and logs the disagreement
        var wr = questionRow_(opts.want.qid), usedW = mine.some(function (x) { return clean_(x.scope) === scope && clean_(x.qid) === opts.want.qid; });
        if (wr && libQuestion_(opts.want.qid) && !usedW) {
          brNote = 'br≠server: the server would give ' + (hp.qid || (hp.done ? 'the end' : 'nothing')); console.warn('branch disagreement: ' + code + ' ' + opts.want.qid + ' vs ' + (hp.qid || hp.done));
          hp = { sub: clean_(wr.subskill), level: clean_(wr.difficulty).toUpperCase(), qid: opts.want.qid };
        }
      }
      if (hp.done || hp.empty) {
        if (hp.done && !opts.dry && !isSubmitted_(hs)) dataUpdate_(TAB.SETS, hs._row, { status: 'submitted', submitted_at: nowIso_(), post_done: nowIso_() });
        return hp.done ? { ok: false, empty: true, hw_done: true, hw_set_id: clean_(hs.set_id), msg: 'This homework is finished.' } : { ok: false, empty: true, msg: 'No questions here yet. Tell your teacher.' };
      }
      kind = hpl ? 'placement' : 'homework'; sub = hp.sub; level = hp.level; forced = hp.qid; pool = pool.filter(function (r) { return clean_(r.subskill) === sub; });
    } else if (opts.review) {
      var want = {}; openReview_(code).forEach(function (r) { want[clean_(r.qid)] = 1; });
      pool = pool.filter(function (r) { return want[clean_(r.qid)]; }); kind = 'review';
    } else {
      if (opts.subskill) sub = String(opts.subskill);
      else if (pathActive_(code).length) {
        sub = nextPathSub_(pathProgress_(code).path) || '';
        if (!sub) return { ok: false, empty: true, done_all: true, msg: 'Every sub-skill on your path is solid.' };
      } else kind = 'sample';
      if (sub) { pool = pool.filter(function (r) { return clean_(r.subskill) === sub; }); level = progressOf_(code, sub).level; }
    }
    if (!ts && !opts.review) {                                                 // #51 multi-part: the next part first; a new pick starts on part 1
      var due = groupDue_(mine.filter(function (x) { return clean_(x.scope) === scope; }));
      if (due) forced = clean_(due.qid);
      pool = pool.filter(startable_);
      if (ps) { var left = (Number(ps.n) || 5) - pp.pos + 1, fit = pool.filter(function (r) { return groupLeft_(r) <= left; }); if (fit.length) pool = fit; }
    }
    if ((ps || hs) && !forced) {                                               // #215 (#213) never 2 items of one params.family in a set (when another item is left)
      var fam = {}; mine.forEach(function (x) { if (clean_(x.scope) !== scope) return; var fq = questionRow_(clean_(x.qid)); if (fq && clean_(fq.family)) fam[clean_(fq.family)] = 1; });
      var nf = pool.filter(function (r) { return !clean_(r.family) || !fam[clean_(r.family)]; }); if (nf.length) pool = nf;
    }
    if (!pool.length && !forced) return { ok: false, empty: true, msg: opts.review ? 'Your review list is empty.' : 'No questions here yet.' };
    var lastDone = mine.filter(function (x) { return clean_(x.status) === 'done'; }).sort(function (x, y) { return toMs_(x.finished_at) - toMs_(y.finished_at) || x._row - y._row; }).slice(-1)[0];
    pool = orderPool_(pool, mine, level, opts.after || (lastDone ? clean_(lastDone.qid) : ''));
    var pick = pool[0];
    if (forced) { var fr = pool.filter(function (r) { return clean_(r.qid) === forced; })[0] || questionRow_(forced); if (fr) { pick = fr; sub = clean_(fr.subskill); level = progressOf_(code, sub).level; } }   // #254 (#253 review 2) the pool's row: an item picked by its SECOND tag is saved under that sub-skill
    if (opts.want && opts.want.qid && !opts.dry && !ts && !hs && !likeA && String(opts.want.qid) !== clean_(pick ? pick.qid : '')) {   // #265 solo practice: the page already shows its branch → ACCEPTED (a shown question never changes)
      var wq = String(opts.want.qid), okSub = function (r) {
        if (opts.subskill) return clean_(r.subskill) === String(opts.subskill);
        if (ps) return String(ps.subskills || '').split(',').map(function (x) { return x.trim(); }).indexOf(clean_(r.subskill)) >= 0;
        if (opts.review) return openReview_(code).some(function (v) { return clean_(v.qid) === wq; });
        return pathActive_(code).indexOf(clean_(r.subskill)) >= 0 || !pathActive_(code).length;
      };
      var wr4 = livePool_().filter(function (r) { return clean_(r.qid) === wq && okSub(r); })[0];
      var openW = mine.some(function (x) { return clean_(x.status) === 'open' && clean_(x.qid) === wq; });
      if (wr4 && wq !== String(opts.after || '') && !openW && libQuestion_(wq)) {
        brNote = 'br≠server: the server would give ' + (pick ? clean_(pick.qid) : 'nothing'); console.warn('branch disagreement (solo): ' + code + ' ' + wq + ' vs ' + (pick ? clean_(pick.qid) : '-'));
        pick = wr4; sub = clean_(wr4.subskill); level = progressOf_(code, sub).level;
      }
    }
    if (!pick) return { ok: false, empty: true, msg: 'No questions here yet.' };
    profMark_('pick'); var q = libQuestion_(clean_(pick.qid)); profMark_('question');
    if (!q) return { ok: false, empty: true, msg: 'This question could not be loaded. Tell your teacher.' };
    if (opts.dry) {                                                            // #71 peek: the content only (no key, no attempt)
      var pv = { ok: true, scope: scope, q: clientQuestion_(q, normCode_(code)), subskill: subskillName_(clean_(pick.subskill)), max_tries: maxTries_({ kind: kind }), tries: [],
                 hint_used: false, hint_html: '', hint_pre: q.hint_html || '', khan: khanStudent_(clean_(pick.subskill)), sub_id: clean_(pick.subskill), n_ex: nExamples_(clean_(pick.subskill)), lv: clean_(pick.difficulty).toUpperCase() };   // #215
      if (ps) { pv.n = Number(ps.n) || 5; pv.pos = pp.pos; pv.pset_id = clean_(ps.pset_id); }
      if (pv.n_ex && /^(path|sub:|ps:|teacher:)/.test(scope) && !mine.some(function (x) {   // #247 (#239 + #217): the question Next shows at once
        return clean_(x.subskill) === pv.sub_id && (clean_(x.status) === 'done' || Number(x.n_tries) > 0 || (clean_(x.status) === 'open' && !/^pre:/.test(clean_(x.device))) || triesOf_(x.attempt_id).length);
      })) pv.first_meet = true;                                                // still gets "See an example first?" (the open question counts as met)
      if (kind === 'teacher') hideSkill_(pv);                                  // #172
      if (kind === 'homework' || kind === 'placement') { hwaPayload_(pv); hwaPos_(pv, hs, mine); }     // #190 · #214
      if (kind === 'teacher' && tsNMax_(ts)) tsPos_(pv, ts, mine, null);   // #215
      return peekOut_(pv);
    }
    var wantId = opts.want && opts.want.qid === q.qid && /^A[0-9A-Z]{6,24}$/.test(opts.want.aid || '') && !mine.some(function (x) { return clean_(x.attempt_id) === opts.want.aid; }) ? opts.want.aid : '';   // #226c the id the page already uses
    var a = { attempt_id: wantId || newId_('A'), student_code: normCode_(code), kind: kind, scope: scope, qid: q.qid, note: brNote ? txt_(brNote) : likeA && sub === clean_(likeA.subskill) ? txt_('like: ' + clean_(likeA.qid) + ' (after its example)') : '', subskill: txt_(clean_(pick.subskill)),
              skill: txt_(clean_(pick.skill)), difficulty: clean_(pick.difficulty), started_at: nowIso_(), status: 'open', n_tries: 0, n_hints: 0,
              device: txt_(String(opts.device || '').slice(0, 40)), level_at_start: level, session_id: ts ? clean_(ts.session_id) : '' };
    var ctx = { a: a, q: q, scope: scope, ts: ts, ps: ps, pp: pp, hs: hs, mine: mine, pool_n: pool.length, sub: clean_(pick.subskill), opts: opts,
                notSlot1: typeof notSlot1 !== 'undefined' && notSlot1, replaced: replaced, wantId: wantId, brNote: brNote };
    if (opts.plan) return { ok: true, plan: ctx };                             // #263 prepared outside the lock: the caller appends the row under a short lock
    dataAppend_(TAB.ATTEMPTS, [a]); profMark_('write');
    return nextTail_(ctx);
  }
}
/** #263 the rest of a pick once its Attempts row is written: the payload the page gets (and the plan moving up for a real open). */
function nextTail_(c) {
  var a = c.a, q = c.q, ts = c.ts, opts = c.opts, mine = c.mine;
  if (ts && !opts.prefetch && !c.notSlot1) tsUsed_(ts, q.qid);               // #42: Assign next used up + Up next moves up (#221 a question handed out with the save: when it is opened) · #239 a shown peek that is not Up next 1: the teacher's pick stays Up next 1
  a.attempt_id = String(a.attempt_id); a.subskill = c.sub;
  var done = mine.filter(function (x) { return clean_(x.status) === 'done'; }).length;
  var out = questionPayload_(a, q, c.scope); out.n_done = done; out.pool_n = c.pool_n;
  if (c.ps) { out.n = Number(c.ps.n) || 5; out.pos = c.pp.pos; out.pset_id = clean_(c.ps.pset_id); }
  if (c.hs) hwaPos_(out, c.hs, mine);
  if (ts && tsNMax_(ts)) tsPos_(out, ts, mine, a);   // #215 k / N
  if (c.replaced) out.teacher_changed = true;                                 // #221 "Your teacher chose a different question"
  if (opts.want) { out.br_ok = !!c.wantId; if (c.brNote) out.br_disagree = c.brNote; }   // #226c
  return out;
}
/** #263 (#253 review 3c) the next question that comes back with a save, chosen OUTSIDE the lock: the pick runs on this call's
 *  own copy of the data (nothing written: a write there throws and the old locked path runs), then a SHORT lock only checks that
 *  nothing opened meanwhile in this scope (another tab / device: then the normal locked call decides, as before) and appends the
 *  one Attempts row. Prefetch only (the save's question handed out with it): a shown question is never touched here. */
function nextOutside_(code, opts) {
  var po = {}; Object.keys(opts).forEach(function (k) { po[k] = opts[k]; }); po.plan = true;
  var r = null;
  _noWrite = true;
  try { r = nextQuestion_(code, po); } catch (e) { if (!/NOWRITE/.test(String(e && e.message || e))) throw e; r = null; } finally { _noWrite = false; }
  profMark_('next_pick');
  var locked = function () { var lk = scriptLock_(20000, false, true); try { return nextQuestion_(code, opts); } finally { lk.releaseLock(); } };
  if (!r) return locked();                                                     // the pick would have written (a homework that ends …): as before, under the lock
  if (!r.plan) return r;                                                       // an open question / nothing to hand out: read-only answers, as they are
  var c = r.plan, lock = scriptLock_(20000, false, true), ok = false;
  try {
    var openNow = attemptsOf_(code).some(function (x) { return clean_(x.status) === 'open' && clean_(x.scope) === c.scope; });
    if (!openNow) { dataAppend_(TAB.ATTEMPTS, [c.a]); ok = true; }
  } finally { lock.releaseLock(); }
  profMark_('next_write');
  if (!ok) return locked();                                                    // something opened meanwhile: the normal call returns it
  var ts0 = opts.teacher ? c.ts : null, hs0 = c.hs;
  var f = ts0 ? tsFilter_(ts0) : hs0 ? hwaFilter_(hs0) : opts.review ? null : studentFilter_(code);
  var out = withStu_(code, f, function () { return nextTail_(c); });
  try { firstMeet_(code, out); } catch (e) { console.warn('first meet: ' + e); }
  return out;
}
/** #215 "k / N" on the question bar of a practice with teacher that has a length (a multi-part question keeps its number). */
function tsPos_(p, ts, mine, a) {
  var L = tsLen_(ts, (mine || []).filter(function (x) { return !a || clean_(x.attempt_id) !== clean_(a.attempt_id); }));
  p.n = L.n; p.pos = Math.min(L.n, L.pos); p.ts_len = true;
  return p;
}

/** #71 a peek never carries a key or an attempt id. */
function peekOut_(p) { delete p.k; p.attempt_id = ''; p.peek = true; p.tries = []; return p; }

/** Order a pool for picking (spec §5): items at the student's level first, then one level up (its right answers still
 *  count), then lower levels (no credit, see Progress.gs); no level (samples / review) = all together. Inside: never seen
 *  first, then done longest ago; then skill-map order, tags.level 1 < 2 < 3, qid. Never the same item twice in a row
 *  (`after`) unless it is the only one. */
function orderPool_(pool, mine, level, after) {
  var last = {}; mine.forEach(function (a) { if (clean_(a.status) === 'done' || clean_(a.result) === 'demo') last[clean_(a.qid)] = Math.max(last[clean_(a.qid)] || 0, toMs_(a.finished_at) || 1); });
  var ord = skillIdx_().order, L = level ? lvIdx_(level) : -1;
  function dist(r) { var d = lvIdx_(r.difficulty); if (L < 0) return 0; return d === L ? 0 : d > L ? 2 * (d - L) - 1 : 2 * (L - d); }
  pool = pool.slice().sort(function (x, y) {
    var dx = dist(x), dy = dist(y); if (dx !== dy) return dx - dy;
    var lx = last[clean_(x.qid)] || 0, ly = last[clean_(y.qid)] || 0;
    if (!lx !== !ly) return lx ? 1 : -1;
    if (lx && ly && lx !== ly) return lx - ly;
    return (ord[clean_(x.subskill)] || 999) - (ord[clean_(y.subskill)] || 999) || lvIdx_(x.difficulty) - lvIdx_(y.difficulty) || (Number(x.level) || 1) - (Number(y.level) || 1) || (clean_(x.qid) < clean_(y.qid) ? -1 : 1);
  });
  if (after && pool.length > 1 && clean_(pool[0].qid) === String(after)) {
    var j = 1; while (j < pool.length && clean_(pool[j].qid) === String(after)) j++;
    if (j < pool.length) pool.unshift(pool.splice(j, 1)[0]);
  }
  return pool;
}

/* ---------------- timing + step (pilot progression, spec §5) ---------------- */
function slowAbove_(difficulty, type, sub) {                                 // #189 SLOW = above norm × time_normal_ratio
  return Math.round(normTarget_(difficulty, type, sub) * p189Cfg_().normal);
}
/** Step credit of a finished attempt: right on try 1 in time = right_fast_credit (1), slow = right_slow_credit (½),
 *  right on try 2 = right_try2_credit (0), wrong twice = wrong_credit (0 — never down). A hint does not change it. */
/** #88 (SML v0.24.1 #129) the time of a question = all its time on screen minus the time away inside it (time_rule 2; older
 *  rows keep the time to the first answer). Rushed / Slow / lucky guess read this. */
/** #254 the qid of the last question finished in this teacher session ('' if none) — never served again right after it. */
function tsLastDone_(ts, mine) {
  var d = mine.filter(function (x) { return clean_(x.session_id) === clean_(ts.session_id) && clean_(x.status) === 'done'; }).sort(function (a, b) { return toMs_(a.finished_at) - toMs_(b.finished_at) || a._row - b._row; });
  return d.length ? clean_(d[d.length - 1].qid) : '';
}
function timeOf_(r) { return Number(r.time_rule) >= 2 ? Number(r.time_screen_sec) || 0 : Number(r.time_try1_sec) || Number(r.time_answer_sec) || 0; }   // #230 rule 3 = the full time (old rows keep theirs)
/** #88 (SML v0.25.0 #130) Practice with teacher: right on the FIRST try but slower than 2 × the question's time norm (no norm →
 *  240 s) = result right_slow (#189: counts as SLOW, +1 Steady / +1.5 Stretch). */
function slowHelpAbove_(difficulty, type, sub) {                             // #189: the norm of Progress.gs (Mixed / proof_fill rows too)
  return 2 * normTarget_(difficulty, type, sub);
}
/** #88 answers that count nowhere: the teacher's key-problem skip, and a session's slow-right. */
function noCount_(a) { var r = clean_(a.result); return r === 'key_skip' || r === 'right_slow'; }
function mistakeOf_(q, answer) {
  if (q.type === 'proof_fill') return '';                                          // #57
  if ((q.type || 'mcq') === 'mcq') {
    var c = (q.choices || []).filter(function (x) { return String(x.label).toUpperCase() === String(answer).trim().toUpperCase(); })[0];
    return c ? clean_(c.mistake_type) : '';
  }
  var spec = answerSpec_(q), hit = (q.wrong_answers || []).filter(function (w) { return msbNumMatch_(answer, w.value, spec.r); })[0];
  return hit ? clean_(hit.mistake_type) : '';
}

/** Seconds from the browser: a number (old pages) or {sec: to Check, answer_sec: to the last change of the answer = the
 *  "final answer" time (SML #16), away_n / away_sec: times the window was left this try (silent log, SML #16 / lesson 13)}. */
var DONT_KNOW_ = "(don't know)";   // #226 the answer a placement "Don't know" stores
function timing_(t) {
  var clamp = function (x) { return Math.max(0, Math.min(3600, Math.round(Number(x) || 0))); };
  if (t && typeof t === 'object') { var sec = clamp(t.sec); return { sec: sec, answer: Math.min(sec, clamp(t.answer_sec === undefined ? t.sec : t.answer_sec)), away_n: clamp(t.away_n), away_sec: clamp(t.away_sec),
    helper_n: Math.min(50, clamp(t.helper_n)), helper_kinds: helperKinds_(t.helper_kinds), helper_sec: clamp(t.helper_sec) }; }
  var n = clamp(t); return { sec: n, answer: n, away_n: 0, away_sec: 0, helper_n: 0, helper_kinds: '', helper_sec: 0 };
}
/** #219 the helper-tool signals the page saw on a question: shot (screenshot shortcut), drag (a screenshot-style drag across the
 *  question), panel (a browser side panel opened), away (another tab / app). Only these words are kept. */
var HELPER_KINDS_ = ['shot', 'drag', 'panel', 'away'];
function helperKinds_(k) {
  var a = (Array.isArray(k) ? k : String(k || '').split(/[,\s]+/)).map(function (x) { return String(x).trim(); });
  return HELPER_KINDS_.filter(function (x) { return a.indexOf(x) >= 0; }).join(',');
}
function helperMerge_(a, b) { return helperKinds_(String(a || '') + ',' + String(b || '')); }

/** Browser call: one try. The server grades it again (truth) and stores it; clientSaid = what the browser showed. */
function submitTry(code, attemptId, answer, timeSec, clientSaid, nextOpts) {
  figHave_(nextOpts);                                                         // #275 (the next question that comes with the save)
  profStart_(nextOpts && /^speed/.test(String(nextOpts.device || ''))); var t0 = Date.now(); _lockWait = 0; _heldMs = 0; _relTok = {};
  if (nextOpts && nextOpts.ln_end && nextOpts.teacher && clientSaid === true) try { cachedReads_(); lnEarly_(requireStudent_(code).student_code, 'next'); } catch (e) { console.warn('learn end: ' + e); }   // #296 this answer ends the round: Present switches now
  preLock_(); profMark_('prelock');
  var r; try { r = submitTrySave_(code, attemptId, answer, timeSec, clientSaid, nextOpts); } finally { if (_lnEarly && !(r && r.out && r.out.ln === 'teacher')) lnEarlyUndo_(); }
  var out = r.out, nx = r.nx;
  var tSave = Date.now() - t0; profMark_('saved');
  // #263 (#253 review 3c) the next question handed out with the save is chosen AFTER the lock is released (only its one row
  // is written under a short second lock) — classmates' saves no longer wait behind this pick. (Settings save_split = off: inside.)
  if (nx) nextWithSave_(out, nx, function () { return nextOutside_(code, nx.opts); });
  profMark_('next'); out._ms = Date.now() - t0; out._save_ms = tSave; out._held_ms = _heldMs; out._t = profOut_();
  perfLog_({ role: 'server', fn: 'submitTry', ms: out._ms, lock_ms: _lockWait, held_ms: _heldMs, path: perfScope_(nextOpts) + (out.next && out.next.ok ? ' +next' + (out.next.peek_kept ? ' (peek)' : '') : ''), session: nextOpts && nextOpts.teacher || '' });   // #239 · #263 after the lock (never writes Perf_Log inside a save)
  return out;
}
/** #263 the next question into the save's reply (the same for both ways of choosing it). */
function nextWithSave_(out, nx, pick) {
  try { var nq = pick();
        if (nx.teacher) { if (nq && nq.ok) { out.next = nq; out.next.from = nx.from; } }
        else { out.next = nq; out.next.from = nx.from;
               if (out.next && out.next.ok && out.next.q && nx.have.indexOf(String(out.next.q.qid)) >= 0) { out.next.slim = String(out.next.q.qid); delete out.next.q; } } }   // #226b the page already holds this branch's content
  catch (e) { console.warn('next with the save: ' + e); out.next = null; }
}
/** #263 the save itself, under the lock: grade, the try, the attempt, progress, review, set / homework / session ends.
 *  Returns {out, nx}: nx = what the next question needs (chosen after the lock by submitTry), null when none. */
function submitTrySave_(code, attemptId, answer, timeSec, clientSaid, nextOpts) {
  var lock = scriptLock_(20000); profMark_('lock');
  try {
    requireStudent_(code);
    var a = attemptRow_(code, attemptId);
    if (clean_(a.status) === 'skipped' && clean_(a.result) === 'key_skip')            // #42 the teacher skipped it (key problem): nothing counted
      return { out: { ok: true, skipped: true, finished: true, msg: 'Your teacher skipped this question. It does not count.' }, nx: null };
    var tries = triesOf_(attemptId), max = maxTries_(a);
    var dk = !!(nextOpts && typeof nextOpts === 'object' && nextOpts.dont_know);   // #226 placement "Don't know": one tap = wrong, no 2nd try
    if (dk && clean_(a.kind) !== 'placement') return { out: { ok: false, msg: '"Don\'t know" is only for a placement.' }, nx: null };
    if (dk) answer = DONT_KNOW_;
    var dup = tryAgain_(a, tries, max, answer, timeSec); if (dup) return { out: dup, nx: null };          // #77: the page sent this try again (its answer was lost on the way) → saved once
    var movedTo = '';
    if (clean_(a.status) !== 'open' || tries.length >= max) {                // #37: stale Check (the page is behind: another tab / device moved on)
      var alt = sameOpen_(code, a);                                          // #229 the same question (qid + numbers) is open again in this work
      if (!alt) return { out: { ok: false, stale: true, finished: true, elsewhere: placeOther_(code, nextOpts), msg: 'This question has changed.' }, nx: null };   // a real other question: nothing saved
      a = alt; attemptId = clean_(alt.attempt_id); tries = triesOf_(attemptId); max = maxTries_(a); movedTo = attemptId;   // → the answer is saved there
      dup = tryAgain_(a, tries, max, answer, timeSec); if (dup) { dup.attempt_id = movedTo; return { out: dup, nx: null }; }
    }
    profMark_('read'); var q = libQuestion_(clean_(a.qid)); profMark_('question');
    if (!q) throw new Error('SESSION: This question could not be loaded.');
    if (dk) answer = DONT_KNOW_;
    else if (q.type === 'proof_fill') { answer = proofClean_(q, String(answer === undefined || answer === null ? '' : answer)); if (answer === null) return { out: { ok: false, msg: 'Choose from the lists.' }, nx: null }; }   // #57
    else answer = String(answer === undefined || answer === null ? '' : answer).trim().slice(0, ANS_MAX_);   // #36 lists · #73 maths (LaTeX)
    if (!answer) return { out: { ok: false, msg: q.type === 'proof_fill' ? 'Fill every blank first.' : 'Type an answer first.' }, nx: null };
    var gx = dk ? { ok: false } : gradeItem_(q, answer);   // #306 the one grader
    if (gx.form) {                                                             // #73 right value, not the asked form: the try is not used up
      dataUpdate_(TAB.ATTEMPTS, a._row, { n_form_retry: (Number(a.n_form_retry) || 0) + 1, last_form_answer: txt_(answer) });
      return { out: { ok: true, form_retry: true, finished: false, attempt_id: movedTo || undefined, try_no: tries.length, tries_left: Math.max(0, max - tries.length), msg: formMsg_(q, gx) }, nx: null };
    }
    var who = mcqWho_(clean_(a.student_code), tries);                         // #286
    var tm = timing_(timeSec), correct = gx.ok, tryNo = dk ? Math.max(max, tries.length + 1) : tries.length + 1, sec = tm.sec;
    dataAppend_(TAB.TRIES, [{ attempt_id: txt_(attemptId), student_code: normCode_(code), qid: q.qid, try_no: tryNo, answer: txt_(answer),
                              correct: correct ? 'Yes' : 'No', mistake_type: correct || dk ? '' : mistakeOf_(q, answer), time_sec: sec,
                              client_said: clientSaid === undefined || clientSaid === null ? '' : (clientSaid ? 'Yes' : 'No'), at: nowIso_(),
                              time_answer_sec: tm.answer, helper_n: tm.helper_n || '', helper_kinds: tm.helper_kinds, helper_sec: tm.helper_n ? tm.helper_sec : '',
                              answer_tex: nextOpts && nextOpts.tex ? txt_(String(nextOpts.tex).slice(0, 500)) : '', answer_shown: who ? mcqTry_(q, answer, who) : '' }]);   // #219 · #254 the LaTeX the student saw
    var awayN = (Number(a.away_n) || 0) + tm.away_n, awaySec = (Number(a.away_sec) || 0) + tm.away_sec;
    var hlp = tm.helper_n ? { helper_n: (Number(a.helper_n) || 0) + tm.helper_n, helper_kinds: helperMerge_(a.helper_kinds, tm.helper_kinds), helper_sec: (Number(a.helper_sec) || 0) + tm.helper_sec } : {};   // #219 the question's total
    var inTs = clean_(a.kind) === 'teacher', shown = inTs && isYes_(a.answer_shown);      // #42 shown = the teacher's Show answer (Present)
    var tsr = inTs ? tsRow_(clean_(a.session_id)) : null;
    if (tsHeld_(a)) { dataUpdate_(TAB.ATTEMPTS, a._row, { device: txt_(clean_(a.device).replace(/^pre:/, '')) }); if (tsr) tsUsed_(tsr, clean_(a.qid)); }   // #221 answered before its "open" call came: opened now
    var closed = inTs && (!tsr || clean_(tsr.status) === 'closed');            // End now / an old close: this Check ends the question (#172: "closing" = the student finishes it)
    var finished = correct || shown || closed || tryNo >= max, out = { ok: true, correct: correct, try_no: tryNo, tries_left: Math.max(0, max - tryNo), finished: finished,
               mismatch: clientSaid !== undefined && clientSaid !== null && !!clientSaid !== correct };
    if (movedTo) out.attempt_id = movedTo;                                    // #229 saved to the same question opened again (the page follows)
    if (placeOther_(code, nextOpts)) out.elsewhere = true;                   // #229 another page holds this work now: the cover comes after the feedback
    if (q.type === 'proof_fill' && !correct) out.marks = msbProofMarks_(answer, answerSpec_(q).k[0]);   // #57 which blanks were right
    if (!finished) { if (tm.away_n || tm.helper_n) dataUpdate_(TAB.ATTEMPTS, a._row, Object.assign({ away_n: awayN, away_sec: awaySec }, hlp)); return { out: out, nx: null }; }
    var times = tries.map(function (t) { return Number(t.time_sec) || 0; }).concat([sec]);
    var ans1 = tries.length ? Number(tries[0].time_answer_sec === '' || tries[0].time_answer_sec === undefined ? tries[0].time_sec : tries[0].time_answer_sec) || 0 : tm.answer;
    var t1 = ans1, slowAt = slowAbove_(a.difficulty, q.type, clean_(a.subskill)), result = correct ? (tryNo === 1 ? 'right_1' : 'right_2') : dk ? 'dont_know' : 'wrong_2';
    var screen = times.reduce(function (s, x) { return s + x; }, 0);          // #230 F (Minh 15/12) the FULL time: shown → Check (away no longer taken off; the teacher sees it as a note)
    if (inTs) result = correct && tryNo === 1 && !shown ? 'right_1' : correct ? 'right_later' : 'wrong_2';   // #42 a session: ONLY the first try counts
    var work = screen + groupPriorFor_(code, a);    // #192 working time: away counts in a session; earlier parts of the group count
    if (inTs && result === 'right_1' && work > slowHelpAbove_(a.difficulty, q.type, clean_(a.subskill))) result = 'right_slow';   // #88 slow-right (#189: counts as SLOW)
    if (shown) { out.shown = true; out.answer = answerText_(q, who); }
    var pageBand = nextOpts && typeof nextOpts === 'object' && /^[FNS]$/.test(String(nextOpts.band || '')) ? String(nextOpts.band) : '';   // #226c the page's timer decides the band (= the branch it shows)
    var band = pageBand || bandOfTime_(work, a.difficulty, q.type, clean_(a.subskill)), slow = band === 'S' || result === 'right_slow';   // #189 FAST / NORMAL / SLOW
    var track = clean_(a.kind) !== 'sample' && clean_(a.subskill), before = track ? progressOf_(code, clean_(a.subskill)) : null;
    var doneF = { status: 'done', finished_at: nowIso_(), n_tries: tryNo, try1_correct: tryNo === 1 && correct ? 'Yes' : 'No',
      correct: correct ? 'Yes' : 'No', result: result, answer_shown: correct && !shown ? '' : 'Yes', time_try1_sec: t1,
      time_total_sec: times.reduce(function (s, x) { return s + x; }, 0), slow_above_sec: slowAt, pace: result === 'right_1' || result === 'right_slow' ? (result === 'right_slow' ? 'slow' : paceWord_(band)) : '', time_rule: 3, time_screen_sec: screen,
      step_credit: 0, time_answer_sec: tries.map(function (t) { return Number(t.time_answer_sec) || 0; }).concat([tm.answer]).slice(-1)[0],
      away_n: awayN, away_sec: awaySec, counted: '', helper_n: hlp.helper_n || a.helper_n || '', helper_kinds: hlp.helper_kinds || clean_(a.helper_kinds), helper_sec: hlp.helper_sec || a.helper_sec || '' };
    // #263 speed: ONE write of the attempt row (done + its points) instead of two. The row is 'done' in this call's copy first (the
    // set / homework / session ends and the new score read it), written once the points are known; an error before → put back.
    var undo = null;
    if (track && dataRows_(TAB.ATTEMPTS).indexOf(a) >= 0) { undo = {}; Object.keys(doneF).forEach(function (k) { undo[k] = a[k]; a[k] = memoCell_(doneF[k]); }); }
    else dataUpdate_(TAB.ATTEMPTS, a._row, doneF);
    try {
    out.result = result; out.slow = slow;
    profMark_('save'); var pso = psAfterDone_(code, a); if (pso) out.pset = pso;                   // #46: the n-th question ends the set
    var hwo = hwKind_(a) ? hwaAfterDone_(code, a) : null; if (hwo) out.hw = hwo;   // #190 adaptive homework · #214 placement
    if (tsr && tsClosing_(tsr)) { tsEnd_(tsr, 'closed after the last question'); out.ts_ended = true; }   // #172 Close = finish this question
    else if (tsr && clean_(tsr.status) === 'open' && tsNMax_(tsr)) {             // #215 the N-th question is done → the practice ends (a multi-part: after its last part)
      var tsMine = attemptsOf_(code).map(function (x) { return clean_(x.attempt_id) === clean_(a.attempt_id) ? Object.assign({}, x, { status: 'done' }) : x; });
      var gq = questionRow_(clean_(a.qid)), midGroup = gq && clean_(gq.group_id) && (Number(gq.group_order) || 1) < (Number(gq.group_of) || 1);
      if (!midGroup && tsLen_(tsr, tsMine).done >= tsNMax_(tsr)) { tsEnd_(tsr, 'all ' + tsNMax_(tsr) + ' questions done'); out.ts_ended = true; out.ts_done = true; }
    }
    else if (tsr && clean_(tsr.status) === 'open' && lnOn_(tsr)) {               // #287 Learn new: N right in the round → the teacher's example of the next sub-skill
      var lnMine = attemptsOf_(code).map(function (x) { return clean_(x.attempt_id) === clean_(a.attempt_id) ? Object.assign({}, x, doneF) : x; }), lq = questionRow_(clean_(a.qid));
      if (!(lq && clean_(lq.group_id) && (Number(lq.group_order) || 1) < (Number(lq.group_of) || 1))) {
        var ln = lnAfter_(tsr, lnMine); if (ln.turn === 'teacher') out.ln = 'teacher'; if (ln.ended) { out.ts_ended = true; out.ts_done = true; }
      }
    }
    if (track) {
      var p = refreshStatus_(code, clean_(a.subskill)), gain = Math.round((p.position - before.position) * 100) / 100;
      if (undo) { doneF.step_credit = gain; doneF.counted = gain > 0 ? 'Yes' : 'No'; dataUpdate_(TAB.ATTEMPTS, a._row, doneF); undo = null; }   // #263 the one write
      else dataUpdate_(TAB.ATTEMPTS, a._row, { step_credit: gain, counted: gain > 0 ? 'Yes' : 'No' });   // #189 the points this answer added (or took)
      out.step_credit = gain;
      out.progress = { label: progressLabel_(p), level: p.level, steps: p.steps, need: p.need, solid: p.solid, position: p.position, reach: p.reach, gain: gain,
                       moved: p.solid !== before.solid || p.reach !== before.reach ? (p.solid ? 'Solid' : p.reach) : '' };
    } else out.step_credit = 0;
    } catch (e) { if (undo) Object.keys(undo).forEach(function (k) { a[k] = undo[k]; }); throw e; }
    if (!correct) {
      if (!hwKind_(a)) out.answer = answerText_(q, who);           // #190 a homework never shows the correct answer (assignment rule)
      var have = openReview_(code).some(function (r) { return clean_(r.qid) === q.qid; });
      if (!have) dataAppend_(TAB.REVIEW, [{ student_code: normCode_(code), qid: q.qid, subskill: txt_(clean_(a.subskill)), attempt_id: txt_(attemptId),
                                             reason: 'wrong_twice', added_at: nowIso_(), status: 'open', note: '' }]);
      out.review_added = !have;
    } else if (clean_(a.kind) === 'review' && tryNo === 1) {
      openReview_(code).filter(function (r) { return clean_(r.qid) === q.qid; }).forEach(function (r) {
        dataUpdate_(TAB.REVIEW, r._row, { status: 'cleared', cleared_at: nowIso_(), cleared_by: 'right_first_try' });
      });
      out.review_cleared = true;
    }
    profMark_('progress');
    // #35 speed: Practice (not Practice with teacher) gets its next question in the same call — Next then needs no server call
    if (hwo && hwo.set_done && nextOpts && typeof nextOpts === 'object' && nextOpts.want && nextOpts.want.qid) {   // #226c the page showed a branch but the set is over (should never happen): logged
      dataUpdate_(TAB.ATTEMPTS, a._row, { note: txt_('br≠server: the page showed ' + String(nextOpts.want.qid) + ', the set ended') }); console.warn('branch disagreement (set ended): ' + a.attempt_id); out.br_disagree = 'set_done';
    }
    var nx = null;                                                             // #263 chosen by submitTry after this lock is released
    if (nextOpts && typeof nextOpts === 'object' && !nextOpts.teacher && clean_(a.kind) !== 'teacher' && !(pso && pso.set_done) && !(hwo && hwo.set_done)) {
      var no = {}; ['subskill', 'review', 'device', 'pset', 'hw'].forEach(function (k) { if (nextOpts[k]) no[k] = nextOpts[k]; }); no.after = q.qid; no.prefetch = true; no.device = 'pre:' + String(nextOpts.device || '').slice(0, 30);
      if (nextOpts.want && typeof nextOpts.want === 'object' && nextOpts.want.qid) no.want = { qid: String(nextOpts.want.qid), aid: String(nextOpts.want.aid || '') };   // #226c the branch the page shows
      nx = { opts: no, from: clean_(a.attempt_id), have: Array.isArray(nextOpts.have) ? nextOpts.have.map(String) : [] };
    }
    if (nextOpts && typeof nextOpts === 'object' && nextOpts.teacher && clean_(a.kind) === 'teacher' && out.finished && !out.ts_ended && !out.ln && tsr && clean_(tsr.status) === 'open' &&
        String(nextOpts.teacher) === clean_(tsr.session_id)) {                    // #221 Practice with teacher: the next question with the save too (held until opened)
      nx = { teacher: true, from: clean_(a.attempt_id), have: [], opts: { teacher: String(nextOpts.teacher), after: q.qid, prefetch: true, device: 'pre:' + String(nextOpts.device || '').slice(0, 30), peek: nextOpts.peek ? String(nextOpts.peek) : '' } };   // #239 peek: the page may already show it
    }
    if (nx && String(getSettings_().save_split || 'on').toLowerCase() === 'off') { nextWithSave_(out, nx, function () { return nextQuestion_(code, nx.opts); }); nx = null; }   // #263 as before: inside the lock
    return { out: out, nx: nx };
  } finally { lock.releaseLock(); }
}

/** #77 never twice: the page numbers its tries (timeSec.n). When the Sheet already holds try n of this question with the same
 *  answer, this is the page sending it again after a lost reply (bad connection / Google error) → the saved result, nothing
 *  written. A different answer for an existing try n = the page is behind → the usual "question has changed". */
function tryAgain_(a, tries, max, answer, timeSec) {
  var n = timeSec && typeof timeSec === 'object' ? Math.round(Number(timeSec.n) || 0) : 0;
  if (!n || tries.length < n) return null;
  var t = tries[n - 1], q = libQuestion_(clean_(a.qid)); if (!t || !q) return null;
  var ans = q.type === 'proof_fill' ? proofClean_(q, String(answer === undefined || answer === null ? '' : answer)) : String(answer === undefined || answer === null ? '' : answer).trim().slice(0, ANS_MAX_);
  if (ans === null || clean_(t.answer) !== String(ans)) return null;
  var correct = isYes_(t.correct), finished = clean_(a.status) !== 'open';
  var out = { ok: true, dup: true, correct: correct, try_no: n, tries_left: Math.max(0, max - n), finished: finished };
  if (finished) { out.result = clean_(a.result); if (!correct) out.answer = answerText_(q, mcqWho_(clean_(a.student_code), tries)); }
  if (q.type === 'proof_fill' && !correct) out.marks = msbProofMarks_(ans, answerSpec_(q).k[0]);
  return out;
}

/** Browser call: the student pressed Hint. Logged every time (Hints tab); the step is not changed. */
function useHint(code, attemptId) {
  var lock = scriptLock_(20000);
  try {
    requireStudent_(code);
    var a = attemptRow_(code, attemptId), q = libQuestion_(clean_(a.qid));
    if (!q || !q.hint_html || hwKind_(a)) return { ok: false, msg: 'No hint for this question.' };   // #190 no hint in a homework
    dataAppend_(TAB.HINTS, [{ attempt_id: txt_(attemptId), student_code: normCode_(code), qid: q.qid, subskill: txt_(clean_(a.subskill)),
                              after_tries: triesOf_(attemptId).length, at: nowIso_() }]);
    dataUpdate_(TAB.ATTEMPTS, a._row, { hint_used: 'Yes', n_hints: (Number(a.n_hints) || 0) + 1 });
    return { ok: true, hint_html: q.hint_html };
  } finally { lock.releaseLock(); }
}

/** Browser call: the student's open review list. */
function reviewList(code) {
  cachedReads_();
  requireStudent_(code);
  return openReview_(code).map(function (r) { return { qid: clean_(r.qid), subskill: subskillName_(clean_(r.subskill)), added: dateStr_(r.added_at) }; });
}

/* ---------------- #229 one place at a time (Minh 15/12, BRAIN §5 #209 — "like WhatsApp Web") ----------------
 * A student's own work (placement, homework, set, practice, Practice with teacher) is used on ONE page at a time. The page that
 * opens it last holds it ("place" = browser id + tab id, kept in the script cache for 6 h); the other page shows a cover with
 * "Use here". Checked when work is opened (nextQuestion without from), on focus / visibility (placeCheck) and with each
 * Check / Next (the answer still counts: a covered page's Check of the same question is saved, FIX 2). Teacher pages: not used. */
var PLACE_TTL_ = 21600;
function placeKey_(code) { return 'place|' + normCode_(code); }
function placeOf_(code) { try { return CacheService.getScriptCache().get(placeKey_(code)) || ''; } catch (e) { return ''; } }
function placeSet_(code, place) { if (!place) return; try { CacheService.getScriptCache().put(placeKey_(code), String(place).slice(0, 60), PLACE_TTL_); } catch (e) {} }
/** true when another page holds the student's work (no place sent or nobody holds it → false) */
function placeOther_(code, o) { var p = o && typeof o === 'object' ? String(o.place || '') : ''; if (!p) return false; var h = placeOf_(code); return !!h && h !== p; }
/** focus / visibility: does this page still hold the work? (nobody holds it → this page takes it) */
function placeCheck(code, place) {
  requireStudent_(code); place = String(place || '');
  var h = placeOf_(code); if (!h && place) placeSet_(code, place);
  return { ok: true, mine: !place || !h || h === place };   // (a page that sends no place is never covered)
}
/** "Use here" (and opening work that came without a nextQuestion call, e.g. Start): this page holds it from now on */
function placeClaim(code, place) { requireStudent_(code); placeSet_(code, String(place || '')); return { ok: true, mine: true }; }
/** #229 FIX 2: a Check for a question that is no longer open — the same question (qid) is open again in the same work → that attempt */
function sameOpen_(code, a) {
  return attemptsOf_(code).filter(function (x) { return x !== a && clean_(x.attempt_id) !== clean_(a.attempt_id) && clean_(x.status) === 'open' &&
    clean_(x.scope) === clean_(a.scope) && clean_(x.qid) === clean_(a.qid) && triesOf_(x.attempt_id).length < maxTries_(x); })[0] || null;
}
/** #229 the page's Next (from) gets the open question: "changed" only when the work really moved on past the page (#37: another
 *  page answered a question in between), not when the open one simply comes after the page's question (handed out with its save,
 *  or opened on another page in the meantime — #229 FIX 1 drops its "pre:"). */
function movedOn_(mine, scope, from, open) {
  var f = mine.filter(function (x) { return clean_(x.attempt_id) === from; })[0]; if (!f) return true;
  var t0 = String(f.started_at || '');
  return mine.some(function (x) { return x !== f && x !== open && clean_(x.scope) === scope && clean_(x.status) === 'done' && String(x.started_at || '') > t0; });
}
