/**
 * MSB — "Learn new" (#287, Minh 27/12): a mode of Practice with teacher. One sub-skill per ROUND, in the practice's order:
 *   Teacher's turn  the teacher solves live questions of that sub-skill on Present; the student's page shows the SAME question,
 *                   read only ("Teacher's example — watch"). First level = the lowest one the student has not passed.
 *   Student's turn  normal questions of that sub-skill (Smart.gs, levels from the score). A right first try gives its normal
 *                   points; a wrong answer takes none away (Progress.gs). After n_per_point right first tries → the next round.
 * Teacher_Sessions: mode 'learn' · n_per_point · learn = JSON {turn, sub, done [subs], t0 (the round's first student's turn), at (last
 * switch), demo {aid, qid, lv}}. A teacher's example = an Attempts row kind 'demo', status 'skipped', result 'demo': it counts nowhere
 * (points, time, reports) but orderPool_ treats the question as done, so the student does not get it again soon.
 * The screens follow through the script cache (tsState / tsPlanV, never a Sheet read): ln = {turn, k}; k changes with every switch.
 */
function lnOn_(ts) { return clean_(ts && ts.mode).toLowerCase() === 'learn'; }
function lnState_(ts) {
  var s = null; try { s = JSON.parse(clean_(ts && ts.learn) || 'null'); } catch (e) { s = null; }
  s = s && typeof s === 'object' ? s : {};
  return { turn: s.turn === 'student' ? 'student' : 'teacher', sub: String(s.sub || ''), done: Array.isArray(s.done) ? s.done.map(String) : [], t0: String(s.t0 || ''), at: String(s.at || ''), demo: s.demo && s.demo.qid ? s.demo : null };
}
function lnNeed_(ts) { var n = Number(ts && ts.n_per_point); return [1, 2, 3, 5].indexOf(n) >= 0 ? n : 2; }
/** The rounds: the practice's sub-skills that have questions for this student. */
function lnOrder_(ts) { return withStu_(clean_(ts.student_code), tsFilter_(ts), function () { var live = liveBySub_(); return tsSubs_(ts).filter(function (u) { return live[u]; }); }); }
function lnNextSub_(ts, st) { return lnOrder_(ts).filter(function (u) { return st.done.indexOf(u) < 0; })[0] || ''; }
/** #287 D7 "Level up": the level a sub-skill has in THIS practice (Teacher_Sessions.levels), used when it is above the score's. */
function tsLevels_(ts) { var o = null; try { o = JSON.parse(clean_(ts && ts.levels) || '{}'); } catch (e) { o = {}; } return o && typeof o === 'object' ? o : {}; }
function tsProg_(ts, code, u) {
  var p = progressOf_(code, u), l = tsLevels_(ts)[u]; if (!l || SM_LV.indexOf(l) <= SM_LV.indexOf(p.level)) return p;
  var c = {}; Object.keys(p).forEach(function (k) { c[k] = p[k]; }); c.level = l; if (c.reach !== 'Solid' && RI_[l] > RI_[c.reach]) c.reach = l; return c;
}
/** D3 the level the student is missing: Easy when never practised, else the lowest level not passed yet. */
function lnLevel_(ts, code, sub) { var r = tsProg_(ts, code, sub).reach; return r === 'Solid' ? 'H' : SM_LV.indexOf(r) >= 0 ? r : 'E'; }
/** Right first tries of this round (no hint; a multi-part question = 1, when every part was right). */
function lnRight_(ts, st, mine) {
  if (!st.t0) return 0;
  var sid = clean_(ts.session_id), t0 = toMs_(st.t0), n = 0, grp = {};
  mine.forEach(function (a) {
    if (clean_(a.session_id) !== sid || clean_(a.status) !== 'done' || clean_(a.subskill) !== st.sub || toMs_(a.started_at) < t0) return;
    var ok = /^right_(1|slow)$/.test(clean_(a.result)) && !isYes_(a.hint_used), q = questionRow_(clean_(a.qid)), g = q ? clean_(q.group_id) : '';
    if (!g) { if (ok) n++; return; }
    var o = grp[g] = grp[g] || { ok: true, end: false }; if (!ok) o.ok = false; if ((Number(q.group_order) || 1) >= (Number(q.group_of) || 1)) o.end = true;
  });
  return n + Object.keys(grp).filter(function (g) { return grp[g].ok && grp[g].end; }).length;
}
/** A teacher's example of sub at this level: a question not used in this practice, not done by the student if possible. */
function lnPick_(ts, st, sub, level) {
  var c = normCode_(ts.student_code), sid = clean_(ts.session_id), mine = attemptsOf_(c), soft = {}, hard = {};
  mine.forEach(function (a) { if (clean_(a.session_id) === sid && !/^pre_/.test(clean_(a.result))) soft[clean_(a.qid)] = 1; });
  if (st.demo) hard[st.demo.qid] = 1;
  return withStu_(c, tsFilter_(ts), function () { return smQuestion_(sub, level, mine, soft, hard); });
}
function lnServe_(ts, st, level) {
  var c = normCode_(ts.student_code), sid = clean_(ts.session_id), e = _lnEarly && _lnEarly.c === c ? _lnEarly.item : null, er = e && questionRow_(e.qid);
  var q = er && clean_(er.status) === 'live' && clean_(er.subskill) === st.sub && !(st.demo && st.demo.qid === e.qid) ? { qid: e.qid, sub: st.sub, level: clean_(er.difficulty).toUpperCase() } : (e = null, lnPick_(ts, st, st.sub, level));   // #296 the example the screens already show
  if (!q) { st.demo = null; return null; }
  var r = questionRow_(q.qid) || {}, now = nowIso_(), aid = e ? e.aid : newId_('A');
  dataAppend_(TAB.ATTEMPTS, [{ attempt_id: aid, student_code: c, kind: 'demo', scope: 'teacher:' + sid, qid: q.qid, note: txt_("teacher's example (Learn new)"), subskill: txt_(st.sub), skill: txt_(clean_(r.skill)),
                               difficulty: q.level, started_at: now, finished_at: now, status: 'skipped', result: 'demo', n_tries: 0, n_hints: 0, step_credit: 0, counted: 'No', device: 'teacher', session_id: sid }]);
  st.demo = { aid: aid, qid: q.qid, lv: q.level };
  return q;
}
function lnTeacher_(ts, st) { st.turn = 'teacher'; st.at = nowIso_(); return lnServe_(ts, st, lnLevel_(ts, normCode_(ts.student_code), st.sub)); }
/** The round is over → the next sub-skill's teacher's turn; after the last one the practice ends. */
function lnAdvance_(ts, st) {
  if (st.sub && st.done.indexOf(st.sub) < 0) st.done.push(st.sub);
  var u = lnNextSub_(ts, st); if (!u) { tsEnd_(ts, 'learn: every point done'); return { ended: true }; }
  st.sub = u; st.t0 = ''; lnTeacher_(ts, st); lnSave_(ts, st, true); return { ended: false };
}
function lnSave_(ts, st, clear) {
  var f = { learn: txt_(JSON.stringify(st)) }; if (clear) { f.plan = ''; f.next_qid = ''; }
  dataUpdate_(TAB.TEACHER_SESSIONS, ts._row, f); Object.keys(f).forEach(function (k) { ts[k] = f[k]; });
  if (st.turn === 'teacher' && st.demo && !(_lnEarly && _lnEarly.item && _lnEarly.item.aid === st.demo.aid)) lnPush_(normCode_(ts.student_code), lnKey_(ts).k, lnDemoQ_(st.demo.qid, normCode_(ts.student_code)));   // #296 the example goes with the turn
  tsStatePut_(ts, tsClosing_(ts) ? 'closing' : 'open'); tsPlanBump_(ts);
}
/** What the screens compare: changes with every switch, every counted right answer and every question the student opens. */
function lnKey_(ts, aid) {
  var st = lnState_(ts);
  return { turn: st.turn, k: st.turn === 'teacher' ? 'T|' + st.done.length + '|' + (st.demo ? st.demo.aid : '') : 'S|' + st.done.length + '|' + st.at + '|' + (aid || '') };
}
/** The student opened a question (Next / the first one of the turn): Present + Control follow. */
function lnTouch_(ts, aid) { if (lnOn_(ts) && lnState_(ts).turn === 'student') tsStatePut_(ts, tsClosing_(ts) ? 'closing' : 'open', aid); }
/** After a finished question (inside the save's lock; mine = with this answer): N right in the round → the next round. */
function lnAfter_(ts, mine) {
  var st = lnState_(ts); if (st.turn !== 'student') return { turn: 'teacher' };   // the teacher took the turn meanwhile
  var r = lnRight_(ts, st, mine); if (r < lnNeed_(ts)) return { turn: 'student', right: r };
  var a = lnAdvance_(ts, st); return { turn: 'teacher', right: r, ended: a.ended };
}
/** The questions on the student's side leave the screen (nothing counted), as with End now. */
function lnDrop_(ts) {
  var sid = clean_(ts.session_id); tsDropHeld_(ts);
  attemptsOf_(normCode_(ts.student_code)).forEach(function (a) { if (clean_(a.session_id) === sid && clean_(a.status) === 'open') dataUpdate_(TAB.ATTEMPTS, a._row, { status: 'skipped', result: 'turn', finished_at: nowIso_(), step_credit: 0, counted: 'No' }); });
}
/** The practice's sub-skills changed (Control → Topics): the round goes on if its sub-skill is still there. */
function lnFix_(ts) {
  if (!lnOn_(ts)) return; var st = lnState_(ts), subs = tsSubs_(ts);
  st.done = st.done.filter(function (u) { return subs.indexOf(u) >= 0; });
  if (subs.indexOf(st.sub) >= 0) { lnSave_(ts, st, false); return; }
  lnDrop_(ts); st.sub = ''; lnAdvance_(ts, st);
}
/** Browser call (Present + Control): act = level (arg E / M / H) · another · student (Student's turn) · teacher (Teacher's turn, the
 *  same sub-skill) · next (Next topic). Answers with tsLive of that screen. */
