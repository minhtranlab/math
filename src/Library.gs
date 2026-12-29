/**
 * MSB — the question library (private, on Drive) + its Sheet tabs. Copied from SAT Math Lib Library.gs, then cut.
 *
 * Drive (folder LIBRARY_FOLDER_ID "MSB - Library", private): questions/<BATCH>.json — one file per batch, text + keys.
 * Batch file: {batch, title, source_type, schema: "msb.q/0.1", live_default?, questions: [item…]} — item fields: spec §7.
 * Server only: batch text is cached in CacheService (chunks, 6 h, keyed by file id + last-updated time). A question reaches
 * a browser only through clientQuestion_() (whitelist) for the student's own open attempt — never the key, accepted forms,
 * mistake types, tags, source or solution.
 * Sheet tabs kept in step by syncLibrary_ / syncSkills_ (every deploy):
 *   Batches   one row per batch file (a new batch is live = No unless its file says live_default "Yes")
 *   Questions one row per question, NO text: tags, key (a key Minh types wins over the file), status
 *   Skills    the skill map (Skills.gs, generated from the project's skillmap/<topic>.json) — safe to re-run
 */

var LIB_QUESTIONS_FOLDER = 'questions';
var CACHE_CHUNK = 90000;

function cacheGetBig_(base) {
  var cache = CacheService.getScriptCache(), n = Number(cache.get(base + '_n'));
  if (!(n > 0)) return null;
  var keys = []; for (var i = 0; i < n; i++) keys.push(base + '_' + i);
  var got = cache.getAll(keys), parts = [];
  for (var j = 0; j < n; j++) { if (got[keys[j]] == null) return null; parts.push(got[keys[j]]); }
  return parts.join('');
}
function cachePutBig_(base, text) {
  var put = {}, k = 0;
  for (var p = 0; p < text.length; p += CACHE_CHUNK) put[base + '_' + (k++)] = text.slice(p, p + CACHE_CHUNK);
  put[base + '_n'] = String(k);
  try { CacheService.getScriptCache().putAll(put, 21600); } catch (e) { console.warn('cache put failed: ' + e); }
}

/** {BATCH: 'fileId|lastUpdatedMs'} for every questions/<BATCH>.json. Cached 10 min (an empty or failed read never is). */
var _libIdx = null;
function libIndex_(fresh) {
  if (_libIdx && !fresh) return _libIdx;
  var cache = CacheService.getScriptCache();
  if (!fresh) { var hit = cache.get('msb_lib_idx'); if (hit) { var h = JSON.parse(hit); if (h && Object.keys(h).length) return (_libIdx = h); } }
  var idx = {}, ok = false;
  try {
    var fit = DriveApp.getFolderById(LIBRARY_FOLDER_ID).getFoldersByName(LIB_QUESTIONS_FOLDER);
    while (fit.hasNext()) {
      var it = fit.next().getFiles();
      while (it.hasNext()) {
        var f = it.next(), m = /^([A-Za-z0-9][A-Za-z0-9_-]*)\.json$/.exec(f.getName());
        if (!m || f.isTrashed()) continue;
        var t = f.getLastUpdated().getTime();
        if (!idx[m[1]] || t > Number(idx[m[1]].split('|')[1])) idx[m[1]] = f.getId() + '|' + t;
      }
    }
    ok = true;
  } catch (err) { console.error('LIBRARY FOLDER NOT READABLE: ' + err); }
  if (!ok || !Object.keys(idx).length) return idx;
  cache.put('msb_lib_idx', JSON.stringify(idx), 21600);   // #220 6 h (was 10 min: a Drive folder listing in a student call); a new file comes with a deploy, whose sync reads it fresh
  return (_libIdx = idx);
}

var _batch = {};
function libBatch_(batch) {
  if (Object.prototype.hasOwnProperty.call(_batch, batch)) return _batch[batch];
  var ref = libIndex_()[batch];
  if (!ref) return (_batch[batch] = null);
  var base = 'msb_b_' + ref.replace(/[^A-Za-z0-9]/g, '_');
  var text = cacheGetBig_(base);
  if (text === null) text = DriveApp.getFileById(ref.split('|')[0]).getBlob().getDataAsString('UTF-8');   // #220 the whole batch text is no longer cached (2–3 MB a batch pushed the tab snapshots out of the cache)
  var data = JSON.parse(text);
  if (String(data.batch) !== batch) throw new Error('Library file ' + batch + '.json holds batch ' + data.batch);
  return (_batch[batch] = data);
}

/** One question (deep copy) with the Sheet key on top when Minh typed one. null when not found. */
var _lqMemo = {};
/** #79 many questions at once (a profile, a report): one getAll per 100 cache keys instead of one get per question. */
function libPrefetch_(qids) {
  try {
    var want = {}, keys = [], of = {};
    (qids || []).forEach(function (q) { q = String(q); if (!q || want[q] || _lqMemo[q] !== undefined) return; want[q] = 1; var r = questionRow_(q); if (!r) return;
      var k = libQKey_(clean_(r.batch), q); if (k) { keys.push(k); of[k] = q; } });
    var c = CacheService.getScriptCache();
    for (var i = 0; i < keys.length; i += 100) { var got = c.getAll(keys.slice(i, i + 100)); Object.keys(got).forEach(function (k) { if (got[k]) _lqMemo[of[k]] = got[k]; }); }
  } catch (e) {}
}
function libQuestion_(qid) {
  var r = questionRow_(qid);
  if (!r) return null;
  var memo = _lqMemo[String(qid)];                                           // #79: once per execution (a profile asked the cache ~1000×)
  var q = memo !== undefined ? JSON.parse(memo) : libQuestionCached_(clean_(r.batch), String(qid));   // #35: one small cache key per question
  if (q === undefined) {
    var data = libBatch_(clean_(r.batch));
    q = data && (data.questions || []).filter(function (x) { return x.qid === String(qid); })[0];
    if (data) { var su = clean_(r.subskill); libQuestionsToCache_(clean_(r.batch), (data.questions || []).filter(function (x) { var xr = questionRow_(x.qid); return xr && clean_(xr.subskill) === su; })); }   // #220 only this sub-skill's questions (the next ones are likely the same sub-skill)
    if (!q) return null;
    q = JSON.parse(JSON.stringify(q));
  }
  if (!q) return null;
  if (memo === undefined) try { _lqMemo[String(qid)] = JSON.stringify(q); } catch (e) {}
  var k = sheetKey_(r, q);
  if (k) { q.key = k.key; if (k.accepted) q.accepted = k.accepted; }
  return q;
}
/** #51 speed: every live batch's questions into the cache (one key per question, 6 h) + the reference snapshots. Called by
 *  the deploy update and by warmUp() (the page asks for it in the background after sign-in; at most once per 5 h). */
/** #220 warm = the compact question index + the tab snapshots (small). The whole library is no longer put in the cache
 *  question by question (31 MB: it pushed everything else out); a question is cached with its sub-skill when first served. */
function warmLibrary_() {
  var t0 = Date.now(), ms = [], lap = function (k) { var n = Date.now(); ms.push(k + ' ' + (n - t0)); t0 = n; };
  questionRows_(); lap('index'); skillIdx_(); getSettings_(); batchLive_(); lap('tabs'); libIndex_(); lap('files');
  return 'warm: question index (' + _qidxSrc + ', ' + (_qrows || []).length + ' rows; ms: ' + ms.join(', ') + ')';
}
/** Browser call (no answer needed): warm the caches in the background so the next Start / question is fast. */
function warmUp() {
  var c = CacheService.getScriptCache();
  if (c.get('msb_warming')) return { ok: true, msg: 'busy' };
  c.put('msb_warming', '1', 120);
  try { cachedReads_(); return { ok: true, msg: warmLibrary_() }; } finally { c.remove('msb_warming'); }
}
/** The Questions-tab key when Minh changed it (≠ key_file = what the file said last time); else null (file wins). */
function sheetKey_(r, q) {
  var v = clean_(r.key), kf = clean_(r.key_file), af = clean_(r.accepted_file), acc = clean_(r.accepted);
  if (!v) return null;
  if (kf && v === kf && acc === af) return null;
  var accepted = acc.split('|').map(function (x) { return x.trim(); }).filter(String);
  return { key: (q.type || 'mcq') === 'mcq' ? v.toUpperCase() : v, accepted: accepted.length ? accepted : null };
}

/** #275 (APP_PENDING 71, §5 #205) items that share one data table count as one family in a set: params.table_id, else the
 *  table's own text (a <table> in the stem; tags, spaces and case ignored) → "T:<hash>". '' = no table. */
