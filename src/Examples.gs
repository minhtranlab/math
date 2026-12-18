/**
 * Math Gym (MSB) — worked examples ("Example" mode, #23, BRAIN §5 #40). Data: Drive "MSB - Library/examples/<NAME>.json"
 * (schema msb.ex/0.1, private — never the repo): {examples: [{ex_id, subskill, level basic|harder, source, stem_html,
 * figures: [svg…], steps: [{title, html}], answer_html, common_mistake_html, status}]}.
 *   Student view: question + figures, steps one at a time, then the answer and the common mistake.
 *   Teacher view: the SAME example with NO steps and NO answer (question + figures only) + the book source (teacher only).
 * Every example is shown except status "retired" / "hidden".
 */
var LIB_EXAMPLES_FOLDER = 'examples';
var _exIdx = null, _exAll = null;
function exIndex_(fresh) {
  if (_exIdx && !fresh) return _exIdx;
  var cache = CacheService.getScriptCache();
  if (!fresh) { var hit = cache.get('msb_ex_idx'); if (hit) return (_exIdx = JSON.parse(hit)); }
  var idx = {};
  try {
    var fit = DriveApp.getFolderById(LIBRARY_FOLDER_ID).getFoldersByName(LIB_EXAMPLES_FOLDER);
    while (fit.hasNext()) {
      var it = fit.next().getFiles();
      while (it.hasNext()) {
        var f = it.next(), m = /^([A-Za-z0-9][A-Za-z0-9_-]*)\.json$/.exec(f.getName());
        if (!m || f.isTrashed()) continue;
        var t = f.getLastUpdated().getTime();
        if (!idx[m[1]] || t > Number(idx[m[1]].split('|')[1])) idx[m[1]] = f.getId() + '|' + t;
      }
    }
    cache.put('msb_ex_idx', JSON.stringify(idx), 600);
  } catch (err) { console.error('EXAMPLES FOLDER NOT READABLE: ' + err); }
  return (_exIdx = idx);
}
/** All shown examples, grouped by sub-skill (basic first, then harder, then file order). */
function exAll_() {
  if (_exAll) return _exAll;
  var idx = exIndex_(), by = {};
  Object.keys(idx).sort().forEach(function (name) {
    var ref = idx[name], base = 'msb_x_' + ref.replace(/[^A-Za-z0-9]/g, '_'), text = cacheGetBig_(base);
    if (text === null) { text = DriveApp.getFileById(ref.split('|')[0]).getBlob().getDataAsString('UTF-8'); cachePutBig_(base, text); }
    var data = JSON.parse(text);
    if (!/^msb\.ex\//.test(String(data.schema || ''))) return;
    (data.examples || []).forEach(function (e, i) {
      if (!e || !e.ex_id || !e.subskill || /^(retired|hidden)$/i.test(String(e.status || ''))) return;
      (by[e.subskill] = by[e.subskill] || []).push({ e: e, i: i });
    });
  });
  var LV = { basic: 0, harder: 1 };
  Object.keys(by).forEach(function (u) { by[u] = by[u].sort(function (a, b) { return (LV[a.e.level] === undefined ? 2 : LV[a.e.level]) - (LV[b.e.level] === undefined ? 2 : LV[b.e.level]) || a.i - b.i; }).map(function (x) { return x.e; }); });
  return (_exAll = by);
}
function examplesOf_(sub) { try { return exAll_()[String(sub)] || []; } catch (e) { console.warn('examples: ' + e); return []; } }
function nExamples_(sub) { return examplesOf_(sub).length; }
function exFigure_(svg) {
  var s = String(svg || '');
  if (/<script|on\w+\s*=|javascript:|<iframe|<object|<embed/i.test(s)) return null;               // our own drawings only, never script
  if (/^\s*<table[\s>]/i.test(s) && /<\/table>/i.test(s)) return { html: s };                 // #236 a data table (msb-table, like a question stem's) was dropped before
  if (!/^\s*<svg[\s>]/i.test(s)) return null;
  return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), alt: (/aria-label="([^"]*)"/.exec(s) || [])[1] || 'figure' };
}
function exLevel_(e) { return e.level === 'harder' ? 'Harder' : e.level === 'basic' ? 'Basic' : String(e.level || 'Example'); }
/** Student view: everything to step through. */
function exStudent_(e) {
  return { ex_id: e.ex_id, level: exLevel_(e), stem_html: e.stem_html || '', figures: (e.figures || []).map(exFigure_).filter(Boolean),
           steps: (e.steps || []).map(function (s) { return { title: String(s.title || ''), html: String(s.html || '') }; }),
           answer_html: e.answer_html || '', mistake_html: e.common_mistake_html || '' };
}
/** Teacher view: NO steps, NO answer — question + figures; the book source for the teacher only (Minh 30/11). */
function exTeacher_(e) {
  var s = e.source && typeof e.source === 'object' && e.source.book ? e.source : null;
  return { ex_id: e.ex_id, level: exLevel_(e), stem_html: e.stem_html || '', figures: (e.figures || []).map(exFigure_).filter(Boolean),
           n_steps: (e.steps || []).length, source: s ? [s.title || s.book, s.page ? 'p.' + s.page : '', s.example ? 'Example ' + s.example : ''].filter(String).join(', ') : '' };
}
/** Browser call (student): the examples of one sub-skill. */
function exampleList(code, sub, aid) {
  cachedReads_(); var st = requireStudent_(code), hid = false;
  if (!sub && aid) {                                                          // #217 C Practice with teacher: by the question, never by name
    var a = attemptsOf_(normCode_(st.student_code)).filter(function (x) { return clean_(x.attempt_id) === String(aid); })[0];
    sub = a ? clean_(a.subskill) : ''; hid = true;
  }
  return { ok: true, subskill: hid ? '' : String(sub), name: hid ? '' : subskillName_(sub), examples: sub ? examplesOf_(sub).map(exStudent_) : [] };
}
/** Browser call (teacher): the same examples, teacher view. */
function teacherExamples(code, sub) {
  cachedReads_(); requireTeacher_(code);
  return { ok: true, subskill: String(sub), name: subskillName_(sub), examples: examplesOf_(sub).map(exTeacher_) };
}
/** Update step: how many examples are on Drive (the files are read live, nothing is copied into the Sheet). */
function syncExamples_() {
  _exIdx = null; _exAll = null; try { CacheService.getScriptCache().remove('msb_ex_idx'); } catch (e) {}
  exIndex_(true);
  var by = exAll_(), subs = Object.keys(by), n = subs.reduce(function (t, u) { return t + by[u].length; }, 0);
  return 'examples: ' + n + ' in ' + subs.length + ' sub-skills';
}