function tsLearn(code, student, act, arg, mode) {
  cachedReads_(); requireTeacher_(code); lnEarly_(student, act, arg);            // #296 the other screens switch now; the Sheet follows
  var lock = scriptLock_(20000), note = '', done = false;
  try {
    freshReads_(); requireTeacher_(code);
    var c = normCode_(student), ts = tsOpenFor_(c); if (!ts || !lnOn_(ts)) throw new Error('SESSION: This practice is closed.');
    var st = lnState_(ts);
    if (act === 'level' || act === 'another') {
      if (st.turn !== 'teacher') throw new Error("FORM: It is the student's turn now.");
      var lv = act === 'level' ? String(arg || '').toUpperCase() : st.demo ? st.demo.lv : lnLevel_(ts, c, st.sub); if (!/^[EMH]$/.test(lv)) throw new Error('FORM: Pick a level.');
      st.at = nowIso_(); var q = lnServe_(ts, st, lv);
      if (!q) throw new Error('FORM: No question left here.');
      if (q.level !== lv) note = 'No ' + { E: 'Easy', M: 'Medium', H: 'Hard' }[lv] + ' question left here — nearest level shown.';
      lnSave_(ts, st, false);
    } else if (act === 'student') {
      if (st.turn !== 'student') { st.turn = 'student'; st.at = _lnEarly && _lnEarly.at || nowIso_(); if (!st.t0) st.t0 = st.at; lnSave_(ts, st, true); }
    } else if (act === 'teacher') {
      if (st.turn !== 'teacher') { lnDrop_(ts); lnTeacher_(ts, st); lnSave_(ts, st, true); }
    } else if (act === 'next') { lnDrop_(ts); lnAdvance_(ts, st); }
    else throw new Error('FORM: Unknown button.');
    done = true;
  } finally { if (!done) lnEarlyUndo_(); lock.releaseLock(); }
  var out = tsLive(code, c, mode === 'present' ? 'present' : 'control', []); if (note) out.note = note; return out;
}
/** For Present / Control. The sub-skill's name only on Control (#207b-1, #217 C). */
function lnView_(ts, mine, mode) {
  var st = lnState_(ts), ord = lnOrder_(ts), left = ord.filter(function (u) { return st.done.indexOf(u) < 0; }), v = lnCached_(clean_(ts.student_code)), sid = clean_(ts.session_id);
  var o = { turn: st.turn, round: Math.min(st.done.length + 1, st.done.length + left.length), rounds: st.done.length + left.length, right: lnRight_(ts, st, mine), need: lnNeed_(ts), lv: st.demo ? st.demo.lv : '',
            last: left.length <= 1, k: v && v.sid === sid && v.ln && !v.pend ? v.ln.k : lnKey_(ts).k, pend: !!(v && v.sid === sid && v.pend) };   // #296 pend: a switch is on its way to the Sheet (the screen that shows it already keeps it)
  if (mode !== 'present') o.name = subskillName_(st.sub);
  return o;
}
/** Cache first, then the script properties (big tab snapshots can push small cache keys out, #85). Never the Sheet. */
function lnCached_(code) {
  var k = 'msb_tsst_' + normCode_(code), v = null;
  try { v = JSON.parse(CacheService.getScriptCache().get(k) || 'null'); } catch (e) { v = null; }
  if (v && v.pend && Date.now() - v.pend > 60000) v = null;                    // #296 a switch that never reached the Sheet
  if (!v) try { v = JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || 'null'); } catch (e) { v = null; }
  return v;
}
/** Browser call (student): the teacher's example on screen now — the question only (no key, no hint, no source, no skill name). */
function tsDemo(code, sid) {
  freshReads_();
  var c = normCode_(requireStudent_(code).student_code), ts = tsActiveFor_(c);
  if (!ts || clean_(ts.session_id) !== String(sid || '')) return { ok: false, ended: true, session: String(sid || '') };
  var st = lnState_(ts); if (!lnOn_(ts) || st.turn !== 'teacher') return { ok: true, turn: 'student' };
  var q = st.demo && libQuestion_(st.demo.qid); if (!q) return { ok: true, turn: 'teacher', k: lnKey_(ts).k, q: null };
  var o = hideRad_(clientQuestion_(q, c)); o.has_hint = false; o.source_display = '';
  return { ok: true, turn: 'teacher', k: lnKey_(ts).k, q: o };
}