function tableFamily_(q) {
  var p = q && q.params && typeof q.params === 'object' ? q.params : {};
  if (p.table_id) return 'T:' + String(p.table_id).slice(0, 50);
  var m = String(q && q.stem_html || '').match(/<table[\s\S]*?<\/table>/i); if (!m) return '';
  var t = m[0].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (t.length < 8) return '';
  var h1 = 5381, h2 = 52711;
  for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) + h2 ^ c) | 0; }
  return 'T:' + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
/* ---- #286 the order of the choices: a stable shuffle per student + question ----
 * The item's own letter stays the identity everywhere (key, grading, Tries.answer, resume); only the place and the letter SHOWN
 * change, so page = server grading is untouched. who = the student's code; no code = the item's own order (teacher preview, a
 * Go over question with several students). Fixed order: params.fixed_order, or choices that name their own letter ("Curve A").
 * An answer saved before #286 has no Tries.answer_shown: that question keeps the order the student saw then (mcqWho_). */
function mcqPlain_(h) { return String(h || '').replace(/<[^>]+>/g, ' ').replace(/\\(?:text|mathrm|mathbf|textbf)\s*|\\[()]|[{}().:]/g, ' ').replace(/\s+/g, ' ').trim(); }
function mcqFixed_(q) {
  var p = q && q.params; if (p && typeof p === 'object' && p.fixed_order) return true;
  var ch = (q && q.choices) || [];
  return ch.length > 1 && ch.every(function (c) { var w = mcqPlain_(c.html).split(' '); return w.length <= 4 && w[w.length - 1] === String(c.label); });
}
function mcqView_(q, who) {
  var ch = (q && q.choices) || [], own = ch.map(function (c) { return { label: c.label, s: c.label, html: c.html }; });
  if (!who || ch.length < 2 || q.type === 'proof_fill' || String(getSettings_().mcq_shuffle || 'on').toLowerCase() === 'off' || mcqFixed_(q)) return own;
  return proofShuffle_(own, normCode_(who) + '|' + q.qid).map(function (c, i) { return { label: c.label, s: ch[i].label, html: c.html }; });
}
/** The letter this student saw for the item's letter (any other answer unchanged). */
function mcqShown_(q, a, who) {
  if ((q && q.type || 'mcq') !== 'mcq' || !who) return a;
  var c = mcqView_(q, who).filter(function (x) { return String(x.label).toUpperCase() === String(a).trim().toUpperCase(); })[0];
  return c ? c.s : a;
}
/** Whose order: the student's, or '' (the item's own) when these tries were answered before #286. */
function mcqWho_(who, tries) {
  return (tries || []).some(function (t) { return clean_(t.answer).length === 1 && !clean_(t.answer_shown); }) ? '' : who;
}
/** Tries.answer_shown of a new try. */
function mcqTry_(q, a, who) { return (q && q.type || 'mcq') === 'mcq' && String(a).length === 1 ? txt_(mcqShown_(q, a, who)) : ''; }
/** What the browser may see of a question (whitelist). Never: key, accepted, answer.round, mistake_type, tags, source. */
function clientQuestion_(q, who) {
  return {
    qid: q.qid, type: q.type === 'proof_fill' ? 'proof' : (q.type || 'mcq') === 'mcq' ? 'mcq' : 'num', proof: proofClient_(q),   // #57
    stem_html: q.group && q.group.of > 1 ? stripPartLine_(q.stem_html) : q.stem_html || '',
    part: q.group && q.group.of > 1 ? { k: Number(q.group.order) || 1, n: Number(q.group.of) } : null,                    // #51 "Part k of n" from the group
    figures: figuresOf_(q).map(function (f) { var fk = figKey_(f), fw = typeof f.width === 'string' && /[a-z%]\s*$/i.test(f.width) ? f.width : '';   // #102 a bare number = the crop's pixel size, not a CSS width
      if (fk && _figHave[fk]) return { src: '', fk: fk, alt: f.alt || '', width: fw };              // #275 (#253 review 9) the page holds this image already: not read, not sent again
      var o = figOut_(f);
      return { src: o.src, fk: o.src ? fk : '', alt: f.alt || '', width: fw || (o.w ? Math.max(o.w, FIG_MIN_W_) + 'px' : '') }; }).filter(function (f) { return f.src || f.fk; }),   // #92 cropped images · #123 at least 260 px (the page caps it at the screen width)
    choices: mcqView_(q, who),                                                                     // #286 in this student's order: label = the item's own letter (what is saved and graded), s = the letter shown
    unit: (q.answer && q.answer.unit) || boxLabel_(q, 'unit'), prefix: boxLabel_(q, 'prefix'), has_hint: !!q.hint_html, atype: atypeOf_(q),   // #36 · #73 · #257 (§5 #259) labels before / after the box
    kp: kpOf_(q),                                                                                  // #228 the maths keypad's extra keys: the item's letters + standard form
    source_display: typeof q.source_display === 'string' && !examOf_(q) ? q.source_display.slice(0, 120) : '',  // "Source: Corbettmaths" (#16); #92 0580 items: never a source · #164 "Source: Flipped Math — AP Precalculus 3.12A …" (no link)
    calc: noCalc_(q) ? 'off' : calcMax_(q.calculator, calcOf_((q.tags && q.tags.subskill) || q.subskill)),   // #61 skill map `calculator`: none / basic / stats · #73 item "calculator": "none" → 'off' (button hidden) · #164 an item's own basic / stats counts when it is more
    variant: varOf_(q),                                                                            // #164
    rad_name: varOf_(q) ? radName_((q.tags && q.tags.subskill) || q.subskill) : ''                   // #182 a radian item shows its variant's own name ("… in radians")
  };
}
/** #257 (§5 #259, Minh 22/12) params.prefix ("f(x) =", "uₙ =", "y =", "€") shown BEFORE the answer box, params.unit (euros, million,
 *  ha, mg …) AFTER it: the student types only what goes in the box (the grader drops a label typed again). Typed answers only. */
function boxLabel_(q, k) {
  if (!q || (q.type || 'mcq') === 'mcq' || q.type === 'proof_fill' || !q.params || typeof q.params !== 'object') return '';
  return String(q.params[k] || '').trim().slice(0, 20);
}
/** #92 the item's figures: `figures` [...] and / or one `figure` {type: "image", file: "x0580/…png", alt} (a crop of the paper). */
function figuresOf_(q) {
  var out = (q.figures || []).slice();
  if (q.figure) out = out.concat(Array.isArray(q.figure) ? q.figure : [q.figure]);
  return out.filter(function (f) { return f && (f.src || (f.type === 'image' && (f.file || f.drive_id))); });
}
/** A figure for the page {src, w}: as it is (inline SVG / data URL), or #92 an image from the private Drive folder
 *  "MSB - Library/images/<file>" as a data URL (never a public link) — shown at half its pixel width (crops are made at
 *  2× resolution; the page still keeps it inside the screen, tap = zoom). src '' when the image is missing. */
/** #275 (#253 review 9) a Drive / file image's short name for the page's image store ('' = an inline src: sent as it is). The
 *  page sends the names it holds (opts.fh) with nextQuestion / peekNext / nextBranches / the save; those images go out as
 *  {src: '', fk} and the page fills them in (Api.html figFill). One execution = one list. */
var _figHave = {};
function figKey_(f) {
  if (!f || f.src || !(f.file || f.drive_id)) return '';
  var t = String(f.file || '') + '|' + String(f.drive_id || ''), h1 = 5381, h2 = 52711;
  for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) + h2 ^ c) | 0; }
  return 'f' + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
function figHave_(opts) {
  _figHave = {};
  var a = opts && Array.isArray(opts.fh) ? opts.fh : [];
  for (var i = 0; i < a.length && i < 120; i++) if (/^f[0-9a-z]{2,16}$/.test(String(a[i]))) _figHave[String(a[i])] = 1;
}
function figOut_(f) {
  if (f.src) return { src: String(f.src), w: 0 };
  try { return libImage_(f.file || '', f.drive_id || ''); } catch (e) { console.error('IMAGE ' + (f.file || f.drive_id) + ': ' + e.message); return { src: '', w: 0 }; }
}
var LIB_IMAGES_FOLDER = 'images', _imgMemo = {};
/** {"x0580/a.png": "fileId|lastUpdatedMs"} for every file under images/ (sub-folders kept in the name). Cached 10 min. */
function libImageIndex_(fresh) {
  var cache = CacheService.getScriptCache();
  if (!fresh) { var hit = cache.get('msb_img_idx'); if (hit) return JSON.parse(hit); }
  var idx = {};
  var walk = function (folder, pre, depth) {
    var it = folder.getFiles();
    while (it.hasNext()) { var f = it.next(); if (!f.isTrashed() && /\.(png|jpe?g|gif|webp|svg)$/i.test(f.getName())) idx[pre + f.getName()] = f.getId() + '|' + f.getLastUpdated().getTime(); }
    if (depth < 3) { var fo = folder.getFolders(); while (fo.hasNext()) { var sub = fo.next(); if (!/^_/.test(sub.getName())) walk(sub, pre + sub.getName() + '/', depth + 1); } }   // #111 not _old / _done
  };
  try { var fit = DriveApp.getFolderById(LIBRARY_FOLDER_ID).getFoldersByName(LIB_IMAGES_FOLDER); while (fit.hasNext()) { var rt = fit.next(); walk(rt, '', 0); libZipIndex_(rt, idx); } }
  catch (err) { console.error('LIBRARY IMAGES NOT READABLE: ' + err); return idx; }
  try { cache.put('msb_img_idx', JSON.stringify(idx), 600); } catch (e) {}
  return idx;
}
/** #111 images may also be served straight from a zip in images/ (the app can only READ Drive): "x0580/a.png" inside
 *  images/x0580_images_111_part1.zip is found as "x0580/a.png" (a real file of the same name wins). The names of each
 *  zip are cached 6 h (key = zip id + last update), so the zip is opened again only when an image is not cached. */
