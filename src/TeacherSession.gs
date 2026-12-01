/**
 * MSB — "Practise with teacher" (ticket #9 v2, BRAIN §5 #30–#31; replaces the 26/11 Class mode).
 * The teacher ASSIGNS a scope to one student (sub-skills, start level, where to begin). The student's home shows a
 * "Practise with teacher" card at the top; inside, the app picks questions in that scope by the normal Practice rules
 * (one sub-skill at a time, level up when doing well), 3 tries (Settings class_max_tries), steps count like Practice.
 * The teacher follows with **Live**: the same question the student is on + what they have typed / chosen + the tries —
 * read ONLY when the teacher opens Live or presses Refresh (no polling). **Assign next** = the teacher chooses only the
 * NEXT question (one); after it the app picks again.
 *   Teacher_Sessions  one row per assignment (student, subskills, level, begin_sub, begin_qid, next_qid, status)
 *   Attempts          kind 'teacher', session_id = the assignment
 *   typing            the student's page sends what is typed / chosen (on change, debounced) → CacheService (6 h), never the Sheet
 */

function tsRow_(sid) { return dataFind_(TAB.TEACHER_SESSIONS, function (r) { return clean_(r.session_id) === String(sid); }); }
/** The student's open assignment (newest), or null. */
function tsOpenFor_(code) {
  var c = normCode_(code), list = dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'open'; });
  return list.length ? list[list.length - 1] : null;
}
/** Scope sub-skills in skill-map order, starting at begin_sub (then the rest, then wrapping round). */
function tsSubs_(ts) {
  var ord = skillIdx_().order, list = clean_(ts.subskills).split(',').map(function (x) { return x.trim(); }).filter(function (u) { return skillIdx_().sub[u]; });
  list.sort(function (a, b) { return (ord[a] || 999) - (ord[b] || 999); });
  var i = list.indexOf(clean_(ts.begin_sub));
  return i > 0 ? list.slice(i).concat(list.slice(0, i)) : list;
}
/** Level to serve in a sub-skill (#13, BRAIN §5 #32): starts at EXACTLY the teacher's level; inside this assignment the
 *  same rule as Practice moves it up (step credit of this assignment's answers at ≥ that level; steps_to_move_up → next
 *  level; H is the top). The student's own progress (mastery) is not changed by this — it follows the normal replay. */
function tsLevel_(ts, code, sub, mine) {
  var t = clean_(ts.level).toUpperCase(); if (!/^[EMH]$/.test(t)) return progressOf_(code, sub).level;
  var sid = clean_(ts.session_id), need = Number(getSettings_().steps_to_move_up) || 3, lv = lvIdx_(t), steps = 0;
  (mine || attemptsOf_(code)).filter(function (a) { return clean_(a.session_id) === sid && clean_(a.subskill) === String(sub) && clean_(a.status) === 'done'; })
    .sort(function (a, b) { return toMs_(a.finished_at) - toMs_(b.finished_at) || a._row - b._row; })
    .forEach(function (a) {
      if (lv >= 2 || lvIdx_(a.difficulty) < lv) return;
      steps += stepCredit_(clean_(a.result), clean_(a.pace) === 'slow');
      if (steps >= need) { lv++; steps = 0; }
    });
  return LV_[lv];
}
/** What to serve next in an assignment: the teacher's chosen question (begin question first, then Assign next), else the
 *  first not-solid scope sub-skill that has live questions, at tsLevel_. */
function tsPick_(ts, code, mine) {
  var sid = clean_(ts.session_id), used = mine.filter(function (a) { return clean_(a.session_id) === sid; });
  var pl = tsPlanOf_(ts), forced = clean_(ts.next_qid) || (pl[0] && pl[0].qid) || (!used.length ? clean_(ts.begin_qid) : '');   // #42: Up next slot 1 (fixed) too
  if (forced) { var fr = questionRow_(forced); if (fr && clean_(fr.status) === 'live') return { sub: clean_(fr.subskill), level: tsLevel_(ts, code, clean_(fr.subskill), mine), qid: forced }; }
  var live = liveBySub_(), subs = tsSubs_(ts), withQ = subs.filter(function (u) { return live[u]; });
  if (!withQ.length) return { msg: 'No questions here yet.' };
  for (var i = 0; i < withQ.length; i++) if (!progressOf_(code, withQ[i]).solid) return { sub: withQ[i], level: tsLevel_(ts, code, withQ[i], mine) };
  return { done_all: true, msg: 'Every sub-skill here is solid.' };
}
/** A chosen question was served: Assign next is used up (the begin question is used up by the first attempt itself). */
function tsUsed_(ts, qid) {
  var f = {}, pl = tsPlanOf_(ts);
  if (clean_(ts.next_qid) === String(qid)) { f.next_qid = ''; f.note = 'next ' + qid + ' served ' + nowIso_().slice(11, 16); }
  if (pl.length) { pl = pl.slice(1); pl.push(null); f.plan = txt_(JSON.stringify(pl)); ts.plan = f.plan; }   // #42: Up next moves up by one
  if (Object.keys(f).length) dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, f);
}