/* ---------------- #296 the switch in ≤ 5 s: the screens change first, the Sheet follows ----------------
 * While a turn is on screen, one of the screens asks lnPre: the server chooses what each button would bring (the student's first
 * question, an example per level, the next sub-skill's example) with the real picks and keeps it in the cache for that turn (k).
 * A press then only writes {turn, k, pend} + the example's content into the cache (lnEarly_, before the lock); the polls
 * (tsPlanV / tsState, cache only) bring both to the other screens. The save under the lock takes the SAME question and attempt
 * id (_lnEarly), so nothing on a screen is replaced; if the save fails, the old turn comes back (lnEarlyUndo_). */
var _lnEarly = null;                                                           // this call's early switch {c, k, item, at, old}
function lnPreKey_(c) { return 'msb_lnpre_' + c; }
function lnPreGet_(c) { try { return JSON.parse(cacheGetBig_(lnPreKey_(c)) || 'null'); } catch (e) { return null; } }
function lnDemoQ_(qid, c) { var q = libQuestion_(qid); if (!q) return null; _figHave = {}; var o = hideRad_(clientQuestion_(q, c)); o.has_hint = false; o.source_display = ''; return o; }
function lnPush_(c, k, q) { if (!q) return; try { cachePutBig_('msb_lnq_' + c, JSON.stringify({ k: k, q: q })); } catch (e) { console.warn('learn push: ' + e); } }
/** The content that belongs to the cached turn, for a screen that shows another one (have = the k it shows). */
function lnPushed_(c, v, have) {
  if (!v || v.st !== 'open' || !v.ln || v.ln.turn !== 'teacher' || typeof have !== 'string' || v.ln.k === have) return null;
  try { var p = JSON.parse(cacheGetBig_('msb_lnq_' + c) || 'null'); return p && p.k === v.ln.k ? p.q : null; } catch (e) { return null; }
}
function lnItem_(p, c) { if (!p) return null; var q = lnDemoQ_(p.qid, c), r = questionRow_(p.qid) || {}; return q ? { aid: newId_('A'), qid: p.qid, lv: p.level, q: q, sub_id: clean_(r.subskill), n_ex: nExamples_(clean_(r.subskill)) } : null; }
/** #298 Control only: a prepared question with its key and hint. Never in a cache or an answer that the student's page reads. */
function lnFull_(x, qid, c) {
  var q = x && libQuestion_(qid), r = x && questionRow_(qid) || {}; if (!q) return null;
  return { aid: x.aid || '', qid: qid, lv: x.lv || clean_(r.difficulty).toUpperCase(), q: x.q, sub_id: clean_(r.subskill), n_ex: x.n_ex || 0, name: subskillName_(clean_(r.subskill)), answer: answerText_(q, c), hint_html: q.hint_html || '', ref: examOf_(q) ? teacherSrc_(q) : '', pack: packLabel_(q) };
}
/** Browser call (student page: student = ''; Present / Control: the student's code): what comes next, for the turn on screen.
 *  Read only, no lock. {ok, k, …} · {ok: false, wait} = the turn is just changing, ask again. */