function libZipIndex_(root, idx) {
  var cache = CacheService.getScriptCache(), it = root.getFiles();
  while (it.hasNext()) {
    var z = it.next(); if (z.isTrashed() || !/\.zip$/i.test(z.getName())) continue;
    var id = z.getId(), t = z.getLastUpdated().getTime(), ck = 'msb_zipn_' + String(id).replace(/[^A-Za-z0-9]/g, '_').slice(-40) + '_' + t, names = null;
    try { var hit = cacheGetBig_(ck); if (hit !== null) names = JSON.parse(hit); } catch (e) {}
    if (!names) {
      try { names = (_zipMemo[id] = libUnzip_(z)).names; } catch (e) { console.error('IMAGE ZIP NOT READABLE ' + z.getName() + ': ' + e); continue; }
      try { cachePutBig_(ck, JSON.stringify(names)); } catch (e) {}
    }
    names.forEach(function (n) { if (!idx[n]) idx[n] = 'Z:' + id + '|' + t + '|' + n; });
  }
}
var _zipMemo = {};
function libUnzip_(file) {
  var out = { names: [], blobs: {} };
  Utilities.unzip(file.getBlob().setContentType('application/zip')).forEach(function (b) {
    var n = String(b.getName() || '').replace(/^\/+/, '');
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(n) && !/(^|\/)(\.|__MACOSX|_)/.test(n)) { out.names.push(n); out.blobs[n] = b; }
  });
  return out;
}
var FIG_MIN_W_ = 260;   // #123 (Brain on #116 Q): a crop smaller than 260 px at ½ size shows at 260 px (still tap to enlarge)
var IMG_MIME_ = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
/** One library image {src: data URL, w: CSS px (half the PNG width; 0 = not a PNG)}, cached in chunks for 6 h (key = the
 *  file's id + last update), once per call in memory. */
