/**
 * MSB — Mixed sub-skills + multi-part questions (#51, BRAIN §5 #78–#79).
 *  - A Mixed sub-skill (skill map `components`, e.g. TRIG.MIX.RT) is a normal sub-skill: NO lock (Minh 02/12 11:11,
 *    BRAIN §5 #80) — the map's `unlock` is ignored.
 *  - A multi-part question = one item per part, linked by `group` {id, order, of}: the parts are served in order as one
 *    unit (a new pick never starts on part 2+; after part k the next question is part k+1). "Part k of n" comes from the
 *    group (the line inside the stem text is removed when served).
 *  - Reports: a wrong Mixed item also counts against its `tags.components` ("in a mixed problem").
 */
function isMixedSub_(u) { return !!skillIdx_().comp[u]; }
/* ---- multi-part ---- */
function groupOf_(r) { var n = Number(r && r.group_of) || 0; return n > 1 ? { id: clean_(r.group_id), k: Number(r.group_order) || 1, n: n } : null; }
function startable_(r) { var g = groupOf_(r); return !g || g.k === 1; }
function groupLeft_(r) { var g = groupOf_(r); return g ? g.n - g.k + 1 : 1; }
/** The row of the part after this question (live), or null. */
function groupNextRow_(qid) {
  var r = questionRow_(qid), g = groupOf_(r); if (!g || g.k >= g.n) return null;
  return questionRows_().filter(function (x) { return clean_(x.group_id) === g.id && Number(x.group_order) === g.k + 1 && clean_(x.status) === 'live'; })[0] || null;
}
/** The whole group of a head row, in order (live parts only). */
function groupRows_(r) {
  var g = groupOf_(r); if (!g) return [r];
  return questionRows_().filter(function (x) { return clean_(x.group_id) === g.id && clean_(x.status) === 'live'; }).sort(function (a, b) { return Number(a.group_order) - Number(b.group_order); });
}
/** In a scope: the next part to serve (the last served question there is part k < n and part k+1 was not served after it). */
function groupDue_(rows) {
  var last = rows.filter(function (a) { return clean_(a.status) !== 'skipped' || clean_(a.result) === 'key_skip'; })
    .sort(function (a, b) { return toMs_(a.started_at) - toMs_(b.started_at) || a._row - b._row; }).slice(-1)[0];
  return last ? groupNextRow_(clean_(last.qid)) : null;
}
/** The stem without the "Part k of n" line (the app shows it from the group). */
function stripPartLine_(html) { return String(html || '').replace(/<p>\s*<b>\s*Part \d+ of \d+\s*<\/b>\s*<\/p>/gi, ''); }
/** The components a wrong Mixed item counts against (tags.components). */
function mixComps_(q, sub) { return isMixedSub_(sub) && q && q.tags && Array.isArray(q.tags.components) ? q.tags.components.filter(function (c) { return skillIdx_().sub[c]; }) : []; }
