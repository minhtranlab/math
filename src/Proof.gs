/**
 * MSB — answer type proof_fill (#57, BRAIN §5 #78 #83; spec: skill map geometry_angles.md "Answer type proof_fill").
 * A two-column proof (Statement | Reason) with some cells blank; each blank is a drop-down: reasons from the item's
 * short list (ids from the skill map's reason bank → the school's wording), statements from the item's own list.
 * The answer = the chosen option ids in blank order joined with "|"; right = EVERY blank right (Grade.gs msbProofMarks_).
 */
function reasonText_(id) {
  var m = typeof SKILLMAP_ !== 'undefined' && SKILLMAP_.reasons ? SKILLMAP_.reasons : {};
  return m[id] || String(id || '').replace(/^R_/, '').replace(/_/g, ' ').toLowerCase();
}
function proofOf_(q) { return q && q.type === 'proof_fill' && q.proof ? q.proof : null; }
/** A reason may be an id ("R_SAS") or {id, text} (GEO1 #55 files) → its id. */
function proofRid_(x) { return x && typeof x === 'object' ? String(x.id || '') : String(x || ''); }
/** #286 reasons that now carry both names (MYP · US): an item that holds the old short text shows the reason bank's words. */
var REASON_WAS_ = { R_HL: 'HL', R_VERT: 'Vertical angles are equal' };
/** A reason's words: the item's own text if it has one, else the skill map's reason bank. */
function proofReasonText_(q, id) {
  var p = proofOf_(q) || {}, all = ((p.options || {}).reason || []).concat(p.reasons || []);
  var o = all.filter(function (x) { return x && typeof x === 'object' && x.id === id && x.text; })[0];
  return o && REASON_WAS_[id] !== String(o.text).trim() ? String(o.text) : reasonText_(id);
}
/** The text of option `id` in a blank of column `col`. */
function proofOptText_(q, col, id) {
  var p = proofOf_(q); if (!p || !id) return '';
  if (col === 'statement') { var o = ((p.options || {}).statement || []).filter(function (x) { return x.id === id; })[0]; return o ? String(o.text) : String(id); }
  return proofReasonText_(q, id);
}
/** A stable shuffle per question (the same order on every device and every try). */
function proofShuffle_(list, seed) {
  var h = 0; String(seed).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) | 0; });
  return list.map(function (x) { h = (h * 1103515245 + 12345) | 0; return { x: x, r: h >>> 8 }; }).sort(function (a, b) { return a.r - b.r; }).map(function (o) { return o.x; });
}
/** The browser's copy: given / prove / rows (text or a blank number) / blanks with their options (never the key). */
function proofClient_(q) {
  var p = proofOf_(q); if (!p) return null;
  var blanks = (p.blanks || []).slice(), at = {};
  blanks.forEach(function (b, i) { at[Number(b.row) + ':' + b.col] = i; });
  var ropts = proofShuffle_(((p.options || {}).reason || []).map(proofRid_), q.qid + 'r').map(function (id) { return { id: id, text: proofReasonText_(q, id) }; });
  var sopts = proofShuffle_(((p.options || {}).statement || []).map(function (o) { return { id: o.id, text: String(o.text) }; }), q.qid + 's');
  var rows = (p.statements || []).map(function (st, i) {
    var n = i + 1, sb = at[n + ':statement'], rb = at[n + ':reason'], rr = (p.reasons || [])[i];
    return { n: n, s: sb === undefined ? String(st === null || st === undefined ? '' : st) : null, sb: sb === undefined ? -1 : sb,
             r: rb === undefined ? (rr ? (typeof rr === 'object' && rr.text && REASON_WAS_[proofRid_(rr)] !== String(rr.text).trim() ? String(rr.text) : proofReasonText_(q, proofRid_(rr))) : '') : null, rb: rb === undefined ? -1 : rb };
  });
  return { given: (p.given || []).map(String), prove: String(p.prove || ''), rows: rows,
           blanks: blanks.map(function (b) { return { row: Number(b.row), col: b.col === 'statement' ? 'statement' : 'reason', opts: b.col === 'statement' ? sopts : ropts }; }) };
}
/** The key as the student / teacher reads it: "Row 2 · Reason: Definition of angle bisector" … */
function proofKeyHtml_(q) {
  var p = proofOf_(q); if (!p) return '';
  return '<ol class="pfkey">' + (p.blanks || []).map(function (b) {
    return '<li><b>Row ' + Number(b.row) + ' · ' + (b.col === 'statement' ? 'Statement' : 'Reason') + ':</b> ' + htmlEsc_(proofOptText_(q, b.col, b.key)) + '</li>'; }).join('') + '</ol>';
}
/** An answer ("id|id|id") as words, for the teacher's tables and the student's review. */
function proofAnsText_(q, ans) {
  var p = proofOf_(q); if (!p) return String(ans || '');
  var a = String(ans || '').split('|');
  return (p.blanks || []).map(function (b, i) { return 'Row ' + Number(b.row) + ': ' + (a[i] ? proofOptText_(q, b.col, a[i]) : '—'); }).join(' · ');
}
/** Any answer shown to a person: proof ids → words; #286 a choice → the letter the student saw (shown = Tries.answer_shown); other types unchanged. */
function ansShow_(qid, a, shown) {
  if (shown) return shown;
  var r = questionRow_(qid); if (!r || clean_(r.type) !== 'proof_fill' || !a) return a;
  return proofAnsText_(libQuestion_(qid), a);
}
function htmlEsc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
/** A proof answer from the browser: every part one of its blank's options ('' = still blank); an all-blank answer = ''. */
function proofClean_(q, v) {
  var p = proofOf_(q); if (!p) return null;
  var a = String(v).slice(0, 600).split('|'), bl = p.blanks || [];
  if (a.length !== bl.length) return null;
  var ok = a.every(function (x, i) { x = x.trim(); if (!x) return true;
    var col = bl[i].col === 'statement' ? ((p.options || {}).statement || []).map(function (o) { return o.id; }) : ((p.options || {}).reason || []).map(proofRid_);
    return col.indexOf(x) >= 0; });
  if (!ok) return null;
  return a.every(function (x) { return !x.trim(); }) ? '' : a.map(function (x) { return x.trim(); }).join('|');
}