function libImage_(file, driveId) {
  var name = String(file || '').replace(/^\/+/, '').replace(/^images\//, ''), key = name || driveId;
  if (!key) return { src: '', w: 0 };
  if (_imgMemo[key]) return _imgMemo[key];
  var ref = driveId ? driveId + '|0' : libImageIndex_()[name];
  if (!ref && name) ref = libImageIndex_(true)[name];
  if (!ref) return { src: '', w: 0 };
  var base = 'msb_img_' + ref.replace(/[^A-Za-z0-9]/g, '_').slice(-70), hit = cacheGetBig_(base), w = 0, url;
  if (hit !== null) { var bar = hit.indexOf('|'); w = Number(hit.slice(0, bar)) || 0; url = hit.slice(bar + 1); }
  else {
    var zr = /^Z:/.test(ref) ? ref.slice(2).split('|') : null, blob;
    if (zr) { var zm = _zipMemo[zr[0]] || (_zipMemo[zr[0]] = libUnzip_(DriveApp.getFileById(zr[0]))); blob = zm.blobs[zr.slice(2).join('|')]; if (!blob) return { src: '', w: 0 }; }   // #111 from a zip
    else blob = DriveApp.getFileById(ref.split('|')[0]).getBlob();
    var bytes = blob.getBytes(), ext = ((/\.([a-z]+)$/i.exec(name || blob.getName() || '') || [])[1] || 'png').toLowerCase();
    if (bytes.length > 24 && (bytes[1] & 255) === 0x50 && (bytes[2] & 255) === 0x4E && (bytes[3] & 255) === 0x47)   // PNG: width = IHDR bytes 16–19
      w = Math.round((((bytes[16] & 255) << 24 >>> 0) + ((bytes[17] & 255) << 16) + ((bytes[18] & 255) << 8) + (bytes[19] & 255)) / 2);
    url = 'data:' + (IMG_MIME_[ext] || blob.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(bytes);
    cachePutBig_(base, w + '|' + url);
  }
  return (_imgMemo[key] = { src: url, w: w });
}
/** #73 / #85 "without a calculator": the item's own calculator = none (q.calculator, or tags.calculator as content writes it
 *  — that copies the skill map's none, so it hides the button only when the stem says so) → the Calculator button is hidden. */
function noCalc_(q) {
  if (q.calculator === 'none') return true;
  return !!(q.tags && q.tags.calculator === 'none' && /without (a|the use of a|using a) calculator|non-calculator|no calculator/i.test(String(q.stem_html || '')));
}
/** #73 the answer box kind: '' (number) · list · pi_expr · pi_list · exact · interval · xlist (exact roots, ± allowed). */
function atypeOf_(q) {
  var a = q.answer || {};
  if (a.type === 'list' && a.item_type === 'exact') return 'xlist';
  if (a.type === 'coordinate' && a.display === 'column') return 'colvec';     // #102 a column vector: two boxes stacked
  if (a.type === 'list' && (a.items || []).length && a.items.every(function (x) { return x && x.type === 'equation'; })) return 'eqlist';   // #111 a list of equations
  return /^(list|pi_expr|pi_list|exact|interval|equation|coordinate)$/.test(a.type || '') ? a.type : '';   // #98 equation · coordinate
}
/** #61 The skill map's `calculator` for a sub-skill ('' when the map has none). "stats" → the Calculator button stands out. */
/** #164 the bigger of an item's own calculator (basic / stats: a graphing one for AP Part B) and its sub-skill's. */
function calcMax_(item, sub) { var o = { '': 0, none: 0, basic: 1, stats: 2, graphing: 2 }, a = String(item || '').toLowerCase(); if (a === 'graphing') a = 'stats'; return (o[a] || 0) > (o[sub] || 0) ? a : sub; }   // #247 "graphing" (AP: a graphing calculator) = stats: the Calculator button stands out
function calcOf_(sub) {
  var m = typeof SKILLMAP_ !== 'undefined' ? SKILLMAP_ : { rows: [] };
  for (var i = 0; i < m.rows.length; i++) if (m.rows[i].subskill === String(sub)) return m.rows[i].calc || '';
  return '';
}
/** Khan Academy links of a sub-skill (#16, skill map v1.1 via Skills.gs): students get ONE video + ONE exercise (or the
 *  article when both are missing; null = no button); the teacher also gets the teacher-only links. */
function khanOf_(sub) {
  var m = typeof SKILLMAP_ !== 'undefined' ? SKILLMAP_ : { rows: [] };
  for (var i = 0; i < m.rows.length; i++) if (m.rows[i].subskill === String(sub)) return m.rows[i].khan || null;
  return null;
}
function khanStudent_(sub) { var k = khanOf_(sub); return k && k.s && k.s.length ? k.s : null; }
function khanTeacher_(sub) { var k = khanOf_(sub); var all = (k ? (k.s || []).concat(k.t || []) : []).concat(conceptPdfs_(sub)); return all.length ? all : null; }
/** #271 (APP_PENDING, research/258/concept_pdf_map.csv) the teacher's concept notes for a sub-skill: a link to the page of the
 *  PRIVATE Drive PDF (teacher key), from Settings concept_pdfs. Teacher screens only (khanTeacher_); students: not now. */
var _cpdf = null;
function conceptPdfs_(sub) {
  if (_cpdf === null) { _cpdf = {}; try { var j = JSON.parse(String(getSettings_().concept_pdfs || '') || '{}'); if (j && typeof j === 'object') _cpdf = j; } catch (e) { _cpdf = {}; } }
  var v = _cpdf[String(sub)]; if (!Array.isArray(v)) return [];
  var list = Array.isArray(v[0]) ? v : [v];                                    // one [id, page, title] or several (teacher key + student booklet)
  return list.filter(function (x) { return Array.isArray(x) && /^[A-Za-z0-9_-]{20,80}$/.test(String(x[0] || '')); }).slice(0, 4).map(function (x) {
    var pg = Math.max(1, Math.round(Number(x[1]) || 1));
    return { kind: 'notes', title: String(x[2] || 'Concept notes').slice(0, 80) + ' · p. ' + pg, url: 'https://drive.google.com/file/d/' + x[0] + '/view#page=' + pg, course: '', fit: 'teacher only', note: 'private PDF' };
  });
}

/* ---------------- Questions / Batches rows ---------------- */
var _qrows = null, _batchLive = null;
/** Item_Overrides on top of the Questions tab: a teacher's difficulty / status for one question (latest row wins). */
function questionRows_() {
  if (_qrows) return _qrows;
  var ov = {};
  dataRows_(TAB.ITEM_OVERRIDES).forEach(function (r) {
    var q = clean_(r.qid); if (!q) return;
    var o = ov[q] = ov[q] || {};
    var d = clean_(r.difficulty).toUpperCase(); if (/^[EMH]$/.test(d)) o.difficulty = d;
    var s = clean_(r.status).toLowerCase(); if (/^(live|hold|excluded)$/.test(s)) o.status = s;
  });
  _qrows = qIndexRows_().map(function (r) {   // #220 the compact index (never the whole Questions snapshot)
    var o = ov[clean_(r.qid)]; if (!o) return r;
    var c = {}; Object.keys(r).forEach(function (k) { c[k] = r[k]; });
    if (o.difficulty) { c.file_difficulty = r.difficulty; c.difficulty = o.difficulty; }
    if (o.status) c.status = o.status;
    return c;
  });
  return _qrows;
}
/* ---------------- #220 the compact question index ----------------
 * The Questions tab (12 800+ rows × 36 columns) is too big for a cache snapshot (> 5.4 MB as JSON objects), so every call
 * that needed one question read the whole tab from the Sheet (2–4 s). The engine needs only these columns: kept as arrays
 * (no key names), ~1.5 MB, in CacheService chunks under the Questions version token (any write to Questions — the library
 * sync, a hand edit — gives a new token, so the index is never older than the tab), with a Drive copy as the fallback when
 * the cache dropped it (Drive ~1 s instead of the Sheet). A call that wrote Questions itself reads the Sheet (the sync). */
var QIDX_COLS_ = ['qid', 'batch', 'version', 'version_of', 'type', 'topic', 'skill', 'subskill', 'difficulty', 'level', 'key', 'accepted',
                  'round', 'unit', 'status', 'code', 'key_file', 'accepted_file', 'group_id', 'group_order', 'group_of', 'exam', 'tier',
                  'pack', 'in_notes', 'variant', 'word', 'components', 'subskill2', 'difficulty2', 'family'];
var QIDX_CHUNK_ = 90000, _qidxSrc = '';
function qIndexRows_() {
  var name = TAB.QUESTIONS;
  if (_dirtyTabs[name] || _forceFresh) { _qidxSrc = 'sheet (this call wrote it)'; return dataRows_(name); }
  var c = CacheService.getScriptCache(), ver = null, got = {};
  try { got = c.getAll([tabVerKey_(name), EPOCH_KEY_, 'msbqx_h']) || {}; ver = tabToken_(name, got, c, true); } catch (e) {}
  if (ver) {
    try {
      var head = got.msbqx_h, nl = head ? head.indexOf('\n') : -1, meta = nl > 0 ? JSON.parse(head.slice(0, nl)) : null;
      if (meta && meta.v === ver && meta.n >= 1) {
        var parts = [head.slice(nl + 1)], keys = [];
        for (var i = 1; i < meta.n; i++) keys.push('msbqx_c' + i);
        var ch = keys.length ? c.getAll(keys) || {} : {}, pre = ver + '|';
        for (var j = 0; j < keys.length && parts; j++) { var x = ch[keys[j]]; if (!x || x.lastIndexOf(pre, 0) !== 0) parts = null; else parts.push(x.slice(pre.length)); }
        if (parts) { _qidxSrc = 'cache'; return qIndexObjects_(qIndexUnpack_(parts.join(''))); }
      }
    } catch (e) {}
    var dv = qIndexFromDrive_(ver);
    if (dv) { _qidxSrc = 'drive'; qIndexPut_(ver, dv, false); return qIndexObjects_(dv); }
  }
  var rows = dataRows_(name); _qidxSrc = 'sheet';
  if (ver && !_dirtyTabs[name]) { var ix = qIndexBuild_(rows); qIndexPut_(ver, ix, true); }
  return rows;
}
/** #220 build the index at the library sync (Update step 'index', after the cache flush) so the first student does not wait. */
function qIndexWarm_() {
  var rows = dataRowsSheet_(TAB.QUESTIONS), c = CacheService.getScriptCache(), ver = null;
  try { ver = tabToken_(TAB.QUESTIONS, c.getAll([tabVerKey_(TAB.QUESTIONS), EPOCH_KEY_]) || {}, c, true); } catch (e) {}
  if (!ver) return 'question index: no cache token';
  var ix = qIndexBuild_(rows); qIndexPut_(ver, ix, true);
  return 'question index: ' + rows.length + ' rows, ' + Math.round(qIndexPack_(ix).length / 1024) + ' KB packed';
}
/** Column-major with a value list per column (most columns repeat a few values: batch, sub-skill, level, status …). */
function qIndexBuild_(rows) {
  var d = QIDX_COLS_.map(function () { return []; }), at = QIDX_COLS_.map(function () { return {}; }), v = QIDX_COLS_.map(function () { return []; });
  rows.forEach(function (r) {
    for (var j = 0; j < QIDX_COLS_.length; j++) {
      var x = r[QIDX_COLS_[j]]; x = x === undefined || x === null ? '' : Object.prototype.toString.call(x) === '[object Date]' ? String(x) : x;
      var k = typeof x + ':' + x, i = at[j][k];
      if (i === undefined) { i = at[j][k] = d[j].length; d[j].push(x); }
      v[j].push(i);
    }
  });
  return { c: QIDX_COLS_, d: d, v: v, n: rows.map(function (r) { return r._row; }) };
}
function qIndexObjects_(ix) {
  var cols = ix.c, nr = ix.n.length, out = new Array(nr);
  for (var i = 0; i < nr; i++) { var o = { _row: ix.n[i] }; for (var j = 0; j < cols.length; j++) o[cols[j]] = ix.d[j][ix.v[j][i]]; out[i] = o; }
  return out;
}
/** JSON → gzip → base64 (a few hundred KB, a handful of cache keys). */
function qIndexPack_(ix) { return Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(ix), 'application/json')).getBytes()); }
function qIndexUnpack_(s) { return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(s), 'application/x-gzip')).getDataAsString('UTF-8')); }
function qIndexPut_(ver, ix, drive) {
  try {
    var s = qIndexPack_(ix), n = Math.ceil(s.length / QIDX_CHUNK_) || 1, put = {};
    if (n <= 30) {
      for (var i = 1; i < n; i++) put['msbqx_c' + i] = ver + '|' + s.slice(i * QIDX_CHUNK_, (i + 1) * QIDX_CHUNK_);
      put.msbqx_h = JSON.stringify({ v: ver, n: n }) + '\n' + s.slice(0, QIDX_CHUNK_);
      CacheService.getScriptCache().putAll(put, 21600);
    }
    if (drive) qIndexToDrive_(ver, s);
  } catch (e) { console.warn('question index put: ' + e); }
}
/** The Drive copy (private library folder): first line = the version it was made from. */
function qIndexFromDrive_(ver) {
  try {
    var id = PropertiesService.getScriptProperties().getProperty('MSB_QIDX_FILE'); if (!id) return null;
    var t = DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'), nl = t.indexOf('\n');
    return nl > 0 && t.slice(0, nl) === ver ? qIndexUnpack_(t.slice(nl + 1)) : null;
  } catch (e) { return null; }
}
function qIndexToDrive_(ver, s) {
  try {
    var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('MSB_QIDX_FILE'), body = ver + '\n' + s, f = null;
    if (id) try { f = DriveApp.getFileById(id); f.setContent(body); } catch (e) { f = null; }
    if (!f) { f = DriveApp.getFolderById(LIBRARY_FOLDER_ID).createFile('_question_index.json', body, 'application/json'); pr.setProperty('MSB_QIDX_FILE', f.getId()); }
  } catch (e) { console.warn('question index → Drive: ' + e); }
}
/** #35 speed: each question of a library file in its own cache key (the key holds the file's version), so opening a
 *  question reads ~5 KB instead of the whole batch (~1 MB) + its JSON.parse. undefined = not cached. */