/* ---------- #42 "Up next" (from SML #112): the next 3 questions the app will give; the teacher can change / Swap any of them.
   Teacher_Sessions.plan = JSON [slot1, slot2, slot3], each null (the app picks) or {qid, fixed: true} (the teacher chose it).
   Slot 1 = Assign next (next_qid). Free slots are planned for the screen only (Refresh never writes); the same rule picks
   them when the student goes on, so what Control shows is what comes (unless the level moves up meanwhile). ---------- */
var TS_PLAN_N = 3;
function tsPlanOf_(ts) { try { var p = JSON.parse(clean_(ts && ts.plan) || '[]'); return Array.isArray(p) ? p.slice(0, TS_PLAN_N) : []; } catch (e) { return []; } }
function tsPlanLive_(qid, ts) { var r = qid && questionRow_(qid); return !!(r && clean_(r.status) === 'live' && tsSubs_(ts).indexOf(clean_(r.subskill)) >= 0); }
/** The 3 slots as the student will get them: [{qid, sub, level, fixed, assigned}]. */
function tsPlan_(ts, code, mine) {
  var sid = clean_(ts.session_id), pl = tsPlanOf_(ts), out = [], used = {}, cur = null;
  mine.forEach(function (a) { if (clean_(a.session_id) === sid) { used[clean_(a.qid)] = 1; if (clean_(a.status) === 'open') cur = a; } });
  var nx = clean_(ts.next_qid), started = mine.some(function (a) { return clean_(a.session_id) === sid; });
  var sim = mine.slice();
  for (var i = 0; i < TS_PLAN_N; i++) {
    var want = i === 0 && nx ? nx : (pl[i] && pl[i].qid) || (i === 0 && !started ? clean_(ts.begin_qid) : '');
    var taken = {}; out.forEach(function (x) { taken[x.qid] = 1; }); if (cur) taken[clean_(cur.qid)] = 1;
    if (want && tsPlanLive_(want, ts) && !taken[want]) { var wr = questionRow_(want); out.push({ qid: want, sub: clean_(wr.subskill), level: clean_(wr.difficulty).toUpperCase(), fixed: true, assigned: i === 0 && !!nx }); }
    else {
      var pk = tsPick_({ session_id: sid, subskills: ts.subskills, level: ts.level, begin_sub: ts.begin_sub, next_qid: '', plan: '[]', begin_qid: '' }, code, sim);
      if (!pk.sub) break;
      var pool = livePool_().filter(function (r) { return clean_(r.subskill) === pk.sub && !taken[clean_(r.qid)]; });
      if (!pool.length) break;
      var p = orderPool_(pool, sim, pk.level, out.length ? out[out.length - 1].qid : (cur ? clean_(cur.qid) : ''))[0];
      out.push({ qid: clean_(p.qid), sub: pk.sub, level: clean_(p.difficulty).toUpperCase(), fixed: false });
    }
    sim = sim.concat([{ qid: out[out.length - 1].qid, status: 'planned', session_id: sid, subskill: out[out.length - 1].sub }]);
  }
  return out;
}
function tsPlanView_(plan) {
  var DN = { E: 'Easy', M: 'Medium', H: 'Hard' };
  return plan.map(function (x, i) { return { i: i, qid: x.qid, sub: x.sub, sub_name: subskillName_(x.sub), level: x.level, level_name: DN[x.level] || x.level, fixed: !!x.fixed, assigned: !!x.assigned }; });
}
/** Browser call (#42): change one Up next slot — {sub, level} or {swap: true}; the app re-plans the free slots after it. */
function tsPlanEdit(code, student, i, spec) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c); if (!ts) throw new Error('SESSION: This practice is closed.');
    var mine = attemptsOf_(c), plan = tsPlan_(ts, c, mine); i = Math.max(0, Math.min(TS_PLAN_N - 1, Number(i) || 0)); spec = spec || {};
    var x = plan[i]; if (!x) throw new Error('FORM: Nothing planned there.');
    var sub = String(spec.sub || x.sub), lv = String(spec.level || x.level).toUpperCase();
    if (tsSubs_(ts).indexOf(sub) < 0 || !/^[EMH]$/.test(lv)) throw new Error('FORM: Pick a sub-skill of this practice and a level.');
    var ex = {}; plan.forEach(function (y, j) { if (j !== i) ex[y.qid] = 1; }); if (spec.swap) ex[x.qid] = 1;
    mine.forEach(function (a) { if (clean_(a.session_id) === clean_(ts.session_id)) ex[clean_(a.qid)] = 1; });
    var pool = livePool_().filter(function (r) { return clean_(r.subskill) === sub && !ex[clean_(r.qid)]; });
    var same = pool.filter(function (r) { return clean_(r.difficulty).toUpperCase() === lv; });
    var p = orderPool_(same.length ? same : pool, mine, lv, '')[0];
    if (!p || (spec.swap && clean_(p.qid) === x.qid)) throw new Error('FORM: No other question for this sub-skill and level.');
    var pl = tsPlanOf_(ts); while (pl.length < TS_PLAN_N) pl.push(null);
    plan.forEach(function (y, j) { pl[j] = y.fixed && !y.assigned ? { qid: y.qid, fixed: true } : null; });
    pl[i] = { qid: clean_(p.qid), fixed: true };
    var f = { plan: txt_(JSON.stringify(pl)) }; if (i === 0) { f.next_qid = txt_(clean_(p.qid)); f.next_set_at = nowIso_(); }
    dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, f);
    var out = tsLive(code, c);
    var DN = { E: 'Easy', M: 'Medium', H: 'Hard' };
    if (clean_(p.difficulty).toUpperCase() !== lv) out.note = 'No ' + DN[lv] + ' question left in ' + subskillName_(sub) + ' · nearest: ' + DN[clean_(p.difficulty).toUpperCase()];
    return out;
  } finally { lock.releaseLock(); }
}
/** Home card data for the student. */
function tsCard_(ts, code) {
  var subs = tsSubs_(ts), live = liveBySub_(), next = '';
  for (var i = 0; i < subs.length && !next; i++) if (live[subs[i]] && !progressOf_(code, subs[i]).solid) next = subs[i];
  return { session_id: clean_(ts.session_id), n: subs.length, next_name: next ? subskillName_(next) : '', solid: subs.filter(function (u) { return progressOf_(code, u).solid; }).length };
}

