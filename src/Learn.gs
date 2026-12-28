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
/** A teacher's example of st.sub at this level: a question not used in this practice, not done by the student if possible. */
function lnServe_(ts, st, level) {
  var c = normCode_(ts.student_code), sid = clean_(ts.session_id), mine = attemptsOf_(c), soft = {}, hard = {};
  mine.forEach(function (a) { if (clean_(a.session_id) === sid && !/^pre_/.test(clean_(a.result))) soft[clean_(a.qid)] = 1; });
  if (st.demo) hard[st.demo.qid] = 1;
  var q = withStu_(c, tsFilter_(ts), function () { return smQuestion_(st.sub, level, mine, soft, hard); });
  if (!q) { st.demo = null; return null; }
  var r = questionRow_(q.qid) || {}, now = nowIso_(), aid = newId_('A');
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
  var lock = scriptLock_(20000), note = '';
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
      if (st.turn !== 'student') { st.turn = 'student'; st.at = nowIso_(); if (!st.t0) st.t0 = st.at; lnSave_(ts, st, true); }
    } else if (act === 'teacher') {
      if (st.turn !== 'teacher') { lnDrop_(ts); lnTeacher_(ts, st); lnSave_(ts, st, true); }
    } else if (act === 'next') { lnDrop_(ts); lnAdvance_(ts, st); }
    else throw new Error('FORM: Unknown button.');
  } finally { lock.releaseLock(); }
  var out = tsLive(code, c, mode === 'present' ? 'present' : 'control', []); if (note) out.note = note; return out;
}
/** For Present / Control. The sub-skill's name only on Control (#207b-1, #217 C). */
function lnView_(ts, mine, mode) {
  var st = lnState_(ts), ord = lnOrder_(ts), left = ord.filter(function (u) { return st.done.indexOf(u) < 0; }), v = lnCached_(clean_(ts.student_code)), sid = clean_(ts.session_id);
  var o = { turn: st.turn, round: Math.min(st.done.length + 1, st.done.length + left.length), rounds: st.done.length + left.length, right: lnRight_(ts, st, mine), need: lnNeed_(ts), lv: st.demo ? st.demo.lv : '',
            last: left.length <= 1, k: v && v.sid === sid && v.ln ? v.ln.k : lnKey_(ts).k };
  if (mode !== 'present') o.name = subskillName_(st.sub);
  return o;
}
/** Cache first, then the script properties (big tab snapshots can push small cache keys out, #85). Never the Sheet. */
function lnCached_(code) {
  var k = 'msb_tsst_' + normCode_(code), v = null;
  try { v = JSON.parse(CacheService.getScriptCache().get(k) || 'null'); } catch (e) { v = null; }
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
