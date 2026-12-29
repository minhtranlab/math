/**
 * MSB — "Practice with teacher" (ticket #9 v2, BRAIN §5 #30–#31; replaces the 26/11 Class mode).
 * The teacher ASSIGNS a scope to one student (sub-skills, start level, where to begin). The student's home shows a
 * "Practice with teacher" card at the top; inside, the app picks questions in that scope by the normal Practice rules
 * (one sub-skill at a time, level up when doing well), 3 tries (Settings class_max_tries), steps count like Practice.
 * The teacher follows with **Live**: the same question the student is on + what they have typed / chosen + the tries —
 * read ONLY when the teacher opens Live or presses Refresh (no polling). **Assign next** = the teacher chooses only the
 * NEXT question (one); after it the app picks again.
 *   Teacher_Sessions  one row per assignment (student, subskills, level, begin_sub, begin_qid, next_qid, status)
 *   Attempts          kind 'teacher', session_id = the assignment
 *   typing            the student's page sends what is typed / chosen (on change, debounced) → CacheService (6 h), never the Sheet
 */

/** #92 a Practice with teacher's question filter (Teacher_Sessions.filter, e.g. 0580:Extended), or null = every question. */
function tsFilter_(ts) { return ts ? poolFilter_(ts.filter) : null; }
function tsRow_(sid) { return dataFind_(TAB.TEACHER_SESSIONS, function (r) { return clean_(r.session_id) === String(sid); }); }
/** The student's open assignment (newest), or null. */
function tsOpenFor_(code) {
  var c = normCode_(code), list = dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'open'; });
  return list.length ? list[list.length - 1] : null;
}
/** #172 the student's practice that is still running: open, or "closing" (the teacher pressed Close: the student finishes the
 *  question on screen, then it ends). */
function tsActiveFor_(code) {
  var c = normCode_(code), list = dataFilter_(TAB.TEACHER_SESSIONS, function (r) { var s = clean_(r.status); return normCode_(r.student_code) === c && (s === 'open' || s === 'closing'); });
  return list.length ? list[list.length - 1] : null;
}
function tsClosing_(ts) { return !!ts && clean_(ts.status) === 'closing'; }
/** #215 (Minh 10/12) session length: Teacher_Sessions.n_max (5 / 10 / 20; blank = unlimited). A multi-part question = 1: it
 *  counts when its LAST part is done. tsLen_ → {n, done, pos} (n 0 = unlimited; pos = the question number on screen). */
function tsNMax_(ts) { var n = Number(ts && ts.n_max); return n > 0 ? n : 0; }
function tsLen_(ts, mine, curQid) {
  var sid = clean_(ts.session_id), done = 0;
  (mine || []).forEach(function (a) {
    if (clean_(a.session_id) !== sid || clean_(a.status) !== 'done') return;
    var q = questionRow_(clean_(a.qid)); if (!q || !clean_(q.group_id) || (Number(q.group_order) || 1) >= (Number(q.group_of) || 1)) done++;
  });
  return { n: tsNMax_(ts), done: done, pos: done + 1 };
}
/** #239 Control and Present stay in sync (End / Close on one → the other shows Closing): the state of a student's practice in
 *  the script cache, read by tsState every few seconds (no Sheet read). */
/** #239 the teacher's last change to Up next (Assign next, Change / Swap / unlock, sub-skills): a time stamp in the cache. The
 *  student page compares it with the stamp of its peek (every 3 s while a question is on screen) and peeks again when it is newer,
 *  so the question that Next shows at once is still the teacher's Up next 1. */
function tsPlanBump_(ts) { try { CacheService.getScriptCache().put('msb_tspv_' + normCode_(ts.student_code), String(Date.now()), 21600); } catch (e) {} }
function tsPlanV_(code) { try { return Number(CacheService.getScriptCache().get('msb_tspv_' + normCode_(code)) || 0) || 0; } catch (e) { return 0; } }
/** Browser call (student page, Practice with teacher, every 3 s while a question is on screen): {v}. Cache only. */
function tsPlanV(code, learn, have) { cachedReads_(); var st = requireStudent_(code), o = { ok: true, v: tsPlanV_(st.student_code) }; if (learn) { o.ln = lnCached_(st.student_code); var dq = lnPushed_(normCode_(st.student_code), o.ln, have); if (dq) o.demo = dq; } return o; }   // #287 learn: whose turn (cache, else script properties)
function tsStatePut_(ts, st, aid) {
  var k = 'msb_tsst_' + normCode_(ts.student_code), o = { sid: clean_(ts.session_id), st: st }; if (lnOn_(ts)) o.ln = lnKey_(ts, aid);   // #287 + whose turn
  try { CacheService.getScriptCache().put(k, JSON.stringify(o), 21600); } catch (e) {}
  if (o.ln) try { PropertiesService.getScriptProperties().setProperty(k, JSON.stringify(o)); } catch (e) {}
}
/** Browser call (Control / Present, every 5 s while a practice is on screen): {sid, st: open | closing | closed}. Cache only. */
function tsState(code, student, learn, have, mode) {
  cachedReads_(); requireTeacher_(code);
  if (learn) { var lv = lnCached_(student) || { sid: '', st: 'open' }, dq = lnPushed_(normCode_(student), lv, have); if (dq) lv.demo = mode === 'control' ? lnFull_({ aid: String(lv.ln.k).split('|')[2], q: dq }, dq.qid, normCode_(student)) : dq; return lv; }   // #287 · #296 + the example itself (#298 Control: with its key)
  var v = null; try { v = JSON.parse(CacheService.getScriptCache().get('msb_tsst_' + normCode_(student)) || 'null'); } catch (e) { v = null; }
  return v || { sid: '', st: 'open' };
}
/** #172 a closing practice ends now (after its last question, or at once with End now). */
function tsEnd_(ts, note) {
  if (!ts || clean_(ts.status) === 'closed') return;
  tsStatePut_(ts, 'closed');                                                   // #239 Control + Present follow
  tsDropHeld_(ts);
  dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, { status: 'closed', closed_at: nowIso_(), note: txt_(note || '') });
}
/** Scope sub-skills in skill-map order, starting at begin_sub (then the rest, then wrapping round). */
function tsSubs_(ts) {
  var ord = skillIdx_().order, list = clean_(ts.subskills).split(',').map(function (x) { return x.trim(); }).filter(function (u) { return skillIdx_().sub[u]; });
  list.sort(function (a, b) { return (ord[a] || 999) - (ord[b] || 999); });
  var i = list.indexOf(clean_(ts.begin_sub));
  return i > 0 ? list.slice(i).concat(list.slice(0, i)) : list;
}
/* ---------- #47 smart picking (Smart.gs) + "Up next" = 5 (BRAIN §5 #76).
   Teacher_Sessions.plan = JSON [slot1 … slot5]: null (the app picks) or {qid, by: 'app' | 'teacher'}.
   Slot 1 is FIXED: it is stored when the previous question is served, so it comes next whatever the result.
   Slots 2–5 are re-planned after every answer (smNext_ replays the session) unless the teacher set them (locked until used).
   Assign next = the teacher sets slot 1 (next_qid kept for old rows). ---------- */