function libQKey_(batch, qid) { var ref = libIndex_()[batch]; return ref ? 'msb_q_' + ref.replace(/[^A-Za-z0-9]/g, '_').slice(-60) + '_' + String(qid).replace(/[^A-Za-z0-9_-]/g, '_') : ''; }
function libQuestionCached_(batch, qid) {
  try { var k = libQKey_(batch, qid); if (!k) return undefined; var t = CacheService.getScriptCache().get(k); return t ? JSON.parse(t) : undefined; } catch (e) { return undefined; }
}
function libQuestionsToCache_(batch, list) {
  try {
    var put = {}, n = 0, c = CacheService.getScriptCache();
    list.forEach(function (x) { var k = libQKey_(batch, x.qid), t = JSON.stringify(x); if (k && t.length < 95000) { put[k] = t; n++; } if (n >= 40) { c.putAll(put, 21600); put = {}; n = 0; } });
    if (n) c.putAll(put, 21600);
  } catch (e) {}
}
var _qrowIdx = null, _qrowIdxOf = null;
function questionRow_(qid) {                                                 // #79: an index instead of a scan of every row per call
  var rows = questionRows_();
  if (_qrowIdxOf !== rows) { _qrowIdx = {}; rows.forEach(function (r) { var k = clean_(r.qid); if (!(k in _qrowIdx)) _qrowIdx[k] = r; }); _qrowIdxOf = rows; }
  return _qrowIdx[String(qid)] || null;
}
function batchLive_() {
  if (_batchLive) return _batchLive;
  _batchLive = {};
  dataRows_(TAB.BATCHES).forEach(function (r) { _batchLive[clean_(r.batch)] = isYes_(r.live); });
  return _batchLive;
}
/** Questions a student can be served: status live (its hint reviewed), version A, batch live. #92: while a path / session
 *  filter is in force (POOL_F, see withPoolF_) only the items that match it ("only 0580 items", "only 0580 Core"). */
function livePool_() {
  var live = batchLive_(), f = POOL_F, ang = ANG_MODE, x = POOL_X;
  var rows = questionRows_().filter(function (r) {
    return clean_(r.status || 'live').toLowerCase() === 'live' && clean_(r.version || 'A').toUpperCase() !== 'B' && live[clean_(r.batch)] && (!f || poolMatch_(r, f))
      && (!x || !x[clean_(r.qid)]);   // #233 the items the student's course leaves out
  });
  if (ang) {
    var rad = {}; rows.forEach(function (r) { if (clean_(r.variant) === 'radian') rad[clean_(r.subskill)] = 1; });   // #164 sub-skills that HAVE radian items
    rows = rows.filter(function (r) { var v = clean_(r.variant) === 'radian'; return ang === 'rad' ? (v || !rad[clean_(r.subskill)]) : !v; });
  }
  return withSecondTags_(rows);
}
/** #215 (#213) an item with a SECOND tag (tags.subskill2 + tags.difficulty2) is also in the pool of that sub-skill at that
 *  level: one more row (a copy with subskill / difficulty / skill / topic of the second tag, second = true). Every picker and
 *  every count (coverage, "n live", the trees) sees it; an answer to it counts for the sub-skill it was served for. */
function withSecondTags_(rows) {
  var idx = skillIdx_(), add = [];
  rows.forEach(function (r) {
    var u2 = clean_(r.subskill2); if (!u2 || u2 === clean_(r.subskill) || !idx.sub[u2]) return;
    var c = {}; Object.keys(r).forEach(function (k) { c[k] = r[k]; });
    var d2 = clean_(r.difficulty2).toUpperCase(); c.subskill = u2; c.difficulty = /^[EMH]$/.test(d2) ? d2 : clean_(r.difficulty); c.skill = idx.subOf[u2] || c.skill;
    c.topic = idx.topicOf[idx.subOf[u2]] || c.topic; c.second = true; c.group_id = ''; c.group_order = ''; c.group_of = '';   // a second tag never carries a multi-part group
    add.push(c);
  });
  return add.length ? rows.concat(add) : rows;
}
/* ---------------- #164 radian variants (#148 / #152, APP_PENDING): the 15 older trig sub-skills have items tagged
   "variant": "radian". A student with Students.angles = "radians" (Rosie, AP Precalculus) gets ONLY the radian items of
   those sub-skills (the degree ones when a sub-skill has none); every other student (Su, Tony…) never gets a radian item.
   Set only through withStu_ (the student's own calls, a Practice with teacher for them); no student = every item (teacher
   counts, preview). Replaces §5 #68 "radians only in RAD.*" for students in radians. */
var ANG_MODE = null;   // null = no student · 'deg' · 'rad'
/** #182 the radian variant's own name from the map (build_skills.py rad_name), '' if none. */
var _radNames = null;
function radName_(u) { if (!_radNames) { _radNames = {}; (SKILLMAP_.rows || []).forEach(function (r) { if (r.rad_name) _radNames[r.subskill] = String(r.rad_name); }); } return _radNames[String(u || '')] || ''; }
function varOf_(q) { var v = String(q.variant || (q.tags && q.tags.variant) || '').trim().toLowerCase(); return v === 'radian' ? 'radian' : ''; }
function angOf_(code) { var st = code ? findStudent_(code) : null; return st && /^rad/i.test(clean_(st.angles)) ? 'rad' : 'deg'; }
function withAng_(mode, fn) { var was = ANG_MODE; ANG_MODE = mode || null; try { return fn(); } finally { ANG_MODE = was; } }
/** The pool of a student: their angles + (when given) the path / session filter. */
function withStu_(code, f, fn) { return withAng_(angOf_(code), function () { return withPoolF_(f, function () { return withX_(excludeOf_(code), fn); }); }); }
/* ---------------- #233 (#232b) a course's left-out items ---------------- */
/** The items left out for this call: null = none; {qid: 1}. Set only through withX_ (the student's course, see excludeOf_). */
var POOL_X = null;
function withX_(x, fn) { var was = POOL_X; POOL_X = x || null; try { return fn(); } finally { POOL_X = was; } }
/** The course a student's path comes from: the same sub-skills as a course, or that course's units (customized). */
function pathCourse_(st, path) {
  if (!st || !(path || []).length) return null;
  var set = {}; path.forEach(function (x) { set[x] = 1; });
  var cs = PRESETS_.courses || [], same = cs.filter(function (c) { return c.subs.length === path.length && c.subs.every(function (x) { return set[x]; }); })[0];
  if (same) return same;
  var u = clean_(st.path_units);
  return (u && cs.filter(function (c) { return c.units && JSON.stringify(c.units) === u; })[0]) || null;
}
/** A student's left-out items: their course's "exclude" list while the path is on (any course may carry one). */
function excludeOf_(code) {
  var st = code ? findStudent_(code) : null; if (!st || clean_(st.path_on) === 'No') return null;
  if (!(PRESETS_.courses || []).some(function (c) { return c.exclude && c.exclude.length; })) return null;
  var co = pathCourse_(st, withX_(null, function () { return pathSubskills_(code); }));
  if (!co || !co.exclude || !co.exclude.length) return null;
  var o = {}; co.exclude.forEach(function (q) { o[q] = 1; }); return o;
}
/** Homework for several students: an item left out for any of them is left out. */
function excludeOfMembers_(mem) {
  var o = null; (mem || []).forEach(function (m) { var x = excludeOf_(typeof m === 'object' ? (m.code || m.student_code) : m); if (x) { o = o || {}; for (var k in x) o[k] = 1; } }); return o;
}
/* ---------------- #92 exam-source filter (GCSE 0580 path) ---------------- */
/** The filter in force for this call: null = every question; {exam: '0580', tier: 'Extended' | 'Core'}. Set only through
 *  withPoolF_ (a student's own calls: their path filter; a Practice with teacher: the session's filter). */
var POOL_F = null;
var POOL_FILTERS_ = { '0580:Extended': { exam: '0580', tier: 'Extended', label: 'GCSE 0580 · Extended' }, '0580:Core': { exam: '0580', tier: 'Core', label: 'GCSE 0580 · Core' },
                      word: { exam: '', tier: '', label: 'Word problems' } };   // #172 "word" alone, or "|word" after a 0580 key
/** #98 a key may end with "|notes": also the questions that are in Minh's paper notes (default: left out, "in_notes").
 *  #102 and with "|p:46,47": only the items of those notes packs (the pack buttons of the profile's Path). Order of the
 *  parts does not matter; the stored key is always base[|notes][|p:..]. */
function poolFilter_(key) {
  var parts = String(key || '').trim().split('|'), k = parts.shift(), notes = false, packs = [], word = k === 'word';
  parts.forEach(function (x) {
    x = String(x).trim();
    if (x === 'notes') notes = true;
    else if (x === 'word') word = true;
    else if (/^p:/.test(x)) x.slice(2).split(/[,\s]+/).forEach(function (v) { var id = packId_(v); if (id && packTitle_(id) && packs.indexOf(id) < 0) packs.push(id); });
  });
  if (!POOL_FILTERS_[k]) return null;
  packs.sort();
  return { key: k + (notes ? '|notes' : '') + (packs.length ? '|p:' + packs.join(',') : '') + (word && k !== 'word' ? '|word' : ''), base: k, notes: notes, packs: packs, exam: POOL_FILTERS_[k].exam, tier: POOL_FILTERS_[k].tier, word: word,
           label: (packs.length ? '0580 · ' + packs.join(', ') + (k === '0580:Core' ? ' · Core' : '') : POOL_FILTERS_[k].label) + (notes ? ' + notes questions' : '') + (word && k !== 'word' ? ' · word problems' : '') };
}
/** Extended = the 0580 Core + Extended items; Core = the 0580 Core items only; #98 notes questions only with "|notes";
 *  #102 with packs: only the items whose "pack" is one of them. */
