/**
 * MSB — practice sets (#46, BRAIN §5 #73; SML home "Practice by skill · 5 / 10 / 20 · Start"). The student ticks
 * sub-skills on Home, picks 5 / 10 / 20, Start → ONE question at a time with the instant check (Practice rules: 2 tries,
 * Hint, See example, try badges, level-ups), mixed across the ticked sub-skills; the level is chosen by the app (the
 * student's current level per sub-skill). After n questions → the result page. One open set per student: Home shows
 * Continue; starting a new set ends the old one. Attempts of a set have scope "ps:<pset_id>".
 */
var PS_SIZES = [5, 10, 20];
function psRow_(code, psId) {
  var r = dataFind_(TAB.PRACTICE_SETS, function (x) { return clean_(x.pset_id) === String(psId); });
  if (!r || normCode_(r.student_code) !== normCode_(code)) return null;
  return r;
}
function psOpenFor_(code) {
  var c = normCode_(code), l = dataFilter_(TAB.PRACTICE_SETS, function (x) { return normCode_(x.student_code) === c && clean_(x.status) === 'open'; });
  return l.length ? l[l.length - 1] : null;
}
function psSubs_(r) { return clean_(r.subskills).split(',').map(function (x) { return x.trim(); }).filter(String); }
function psDone_(code, psId) {
  var scope = 'ps:' + psId, c = normCode_(code);
  return dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.scope) === scope && clean_(a.status) === 'done'; });
}
/** The Home card / Continue line for an open set. */
function psCard_(r, code) {
  var done = psDone_(code, clean_(r.pset_id)), n = Number(r.n) || 5;
  return { pset_id: clean_(r.pset_id), n: n, done: done.length, subs: psSubs_(r).map(subskillName_), started: dateStr_(r.created_at) };
}
/** Browser call: start a practice set. subIds = ticked sub-skills (those with live questions), n = 5 / 10 / 20. */
function psStart(code, subIds, n, device) { return withStu_(code, studentFilter_(code), function () { return psStart_(code, subIds, n, device); }); }   // #164 angles   // #92
function psStart_(code, subIds, n, device) {
  profStart_();
  var lock = scriptLock_(20000); profMark_('ps_lock');
  try {
    cachedReads_();                                                              // #51 speed: snapshots (token-checked), like a read call
    var st = requireStudent_(code), c = normCode_(st.student_code), live = liveBySub_(), idx = skillIdx_();
    var subs = (Array.isArray(subIds) ? subIds : []).map(String).filter(function (u, i, a) { return idx.sub[u] && live[u] && a.indexOf(u) === i; });
    if (!subs.length) throw new Error('FORM: Tick at least one sub-skill that has questions.');
    n = PS_SIZES.indexOf(Number(n)) >= 0 ? Number(n) : 5;
    var old = psOpenFor_(c);
    if (old) dataUpdate_(TAB.PRACTICE_SETS, old._row, { status: 'ended', finished_at: nowIso_(), n_done: psDone_(c, clean_(old.pset_id)).length });
    var id = newId_('P');
    subs.sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
    dataAppend_(TAB.PRACTICE_SETS, [{ pset_id: id, student_code: c, subskills: txt_(subs.join(',')), n: n, created_at: nowIso_(), status: 'open',
                                       finished_at: '', n_done: 0, right1: '', device: txt_(String(device || '').slice(0, 40)), note: '' }]);
    var out = { ok: true, pset_id: id, n: n, subs: subs };
    profMark_('ps_write');
    try { out.first = nextQuestion_(c, { pset: id, device: String(device || '').slice(0, 40) }); } catch (e) { out.first = null; }
    out._t = profOut_();   // #51 speed: the first question in the same call
    return out;
  } finally { lock.releaseLock(); }
}
/** nextQuestion_ part for a set: which sub-skill comes next (the ticked one with the fewest questions in this set so far,
 *  skill-map order on a tie; only sub-skills with live questions), or {done} when n questions are finished. */