var TS_PLAN_N = 5;
function tsPlanOf_(ts) {
  var p; try { p = JSON.parse(clean_(ts && ts.plan) || '[]'); } catch (e) { p = []; }
  if (!Array.isArray(p)) p = [];
  p = p.slice(0, TS_PLAN_N).map(function (x) { return x && x.qid ? { qid: String(x.qid), by: x.by === 'app' ? 'app' : 'teacher' } : null; });   // #42 rows: {qid, fixed} = teacher
  while (p.length < TS_PLAN_N) p.push(null);
  return p;
}
function tsPlanLive_(qid, ts) { var r = qid && questionRow_(qid); return !!(r && clean_(r.status) === 'live' && tsSubs_(ts).indexOf(clean_(r.subskill)) >= 0); }
/** Smart options of a session: the scope sub-skills that have live questions, easy → hard, start = the teacher's level. */
function tsSmartOpts_(ts) { var A = arguments; return withStu_(ts ? clean_(ts.student_code) : '', tsFilter_(ts), function () { return tsSmartOptsF_.apply(null, A); }); }   // #92 the session's filter
function tsSmartOptsF_(ts) {
  var live = liveBySub_(), subs = lnOn_(ts) ? [lnState_(ts).sub].filter(function (u) { return live[u]; }) : tsSubs_(ts).filter(function (u) { return live[u]; });   // #287 a round = one sub-skill
  var lv = clean_(ts.level).toUpperCase(), code = clean_(ts.student_code);
  return { order: smOrder_(subs, clean_(ts.session_id)), start: /^[EMH]$/.test(lv) ? lv : 'E', teacher: true, mode: tsMode_(ts),   // #189 Steady / Stretch
           prog: function (u) { return tsProg_(ts, code, u); } };                  // #287 + Level up
}
function tsSessionRows_(ts, mine) { var sid = clean_(ts.session_id); return mine.filter(function (a) { return clean_(a.session_id) === sid && (clean_(a.status) !== 'skipped' || clean_(a.result) === 'key_skip') && !tsHeld_(a); }); }   // #221 a held question is still "Up next 1"
/** #221 a question handed out with the save (Practice with teacher) that the student has not opened yet: device "pre:…", open.
 *  Until it is opened it is Up next 1 for the teacher (not "Now"), and the teacher can still change it. */
function tsHeld_(a) { return !!a && clean_(a.kind) === 'teacher' && clean_(a.status) === 'open' && /^pre:/.test(clean_(a.device)); }
/** #221 a practice ends / is replaced: its held question was never seen → skipped (counts nothing). */
function tsDropHeld_(ts) {
  if (!ts) return; var sid = clean_(ts.session_id);
  attemptsOf_(normCode_(ts.student_code)).forEach(function (a) { if (clean_(a.session_id) === sid && tsHeld_(a)) dataUpdate_(TAB.ATTEMPTS, a._row, { status: 'skipped', result: 'pre_unused', finished_at: nowIso_(), step_credit: 0, counted: 'No' }); });
}
/** #51 The next question by the session's rule, after these events: the next PART of a multi-part question first; then
 *  the #189 rotation (Smart.gs: Steady / Stretch, levels from the 0–9 score). ex = questions not to use (open / planned),
 *  soft = done in this session. */
function tsNext_(ts, code, mine, ev, soft, ex, o) { var A = arguments; return withStu_(ts ? clean_(ts.student_code) : '', tsFilter_(ts), function () { return tsNextF_.apply(null, A); }); }   // #92 the session's filter
function tsNextF_(ts, code, mine, ev, soft, ex, o) {
  var last = ev.length ? ev[ev.length - 1] : null, pr = last && last.qid && groupNextRow_(last.qid);
  if (pr && !ex[clean_(pr.qid)]) return { qid: clean_(pr.qid), sub: clean_(pr.subskill), level: clean_(pr.difficulty).toUpperCase(), why: 'part' };
  if (!o.order.length) return null;
  var nx = smNext_(ev, o), q = nx && smQuestion_(nx.sub, nx.level, mine, soft, ex);
  return q ? { qid: q.qid, sub: q.sub, level: q.level, why: nx.why } : null;
}
/** #189 the mode of a session: 'stretch' or 'steady' (older 'revise' / 'master' rows = Steady; Master is gone). */
function tsMode_(ts) { return tsModeOf_(ts); }
/** The teacher's / stored slot 1 if it can still be served, else ''. */
function tsSlot1_(ts, used) {
  var pl = tsPlanOf_(ts), nx = clean_(ts.next_qid), c = nx || (pl[0] && pl[0].qid) || '';
  if (!c && !used.length) c = clean_(ts.begin_qid);                                      // the first question given at Start (#9)
  var r = c && questionRow_(c), ok = r && clean_(r.status) === 'live' && (c === nx || tsSubs_(ts).indexOf(clean_(r.subskill)) >= 0);   // Assign next may come from another sub-skill (#9)
  return ok && !used.some(function (a) { return clean_(a.qid) === c && clean_(a.status) === 'open'; }) ? c : '';
}
/** What to serve next: slot 1 (fixed) if set, else the smart pick (a question not used in this session if possible). */
function tsPick_(ts, code, mine) { var A = arguments; return withStu_(ts ? clean_(ts.student_code) : '', tsFilter_(ts), function () { return tsPickF_.apply(null, A); }); }   // #92 the session's filter
function tsPickF_(ts, code, mine) {
  var used = tsSessionRows_(ts, mine), forced = tsSlot1_(ts, used);
  if (forced) { var fr = questionRow_(forced), su = String(ts.subskills || '').split(',').map(function (x) { return x.trim(); }), u2 = clean_(fr.subskill2);   // #254 (#253 review 2): the item came
    if (su.indexOf(clean_(fr.subskill)) < 0 && u2 && su.indexOf(u2) >= 0) return { sub: u2, level: (/^[EMH]$/i.test(clean_(fr.difficulty2)) ? clean_(fr.difficulty2) : clean_(fr.difficulty)).toUpperCase(), qid: forced };   // by its second tag
    return { sub: clean_(fr.subskill), level: clean_(fr.difficulty).toUpperCase(), qid: forced }; }
  var o = tsSmartOpts_(ts); if (!o.order.length) return { msg: 'No questions here yet.' };
  var soft = {}, hard = {}; used.forEach(function (a) { (clean_(a.status) === 'open' ? hard : soft)[clean_(a.qid)] = 1; });
  var q = tsNext_(ts, code, mine, smEvents_(used), soft, hard, o);
  return q ? { sub: q.sub, level: q.level, qid: q.qid, why: q.why } : { msg: 'No questions here yet.' };
}
/** A question was served: the plan moves up by one; the NEW slot 1 is fixed now (teacher's slot 2, else the smart pick
 *  with this question still unanswered) — so the question after this one does not depend on this answer. */
