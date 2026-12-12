/**
 * MSB — #190 adaptive homework (Minh 09/12 10:10–10:16). The teacher picks sub-skills with the Practice-with-teacher tree,
 * a START level (E / M / H) and "x questions" per sub-skill (a topic's number, or one per sub-skill when the topic is open).
 * Nothing is fixed in advance: like a Steady session, each next question is chosen when the student finishes the previous
 * one — the first at the start level, then the #189 ladder (rights climb; the dip rule after the start floor). The start
 * level is also a FLOOR for the score (M → S ≥ 3, H → S ≥ 6), logged as the teacher's (Progress.gs reads these sets).
 * Steady points only, radian items for radian students, no repeats inside one homework.
 *   Assignments  mode 'adaptive' · level E/M/H · spec JSON {"subs": {"SUB": n, …}} · filter (pool filter key, e.g. "word")
 *   Sets         one row per student: kind 'adaptive', qids '' (chosen as they go), n = the total, status in_progress → submitted
 *   Attempts     kind 'homework', scope "hw:<set_id>", session_id = the set
 * The student answers one question at a time on the question screen (2 tries, no hint, the correct answer never shown — an
 * assignment's rule; no topic / skill / sub-skill name while answering, #207b-2); the end = the result page (names kept).
 */
var HWA_MAX_N = 30;
function hwaIs_(a) { return !!a && clean_(a.mode) === 'adaptive'; }
/** The spec of an adaptive assignment: {subs: [{id, n}] (skill-map order), level, filter, total}. */
function hwaSpec_(a) {
  var o = {}; try { o = JSON.parse(clean_(a.spec) || '{}') || {}; } catch (e) { o = {}; }
  var idx = skillIdx_(), m = o.subs || {}, subs = Object.keys(m).filter(function (u) { return idx.sub[u]; })
    .sort(function (x, y) { return (idx.order[x] || 999) - (idx.order[y] || 999); })
    .map(function (u) { var l = String((o.lv || {})[u] || '').toUpperCase(); return { id: u, n: Math.max(1, Math.min(HWA_MAX_N, Number(m[u]) || 1)), level: /^[EMH]$/.test(l) ? l : '' }; });   // #226 a level per row
  var lv = clean_(a.level).toUpperCase(); lv = /^[EMH]$/.test(lv) ? lv : 'E';
  subs.forEach(function (u) { if (!u.level) u.level = lv; });
  return { subs: subs, level: lv, rows: o.rows || null, filter: clean_(a.filter), total: subs.reduce(function (s, x) { return s + x.n; }, 0) };
}
function hwaSetOf_(code, setId) {
  var s = setRow_(setId);
  return s && normCode_(s.student_code) === normCode_(code) && (clean_(s.kind) === 'adaptive' || clean_(s.kind) === 'placement') ? s : null;   // #214 a placement runs the same way
}
function hwaFilter_(s) { var a = s && asgRow_(clean_(s.assignment_id)); return a ? poolFilter_(clean_(a.filter)) : null; }
function hwaRows_(mine, setId) { var sc = 'hw:' + setId; return mine.filter(function (a) { return clean_(a.scope) === sc && clean_(a.status) !== 'skipped'; }); }
/** What comes next in an adaptive set (call inside withStu_ with the set's filter): {sub, level, qid} · {done} · {empty}.
 *  Sub-skills still short of their n (counting finished questions) rotate by the Steady rule (Smart.gs); a sub-skill
 *  whose live questions are all used in this homework stops early. */