function psPick_(code, r, mine) {
  var id = clean_(r.pset_id), scope = 'ps:' + id, n = Number(r.n) || 5, live = liveBySub_();
  var inSet = mine.filter(function (a) { return clean_(a.scope) === scope && clean_(a.status) === 'done'; });
  if (inSet.length >= n) return { done: true, n: n, pos: n };
  var cnt = {}; inSet.forEach(function (a) { var u = clean_(a.subskill); cnt[u] = (cnt[u] || 0) + 1; });
  var subs = psSubs_(r).filter(function (u) { return live[u]; });
  if (!subs.length) return { empty: true };
  if (subs.length >= 2) {                                                       // #47 smart picking (Smart.gs): easy → hard, sweep, rotate
    var own = {}; subs.forEach(function (u) { own[u] = progressOf_(code, u).level; });
    var rows = mine.filter(function (a) { return clean_(a.scope) === scope && clean_(a.status) !== 'skipped'; });
    var nx = smNext_(smEvents_(rows), { order: smOrder_(subs, id), start: own[smOrder_(subs, id)[0]], own: own, need: Number(getSettings_().steps_to_move_up) || 3 });
    return { sub: nx.sub, level: nx.level, n: n, pos: inSet.length + 1, why: nx.why };
  }
  var ord = skillIdx_().order, last = inSet.length ? clean_(inSet[inSet.length - 1].subskill) : '';
  subs.sort(function (a, b) { return (cnt[a] || 0) - (cnt[b] || 0) || (a === last) - (b === last) || (ord[a] || 999) - (ord[b] || 999); });
  return { sub: subs[0], n: n, pos: inSet.length + 1 };
}
/** After an attempt of a set is done: the set ends after its n-th question. */
function psAfterDone_(code, a) {
  var m = /^ps:(.+)$/.exec(clean_(a.scope)); if (!m) return null;
  var r = psRow_(code, m[1]); if (!r) return null;
  var done = psDone_(code, m[1]), n = Number(r.n) || 5, right1 = done.filter(function (x) { return clean_(x.result) === 'right_1'; }).length;
  var up = { n_done: done.length, right1: right1 };
  if (done.length >= n && clean_(r.status) === 'open') { up.status = 'done'; up.finished_at = nowIso_(); }
  dataUpdate_(TAB.PRACTICE_SETS, r._row, up);
  return { pset_id: m[1], n: n, done: done.length, set_done: done.length >= n };
}
/** The Practice tree on Home: every topic → skill → sub-skill with live questions or on the path (ALL live sub-skills,
 *  BRAIN §5 #73); path sub-skills get "From your teacher". */
function practiceTree_(code, only) {          // #79 only = the active path's sub-skills → Home shows just those
  var idx = skillIdx_(), live = liveBySub_(), path = {}, topics = [], byT = {}, byS = {};
  (only || []).forEach(function (u) { path[u] = 1; });                   // #79 path off / empty: every topic, no path marks
  var subs = Object.keys(idx.sub).filter(function (u) { return only ? path[u] && (!POOL_F || live[u]) : (live[u] || (path[u] && !POOL_F)); })   // #92 filter: no matching item → hidden.sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
  subs.forEach(function (u) {
    var s = idx.subOf[u], t = idx.topicOf[s] || '', p = progressOf_(code, u);
    var T = byT[t]; if (!T) { T = byT[t] = { id: t, name: idx.topic[t] || t, n: 0, solid: 0, skills: [] }; topics.push(T); }
    var S = byS[s]; if (!S) { S = byS[s] = { id: s, name: idx.skill[s] || s, n: 0, solid: 0, subs: [] }; T.skills.push(S); }
    S.subs.push({ id: u, name: subskillName_(u), n_live: live[u] || 0, from_teacher: !!path[u], level: p.level, solid: p.solid, status: p.status, steps: p.steps, need: p.need,
                  n_done: p.n, khan: khanStudent_(u), n_ex: nExamples_(u), mixed: isMixedSub_(u) });   // #51 a "Mixed" tag, no lock
    S.n++; T.n++; if (p.solid) { S.solid++; T.solid++; }
  });
  return topics;
}