function tsUsed_(ts, qid) {
  var pl = tsPlanOf_(ts).slice(1); pl.push(null);
  var f = {};
  if (clean_(ts.next_qid)) { f.next_qid = ''; f.note = 'next ' + qid + ' served ' + nowIso_().slice(11, 16); }
  if (!pl[0]) {
    var c = normCode_(ts.student_code), mine = attemptsOf_(c), used = tsSessionRows_(ts, mine), o = tsSmartOpts_(ts);
    if (o.order.length) {
      var soft = {}, hard = {}; used.forEach(function (a) { (clean_(a.status) === 'open' ? hard : soft)[clean_(a.qid)] = 1; });
      pl.slice(1).forEach(function (x) { if (x) hard[x.qid] = 1; });
      var q = tsNext_(ts, c, mine, smEvents_(used), soft, hard, o); if (q) pl[0] = { qid: q.qid, by: 'app' };
    }
  }
  f.plan = txt_(JSON.stringify(pl)); ts.plan = f.plan; if (f.next_qid === '') ts.next_qid = '';
  dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, f);
}
/** The 5 slots as the student will get them now: [{qid, sub, level, by, why}] — slot 1 fixed, teacher slots locked, the rest
 *  planned by the same smart rule (answers not in yet = neutral). Read only. */
function tsPlan_(ts, code, mine) { var A = arguments; return withStu_(ts ? clean_(ts.student_code) : '', tsFilter_(ts), function () { return tsPlanF_.apply(null, A); }); }   // #92 the session's filter
function tsPlanF_(ts, code, mine) {
  var used = tsSessionRows_(ts, mine), pl = tsPlanOf_(ts), o = tsSmartOpts_(ts), ev = smEvents_(used), out = [];
  var soft = {}, ex = {}; used.forEach(function (a) { (clean_(a.status) === 'open' ? ex : soft)[clean_(a.qid)] = 1; });
  var s1 = tsSlot1_(ts, used);
  pl.forEach(function (x, i) { if (x && (i || !s1)) ex[x.qid] = 1; }); if (s1) ex[s1] = 1;
  for (var i = 0; i < TS_PLAN_N; i++) {
    var want = i === 0 ? s1 : (pl[i] && tsPlanLive_(pl[i].qid, ts) ? pl[i].qid : ''), item = null;
    if (want) { var wr = questionRow_(want); item = { qid: want, sub: clean_(wr.subskill), level: clean_(wr.difficulty).toUpperCase(), by: i === 0 && pl[0] && pl[0].by === 'app' && !clean_(ts.next_qid) ? 'app' : 'teacher', fixed: true }; }
    else if (o.order.length) {
      var q = tsNext_(ts, code, mine, ev, soft, ex, o);
      if (q) { item = { qid: q.qid, sub: q.sub, level: q.level, by: 'plan', fixed: false, why: q.why }; ex[q.qid] = 1; }
    }
    if (!item) break;
    out.push(item); ev = ev.concat([{ sub: item.sub, level: item.level, qid: item.qid }]);
  }
  return out;
}
function tsStemText_(q) {
  return q ? String(q.stem_html || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\[()\[\]]/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() : '';
}
function tsPlanView_(plan) {
  return plan.map(function (x, i) {
    var q = libQuestion_(x.qid), t = tsStemText_(q);
    return { i: i, qid: x.qid, sub: x.sub, sub_name: subskillName_(x.sub), level: x.level, fixed: !!x.fixed, by: x.by, locked: x.by === 'teacher', why: x.why || '',
             stem: t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, '') + '…' : t, thumb: previewThumb_(q) };
  });
}
/** Browser call: change one Up next slot — {sub, level} · {swap: true} · {qid} (a question picked in the preview) ·
 *  {quick: 'up' | 'other'} (#287 Level up / Another type → slot 1) · {unlock: true} (back to the app's plan). A teacher slot is locked until it is used. */