function hwaPick_(code, s, mine) {
  var a = asgRow_(clean_(s.assignment_id)); if (!a) return { empty: true };
  var sp = hwaSpec_(a), id = clean_(s.set_id), rows = hwaRows_(mine, id), live = liveBySub_();
  var cnt = {}, used = {}, soft = {}, hard = {};
  rows.forEach(function (x) { if (clean_(x.status) === 'done') cnt[clean_(x.subskill)] = (cnt[clean_(x.subskill)] || 0) + 1; used[clean_(x.qid)] = 1; soft[clean_(x.qid)] = 1; hard[clean_(x.qid)] = 1; });
  var left = sp.subs.filter(function (u) { return live[u.id] && (cnt[u.id] || 0) < u.n; }).map(function (u) { return u.id; });
  var stop = {}, ev = smEvents_(rows);
  for (var guard = 0; guard < 40; guard++) {
    var subs = left.filter(function (u) { return !stop[u]; });
    if (!subs.length) return rows.length ? { done: true } : { empty: true };
    var lvOf = {}; sp.subs.forEach(function (u) { lvOf[u.id] = u.level; });
    var nx = smNext_(ev, { order: smOrder_(subs, id), start: function (u) { return lvOf[u] || sp.level; }, mode: 'steady', prog: function (u) { return progressOf_(code, u); } });   // #226 each row's own level
    var q = nx && smQuestion_(nx.sub, nx.level, mine, soft, hard);
    if (q && !used[q.qid]) return { sub: q.sub, level: q.level, qid: q.qid, why: nx.why };
    stop[nx ? nx.sub : subs[0]] = 1;                                         // every live question of it already used here
  }
  return { done: true };
}
/** After a question of an adaptive set is finished: progress, scores, and the end (no sub-skill left to ask). */
function hwaAfterDone_(code, a) {
  var m = /^hw:(.+)$/.exec(clean_(a.scope)); if (!m) return null;
  var s = hwaSetOf_(code, m[1]); if (!s) return null;
  var mine = attemptsOf_(code), rows = hwaRows_(mine, m[1]), done = rows.filter(function (x) { return clean_(x.status) === 'done'; });
  var due = groupDue_(rows);                                                // #51 a multi-part problem is always finished
  var pl = clean_(s.kind) === 'placement';
  var end = !due && withStu_(code, hwaFilter_(s), function () { return !!(pl ? plPick_ : hwaPick_)(code, s, mine).done; });   // #214
  var n = Number(s.n) || 0, f = { progress: pl ? done.length + ' answered' : done.length + '/' + n + ' answered', last_saved_at: nowIso_(),
    first_try: done.filter(function (x) { return clean_(x.result) === 'right_1'; }).length,
    best_score: done.filter(function (x) { return /^right/.test(clean_(x.result)); }).length };
  if (end && !isSubmitted_(s)) { f.status = 'submitted'; f.submitted_at = nowIso_(); f.post_done = nowIso_(); f.time_used_min = Math.round(done.reduce(function (t, x) { return t + timeOf_(x); }, 0) / 60); }
  dataUpdate_(TAB.SETS, s._row, f);
  return { set_id: m[1], n: n, done: done.length, set_done: !!end };
}
/** Browser call (student): start / continue an adaptive assignment → {adaptive, set_id, title, first}. */
function hwaStart_(code, a, device) {
  var c = normCode_(code), aid = clean_(a.assignment_id), sp = hwaSpec_(a);
  var have = dataFind_(TAB.SETS, function (s) { return normCode_(s.student_code) === c && clean_(s.assignment_id) === aid; }), setId;
  if (have) setId = clean_(have.set_id);
  else {
    setId = newId_('S');
    dataAppend_(TAB.SETS, [{ set_id: setId, student_code: c, kind: 'adaptive', assignment_id: txt_(aid), n: sp.total, qids: '', created_at: nowIso_(), status: 'in_progress',
                              state_json: '', progress: '0/' + sp.total + ' answered', last_saved_at: nowIso_(), device: txt_(String(device || '').slice(0, 40)) }]);
    progressReset_();                                                       // the start floor is a new event of the score
  }
  return { ok: true, adaptive: true, set_id: setId, title: String(a.title) };
}
/** Floors of adaptive sets for Progress.gs: [{code, sub, t, floor, row}] (start level M / H only). */
function hwaFloors_() {
  var asg = {}; dataRows_(TAB.ASSIGNMENTS).forEach(function (a) { if (hwaIs_(a)) asg[clean_(a.assignment_id)] = a; });
  var out = [];
  dataRows_(TAB.SETS).forEach(function (s) {
    var a = clean_(s.kind) === 'adaptive' && asg[clean_(s.assignment_id)]; if (!a) return;
    var sp = hwaSpec_(a);
    sp.subs.forEach(function (u) { if (u.level !== 'M' && u.level !== 'H') return; out.push({ code: normCode_(s.student_code), sub: u.id, t: toMs_(s.created_at), floor: u.level, row: s._row, set_id: clean_(s.set_id) }); });   // #226 the row's level
  });
  return out;
}
/** Teacher view (#190 point 5): per sub-skill the questions done, the level reached and the score before → after. */
function hwaTeacherRows_(s) {
  var a = asgRow_(clean_(s.assignment_id)); if (!a) return [];
  var c = normCode_(s.student_code), t0 = toMs_(s.created_at) - 1, sp = hwaSpec_(a), rows = hwaRows_(attemptsOf_(c), clean_(s.set_id));
  return sp.subs.map(function (u) {
    var mine = rows.filter(function (x) { return clean_(x.subskill) === u.id && clean_(x.status) === 'done'; });
    var b = progressOf_(c, u.id, t0), n = progressOf_(c, u.id);
    return { id: u.id, name: subskillName_(u.id), want: u.n, done: mine.length, right1: mine.filter(function (x) { return clean_(x.result) === 'right_1'; }).length,
             before: b.touched || b.n ? b.position : 0, after: n.position, reach: n.solid ? 'Solid' : n.reach, level: n.level, help: n.help || '' };
  });
}
/** "Question k of about N" on the question bar of an adaptive homework. */
function hwaPos_(p, s, mine) {
  var rows = hwaRows_(mine || attemptsOf_(clean_(s.student_code)), clean_(s.set_id));
  p.hw_set_id = clean_(s.set_id); p.n = Number(s.n) || 0; if (clean_(s.kind) === 'placement') { p.placement = true; p.n = 0; }   // #214 "Placement", no "of N"
  p.pos = rows.filter(function (x) { return clean_(x.status) === 'done'; }).length + 1;
  return p;
}
/** Browser call body (hwPublish with mode 'adaptive', the caller holds the lock):
 *  a = {title, target, subs: {SUB: n}, level, filter, available_from, due}. */