/* =========================== student =========================== */
function tsTypKey_(code) { return 'msb_ts_typ_' + normCode_(code); }
/** Browser call (student): what is typed / chosen on the open question now (sent on change, debounced). Cache only. */
function liveTyping(code, attemptId, typed) {
  cachedReads_();
  var st = requireStudent_(code), a = attemptRow_(st.student_code, attemptId);
  if (clean_(a.status) !== 'open') return { ok: false };
  try { CacheService.getScriptCache().put(tsTypKey_(st.student_code), JSON.stringify({ a: String(attemptId), t: String(typed || '').slice(0, 80), at: Date.now() }), 21600); } catch (e) {}
  return { ok: true };
}

/* =========================== teacher =========================== */
/** Browser call: tab "With teacher" — students with their open assignment + the skill tree for the Assign form. */
function tsHome(code, fresh) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var studs = studentList_().filter(function (s) { return s.active; }).map(function (s) {
    var ts = tsOpenFor_(s.code), o = { code: s.code, name: s.name, open: null };
    if (ts) {
      var subs = tsSubs_(ts), nx = clean_(ts.next_qid) ? questionRow_(clean_(ts.next_qid)) : null;
      o.open = { session_id: clean_(ts.session_id), subs: subs.map(function (u) { return { id: u, name: subskillName_(u) }; }), level: clean_(ts.level), begin_sub: clean_(ts.begin_sub),
                 begin_qid: clean_(ts.begin_qid), next_qid: clean_(ts.next_qid), next_name: nx ? subskillName_(clean_(nx.subskill)) : '', since: dateStr_(ts.created_at),
                 done: dataFilter_(TAB.ATTEMPTS, function (a) { return clean_(a.session_id) === clean_(ts.session_id) && clean_(a.status) === 'done'; }).length };
    }
    return o;
  });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), students: studs, tree: skillTree_() };
}
/** Browser call: assign "Practise with teacher". An older open one of the same student is closed. */
function tsStart(code, student, subIds, level, beginSub, beginQid) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), st = findStudent_(c);
    if (!st || !isYes_(st.active)) throw new Error('SESSION: Student not found or locked.');
    var idx = skillIdx_(), subs = (subIds || []).map(String).filter(function (u, i, a) { return idx.sub[u] && a.indexOf(u) === i; });
    if (!subs.length) throw new Error('SESSION: Tick at least one sub-skill.');
    var lv = String(level || '').toUpperCase(); if (!/^[EMH]$/.test(lv)) lv = 'E';
    var b = subs.indexOf(String(beginSub)) >= 0 ? String(beginSub) : '';
    var bq = String(beginQid || '');
    if (bq) { var r = questionRow_(bq); if (!r || clean_(r.status) !== 'live' || subs.indexOf(clean_(r.subskill)) < 0) throw new Error('SESSION: The first question is not live in these sub-skills.'); if (!b) b = clean_(r.subskill); }
    dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'open'; })
      .forEach(function (r) { dataUpdate_(TAB.TEACHER_SESSIONS, r._row, { status: 'closed', closed_at: nowIso_(), note: 'replaced' }); });
    dataAppend_(TAB.TEACHER_SESSIONS, [{ session_id: newId_('T'), student_code: c, subskills: txt_(subs.join(',')), level: lv, begin_sub: txt_(b), begin_qid: txt_(bq),
                                         next_qid: '', next_set_at: '', status: 'open', created_at: nowIso_(), closed_at: '', note: '' }]);
    return tsHome(code, true);
  } finally { lock.releaseLock(); }
}
/** Browser call: close an assignment (the card leaves the student's home; an unanswered open question stays as it is). */
function tsClose(code, sid) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var r = tsRow_(sid); if (!r) throw new Error('SESSION: Not found.');
    if (clean_(r.status) === 'open') dataUpdate_(TAB.TEACHER_SESSIONS, r._row, { status: 'closed', closed_at: nowIso_() });
    return tsHome(code, true);
  } finally { lock.releaseLock(); }
}