function tsPlanEdit(code, student, i, spec) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c); if (!ts) throw new Error('SESSION: This practice is closed.');
    var mine = attemptsOf_(c), plan = tsPlan_(ts, c, mine); i = Math.max(0, Math.min(TS_PLAN_N - 1, Number(i) || 0)); spec = spec || {};
    var pl = tsPlanOf_(ts), x = plan[i], qk = null;
    if (spec.quick) { qk = tsQuick_(ts, c, mine); i = 0; x = plan[0]; qk = spec.quick === 'up' ? qk.up : qk.other; if (!qk) throw new Error(spec.quick === 'up' ? 'FORM: Already at Hard.' : 'FORM: Only one sub-skill is ticked.'); spec = { sub: qk.sub, level: qk.level }; }
    if (spec.unlock) { if (i === 0) throw new Error('FORM: Question 1 is fixed — change it instead.'); pl[i] = null; dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, { plan: txt_(JSON.stringify(pl)) }); tsPlanBump_(ts); return tsLive(code, c); }
    var p;
    if (spec.qid) {
      p = questionRow_(String(spec.qid));
      if (!p || clean_(p.status) !== 'live' || tsSubs_(ts).indexOf(clean_(p.subskill)) < 0) throw new Error('FORM: That question is not live in this practice.');
    } else {
      if (!x && !qk) throw new Error('FORM: Nothing planned there.');
      var sub = String(spec.sub || x.sub), lv = String(spec.level || x.level).toUpperCase();
      if (tsSubs_(ts).indexOf(sub) < 0 || !/^[EMH]$/.test(lv)) throw new Error('FORM: Pick a sub-skill of this practice and a level.');
      var ex = {}; plan.forEach(function (y, j) { if (j !== i) ex[y.qid] = 1; }); if (spec.swap) ex[x.qid] = 1;
      tsSessionRows_(ts, mine).forEach(function (a) { ex[clean_(a.qid)] = 1; });
      var pool = orderPool_(withStu_(c, tsFilter_(ts), livePool_).filter(function (r) { return clean_(r.subskill) === sub && !(spec.swap && clean_(r.qid) === x.qid); }), mine, lv, '');   // #164 the student's angles
      var at = function (r) { return clean_(r.difficulty).toUpperCase() === lv; }, fr = function (r) { return !ex[clean_(r.qid)]; };
      p = pool.filter(function (r) { return at(r) && fr(r); })[0] || pool.filter(at)[0] ||                // not planned / not done first; a small pool may repeat
          (spec.swap ? null : pool.filter(fr)[0] || pool[0]);                                              // Swap stays at the same level
      if (!p) throw new Error('FORM: No other question for this sub-skill and level.');
    }
    // keep what is fixed now (slot 1 + teacher slots); the changed slot becomes a teacher slot
    plan.forEach(function (y, j) { pl[j] = j === 0 && y.fixed ? { qid: y.qid, by: y.by === 'app' ? 'app' : 'teacher' } : (y.by === 'teacher' ? { qid: y.qid, by: 'teacher' } : null); });
    pl[i] = { qid: clean_(p.qid), by: 'teacher' };
    var f = { plan: txt_(JSON.stringify(pl)) }; if (qk && qk.levels) f.levels = txt_(JSON.stringify(qk.levels)); if (i === 0) { f.next_qid = txt_(clean_(p.qid)); f.next_set_at = nowIso_(); }
    dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, f); tsPlanBump_(ts);   // #239
    var out = tsLive(code, c);
    if (!spec.qid && clean_(p.difficulty).toUpperCase() !== String(spec.level || x.level).toUpperCase()) out.note = 'No ' + String(spec.level || x.level).toUpperCase() + ' question left in ' + subskillName_(clean_(p.subskill)) + ' · nearest: ' + clean_(p.difficulty).toUpperCase();
    return out;
  } finally { lock.releaseLock(); }
}
/** #287 D7 the quick buttons (every mode): Level up = the sub-skill on screen one level higher, for the rest of this practice;
 *  Another type = the next ticked sub-skill (after Up next 1's, when that is already another one). null = not possible. */
function tsQuick_(ts, code, mine) {
  var rows = tsSessionRows_(ts, mine), cur = rows[rows.length - 1] || null, plan = null, s1 = tsSlot1_(ts, rows), r1 = s1 && questionRow_(s1);
  var sub = cur ? clean_(cur.subskill) : r1 ? clean_(r1.subskill) : '', lv = cur ? clean_(cur.difficulty).toUpperCase() : r1 ? clean_(r1.difficulty).toUpperCase() : '';
  if (!sub) { plan = tsPlan_(ts, code, mine)[0]; if (!plan) return { up: null, other: null }; sub = plan.sub; lv = plan.level; }
  var ls = tsLevels_(ts), own = ls[sub]; if (own && SM_LV.indexOf(own) > SM_LV.indexOf(lv)) lv = own;
  var up = null, other = null;
  if (lv !== 'H' && tsSubs_(ts).indexOf(sub) >= 0) { var l2 = {}; Object.keys(ls).forEach(function (k) { l2[k] = ls[k]; }); l2[sub] = smUp_(lv); up = { sub: sub, level: l2[sub], levels: l2 }; }
  var ord = lnOrder_(ts), from = clean_(ts.next_qid) && r1 && clean_(r1.subskill) !== sub ? clean_(r1.subskill) : sub, at = ord.indexOf(from), to = ord.length > 1 ? ord[(at + 1) % ord.length] : '';
  if (to && to === sub) to = ord.length > 2 || from === sub ? ord[(at + 2) % ord.length] : '';   // never the one on screen
  if (to && to !== sub) { var o = tsSmartOpts_(ts); o.order = [to]; var n = smNext_([], o); other = { sub: to, level: n ? n.level : 'E' }; }
  return { up: up, other: other };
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
/** #219 Browser call (student): a helper-tool signal on the open question → the teacher's Control shows ⚠ at once (the try
 *  itself carries the count when it is checked). Cache only, never the Sheet. */
function helperPing(code, attemptId, kind) {
  cachedReads_();
  var st = requireStudent_(code), c = normCode_(st.student_code), k = helperKinds_(kind); if (!k) return { ok: false };
  var v = hlpLiveGet_(c); if (v.a !== String(attemptId)) v = { a: String(attemptId), n: 0, kinds: '' };
  v.n++; v.kinds = helperMerge_(v.kinds, k); v.at = Date.now();
  try { CacheService.getScriptCache().put('msb_hlp_' + c, JSON.stringify(v), 21600); } catch (e) {}
  return { ok: true };
}
function hlpLiveGet_(c) { try { return JSON.parse(CacheService.getScriptCache().get('msb_hlp_' + c) || 'null') || {}; } catch (e) { return {}; } }
function liveTyping(code, attemptId, typed) {
  cachedReads_();
  var st = requireStudent_(code), a = attemptRow_(st.student_code, attemptId);
  if (clean_(a.status) !== 'open') return { ok: false };
  tsTypPut_(st.student_code, { a: String(attemptId), t: String(typed || '').slice(0, 400), at: Date.now() });
  return { ok: true };
}
/** #85 the student's typing / pick for the teacher: the cache alone lost it (big tab snapshots push small keys out), so it is
 *  also kept in the script properties (tiny, one key per student); the reader takes the newer of the two. Never the Sheet. */
function tsTypPut_(code, v) {
  var k = tsTypKey_(code), s = JSON.stringify(v);
  try { CacheService.getScriptCache().put(k, s, 21600); } catch (e) {}
  try { PropertiesService.getScriptProperties().setProperty(k, s); } catch (e) {}
}
function tsTypGet_(code) {
  var k = tsTypKey_(code), a = {}, b = {};
  try { a = JSON.parse(CacheService.getScriptCache().get(k) || '{}'); } catch (e) {}
  try { b = JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '{}'); } catch (e) {}
  return (Number(b.at) || 0) > (Number(a.at) || 0) ? b : a;
}
function tsTypDel_(code) {
  var k = tsTypKey_(code);
  try { CacheService.getScriptCache().removeAll([k]); } catch (e) {}
  try { PropertiesService.getScriptProperties().deleteProperty(k); } catch (e) {}
}