function poolMatch_(r, f) {
  if (f.word && clean_(r.word) !== 'Yes') return false;                     // #172 word problems only
  if (!f.exam) return f.notes || !clean_(r.in_notes);
  if (clean_(r.exam) !== f.exam) return false;
  if (!f.notes && clean_(r.in_notes)) return false;
  if (f.packs && f.packs.length) {
    var ps = String(clean_(r.pack)).split(','), hit = false;
    for (var i = 0; i < ps.length; i++) if (f.packs.indexOf(ps[i]) >= 0) { hit = true; break; }
    if (!hit) return false;
  }
  var t = clean_(r.tier);
  return f.tier === 'Core' ? t === 'Core' : (t === 'Core' || t === 'Extended');
}
function withPoolF_(f, fn) { var was = POOL_F; POOL_F = f || null; try { return fn(); } finally { POOL_F = was; } }
/** A student's filter: their path's (Students.path_filter) while the path is on and has something ticked. */
function studentFilter_(code) {
  var st = findStudent_(code); if (!st || clean_(st.path_on) === 'No') return null;
  var f = poolFilter_(st.path_filter); if (!f) return null;
  return withPoolF_(null, function () { return pathSubskills_(code).length; }) ? f : null;
}

/* ---------------- skills (Skills.gs) ---------------- */
var _skillIdx = null;
function skillIdx_() {
  if (_skillIdx) return _skillIdx;
  var o = { topic: {}, skill: {}, sub: {}, subOf: {}, order: {}, topicOf: {}, tOrder: [], sOrder: [], rank: {}, comp: {}, pre: {} };
  dataRows_(TAB.SKILLS).forEach(function (r, i) {
    var t = clean_(r.topic), s = clean_(r.skill), u = clean_(r.subskill);
    if (!(t in o.topic)) o.tOrder.push(t); if (s && !(s in o.skill)) o.sOrder.push(s);
    o.topic[t] = clean_(r.topic_name); o.skill[s] = clean_(r.skill_name); if (s) o.topicOf[s] = t;
    if (u) { o.pre[u] = clean_(r.prereq).split(',').map(function (x) { return x.trim(); }).filter(String);   // #214 prerequisites (placement skip rule)
      o.sub[u] = clean_(r.subskill_name); o.subOf[u] = s; o.order[u] = Number(r.order) || i + 1; if (clean_(r.rank) !== '' && !isNaN(Number(r.rank))) o.rank[u] = Number(r.rank);
      if (clean_(r.components)) o.comp[u] = clean_(r.components).split(',').map(function (x) { return x.trim(); }).filter(String); }   // #51 Mixed
  });
  return (_skillIdx = o);
}
function subskillName_(id) { return skillIdx_().sub[String(id)] || String(id || ''); }
function skillName_(id) { return skillIdx_().skill[String(id)] || String(id || ''); }

/* ---------------- sync: library → Batches + Questions, skill map → Skills ---------------- */

function questionRowFromFile_(batch, q) {
  var t = q.tags || {}, a = q.answer || {};
  var st = clean_(q.status || 'keep').toLowerCase(), hs = clean_(q.hint_status || (q.hint_html ? 'draft' : 'none')).toLowerCase();
  var status = st === 'excluded' ? 'excluded' : st === 'candidate' ? 'candidate' : (hs === 'draft' ? 'hold' : 'live');
  return {
    qid: q.qid, batch: batch, version: q.version || 'A', version_of: q.version_of || '', type: q.type === 'proof_fill' ? 'proof_fill' : (q.type || 'mcq') === 'mcq' ? 'mcq' : 'num',   // #57
    topic: txt_(t.topic || ''), skill: txt_(t.skill || ''), subskill: txt_(t.subskill || ''), difficulty: t.difficulty || '', level: t.level || '',
    key: txt_(q.key), accepted: txt_((q.accepted || []).join('|')), round: txt_(a.round || ''), unit: txt_(a.unit || ''),
    hint_status: hs, template: q.params ? 'Yes' : '', code: txt_(q.code || ''), status: status, added_at: nowIso_(),
    note: status === 'excluded' ? txt_(String(q.status_note || 'excluded in its file').slice(0, 120)) : hs === 'draft' ? 'hint not reviewed yet' : '',   // #296 a retired item says why
    group_id: txt_((q.group && q.group.of > 1 && q.group.id) || ''), group_order: q.group && q.group.of > 1 ? Number(q.group.order) || 1 : '',   // #51 multi-part
    group_of: q.group && q.group.of > 1 ? Number(q.group.of) || 1 : '',
    exam: txt_(examOf_(q)), tier: txt_(tierOf_(q)), paper_ref: txt_(String(q.paper_ref || t.paper_ref || '').slice(0, 80)),   // #92 0580 source items
    pack: txt_(packsOfItem_(q)), in_notes: txt_(String(q.in_notes || t.in_notes || '').trim().slice(0, 60)),                  // #98 notes pack · in his paper notes
    variant: txt_(varOf_(q)),                                                                      // #164 "radian" items of the 15 older trig sub-skills
    word: q.word_problem === true || q.word_problem === 'Yes' || (q.word_problem === undefined && isWordProblem_(q.stem_html)) ? 'Yes' : '',   // #172 word problem
    components: txt_((Array.isArray(t.components) ? t.components : String(t.components || '').split(',')).map(function (x) { return String(x).trim(); }).filter(String).join(',')),   // #215 Mixed spillover
    subskill2: txt_(t.subskill2 || ''), difficulty2: txt_(String(t.difficulty2 || '').toUpperCase().slice(0, 1)),   // #215 (#213) a second tag: the item also counts for this sub-skill at this level
    family: txt_(String((q.params && q.params.family) || q.family || tableFamily_(q)).slice(0, 60))   // #215 (#213) never 2 items of one family in a set · #275 nor of one data table
  };
}
/** #172 (derived at sync, no item field yet): a WORD PROBLEM = the stem has ≥ 25 words of text outside the maths (figures,
 *  tables and LaTeX left out) and a real-world context word (money, time, people, transport, shops…). An item field
 *  word_problem (true / false) wins when a batch has one. Multi-part groups: every part follows the group. */