function lnPre(code, student, sid, mode) {
  cachedReads_(); var tch = !!student, c = '';
  if (tch) { requireTeacher_(code); c = normCode_(student); } else c = normCode_(requireStudent_(code).student_code);
  var v = lnCached_(c); if (!v || v.sid !== String(sid || '') || v.st !== 'open' || !v.ln) return { ok: false };
  if (v.pend) return { ok: false, wait: true };
  var p = lnPreGet_(c);
  if (!p || p.sid !== v.sid || p.k !== v.ln.k) {
    p = lnPreMake_(c, v); if (!p) return { ok: false, wait: true };
    var p2 = lnPreGet_(c); if (p2 && p2.sid === v.sid && p2.k === v.ln.k) p = p2; else cachePutBig_(lnPreKey_(c), JSON.stringify(p));   // both screens hold the same choice
  }
  if (tch && mode === 'control') {                                             // #298 Control shows the key + hint too: added here, never in the cache the student's page reads from
    var full = function (x, qid) { return lnFull_(x, qid, c); }, lvs = {};
    Object.keys(p.lv || {}).forEach(function (L) { lvs[L] = p.lv[L] ? full(p.lv[L], p.lv[L].qid) : null; });
    return { ok: true, k: p.k, turn: p.turn, s: p.s ? full({ q: p.s.q }, p.s.q.qid) : null, lv: p.lv ? lvs : undefined, cur: p.cur, t: p.t ? full(p.t, p.t.qid) : null, nxt: p.nxt ? full(p.nxt, p.nxt.qid) : null };
  }
  if (tch) return { ok: true, k: p.k, turn: p.turn, s: p.s ? { qid: p.s.q.qid, q: p.s.q } : null, lv: p.lv, cur: p.cur, t: p.t, nxt: p.nxt };
  return p.turn === 'teacher' ? { ok: true, k: p.k, s: p.s } : { ok: true, k: p.k, end: p.end, nxt: p.end && p.nxt ? { aid: p.nxt.aid, q: p.nxt.q } : null };
}
function lnPreMake_(c, v) {
  var ts = tsActiveFor_(c); if (!ts || !lnOn_(ts) || clean_(ts.session_id) !== v.sid) return null;
  var st = lnState_(ts), k = v.ln.k.split('|'); if (st.turn !== v.ln.turn || String(st.done.length) !== k[1] || (st.turn === 'teacher' ? (st.demo ? st.demo.aid : '') : st.at) !== k[2]) return null;   // the Sheet copy is older than the turn
  var p = { sid: v.sid, k: v.ln.k, turn: st.turn, cur: st.demo ? st.demo.lv : '' }, u = lnOrder_(ts).filter(function (x) { return x !== st.sub && st.done.indexOf(x) < 0; })[0] || '';
  p.nxt = u ? lnItem_(lnPick_(ts, st, u, lnLevel_(ts, c, u)), c) : null;
  if (st.turn === 'teacher') {
    p.lv = {}; SM_LV.forEach(function (L) { p.lv[L] = lnItem_(lnPick_(ts, st, st.sub, L), c); });
    var keep = { learn: ts.learn, plan: ts.plan, next_qid: ts.next_qid }, s2 = JSON.parse(JSON.stringify(st)); s2.turn = 'student'; s2.at = nowIso_(); if (!s2.t0) s2.t0 = s2.at;
    try { ts.learn = JSON.stringify(s2); ts.plan = ''; ts.next_qid = ''; var r = nextQuestion_(c, { teacher: v.sid, dry: true, ln_first: true }); p.s = r && r.ok && r.q ? r : null; }   // in this call's copy only
    finally { ts.learn = keep.learn; ts.plan = keep.plan; ts.next_qid = keep.next_qid; }
  } else {
    p.t = lnItem_(lnPick_(ts, st, st.sub, lnLevel_(ts, c, st.sub)), c);
    var a = k[3] && attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === k[3]; })[0], ar = a && questionRow_(clean_(a.qid));
    p.end = !!(ar && !clean_(ar.group_id) && lnRight_(ts, st, attemptsOf_(c)) + 1 >= lnNeed_(ts));   // a right first try of this question ends the round
  }
  return p;
}
/** Before the lock: the cache says the new turn. act as in tsLearn. Nothing prepared for the turn on screen → only the student's turn is said early. */
function lnEarly_(student, act, arg) {
  _lnEarly = null;
  try {
    var c = normCode_(student), v = lnCached_(c); if (!v || v.st !== 'open' || v.pend || !v.ln) return;
    var k = v.ln.k.split('|'), n = Number(k[1]) || 0, p = lnPreGet_(c), item = null, at = '', nk = ''; if (p && (p.sid !== v.sid || p.k !== v.ln.k)) p = null;
    if (act === 'student') { if (v.ln.turn !== 'teacher') return; at = nowIso_(); nk = 'S|' + n + '|' + at + '|'; }
    else {
      if (!p) return;
      item = act === 'level' ? (p.lv || {})[String(arg || '').toUpperCase()] : act === 'another' ? (p.lv || {})[p.cur] : act === 'teacher' ? p.t : act === 'next' ? p.nxt : null;
      if (!item) return; nk = 'T|' + (n + (act === 'next' ? 1 : 0)) + '|' + item.aid; lnPush_(c, nk, item.q);
    }
    CacheService.getScriptCache().put('msb_tsst_' + c, JSON.stringify({ sid: v.sid, st: 'open', ln: { turn: item ? 'teacher' : 'student', k: nk }, pend: Date.now() }), 21600);
    _lnEarly = { c: c, k: nk, item: item, at: at, old: v };
  } catch (e) { console.warn('learn early: ' + e); }
}
/** The switch did not happen (or not that one): the turn before it is said again, unless something newer was. */
function lnEarlyUndo_() {
  var e = _lnEarly; _lnEarly = null; if (!e) return;
  try { var v = JSON.parse(CacheService.getScriptCache().get('msb_tsst_' + e.c) || 'null'); if (v && v.pend && v.ln && v.ln.k === e.k) CacheService.getScriptCache().put('msb_tsst_' + e.c, JSON.stringify(e.old), 21600); } catch (x) {}
}