/* =========================== teacher =========================== */
/** Browser call: tab "With teacher" — students with their open assignment + the skill tree for the Assign form. */
function tsHome0_(code, fresh) {
  if (fresh) freshReads_(); else cachedReads_();
  requireTeacher_(code);
  var studs = studentList_().filter(function (s) { return s.active && s.hide !== 'all'; }).map(function (s) {   // #191 hidden test accounts
    var sr = findStudent_(s.code), pf = sr && clean_(sr.path_on) !== 'No' && poolFilter_(sr.path_filter);
    var ts = tsOpenFor_(s.code), ps = pathSubskills_(s.code), o = { code: s.code, name: s.name, open: null, path: ps, filter: pf ? { id: pf.key, label: pf.label, subs: ps } : null };   // #92 the student's GCSE path · #158 path = the default ticks (read only: the form never saves it)
    if (ts) {
      var subs = tsSubs_(ts), nx = clean_(ts.next_qid) ? questionRow_(clean_(ts.next_qid)) : null;
      o.open = { session_id: clean_(ts.session_id), subs: subs.map(function (u) { return { id: u, name: subskillName_(u) }; }), level: clean_(ts.level), begin_sub: clean_(ts.begin_sub),
                 begin_qid: clean_(ts.begin_qid), next_qid: clean_(ts.next_qid), next_name: nx ? subskillName_(clean_(nx.subskill)) : '', since: dateStr_(ts.created_at),
                 done: dataFilter_(TAB.ATTEMPTS, function (a) { return clean_(a.session_id) === clean_(ts.session_id) && clean_(a.status) === 'done'; }).length,
                 since_time: fmtDate_(new Date(toMs_(ts.created_at)), 'HH:mm'), mode: lnOn_(ts) ? 'learn' : tsMode_(ts), n_per: lnOn_(ts) ? lnNeed_(ts) : 0, filter: tsFilter_(ts) ? { id: tsFilter_(ts).key, label: tsFilter_(ts).label } : null,   // #47 compact row · #51 mode · #92
                 topics: subs.map(function (u) { var ix = skillIdx_(); return ix.topic[ix.topicOf[ix.subOf[u]]] || ''; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }), n_max: tsNMax_(ts) };   // #215
    }
    return o;
  });
  return { ok: true, read_at: fmtDate_(new Date(), 'HH:mm:ss'), students: studs, tree: skillTree_() };
}
/** Browser call: assign "Practice with teacher". An older open one of the same student is closed. */
function tsStart(code, student, subIds, level, beginSub, beginQid, mode, filter, nMax, nPer) {   // #92 filter: '' every question · 0580:Extended · 0580:Core · #215 nMax 5 / 10 / 20 (0 = unlimited)
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), st = findStudent_(c);
    if (!st || !isYes_(st.active)) throw new Error('SESSION: Student not found or locked.');
    var idx = skillIdx_(), subs = (subIds || []).map(String).filter(function (u, i, a) { return idx.sub[u] && a.indexOf(u) === i; });
    if (!subs.length) throw new Error('SESSION: Tick at least one sub-skill.');
    var lv = String(level || '').toUpperCase(); if (!/^[EMH]$/.test(lv)) lv = 'E';
    var learn = String(mode || '').toLowerCase() === 'learn'; if (learn) { lv = 'E'; nMax = 0; beginQid = ''; }   // #287 Learn new: the level comes from the score, no floor, no length
    var b = subs.indexOf(String(beginSub)) >= 0 ? String(beginSub) : '';
    var bq = String(beginQid || '');
    if (bq) { var r = questionRow_(bq); if (!r || clean_(r.status) !== 'live' || subs.indexOf(clean_(r.subskill)) < 0) throw new Error('SESSION: The first question is not live in these sub-skills.'); if (!b) b = clean_(r.subskill); }
    dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'open'; })
      .forEach(function (r) { tsDropHeld_(r); dataUpdate_(TAB.TEACHER_SESSIONS, r._row, { status: 'closed', closed_at: nowIso_(), note: 'replaced' }); });
    dataAppend_(TAB.TEACHER_SESSIONS, [{ session_id: newId_('T'), student_code: c, subskills: txt_(subs.join(',')), level: lv, begin_sub: txt_(b), begin_qid: txt_(bq),
                                         next_qid: '', next_set_at: '', status: 'open', created_at: nowIso_(), closed_at: '', note: '',
                                         mode: learn ? 'learn' : String(mode || '').toLowerCase() === 'stretch' ? 'stretch' : 'steady', master_skip: '', filter: poolFilter_(filter) ? poolFilter_(filter).key : '',
                                         n_max: [5, 10, 20].indexOf(Number(nMax)) >= 0 ? Number(nMax) : '', n_per_point: learn ? ([1, 2, 3, 5].indexOf(Number(nPer)) >= 0 ? Number(nPer) : 2) : '', learn: '', levels: '' }]);
    if (learn) {                                                               // #287 the first teacher's example is ready at once
      var tl = tsOpenFor_(c), ls = lnState_(tl); ls.sub = lnNextSub_(tl, ls); if (!ls.sub) throw new Error('SESSION: No live questions in these sub-skills.');
      lnTeacher_(tl, ls); lnSave_(tl, ls, false);
    }
    return tsHome0_(code, false);                                                   // #51 speed: this call's own (patched) copy + snapshots
  } finally { lock.releaseLock(); }
}
/** #85 Browser call (Control → Topics ▸ Use these): the open practice's sub-skills change. Teacher-set Up next slots that are
 *  still in the new scope stay; the app's slots are planned again. */