/** Browser call: Live / Refresh — the question the student is on now (their latest attempt of the open assignment; else
 *  their latest attempt anywhere), what is typed / chosen (cache), the tries, the key (teacher only). Read on demand only. */
/** #29 (BRAIN §5 #54): the teacher follows the student on TWO screens. mode 'control' (default): everything — status, the
 *  key and the hint. mode 'present' (the screen the teacher shares): the question, the tries and the current choice ONLY —
 *  no key, no hint, no status (Show answer asks tsAnswer). Both are read only when that screen opens or presses Refresh. */
function tsLive(code, student, mode) {
  freshReads_(); requireTeacher_(code);
  var c = normCode_(student), st = findStudent_(c);
  if (!st) throw new Error('SESSION: Student not found.');
  var ts = tsOpenFor_(c), sid = ts ? clean_(ts.session_id) : '';
  var all = attemptsOf_(c), mine = all.filter(function (a) { return clean_(a.status) !== 'skipped' || clean_(a.result) === 'key_skip'; }).sort(function (a, b) { return a._row - b._row; });
  var inTs = sid ? mine.filter(function (a) { return clean_(a.session_id) === sid; }) : [];
  var cur = (inTs.length ? inTs : mine).slice(-1)[0] || null;
  var out = { ok: true, student: { code: c, name: String(st.name || c) }, read_at: fmtDate_(new Date(), 'HH:mm:ss'), session: null, current: null };
  if (ts) {
    var nx = clean_(ts.next_qid) ? questionRow_(clean_(ts.next_qid)) : null;
    out.session = { session_id: sid, subs: tsSubs_(ts).map(function (u) { return { id: u, name: subskillName_(u) }; }), level: clean_(ts.level),
                    next_qid: clean_(ts.next_qid), next_name: nx ? subskillName_(clean_(nx.subskill)) + ' · ' + clean_(nx.difficulty) : '' };
  }
  if (ts && mode !== 'present') out.upnext = tsPlanView_(tsPlan_(ts, c, all));        // #42 Up next (planned for the screen only)
  if (!ts && mode === 'present') {                                                   // #42 (SML #119): Present after Close = the summary
    var last = dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'closed'; })
      .sort(function (x, y) { return toMs_(x.closed_at) - toMs_(y.closed_at) || x._row - y._row; }).pop();
    if (last && Date.now() - toMs_(last.closed_at) < 12 * 3600e3) {
      var sm = practiceSummaryCore_(c, { session: clean_(last.session_id) }, true);
      return { ok: true, mode: 'present', ended: true, student: out.student, read_at: out.read_at, session: { session_id: clean_(last.session_id) }, summary: sm.n || sm.skipped.length ? sm : null };
    }
  }
  if (!cur) return out;
  var q = libQuestion_(clean_(cur.qid)); if (!q) return out;
  var t = {}; try { t = JSON.parse(CacheService.getScriptCache().get(tsTypKey_(c)) || '{}'); } catch (e) {}
  var p = progressOf_(c, clean_(cur.subskill)), open = clean_(cur.status) === 'open';
  out.current = { attempt_id: clean_(cur.attempt_id), in_session: !!sid && clean_(cur.session_id) === sid, kind: clean_(cur.kind), q: clientQuestion_(q), answer: answerText_(q),
                  hint_html: q.hint_html || '', subskill: subskillName_(clean_(cur.subskill)), sub_id: clean_(cur.subskill), n_ex: nExamples_(clean_(cur.subskill)), difficulty: clean_(cur.difficulty), status: clean_(cur.status), result: clean_(cur.result),
                  tries: triesOf_(cur.attempt_id).map(function (x) { return { a: clean_(x.answer), ok: isYes_(x.correct) }; }), max_tries: maxTries_(cur), hint: isYes_(cur.hint_used),
                  typed: open && t.a === clean_(cur.attempt_id) ? t.t : '', typed_ago: open && t.a === clean_(cur.attempt_id) && t.at ? Math.round((Date.now() - t.at) / 1000) : null,
                  sec: open ? Math.max(0, Math.round((Date.now() - toMs_(cur.started_at)) / 1000)) : Number(cur.time_total_sec) || 0, progress: progressLabel_(p) };
  if (clean_(cur.result) === 'key_skip') out.current.status = 'key_skip';
  out.current.shown = isYes_(cur.answer_shown) && open;
  if (mode === 'present') {
    var k = out.current;
    out.current = { attempt_id: k.attempt_id, q: k.q, subskill: k.subskill, sub_id: k.sub_id, n_ex: k.n_ex, difficulty: k.difficulty, status: k.status,
                    tries: k.tries, typed: k.typed };
    out.mode = 'present'; if (out.session) out.session = { session_id: out.session.session_id };
  } else out.mode = 'control';
  out.done = sid ? inTs.filter(function (a) { return clean_(a.status) === 'done'; }).length : 0;
  return out;
}
/** Browser call (#29): Show answer on the Present screen — the key of THIS student's attempt only. */
function tsAnswer(code, student, attemptId) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student), a = attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === String(attemptId || ''); })[0];
  if (!a) throw new Error('SESSION: That question is not this student\'s.');
  var q = libQuestion_(clean_(a.qid)); if (!q) throw new Error('SESSION: Question not found.');
  return { ok: true, attempt_id: clean_(a.attempt_id), answer: answerText_(q) };
}

