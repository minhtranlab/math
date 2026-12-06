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
/** #79 samples for a topic or a skill: one per level E / M / H, each from a DIFFERENT sub-skill when it can (the sub-skill
 *  name shows on the sample). No examples / Khan for a group (those are per sub-skill). */
function previewGroup_(id, level, seen) {
  var idx = skillIdx_(), isT = idx.skill[id] === undefined, name = isT ? idx.topic[id] : idx.skill[id];
  var inG = function (u) { var s = idx.subOf[u]; return isT ? idx.topicOf[s] === id : s === id; };
  var pool = livePool_().filter(function (r) { return inG(clean_(r.subskill)); }), skip = {}, used = {};
  (Array.isArray(seen) ? seen : []).forEach(function (x) { skip[String(x)] = 1; });
  var order = function (l) { return pool.filter(function (r) { return clean_(r.difficulty).toUpperCase() === l; }).sort(function (a, b) {
    return (idx.order[clean_(a.subskill)] || 999) - (idx.order[clean_(b.subskill)] || 999) || (Number(a.level) || 1) - (Number(b.level) || 1) || (clean_(a.qid) < clean_(b.qid) ? -1 : 1); }); };
  var pick = function (l) {
    var all = order(l), fresh = all.filter(function (r) { return !skip[clean_(r.qid)]; }); if (!fresh.length) fresh = all;
    var r = fresh.filter(function (x) { return !used[clean_(x.subskill)]; }); r = (r.length ? r : fresh);
    if (/^[EMH]$/.test(String(level || ''))) { var seenSubs = {}; all.forEach(function (x) { if (skip[clean_(x.qid)]) seenSubs[clean_(x.subskill)] = 1; });
      var other = fresh.filter(function (x) { return !seenSubs[clean_(x.subskill)]; }); if (other.length) r = other; }
    r = r[0]; if (!r) return null; used[clean_(r.subskill)] = 1;
    var it = previewItem_(r); if (it) it.sub_name = subskillName_(clean_(r.subskill)); return it;
  };
  if (/^[EMH]$/.test(String(level || ''))) { var L = String(level); return { ok: true, sub: id, level: L, item: pick(L), n: order(L).length }; }
  return { ok: true, sub: id, name: name, group: true, khan: null, n_ex: 0, levels: ['E', 'M', 'H'].map(function (L) { return { level: L, n: order(L).length, item: pick(L) }; }), examples: [] };
}
/** #92 the source line the TEACHER sees: a 0580 item → "0580 Extended · 2022 s 12 Q8b" (never sent to students). */
function teacherSrc_(q) {
  if (examOf_(q)) return [examOf_(q), tierOf_(q), String(q.paper_ref || (q.tags || {}).paper_ref || '')].filter(String).join(' · ');
  return typeof q.source_display === 'string' ? q.source_display : '';
}
/** #96 "in_notes": "<pack>" — the item is in one of Minh's notes packs (#94): a "notes" badge for the teacher only. */
/** #98 "Pack 24" / "Packs 24, 25" (teacher only); '' when none. */
function packLabel_(q) { var p = packsOfItem_(q); return p ? (p.indexOf(',') > 0 ? 'Packs ' + p.replace(/,/g, ', ') : 'Pack ' + p) : ''; }
function notesOf_(q) { return String(q.in_notes || (q.tags || {}).in_notes || '').trim().slice(0, 60); }
function previewItem_(r) {
  var q = libQuestion_(clean_(r.qid)); if (!q) return null;
  return { qid: clean_(r.qid), level: clean_(r.difficulty).toUpperCase(), q: clientQuestion_(q), answer: answerText_(q), src: teacherSrc_(q),
           ref: examOf_(q) ? teacherSrc_(q) : '', notes: notesOf_(q), pack: packLabel_(q) };   // #98 "Pack 24"   // #96 teacher only: the 0580 reference + "notes" (in Minh's notes pack)
}
/** Browser call: samples for a sub-skill. level = '' → one per level E / M / H + the examples; level = 'E' / 'M' / 'H' with
 *  seen = [qid…] → the next sample of that level (wraps round when all were seen). */
function teacherPreview(code, sub, level, seen) {
  cachedReads_(); requireTeacher_(code);
  sub = String(sub || '');
  if (!skillIdx_().sub[sub] && (skillIdx_().skill[sub] !== undefined || skillIdx_().topic[sub] !== undefined)) return previewGroup_(sub, level, seen);   // #79 "?" on a topic / skill line
  if (!skillIdx_().sub[sub]) throw new Error('FORM: Unknown sub-skill.');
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