function tsSetSubs(code, student, subIds) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c); if (!ts) throw new Error('SESSION: This practice is closed.');
    var idx = skillIdx_(), live = liveBySub_(), subs = (subIds || []).map(String).filter(function (u, i, a) { return idx.sub[u] && live[u] && a.indexOf(u) === i; });
    if (!subs.length) throw new Error('FORM: Tick at least one sub-skill that has questions.');
    var keep = function (x) { if (!x || x.by !== 'teacher') return null; var r = questionRow_(x.qid); return r && subs.indexOf(clean_(r.subskill)) >= 0 ? x : null; };
    var pl = tsPlanOf_(ts).map(keep);
    var f = { subskills: txt_(subs.join(',')), plan: txt_(JSON.stringify(pl)), begin_sub: subs.indexOf(clean_(ts.begin_sub)) >= 0 ? clean_(ts.begin_sub) : '',
            };
    if (clean_(ts.next_qid)) { var nr = questionRow_(clean_(ts.next_qid)); if (!nr || subs.indexOf(clean_(nr.subskill)) < 0) f.next_qid = ''; }
    dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, f); tsPlanBump_(ts);   // #239
    if (lnOn_(ts)) lnFix_(tsOpenFor_(c));                                      // #287
    return tsLive(code, c);
  } finally { lock.releaseLock(); }
}
/** Browser call: close an assignment (the card leaves the student's home; an unanswered open question stays as it is). */
function tsClose(code, sid, now) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var r = tsRow_(sid); if (!r) throw new Error('SESSION: Not found.');
    var st = clean_(r.status), closing = false;
    if (st === 'open' || st === 'closing') {
      var c = normCode_(r.student_code), open = attemptsOf_(c).filter(function (a) { return clean_(a.session_id) === clean_(r.session_id) && clean_(a.status) === 'open' && !tsHeld_(a); });   // #221 a held question is not on screen
      if (now) {                                                               // #172 End now: ends at once; the question on screen is not counted
        open.forEach(function (a) { dataUpdate_(TAB.ATTEMPTS, a._row, { status: 'skipped', result: 'ended', finished_at: nowIso_(), step_credit: 0, counted: 'No' }); });
        tsEnd_(r, 'ended now');
      } else if (open.length) {                                                // #172 Close = finish this question: the rest of Up next is dropped
        dataUpdate_(TAB.TEACHER_SESSIONS, r._row, { status: 'closing', plan: '', next_qid: '' }); closing = true; tsStatePut_(r, 'closing');   // #239
      } else tsEnd_(r, '');
    }
    var h = tsHome0_(code, true); h.closing = closing; h.closing_sid = closing ? clean_(r.session_id) : '';
    return h;
  } finally { lock.releaseLock(); }
}

/** Browser call: Live / Refresh — the question the student is on now (their latest attempt of the open assignment; else
 *  their latest attempt anywhere), what is typed / chosen (cache), the tries, the key (teacher only). Read on demand only. */
/** #29 (BRAIN §5 #54): the teacher follows the student on TWO screens. mode 'control' (default): everything — status, the
 *  key and the hint. mode 'present' (the screen the teacher shares): the question, the tries and the current choice ONLY —
 *  no key, no hint, no status (Show answer asks tsAnswer). Both are read only when that screen opens or presses Refresh. */