/** Browser call (#42): Show answer on Present = shown to the student too (the screen is shared): the key, and the open
 *  question is marked answer_shown — the student's next Check closes it (no credit) and Next comes. A write, under the lock. */
function tsReveal(code, student, attemptId) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), a = attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === String(attemptId || ''); })[0];
    if (!a) throw new Error('SESSION: That question is not this student\'s.');
    var q = libQuestion_(clean_(a.qid)); if (!q) throw new Error('SESSION: Question not found.');
    if (clean_(a.kind) === 'teacher' && clean_(a.status) === 'open' && !isYes_(a.answer_shown)) dataUpdate_(TAB.ATTEMPTS, a._row, { answer_shown: 'Yes' });
    return { ok: true, attempt_id: clean_(a.attempt_id), answer: answerText_(q), shown: clean_(a.kind) === 'teacher' && clean_(a.status) === 'open' };
  } finally { lock.releaseLock(); }
}
/** Browser call (#42, SML #114): "Skip — key problem" on Control — the open question is closed with result key_skip (counted
 *  nowhere: not done, no tries counted), listed on its own line in the summary, and put in the teacher's Asked list
 *  ("Key problem — skipped in Practise with teacher") to fix later. The student moves on at the next Check (or Next / reload). */
function tsSkip(code, student, attemptId) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c); if (!ts) throw new Error('SESSION: This practice is closed.');
    var a = attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === String(attemptId || ''); })[0];
    if (!a || clean_(a.session_id) !== clean_(ts.session_id)) throw new Error('SESSION: That question is not in this practice.');
    if (clean_(a.status) !== 'open') throw new Error('FORM: This question is already finished.');
    dataUpdate_(TAB.ATTEMPTS, a._row, { status: 'skipped', result: 'key_skip', finished_at: nowIso_(), step_credit: 0, counted: 'No' });
    dataAppend_(TAB.ASKS, [{ ask_id: newId_('Q'), student_code: c, kind: 'key_skip', set_id: '', attempt_id: txt_(clean_(a.attempt_id)), qid: clean_(a.qid),
                             note: txt_('Key problem — skipped in Practise with teacher'), at: nowIso_(), status: 'open', resolved_at: '', resolved_by: '' }]);
    var out = tsLive(code, c); out.skipped_qid = clean_(a.qid);
    return out;
  } finally { lock.releaseLock(); }
}