var WP_CTX_ = /(\$\s?\d|£|€|\b(km|kg|litres?|liters?|seconds|minutes|hours|days|weeks|months|years|people|persons?|students?|pupils?|children|boys|girls|price|prices|cost|costs|sells?|sold|buys?|bought|pays?|paid|earns?|shop|store|car|cars|train|bus|boat|ship|aeroplane|airplane|ladder|tree|tower|building|school|club|team|farm|garden|water|tank|journey|bag|coins?|survey|population|temperature|ticket|tickets|wheel|road\w*|river|bridge|house|machine|company|bank|salary|wages?|recipe|flavours?|bottle|fence|park|town|city|village|island|lighthouse|cliff|kite|ball|player|match|race|runner|cyclist|plant|bacteria|investment|account|loan|sales|profit|rent|hiker|walks?|drives?|travels?|flies|swims?)\b)/i;
function isWordProblem_(stem) {
  var t = String(stem || '').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/<table[\s\S]*?<\/table>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&pound;/g, '£');
  var w = (t.match(/[A-Za-z][A-Za-z'’-]+/g) || []).length;
  return w >= 25 && WP_CTX_.test(t);
}
var FILE_OWNED_ = ['batch', 'version', 'version_of', 'type', 'topic', 'skill', 'subskill', 'difficulty', 'level', 'round', 'unit', 'hint_status', 'template', 'code', 'group_id', 'group_order', 'group_of',
                   'exam', 'tier', 'paper_ref', 'pack', 'in_notes', 'variant', 'word', 'components', 'subskill2', 'difficulty2', 'family'];
/** #92 an item's exam source ("0580") and tier ("Core" / "Extended"), at the top of the item or in its tags. */
function examOf_(q) { var t = q.tags || {}; return String(q.exam || t.exam || '').trim(); }
function tierOf_(q) { var t = q.tags || {}, v = String(q.tier || t.tier || '').trim().toLowerCase(); return v === 'core' ? 'Core' : v === 'extended' ? 'Extended' : ''; }

/** Library → Sheet (SAT rules): new qids get a row; file-owned columns follow the file; a key Minh typed stays; a qid
 *  that left its file → excluded. Status live ↔ hold follows the hint review (unreviewed hints never go live). */
/** #111 images come as ONE zip dropped into the library's images/ folder (hundreds of crops per 0580 batch): the update unpacks
 *  it — "x0580/a.png" → images/x0580/a.png (folders made as needed); a file of the same name with other bytes is moved to
 *  images/_old/ (renamed …_<date>.png, never deleted), the same bytes are skipped; the zip then goes to images/_done/.
 *  Stops after ~4 min and leaves the zip, so the next update carries on (same files are skipped). */
function libUnpackImages_(ms) {
  var out = { zips: 0, added: 0, replaced: 0, same: 0, left: 0 }, t0 = Date.now(), root;
  try { var fit = DriveApp.getFolderById(LIBRARY_FOLDER_ID).getFoldersByName(LIB_IMAGES_FOLDER); if (!fit.hasNext()) return out; root = fit.next(); }
  catch (e) { console.error('LIBRARY IMAGES NOT READABLE: ' + e); return out; }
  var sub = function (dir, name) { var it = dir.getFoldersByName(name); while (it.hasNext()) { var f = it.next(); if (!f.isTrashed || !f.isTrashed()) return f; } return dir.createFolder(name); };
  var stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd-HHmm'), zs = root.getFiles();
  while (zs.hasNext()) {
    var z = zs.next(); if (z.isTrashed() || !/\.zip$/i.test(z.getName())) continue;
    out.zips++;
    var blobs = Utilities.unzip(z.getBlob().setContentType('application/zip')), done = true;
    for (var i = 0; i < blobs.length; i++) {
      if (Date.now() - t0 > (ms || 240000)) { done = false; out.left += blobs.length - i; break; }
      var b = blobs[i], nm = String(b.getName() || '').replace(/^\/+/, '');
      if (!/\.(png|jpe?g|gif|webp|svg)$/i.test(nm) || /(^|\/)(\.|__MACOSX|_)/.test(nm)) continue;
      var parts = nm.split('/'), base = parts.pop(), dir = root;
      parts.forEach(function (p) { dir = sub(dir, p); });
      var ex = dir.getFilesByName(base), old = null; while (ex.hasNext()) { var f = ex.next(); if (!f.isTrashed()) { old = f; break; } }
      var bytes = b.getBytes();
      if (old) {
        var ob = old.getBlob().getBytes(), same = ob.length === bytes.length;
        for (var j = 0; same && j < ob.length; j++) if (ob[j] !== bytes[j]) same = false;
        if (same) { out.same++; continue; }
        old.moveTo(sub(root, '_old')); old.setName(base.replace(/(\.[A-Za-z]+)$/, '_' + stamp + '$1')); out.replaced++;
      } else out.added++;
      dir.createFile(Utilities.newBlob(bytes, IMG_MIME_[((/\.([a-z]+)$/i.exec(base) || [])[1] || 'png').toLowerCase()] || 'image/png', base));
    }
    if (done) { z.moveTo(sub(root, '_done')); z.setName(z.getName().replace(/\.zip$/i, '_' + stamp + '.zip')); }
  }
  if (out.zips) { try { CacheService.getScriptCache().remove('msb_img_idx'); } catch (e) {} }
  return out;
}
/** #296 (note of #290: one update took 4 min 54 s of Google's 6): the update runs in PARTS. Batches.synced = the Drive stamp of
 *  the file (file id | modified) + the version of the code that turns a file into rows; the update reads only the files whose
 *  stamp differs, stops reading when its time is up, writes that part's rows and stamps, and the next call goes on from there.
 *  opt = { parts: true, ms: reading time }; no opt (editor, tests) = every file is read, in one go, as before. */
var _libSyncV = '';
function libSyncV_() {
  if (_libSyncV) return _libSyncV;
  var t = [questionRowFromFile_, examOf_, tierOf_, packsOfItem_, packId_, varOf_, tableFamily_, isWordProblem_, isYes_, txt_, WP_CTX_].map(String).join('\n') + FILE_OWNED_.join(), h1 = 5381, h2 = 52711;
  for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) + h2 ^ c) | 0; }
  return (_libSyncV = (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36));
}
/** The image zips as their own update step (#296). { left: n } = the zip is not finished, call again. */
function syncImages_(ms) {
  var z; try { z = libUnpackImages_(ms); } catch (e) { console.error('IMAGE ZIP NOT UNPACKED: ' + e); return { left: 0, msg: 'images: served from the zip(s) in images/ (Drive is read-only for the app)' }; }
  return { left: z.left || 0, msg: z.zips ? 'images: ' + z.added + ' new, ' + z.replaced + ' replaced (old ones in images/_old), ' + z.same + ' same' + (z.left ? ', ' + z.left + ' left' : '') : '' };
}
function syncLibrary_(opt) {
  var parts = !!(opt && opt.parts), tEnd = parts ? Date.now() + (opt.ms || 120000) : Infinity, left = 0;
  var imz; try { imz = parts ? { zips: 0 } : libUnpackImages_(); } catch (e) { console.error('IMAGE ZIP NOT UNPACKED: ' + e); imz = { zips: 0, err: String(e && e.message || e) }; }   // #111 never blocks the question sync
  var imMsg = imz.err ? ' · images: served from the zip(s) in images/ (Drive is read-only for the app)' : imz.zips ? ' · images: ' + imz.added + ' new, ' + imz.replaced + ' replaced (old ones in images/_old), ' + imz.same + ' same' + (imz.left ? ', ' + imz.left + ' left for the next update' : '') : '';   // #111
  _libIdx = null; try { CacheService.getScriptCache().remove('msb_lib_idx'); } catch (e) {}
  var idx = libIndex_(true), batches = Object.keys(idx).sort();
  if (!batches.length) return 'library: no batch files on Drive yet' + imMsg;
  var bRows = {}, nRead = 0; dataRows_(TAB.BATCHES).forEach(function (r) { bRows[clean_(r.batch)] = r; });
  var stampOf = function (b) { return idx[b] + '|' + libSyncV_(); };
  var todo = parts ? batches.filter(function (b) { return !bRows[b] || clean_(bRows[b].synced) !== stampOf(b); }) : batches;   // #296
  var qt = dataTable_(TAB.QUESTIONS), have = {}, fileRow = {}, read = {}, add = [], counts = {}, failed = 0, gRows = [], dupQ = [];
  qt.rows.forEach(function (r) { have[clean_(r.qid)] = r; });
  todo.forEach(function (b) {
    if (nRead && Date.now() > tEnd) { left++; return; }                       // #296 time is up: the next part reads it
    nRead++;
    var data;
    try { data = libBatch_(b); } catch (e) { console.error('LIBRARY ' + b + ': ' + e.message); failed++; return; }
    if (parts) delete _batch[b];                                              // not kept in memory
    if (!data) return;
    read[b] = 1;
    counts[b] = { title: data.title || b, source_type: data.source_type || '', n: 0, live_default: isYes_(data.live_default) ? 'Yes' : 'No' };
    (data.questions || []).forEach(function (q) {
      if (!q || !q.qid) return;
      counts[b].n++;
      var row = questionRowFromFile_(b, q);
      if (fileRow[q.qid]) dupQ.push(q.qid + ' (' + fileRow[q.qid].batch + ' + ' + b + ')');   // #263 (#253 review 18) the same qid in two files: the later file wins — now said in the update line
      fileRow[q.qid] = row; gRows.push(row);
      if (!have[q.qid]) { row.key_file = row.key; row.accepted_file = row.accepted; add.push(row); have[q.qid] = row; }
    });
    var gw = {}; gRows.forEach(function (r) { if (r.group_id && r.word === 'Yes') gw[r.group_id] = 1; });   // #172 the parts follow their group
    gRows.forEach(function (r) { if (r.group_id && gw[r.group_id]) r.word = 'Yes'; }); gRows = [];
  });
  var changed = 0, kept = [], moves = {};
  qt.rows.forEach(function (r) {
    var o = {}; qt.headers.forEach(function (h) { if (h) o[h] = r[h]; });
    var f = fileRow[clean_(r.qid)], ch = false;
    if (f) {
      if (clean_(o.subskill) && clean_(f.subskill) && clean_(o.subskill) !== clean_(f.subskill))   // #130 the file moved the item to another sub-skill
        moves[clean_(r.qid)] = { from: clean_(o.subskill), to: clean_(f.subskill), skill: clean_(f.skill) };
      FILE_OWNED_.forEach(function (k) { if (k in o && clean_(o[k]) !== clean_(f[k])) { o[k] = f[k]; ch = true; } });
      [['key', 'key_file'], ['accepted', 'accepted_file']].forEach(function (p) {
        var cur = clean_(o[p[0]]), was = clean_(o[p[1]]), now = clean_(f[p[0]]);
        if (cur === was && now !== cur) { o[p[0]] = f[p[0]]; ch = true; }
        if (now !== was) { o[p[1]] = f[p[0]]; ch = true; }
      });
      var st = clean_(o.status).toLowerCase();
      var byFile = st === 'excluded' && /^(not in file|excluded in its file|retired)/.test(clean_(o.note));   // #296 left out by a file, not by Minh: the file can bring it back
      if ((st === 'live' || st === 'hold' || st === 'candidate' || !st || byFile) && st !== f.status) { o.status = f.status; o.note = f.note; ch = true; }
    } else if (read[clean_(r.batch)] && clean_(o.status).toLowerCase() !== 'excluded') {
      o.status = 'excluded'; o.note = 'not in file ' + nowIso_().slice(0, 10); ch = true;
    }
    if (ch) changed++;
    kept.push(o);
  });
  if (changed) dataRewrite_(TAB.QUESTIONS, function () { return false; }, kept.map(function (o) { var x = {}; Object.keys(o).forEach(function (k) { x[k] = keepCell_(o[k]); }); return x; }));
  dataAppend_(TAB.QUESTIONS, add);
  _qrows = null; _lqMemo = {};
  var rt = libRetagHistory_(moves);
  var nLive = {};
  dataRows_(TAB.QUESTIONS).forEach(function (r) { if (clean_(r.status) === 'live') nLive[clean_(r.batch)] = (nLive[clean_(r.batch)] || 0) + 1; });
  var newB = [], bt = dataTable_(TAB.BATCHES), bCh = 0;
  var bKept = bt.rows.map(function (r) {                                      // #296 all batch rows in one write (was one write per file)
    var o = {}; bt.headers.forEach(function (h) { if (h) o[h] = r[h]; });
    var c = counts[clean_(r.batch)]; if (!c) return o;
    var f = batchFields(clean_(r.batch), c);
    Object.keys(f).forEach(function (k) { if (k in o && clean_(o[k]) !== clean_(f[k])) { o[k] = f[k]; bCh++; } });
    return o;
  });
  function batchFields(b, c) {
    return { batch: b, title: c.title, source_type: c.source_type, n_items: c.n, n_live: nLive[b] || 0,
             uploaded_at: fmtDate_(new Date(Number(idx[b].split('|')[1])), 'yyyy-MM-dd HH:mm'), file_id: idx[b].split('|')[0], synced: stampOf(b) };
  }
  if (bCh) dataRewrite_(TAB.BATCHES, function () { return false; }, bKept.map(function (o) { var x = {}; Object.keys(o).forEach(function (k) { x[k] = keepCell_(o[k]); }); return x; }));
  Object.keys(counts).forEach(function (b) {
    if (bRows[b]) return;
    var f = batchFields(b, counts[b]); f.live = counts[b].live_default; f.note = f.live === 'Yes' ? 'sample batch: live from the start' : 'new batch: set live = Yes to serve it'; newB.push(f);
  });
  dataAppend_(TAB.BATCHES, newB);
  _batchLive = null;
  var msg = 'library: ' + batches.length + ' batch file(s)' + (parts ? ', ' + (nRead - failed) + ' read' + (left ? ', ' + left + ' left' : '') : '') + ', questions added: ' + add.length + ', rows refreshed: ' + changed +
         (newB.length ? ', new batches: ' + newB.map(function (x) { return x.batch + ' (live ' + x.live + ')'; }).join(' ') : '') + (failed ? ', ' + failed + ' unreadable (log)' : '') + (dupQ.length ? ', SAME QID IN TWO FILES: ' + dupQ.length + ' (' + dupQ.slice(0, 5).join(', ') + (dupQ.length > 5 ? ' …' : '') + ')' : '') +
         (rt ? ', retagged: ' + rt.items + ' item(s), past answers moved: ' + rt.attempts + ' attempt(s) · ' + rt.hints + ' hint(s) · ' + rt.review + ' review · ' + rt.responses + ' set answer(s) (' + rt.students + ' student(s))' : '') + imMsg;
  return parts ? { left: left, msg: msg } : msg;
}
/** #130 (Brain answer to #123): when an item's sub-skill tag changes in its file, its past answers follow the item — the rows of
 *  Attempts / Hints / Review / Responses with that qid AND the old sub-skill get the new one (skill too where there is a column),
 *  then the students' Skill_Status of both sub-skills is worked out again from Attempts. Returns the counts (logged), null = none. */