function tsLive(code, student, mode, have) {
  var t0 = Date.now(), r = tsLive0_(code, student, mode, have);
  perfLog_({ role: 'teacher', fn: 'tsLive', ms: Date.now() - t0, lock_ms: 0, path: String(mode || 'control'), session: r && r.session && r.session.session_id || '' });   // #239
  return r;
}
function tsLive0_(code, student, mode, have) {
  freshReads_(); requireTeacher_(code);
  var c = normCode_(student), st = findStudent_(c);
  if (!st) throw new Error('SESSION: Student not found.');
  var ts = tsActiveFor_(c), sid = ts ? clean_(ts.session_id) : '';                 // #172 a closing practice still shows (the last question)
  var all = attemptsOf_(c), mine = all.filter(function (a) { return (clean_(a.status) !== 'skipped' || clean_(a.result) === 'key_skip') && !tsHeld_(a); })   // #221 held = Up next 1, not Now.sort(function (a, b) { return a._row - b._row; });
  var inTs = sid ? mine.filter(function (a) { return clean_(a.session_id) === sid; }) : [];
  var cur = (inTs.length ? inTs : mine).slice(-1)[0] || null, lns = ts && lnOn_(ts) ? lnState_(ts) : null;
  if (lns && lns.turn === 'teacher') cur = all.filter(function (a) { return lns.demo && clean_(a.attempt_id) === lns.demo.aid; })[0] || null;   // #287 the teacher's example
  else if (lns && !(cur && clean_(cur.session_id) === sid && toMs_(cur.started_at) >= toMs_(lns.at))) cur = null;                             // the student's first question of this turn is not open yet
  var out = { ok: true, student: { code: c, name: String(st.name || c) }, read_at: fmtDate_(new Date(), 'HH:mm:ss'), session: null, current: null,
              done: inTs.filter(function (a) { return clean_(a.status) === 'done'; }).length };          // set before any early return ("undefined done")
  if (ts) {
    var nx = clean_(ts.next_qid) ? questionRow_(clean_(ts.next_qid)) : null;
    out.session = { session_id: sid, subs: tsSubs_(ts).map(function (u) { return { id: u, name: subskillName_(u) }; }), level: clean_(ts.level),
                    next_qid: clean_(ts.next_qid), next_name: nx ? subskillName_(clean_(nx.subskill)) + ' · ' + clean_(nx.difficulty) : '', mode: lns ? 'learn' : tsMode_(ts), closing: tsClosing_(ts), len: tsLen_(ts, all) };
    if (lns) out.session.learn = lnView_(ts, all, mode);                          // #287
    if (mode !== 'present' && !tsClosing_(ts) && !(lns && lns.turn === 'teacher')) { var qb = tsQuick_(ts, c, all); out.session.quick = { up: qb.up ? qb.up.level : '', other: !!qb.other }; }   // #215 k / N
    if (mode !== 'present') out.session.scores = tsSubs_(ts).map(function (u) {        // #189 the 0–9 score of every ticked sub-skill (+ needs help)
      var p = progressOf_(c, u); return { id: u, name: subskillName_(u), score: p.position, reach: p.reach, served: p.level, solid: p.solid, help: p.help || '', dip: !!p.dip, n: p.n };
    });
  }
  if (ts && mode !== 'present') out.upnext = tsClosing_(ts) || (lns && lns.turn === 'teacher') ? [] : tsPlanView_(tsPlan_(ts, c, all));   // #172 closing: no Up next        // #42 Up next (planned for the screen only)
  if (!ts && mode === 'present') {                                                   // #42 (SML #119): Present after Close = the summary
    var last = dataFilter_(TAB.TEACHER_SESSIONS, function (r) { return normCode_(r.student_code) === c && clean_(r.status) === 'closed'; })
      .sort(function (x, y) { return toMs_(x.closed_at) - toMs_(y.closed_at) || x._row - y._row; }).pop();
    if (last && Date.now() - toMs_(last.closed_at) < 12 * 3600e3) {
      var sm = practiceSummaryCore_(c, { session: clean_(last.session_id) }, true);
      return { ok: true, mode: 'present', ended: true, student: { name: out.student.name }, read_at: out.read_at, session: { session_id: clean_(last.session_id) }, summary: sm.n || sm.skipped.length ? sm : null };
    }
  }
  if (!cur) return out;
  var q = libQuestion_(clean_(cur.qid)); if (!q) return out;
  var t = tsTypGet_(c), who = mcqWho_(c, triesOf_(cur.attempt_id));            // #286 Present + Control: the order this student sees
  var p = progressOf_(c, clean_(cur.subskill)), open = clean_(cur.status) === 'open';
  out.current = { attempt_id: clean_(cur.attempt_id), in_session: !!sid && clean_(cur.session_id) === sid, kind: clean_(cur.kind), q: clientQuestion_(q, who), answer: answerText_(q, who),
                  hint_html: q.hint_html || '', subskill: subskillName_(clean_(cur.subskill)), sub_id: clean_(cur.subskill), n_ex: nExamples_(clean_(cur.subskill)), difficulty: clean_(cur.difficulty), status: clean_(cur.status), result: clean_(cur.result),
                  tries: triesOf_(cur.attempt_id).map(function (x) { return { a: clean_(x.answer), ok: isYes_(x.correct), txt: ansShow_(clean_(cur.qid), clean_(x.answer), clean_(x.answer_shown)),   // #57
                    marks: q.type === 'proof_fill' && !isYes_(x.correct) ? msbProofMarks_(clean_(x.answer), answerSpec_(q).k[0]) : null }; }), max_tries: maxTries_(cur), hint: isYes_(cur.hint_used),
                  typed: open && t.a === clean_(cur.attempt_id) ? t.t : '', typed_ago: open && t.a === clean_(cur.attempt_id) && t.at ? Math.round((Date.now() - t.at) / 1000) : null,
                  sec: open ? Math.max(0, Math.round((Date.now() - toMs_(cur.started_at)) / 1000)) : Number(cur.time_total_sec) || 0, progress: progressLabel_(p),
                  ref: examOf_(q) ? teacherSrc_(q) : '', notes: notesOf_(q), pack: packLabel_(q) };   // #98 "Pack 24"   // #96 "notes" badge (Control only)                                    // #92 Control only: "0580 Extended · paper ref" (Present drops it)
  if (clean_(cur.result) === 'key_skip') out.current.status = 'key_skip';
  if (clean_(cur.result) === 'demo') out.current.status = 'demo';                // #287
  out.current.shown = isYes_(cur.answer_shown) && open;
  out.current.qid = clean_(cur.qid);
  out.current.kept = open && /^kept:/.test(clean_(cur.note));
  var hl = helperOf_(cur), hv = open ? hlpLiveGet_(c) : {};                    // #219 ⚠ on this question: its tries so far + what the page saw since
  if (hv.a === clean_(cur.attempt_id) && hv.n) hl = { n: Math.max(hv.n, hl ? hl.n : 0), kinds: helperMerge_(hl ? hl.kinds : '', hv.kinds), sec: hl ? hl.sec : 0, at: hv.at ? fmtDate_(new Date(hv.at), 'HH:mm') : '' };
  out.current.helper = hl;
  out.current.next_perf = sid && mode !== 'present' ? perfNextOf_(c) : null;   // #239 Control only: "Next took 7.8 s (…)"
  out.current.example = open && !!sid && clean_(cur.session_id) === sid && exLooking_(c, sid);   // #217 "<name> is looking at an example"                                // #226c on screen before the teacher changed Up next
  out.current.no = out.current.in_session ? inTs.indexOf(cur) + 1 : 0;                       // #86 "Q<n>" on Present's bottom bar
  if ((have || []).map(String).indexOf(out.current.qid) >= 0) {                              // #86 (SML #126): the screen holds this question
    out.current.same = true; delete out.current.q; delete out.current.answer; delete out.current.hint_html;   // → live info only, drawn from memory
  }
  if (mode === 'present') {
    var k = out.current;
    out.current = { attempt_id: k.attempt_id, qid: k.qid, no: k.no, same: k.same, q: k.q, subskill: '', sub_id: k.sub_id, n_ex: k.n_ex, status: k.status,   // #207b-1 the shared screen never names the topic / skill / sub-skill / pack (the Example button stays: its panel shows no name)
                    tries: k.tries, typed: k.typed, hide_skill: true };                     // #86 (SML #118): no key, no level, no code
    if (out.current.q) delete out.current.q.rad_name;
    out.student = { name: out.student.name };
    out.mode = 'present'; if (out.session) out.session = { session_id: out.session.session_id, items: inTs.map(function (a) { return clean_(a.attempt_id); }), closing: !!out.session.closing, learn: out.session.learn };   // #239 End on Present   // #88 Back / Forward
  } else out.mode = 'control';
  out.done = sid ? inTs.filter(function (a) { return clean_(a.status) === 'done'; }).length : 0;
  return out;
}
/** Browser call (#88, SML #130 pwtLiveAt): Present's Back / Forward — an EARLIER question of the open session as it was
 *  answered (question, tries, state); no key, no level, no code. Read only. */
function tsLiveAt(code, student, attemptId) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student), ts = tsActiveFor_(c); if (!ts) return { ok: false, msg: 'This practice is closed.' };
  var sid = clean_(ts.session_id), inTs = attemptsOf_(c).filter(function (a) { return clean_(a.session_id) === sid && (clean_(a.status) !== 'skipped' || clean_(a.result) === 'key_skip'); }).sort(function (a, b) { return a._row - b._row; });
  var a = inTs.filter(function (x) { return clean_(x.attempt_id) === String(attemptId); })[0]; if (!a) return { ok: false, msg: 'Not a question of this practice.' };
  var q = libQuestion_(clean_(a.qid)); if (!q) return { ok: false, msg: 'Question not found.' };
  var res = clean_(a.result), who = mcqWho_(c, triesOf_(a.attempt_id));
  return { ok: true, current: { attempt_id: clean_(a.attempt_id), qid: clean_(a.qid), no: inTs.indexOf(a) + 1, q: hideRad_(clientQuestion_(q, who)), subskill: '', sub_id: clean_(a.subskill), n_ex: nExamples_(clean_(a.subskill)), hide_skill: true,   // #207b-1 Present: no skill names (Example stays)
           status: res === 'key_skip' ? 'key_skip' : clean_(a.status), result: res === 'right_slow' ? 'right_slow' : '', typed: '',
           tries: triesOf_(a.attempt_id).map(function (x) { return { a: clean_(x.answer), ok: isYes_(x.correct), txt: ansShow_(clean_(a.qid), clean_(x.answer), clean_(x.answer_shown)),
             marks: q.type === 'proof_fill' && !isYes_(x.correct) ? msbProofMarks_(clean_(x.answer), answerSpec_(q).k[0]) : null }; }) } };
}
function hideRad_(q) { if (q) delete q.rad_name; return q; }
/** Browser call (#86, SML #126 pwtLiveNext): the question the student's next Next will open (Assign next first, else Up next
 *  #1 — the same pick as the student's own peek), with its key + hint for the TEACHER's screen (kept hidden there until Show
 *  answer). Read only: nothing is written, no lock. */