/** Browser call: questions to choose from for Assign next / the first question — one sub-skill at one level. */
function tsCandidates(code, student, sub, level) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student), lv = String(level || '').toUpperCase(), seen = {};
  attemptsOf_(c).forEach(function (a) { if (clean_(a.status) === 'done') seen[clean_(a.qid)] = (seen[clean_(a.qid)] || 0) + 1; });
  var rows = livePool_().filter(function (r) { return clean_(r.subskill) === String(sub) && (!/^[EMH]$/.test(lv) || clean_(r.difficulty).toUpperCase() === lv); })
    .sort(function (a, b) { return (seen[clean_(a.qid)] || 0) - (seen[clean_(b.qid)] || 0) || (Number(a.level) || 1) - (Number(b.level) || 1) || (clean_(a.qid) < clean_(b.qid) ? -1 : 1); });
  var per = {}, out = [];                                                       // #46 C9: variety — at most 2 per pattern / template
  rows.forEach(function (r) {
    if (out.length >= 15) return;
    var q = libQuestion_(clean_(r.qid)), k = previewPat_(q) || clean_(r.qid);
    if ((per[k] || 0) >= 2) return; per[k] = (per[k] || 0) + 1; out.push([r, q]);
  });
  return { ok: true, level: lv, items: out.map(function (x) {
    var r = x[0], q = x[1], txt = q ? String(q.stem_html || '').replace(/<svg[\s\S]*?<\/svg>/g, ' [figure] ').replace(/<[^>]+>/g, ' ').replace(/\\[()]/g, '').replace(/\s+/g, ' ').trim() : '';
    return { qid: clean_(r.qid), difficulty: clean_(r.difficulty), level: Number(r.level) || 1, seen: seen[clean_(r.qid)] || 0, preview: txt.slice(0, 110), thumb: previewThumb_(q) };
  }) };
}
/** Browser call: Assign next — the student's NEXT question is this one (once); then the app picks again. */
function tsAssignNext(code, student, qid) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c);
    if (!ts) throw new Error('SESSION: Assign "Practise with teacher" to this student first.');
    var r = questionRow_(qid); if (!r || clean_(r.status) !== 'live') throw new Error('SESSION: This question is not live.');
    var pl = tsPlanOf_(ts); while (pl.length < TS_PLAN_N) pl.push(null); pl[0] = { qid: String(qid), fixed: true };   // #42: = Up next slot 1
    dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, { next_qid: txt_(qid), next_set_at: nowIso_(), plan: txt_(JSON.stringify(pl)) });
    return tsLive(code, c);
  } finally { lock.releaseLock(); }
}