function libRetagHistory_(moves) {
  var qids = Object.keys(moves || {}); if (!qids.length) return null;
  var n = { items: qids.length, attempts: 0, hints: 0, review: 0, responses: 0, students: 0 }, who = {};
  [[TAB.ATTEMPTS, 'attempts'], [TAB.HINTS, 'hints'], [TAB.REVIEW, 'review'], [TAB.RESPONSES, 'responses']].forEach(function (t) {
    var tb; try { tb = dataTable_(t[0]); } catch (e) { return; }
    var hasSkill = tb.headers.indexOf('skill') >= 0;
    tb.rows.forEach(function (r) {
      var m = moves[clean_(r.qid)]; if (!m || clean_(r.subskill) !== m.from) return;
      var f = { subskill: txt_(m.to) }; if (hasSkill && m.skill) f.skill = txt_(m.skill);
      dataUpdate_(t[0], r._row, f); n[t[1]]++;
      var c = normCode_(r.student_code); if (!c) return; who[c] = who[c] || {}; who[c][m.from] = 1; who[c][m.to] = 1;
    });
  });
  Object.keys(who).forEach(function (c) { n.students++; try { refreshStatuses_(c, Object.keys(who[c])); } catch (e) { console.error('RETAG STATUS ' + c + ': ' + e); } });
  console.log('RETAG #130: ' + JSON.stringify(n) + ' ' + qids.map(function (q) { return q + ' ' + moves[q].from + '→' + moves[q].to; }).join(', '));
  return n;
}

/** Skills tab = Skills.gs (SKILLMAP_). Safe to re-run: Minh's `active` and `note` are kept per sub-skill; a sub-skill that
 *  left the map stays as a row with active "No" (its attempts keep their meaning). */
function syncSkills_() {
  var map = typeof SKILLMAP_ !== 'undefined' ? SKILLMAP_ : { version: '', rows: [] };
  var old = {}; dataRows_(TAB.SKILLS).forEach(function (r) { old[clean_(r.subskill)] = r; });
  var seen = {}, rows = map.rows.map(function (r, i) {
    var o = old[r.subskill] || {};
    seen[r.subskill] = 1;
    return { topic: txt_(r.topic), topic_name: r.topic_name, skill: txt_(r.skill), skill_name: r.skill_name, subskill: txt_(r.subskill),
             subskill_name: r.subskill_name, prereq: txt_((r.prereq || []).join(', ')), order: i + 1, rank: typeof r.rank === 'number' ? r.rank : '',
             components: txt_((r.components || []).join(', ')),   // #51 Mixed: the sub-skills used (reports only)
             active: clean_(o.active) && !/not in map/.test(clean_(o.note)) ? o.active : 'Yes', map_version: txt_(map.version), note: /not in map/.test(clean_(o.note)) ? '' : (o.note || '') };
  });
  Object.keys(old).forEach(function (k) {
    if (!k || seen[k]) return;
    var o = old[k];
    rows.push({ topic: txt_(o.topic), topic_name: o.topic_name, skill: txt_(o.skill), skill_name: o.skill_name, subskill: txt_(k), subskill_name: o.subskill_name,
                prereq: txt_(o.prereq), order: rows.length + 1, active: 'No', map_version: txt_(o.map_version), note: 'not in map ' + clean_(map.version) });
  });
  dataRewrite_(TAB.SKILLS, function () { return false; }, rows);
  _skillIdx = null;
  return 'skills: ' + map.rows.length + ' sub-skills from map ' + map.version + (rows.length > map.rows.length ? ', ' + (rows.length - map.rows.length) + ' old row(s) kept as active = No' : '');
}

/** #228 what the on-screen maths keypad needs to know about an item (no answer in it): its letters (answer.vars, items' vars) and
 *  whether it is a standard-form item (×10ⁿ key). */
function kpOf_(q) {
  var a = q.answer || {}, v = {};
  (a.vars || []).concat.apply(a.vars || [], (a.items || []).map(function (x) { return (x && x.vars) || []; })).forEach(function (x) { x = String(x || ''); if (/^[a-zA-Zθ]$/.test(x)) v[x] = 1; });
  var k = String(Array.isArray(q.key) ? q.key.join(' ') : q.key === undefined || q.key === null ? '' : q.key);
  var sf = /standard form/i.test(String(q.stem_html || '')) || /(×|\\times|\*|x)\s*10\s*\^|×\s*10[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/.test(k);
  return { v: Object.keys(v), sf: sf ? 1 : 0 };
}