function hwaPublish_(a) {
  var T = resolveTarget_(a.target), idx = skillIdx_(), m = a.subs || {}, spec = {}, lvs = {}, rows = null;
  var live = withAng_(T.members.length ? angOfMembers_(T.members) : null, function () { return withPoolF_(poolFilter_(a.filter), liveBySub_); });
  var LV = function (x) { x = String(x || '').toUpperCase(); return /^[EMH]$/.test(x) ? x : 'E'; };
  if (a.rows && a.rows.length) {                                               // #226 rows: a skill (n spread evenly over its sub-skills) or one sub-skill, each with its level
    rows = [];
    a.rows.forEach(function (r) {
      var n = Math.max(1, Math.min(HWA_MAX_N, Math.round(Number(r.n) || 0) || 1)), lv = LV(r.level), id = String(r.id || '');
      var list = r.type === 'skill' ? Object.keys(idx.subOf).filter(function (u) { return idx.subOf[u] === id && live[u]; }).sort(function (x, y) { return (idx.order[x] || 999) - (idx.order[y] || 999); })
               : idx.sub[id] && live[id] ? [id] : [];
      if (!list.length) return;
      list = list.slice(0, n);                                                  // fewer questions than sub-skills: the first ones (map order)
      list.forEach(function (u, i) { var k = Math.floor(n / list.length) + (i < n % list.length ? 1 : 0); spec[u] = Math.min(HWA_MAX_N, (spec[u] || 0) + k); lvs[u] = lv; });
      rows.push({ type: r.type === 'skill' ? 'skill' : 'sub', id: id, n: n, level: lv });
    });
  } else Object.keys(m).forEach(function (u) { if (idx.sub[u] && live[u]) spec[u] = Math.max(1, Math.min(HWA_MAX_N, Math.round(Number(m[u]) || 0) || 1)); });
  var subs = Object.keys(spec);
  if (!subs.length) throw new Error('SESSION: Tick at least one sub-skill that has questions.');
  var lv = String(a.level || '').toUpperCase(); if (!/^[EMH]$/.test(lv)) lv = 'E';
  var title = String(a.title || '').trim().slice(0, 80) || 'Homework – ' + fmtDate_(new Date(), 'd MMM');
  var from = /^\d{4}-\d{2}-\d{2}$/.test(String(a.available_from || '')) ? String(a.available_from) : today_();
  var due = /^\d{4}-\d{2}-\d{2}$/.test(String(a.due || '')) ? String(a.due) : '';
  if (due && due < from) throw new Error('SESSION: Due is before "available from".');
  var id = newId_('H'), total = subs.reduce(function (t, u) { return t + spec[u]; }, 0), pf = poolFilter_(a.filter);
  dataAppend_(TAB.ASSIGNMENTS, [{ assignment_id: id, title: txt_(title), target_type: T.kind, target_id: txt_(T.id), topics: '', qids: '', available_from: txt_(from), due: txt_(due),
                                   status: 'published', created_at: nowIso_(), created_in: 'app', note: '', mode: 'adaptive', level: lv, spec: txt_(JSON.stringify(rows ? { subs: spec, lv: lvs, rows: rows } : { subs: spec })), filter: pf ? pf.key : '' }]);
  return { ok: true, assignment_id: id, n: total, title: title, list: hwListCore_() };
}