function tsLiveNext(code, student, afterQid) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student), ts = tsOpenFor_(c); if (!ts) return { ok: false };
  var p = nextQuestion_(c, { teacher: clean_(ts.session_id), after: String(afterQid || ''), dry: true });
  if (!p || !p.ok || !p.q) return { ok: false };
  var q = libQuestion_(p.q.qid); if (!q) return { ok: false };
  return { ok: true, qid: q.qid, q: p.q, answer: answerText_(q, c), hint_html: q.hint_html || '', subskill: p.subskill, sub_id: p.sub_id, n_ex: p.n_ex, difficulty: p.lv };
}
/** Browser call (#29): Show answer on the Present screen — the key of THIS student's attempt only. */
function tsAnswer(code, student, attemptId) {
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student), a = attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === String(attemptId || ''); })[0];
  if (!a) throw new Error('SESSION: That question is not this student\'s.');
  var q = libQuestion_(clean_(a.qid)); if (!q) throw new Error('SESSION: Question not found.');
  return { ok: true, attempt_id: clean_(a.attempt_id), answer: answerText_(q, mcqWho_(c, triesOf_(a.attempt_id))) };   // #286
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
    return { ok: true, attempt_id: clean_(a.attempt_id), answer: answerText_(q, mcqWho_(c, triesOf_(a.attempt_id))), shown: clean_(a.kind) === 'teacher' && clean_(a.status) === 'open' };
  } finally { lock.releaseLock(); }
}
/** Browser call (#42, SML #114): "Skip — key problem" on Control — the open question is closed with result key_skip (counted
 *  nowhere: not done, no tries counted), listed on its own line in the summary, and put in the teacher's Asked list
 *  ("Key problem — skipped in Practice with teacher") to fix later. The student moves on at the next Check (or Next / reload). */
function tsSkip(code, student, attemptId) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsActiveFor_(c); if (!ts) throw new Error('SESSION: This practice is closed.');
    var a = attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === String(attemptId || ''); })[0];
    if (!a || clean_(a.session_id) !== clean_(ts.session_id)) throw new Error('SESSION: That question is not in this practice.');
    if (clean_(a.status) !== 'open') throw new Error('FORM: This question is already finished.');
    dataUpdate_(TAB.ATTEMPTS, a._row, { status: 'skipped', result: 'key_skip', finished_at: nowIso_(), step_credit: 0, counted: 'No' });
    dataAppend_(TAB.ASKS, [{ ask_id: newId_('Q'), student_code: c, kind: 'key_skip', set_id: '', attempt_id: txt_(clean_(a.attempt_id)), qid: clean_(a.qid),
                             note: txt_('Key problem — skipped in Practice with teacher'), at: nowIso_(), status: 'open', resolved_at: '', resolved_by: '' }]);
    var out = tsLive(code, c); out.skipped_qid = clean_(a.qid);
    return out;
  } finally { lock.releaseLock(); }
}

/** Browser call: questions to choose from for Assign next / the first question — one sub-skill at one level. */
function tsCandidates(code, student, sub, level, word) {                       // #172 word = word problems only
  cachedReads_(); requireTeacher_(code);
  var c = normCode_(student), lv = String(level || '').toUpperCase(), seen = {};
  attemptsOf_(c).forEach(function (a) { if (clean_(a.status) === 'done') seen[clean_(a.qid)] = (seen[clean_(a.qid)] || 0) + 1; });
  var rows = withAng_(angOf_(c), function () { return withX_(excludeOf_(c), livePool_); }).filter(function (r) { return clean_(r.subskill) === String(sub) && (!/^[EMH]$/.test(lv) || clean_(r.difficulty).toUpperCase() === lv) && (!word || clean_(r.word) === 'Yes') && startable_(r); })   // #164 angles · #172 word · whole problems
    .sort(function (a, b) { return (seen[clean_(a.qid)] || 0) - (seen[clean_(b.qid)] || 0) || (Number(a.level) || 1) - (Number(b.level) || 1) || (clean_(a.qid) < clean_(b.qid) ? -1 : 1); });
  var per = {}, out = [];                                                       // #46 C9: variety — at most 2 per pattern / template
  rows.forEach(function (r) {
    if (out.length >= 15) return;
    var q = libQuestion_(clean_(r.qid)), k = previewPat_(q) || clean_(r.qid);
    if ((per[k] || 0) >= 2) return; per[k] = (per[k] || 0) + 1; out.push([r, q]);
  });
  return { ok: true, level: lv, word: !!word, n: rows.length, items: out.map(function (x) {
    var r = x[0], q = x[1], txt = q ? String(q.stem_html || '').replace(/<svg[\s\S]*?<\/svg>/g, ' [figure] ').replace(/<[^>]+>/g, ' ').replace(/\\[()]/g, '').replace(/\s+/g, ' ').trim() : '';
    return { qid: clean_(r.qid), difficulty: clean_(r.difficulty), level: Number(r.level) || 1, seen: seen[clean_(r.qid)] || 0, preview: txt.slice(0, 110), thumb: previewThumb_(q), word: clean_(r.word) === 'Yes' };
  }) };
}
/** Browser call: Assign next — the student's NEXT question is this one (once); then the app picks again. */
function tsAssignNext(code, student, qid) {
  var lock = scriptLock_(20000);
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c);
    if (!ts) throw new Error('SESSION: Assign "Practice with teacher" to this student first.');
    var r = questionRow_(qid); if (!r || clean_(r.status) !== 'live') throw new Error('SESSION: This question is not live.');
    var pl = tsPlanOf_(ts); pl[0] = { qid: String(qid), by: 'teacher' };   // #42/#47: = Up next slot 1
    dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, { next_qid: txt_(qid), next_set_at: nowIso_(), plan: txt_(JSON.stringify(pl)) }); tsPlanBump_(ts);   // #239
    return tsLive(code, c);
  } finally { lock.releaseLock(); }
}
