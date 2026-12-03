/**
 * MSB — sample questions while picking sub-skills (#46 C, BRAIN §5 #74: "I can't picture the question and I forget skill
 * names"). Teacher only, read only. One live sample per level E / M / H (the key only behind "Show answer" in the page),
 * "Next sample" = another one of that level, plus the sub-skill's Examples (teacher view: no working).
 */
function previewPat_(q) {                                    // the pattern / template of an item (TRIG4/5: params.kind + find + givens)
  var p = q && q.params;
  if (!p || !p.kind) return q ? String(q.version_of || q.qid) : '';
  return [p.kind, p.find || '', Object.keys(p.given || {}).sort().join('+')].join('|');
}
function previewThumb_(q) {                                  // a small figure for the list: the first image, else the first inline SVG
  if (!q) return '';
  var f = (q.figures || []).filter(function (x) { return x && x.src; })[0];
  if (f) return '<img src="' + String(f.src).replace(/"/g, '&quot;') + '" alt="">';
  var m = /<svg[\s\S]*?<\/svg>/i.exec(String(q.stem_html || ''));
  return m && m[0].length < 30000 ? m[0] : '';
}
function previewItem_(r) {
  var q = libQuestion_(clean_(r.qid)); if (!q) return null;
  return { qid: clean_(r.qid), level: clean_(r.difficulty).toUpperCase(), q: clientQuestion_(q), answer: answerText_(q), src: typeof q.source_display === 'string' ? q.source_display : '' };
}
/** Browser call: samples for a sub-skill. level = '' → one per level E / M / H + the examples; level = 'E' / 'M' / 'H' with
 *  seen = [qid…] → the next sample of that level (wraps round when all were seen). */
function teacherPreview(code, sub, level, seen) {
  cachedReads_(); requireTeacher_(code);
  sub = String(sub || ''); if (!skillIdx_().sub[sub]) throw new Error('FORM: Unknown sub-skill.');
  var pool = livePool_().filter(function (r) { return clean_(r.subskill) === sub; }), skip = {};
  (Array.isArray(seen) ? seen : []).forEach(function (x) { skip[String(x)] = 1; });
  var order = function (l) { return pool.filter(function (r) { return clean_(r.difficulty).toUpperCase() === l; }).sort(function (a, b) { return (Number(a.level) || 1) - (Number(b.level) || 1) || (clean_(a.qid) < clean_(b.qid) ? -1 : 1); }); };
  var pick = function (l) { var all = order(l), fresh = all.filter(function (r) { return !skip[clean_(r.qid)]; }); var r = (fresh.length ? fresh : all)[0]; return r ? previewItem_(r) : null; };
  var count = function (l) { return order(l).length; };
  if (/^[EMH]$/.test(String(level || ''))) { var L = String(level); return { ok: true, sub: sub, level: L, item: pick(L), n: count(L) }; }
  return { ok: true, sub: sub, name: subskillName_(sub), khan: khanTeacher_(sub), n_ex: nExamples_(sub),   // #68: Example (n) + Learn on Khan in the panel
           levels: ['E', 'M', 'H'].map(function (L) { return { level: L, n: count(L), item: pick(L) }; }),
           examples: examplesOf_(sub).map(exTeacher_) };
}