/* ---------------- #217 worked examples at the moment of need: the log + "is looking at an example" ---------------- */
/** Browser call (student): an example opened (phase 'open': Practice with teacher → the teacher's Control says so) or closed
 *  (phase 'close': one row in Examples_Log — sub-skill, ex_id, trigger first | after_wrong | button, seconds). */
function exampleLog(code, info) {
  cachedReads_(); var st = requireStudent_(code), c = normCode_(st.student_code); info = info || {};
  var sub = clean_(info.sub), aid = clean_(info.attempt_id), a = aid ? attemptsOf_(c).filter(function (x) { return clean_(x.attempt_id) === aid; })[0] : null;
  if (!sub && a) sub = clean_(a.subskill);                                     // (Practice with teacher sends the question, not the sub-skill)
  var scope = a ? clean_(a.scope) : '', sid = a ? clean_(a.session_id) : '';
  if (String(info.phase) === 'open') { if (sid) exLookPut_(c, { at: Date.now(), sid: sid, aid: aid }); return { ok: true }; }
  exLookPut_(c, null);
  var trig = /^(first|after_wrong|button)$/.test(String(info.trigger)) ? String(info.trigger) : 'button';
  dataAppend_(TAB.EXAMPLES_LOG, [{ log_id: newId_('X'), student_code: c, subskill: txt_(sub), ex_id: txt_(clean_(info.ex_id)), trigger: trig,
    sec: Math.max(0, Math.min(3600, Math.round(Number(info.sec) || 0))), steps_seen: Math.max(0, Math.round(Number(info.steps) || 0)),
    attempt_id: txt_(aid), scope: txt_(scope), session_id: txt_(sid), at: nowIso_() }]);
  return { ok: true };
}
function exLookKey_(c) { return 'msb_exlook_' + c; }
function exLookPut_(c, v) { try { var k = exLookKey_(c); if (v) CacheService.getScriptCache().put(k, JSON.stringify(v), 1800); else CacheService.getScriptCache().remove(k); } catch (e) {} }
/** The teacher's Control: the student has an example open in this practice (opened in the last 30 minutes, not closed). */
function exLooking_(c, sid) { try { var v = JSON.parse(CacheService.getScriptCache().get(exLookKey_(c)) || 'null'); return !!(v && v.sid === sid && Date.now() - v.at < 1800e3); } catch (e) { return false; } }
/** The report's "looked at 2 examples": the rows of one practice set / practice with teacher / own practice of a day. */
function examplesSeen_(c, o) {
  try { return dataFilter_(TAB.EXAMPLES_LOG, function (r) {
    if (normCode_(r.student_code) !== c) return false;
    if (o.pset) return clean_(r.scope) === 'ps:' + o.pset;
    if (o.session) return clean_(r.session_id) === o.session;
    return !clean_(r.session_id) && !/^(ps:|hw:)/.test(clean_(r.scope)) && fmtDate_(new Date(toMs_(r.at)), 'yyyy-MM-dd') === o.day;
  }).length; } catch (e) { return 0; }   // (no Examples_Log tab yet: none)
}
