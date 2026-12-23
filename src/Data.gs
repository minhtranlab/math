/**
 * MSB — THE data layer (spec §4, BRAIN §5 "one data-layer module"). Every Sheet read and write in the app goes through
 * the data*_ functions below; nothing else calls SpreadsheetApp (tests/structure_test.js checks it). Tab names live only
 * in TAB. To move to another store later (e.g. Supabase), only this file changes.
 * Rules (SAT lessons): columns by header name, never position; new columns only appended at the END; read a row right
 * before writing it; one row = one record, no formulas / merged cells in data tabs.
 * Speed (copied from SAT Math Lib #42): a tab is read at most once per call (memo) and read-only calls take a snapshot
 * from CacheService (version token per tab; any write through this file or a hand edit (onEdit) makes a new token;
 * ?flush=1 drops all). #42: write calls read the snapshots too; #257 snapGuard_ checks their row numbers against the Sheet once per tab.
 */

var TAB = {
  README: 'README', DICTIONARY: 'Dictionary', SETTINGS: 'Settings',
  STUDENTS: 'Students', CLASSES: 'Classes',
  SKILLS: 'Skills', PATHS: 'Paths',
  QUESTIONS: 'Questions', BATCHES: 'Batches', ITEM_OVERRIDES: 'Item_Overrides', TIME_NORMS: 'Time_Norms',
  ATTEMPTS: 'Attempts', TRIES: 'Tries', HINTS: 'Hints', REVIEW: 'Review', SKILL_STATUS: 'Skill_Status', LEVEL_OVERRIDES: 'Level_Overrides',
  TEACHER_SESSIONS: 'Teacher_Sessions',
  ASSIGNMENTS: 'Assignments', SETS: 'Sets', RESPONSES: 'Responses', ASKS: 'Asks',
  PRACTICE_SETS: 'Practice_Sets', EXAMPLES_LOG: 'Examples_Log',
  GOALS: 'Goals', GOAL_PERIODS: 'Goal_Periods',   // #219b Daily goal
  PERF_LOG: 'Perf_Log'   // #239 timing (no student data)
};

/* ---------------- spreadsheet ---------------- */
var _ss = null;
function ss_() {
  if (!_ss) {
    try { var a = SpreadsheetApp.getActiveSpreadsheet(); if (a && a.getId() === SHEET_ID) _ss = a; } catch (e) {}
    if (!_ss) _ss = SpreadsheetApp.openById(SHEET_ID); // web app context
  }
  return _ss;
}
/** #77: open the spreadsheet now (before a lock), so the first write under the lock does not pay for it. */
function dataOpen_() { ss_(); }
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Missing tab: ' + name);
  return sh;
}

/* ---------------- snapshots (SAT #42, prefix msb) ---------------- */
var _tables = {}, _readMode = 'fresh', TAB_CACHE_SEC = 21600,   // #51: 6 h (was 15 min) — every snapshot is checked against its version token anyway
    TAB_CHUNK = 90000, EPOCH_KEY_ = 'msbv__epoch';
var _forceFresh = false;
var PRELOAD_TABS_ = [TAB.SETTINGS, TAB.STUDENTS, TAB.CLASSES, TAB.SKILLS, TAB.PATHS, TAB.QUESTIONS, TAB.BATCHES, TAB.ITEM_OVERRIDES,
                     TAB.TIME_NORMS, TAB.ATTEMPTS, TAB.TRIES, TAB.HINTS, TAB.REVIEW, TAB.SKILL_STATUS, TAB.LEVEL_OVERRIDES, TAB.TEACHER_SESSIONS,
                     TAB.ASSIGNMENTS, TAB.SETS, TAB.RESPONSES, TAB.ASKS, TAB.PRACTICE_SETS, TAB.GOALS, TAB.GOAL_PERIODS];
/** Tabs read from the versioned snapshot even in a write call (token checked; every app write + onEdit + ?flush bumps it).
 *  #35: + Students, Paths, Level_Overrides, Teacher_Sessions (small, changed only by the teacher / the app) — the big
 *  per-answer tabs (Attempts, Tries, …) are still read from the Sheet in write calls. */
var REF_TABS_ = [TAB.SETTINGS, TAB.SKILLS, TAB.QUESTIONS, TAB.BATCHES, TAB.ITEM_OVERRIDES, TAB.TIME_NORMS,
                 TAB.STUDENTS, TAB.PATHS, TAB.LEVEL_OVERRIDES, TAB.TEACHER_SESSIONS,
                 TAB.ATTEMPTS, TAB.TRIES, TAB.REVIEW, TAB.SKILL_STATUS,
                 TAB.PRACTICE_SETS, TAB.HINTS, TAB.ASKS, TAB.SETS, TAB.RESPONSES, TAB.ASSIGNMENTS, TAB.CLASSES, TAB.GOALS, TAB.GOAL_PERIODS];   // #51 speed: every tab the app writes itself · #42 speed round 2: the per-answer tabs too — the writer stores
                                                                            // its own (patched) copy as the new snapshot when it releases the lock
var _preRef = null;   // #35: the REF snapshots' tokens + first chunks in ONE cache round trip per call
var _pre = null;
/** Read-only call: use snapshots (no Sheet open). */
function cachedReads_() { if (_forceFresh) return; if (_readMode === 'cached' && _pre) return; _readMode = 'cached'; preloadTabs_(); }   // #215 once per call
/** Teacher "Refresh" and the update: always read the Sheet itself. */
function freshReads_() { _readMode = 'fresh'; _tables = {}; _pre = null; _preRef = null; }
function preloadTabs_() {
  _pre = null;
  try { var keys = [EPOCH_KEY_]; PRELOAD_TABS_.forEach(function (n) { keys.push(tabVerKey_(n), tabHeadKey_(n)); }); _pre = CacheService.getScriptCache().getAll(keys) || {}; } catch (e) { _pre = null; }
}
/** #215 speed: the WHOLE answer of a heavy read-only call (student page, Students cards, Practice with teacher, Assignments,
 *  Asked, Home, My skills …), cached for RESULT_TTL_ seconds under a key made of the call + its arguments + EVERY tab's
 *  version token + the cache epoch + the app version. Any write through the data layer, a hand edit (onEdit), ?flush=1 or a
 *  deploy makes a new key, so a cached answer is never older than the data it was made from (only its clock words — "Last
 *  active", "Updated 21:05" — can be up to RESULT_TTL_ old). Only in a cached read (a teacher Refresh always computes). */
var RESULT_TTL_ = 900;
function resultKey_(name, args) {
  if (_readMode !== 'cached' || !_pre || _forceFresh || _inLock || Object.keys(_dirtyTabs || {}).length) return null;   // never inside / after a write
  var ep = _pre[EPOCH_KEY_]; if (!ep) return null;
  var parts = [APP_VERSION, name, JSON.stringify(args || [])], miss = {};
  PRELOAD_TABS_.forEach(function (n) { if (!_pre[tabVerKey_(n)]) miss[tabVerKey_(n)] = newToken_(); });   // a tab nobody read for 6 h has no token yet: give it one (its old snapshot, if any, is then read again)
  if (Object.keys(miss).length) { CacheService.getScriptCache().putAll(miss, 21600); Object.keys(miss).forEach(function (k) { _pre[k] = miss[k]; }); }
  for (var i = 0; i < PRELOAD_TABS_.length; i++) parts.push(_pre[tabVerKey_(PRELOAD_TABS_[i])]);
  parts.push(ep);
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, parts.join('|'), Utilities.Charset.UTF_8);
  return 'msbr_' + Utilities.base64EncodeWebSafe(d).replace(/=+$/, '');
}
var _rcHit = 0;
function resultCached_(name, args, fn) {
  var key = null; try { key = resultKey_(name, args); } catch (e) { key = null; }
  if (key) {
    try {
      var c = CacheService.getScriptCache(), n = Number(c.get(key + '_n'));
      if (n > 0) { var ks = []; for (var i = 0; i < n; i++) ks.push(key + '_' + i); var got = c.getAll(ks), parts = [];
        for (var j = 0; j < n && parts; j++) { if (got[ks[j]] == null) parts = null; else parts.push(got[ks[j]]); }
        if (parts) { var o = JSON.parse(parts.join('')); if (o && typeof o === 'object') { _rcHit++; o._rc = 1; return o; } } }
    } catch (e) {}
  }
  var out = fn();
  if (key && out && typeof out === 'object' && out.ok !== false) {
    try { var text = JSON.stringify(out), put = {}, k = 0;
      for (var p = 0; p < text.length; p += 45000) put[key + '_' + (k++)] = text.slice(p, p + 45000);   // 45 000 chars: < 100 KB even in UTF-8 (Vietnamese names, maths symbols)
      put[key + '_n'] = String(k);
      if (k <= 8) CacheService.getScriptCache().putAll(put, RESULT_TTL_);   // #220 ≤ 360 000 chars: big answers are not kept (they pushed the tab snapshots out of the cache)
    } catch (e) { console.warn('result cache put failed: ' + e); }
  }
  return out;
}
/** Simple trigger: a hand edit in the Sheet → that tab's snapshot is out of date. */
function onEdit(e) { try { tabChanged_(e.range.getSheet().getName()); } catch (x) {} }
function tabVerKey_(name) { return 'msbv_' + name; }
function tabHeadKey_(name) { return 'msbh_' + name; }
function tabChunkKey_(name, i) { return 'msbc_' + name + '_' + i; }   // #77: was msbt_<tab>_<version>_<i> (a new set of keys at every save)
function tabChanged_(name) {
  delete _tables[name]; _dirtyTabs[name] = 1;
  if (_inLock) return;                       // #77 speed: under the lock the release gives every written tab its new token (one putAll after the flush);
                                             // this call reads a written tab from the Sheet (readTable_), never from the old snapshot
  _pre = null; _preRef = null;
  try { CacheService.getScriptCache().put(tabVerKey_(name), newToken_(), 21600); } catch (e) {}   // onEdit / no lock: at once
}
/** #37 (Math App Engine lessons #18, from SML #117 b489d83): EVERY LockService lock goes through here. Release =
 *  SpreadsheetApp.flush() (the writes are in the Sheet) → new cache tokens for the tabs this call wrote (a reader that
 *  read the Sheet before the flush cannot keep a stale copy under the new token) → releaseLock. tryOnly: null if busy. */
var _dirtyTabs = {}, _inLock = false;
var _lockWait = 0;   // #239 ms this call waited for the script lock (Perf_Log)
var _relTok = {}, _heldMs = 0;   // #263 the tokens this call wrote at its last release · the ms this call held the lock (Perf_Log held_ms)
function scriptLock_(ms, tryOnly, keepSame) {
  var l = LockService.getScriptLock(), lw0 = Date.now();
  if (tryOnly) { if (!l.tryLock(ms)) return null; } else l.waitLock(ms);
  _lockWait += Date.now() - lw0;
  _inLock = true; var h0 = Date.now();
  // #221 what this call read BEFORE the lock may be older than a write that finished while it waited (the page's "open" call
  // waiting behind the save of the same student): the version tokens are fetched again and the per-answer tabs re-read.
  // #263 keepSame (the 2nd, short lock of a save): a tab this call itself wrote at its last release and nobody wrote since
  // (same version token) is still the Sheet → kept (no re-read). Any doubt → re-read as before.
  var keep = {};
  if (keepSame) try { var ks = Object.keys(_relTok); if (ks.length) { var got = CacheService.getScriptCache().getAll(ks.map(tabVerKey_)); ks.forEach(function (n) { if (got[tabVerKey_(n)] === _relTok[n] && _tables[n]) keep[n] = 1; }); } } catch (e) { keep = {}; }
  _pre = null; _preRef = null;
  Object.keys(_tables).forEach(function (n) { if (LOCK_KEEP_.indexOf(n) < 0 && !keep[n]) delete _tables[n]; }); _snapChecked = {};
  return { releaseLock: function () {
    var r0 = Date.now();
    withRetry_('flush', function () { SpreadsheetApp.flush(); }, true);
    var r1 = Date.now(), d = Object.keys(_dirtyTabs || {}); _dirtyTabs = {}; _inLock = false;
    if (d.length) try {
      var c = CacheService.getScriptCache(), put = {}, big = {}, ep = _epoch || c.get(EPOCH_KEY_);
      d.forEach(function (n) {
        var v = newToken_(); put[tabVerKey_(n)] = v; _relTok[n] = v;
        if (ep && _tables[n] && REF_TABS_.indexOf(n) >= 0) tabSnapPut_(n, _tables[n], v + '@' + ep, big);   // #42: after the flush, this call's copy IS the Sheet
      });
      if (_prof && _prof.rel) big.msb_prof_rel = JSON.stringify({ flush: r1 - r0, tabs: d.join(',') });   // #51 / #77 speed probe
      Object.keys(big).forEach(function (k) { put[k] = big[k]; });
      c.putAll(put, 21600);                    // #77: tokens + snapshots in ONE cache call (was one per tab + one per write)
    } catch (e) { _relTok = {}; try { var cc = CacheService.getScriptCache(), pt = {}; d.forEach(function (n) { pt[tabVerKey_(n)] = newToken_(); }); cc.putAll(pt, 21600); } catch (e2) {} }   // never keep an old token
    _heldMs += Date.now() - h0;
    l.releaseLock();
  } };
}
var LOCK_KEEP_ = [TAB.SETTINGS, TAB.SKILLS, TAB.QUESTIONS, TAB.BATCHES, TAB.ITEM_OVERRIDES, TAB.TIME_NORMS];   // reference tabs (no student writes them)
function flushTabCache_() {
  _tables = {}; _pre = null; _preRef = null;
  _epoch = newToken_(); try { CacheService.getScriptCache().put(EPOCH_KEY_, _epoch, 21600); } catch (e) {}
  return 'cache: flushed';
}
/** #51 speed probe: profMark_('label') → the ms since the last mark; profOut_() → {phases, rel_prev (the last lock release)}. */
var _prof = null;
function profStart_(rel) { _prof = { t: Date.now(), p: {}, rel: !!rel }; }
function profMark_(k) { if (!_prof) return; var n = Date.now(); _prof.p[k] = (_prof.p[k] || 0) + n - _prof.t; _prof.t = n; }
/** #77: sub-timers inside the phases (Sheet reads / writes / cache) — {n, ms} per label, added to profOut_ as o.sub. */
function profAdd_(k, ms) { if (!_prof) return; var s = _prof.s || (_prof.s = {}), x = s[k] || (s[k] = { n: 0, ms: 0 }); x.n++; x.ms += ms; }
function profOut_() { if (!_prof) return null; var o = _prof.p; if (_prof.s) o.sub = _prof.s; if (_prof.rel) { o.bytes = _snapBytes; o.rows = {}; Object.keys(_tables).forEach(function (n) { o.rows[n] = _tables[n].rows.length; }); } if (_prof.rel) try { o.rel_prev = JSON.parse(CacheService.getScriptCache().get('msb_prof_rel') || 'null'); } catch (e) {} return o; }
function newToken_() { return String(Date.now()) + Math.random().toString(36).slice(2, 6); }
var _epoch = null;
function tabToken_(name, got, c, make) {
  var v = got[tabVerKey_(name)], e = got[EPOCH_KEY_];
  if (e) _epoch = e;
  if (make && (!v || !e)) {
    var put = {}; if (!v) put[tabVerKey_(name)] = v = newToken_(); if (!e) put[EPOCH_KEY_] = e = newToken_();
    c.putAll(put, 21600);
  }
  return v && e ? v + '@' + e : null;
}
function tabFromCache_(name) {
  try {
    var c = CacheService.getScriptCache(), hk = tabHeadKey_(name);
    if (!_pre && !_preRef && REF_TABS_.indexOf(name) >= 0) {
      var ks = [EPOCH_KEY_]; REF_TABS_.forEach(function (n) { ks.push(tabVerKey_(n), tabHeadKey_(n)); }); _preRef = c.getAll(ks) || {};
    }
    var g = _pre && PRELOAD_TABS_.indexOf(name) >= 0 ? _pre : _preRef && REF_TABS_.indexOf(name) >= 0 ? _preRef : (c.getAll([tabVerKey_(name), hk, EPOCH_KEY_]) || {});
    var v = tabToken_(name, g, c, false), head = g[hk];
    if (!v || !head) return null;
    var nl = head.indexOf('\n'), meta = JSON.parse(head.slice(0, nl));
    if (meta.v !== v || !(meta.n >= 1)) return null;
    var parts = [head.slice(nl + 1)];
    if (meta.n > 1) {
      var keys = []; for (var i = 1; i < meta.n; i++) keys.push(tabChunkKey_(name, i));
      var got = c.getAll(keys) || {}, pre = v + '|';
      for (var j = 0; j < keys.length; j++) { var x = got[keys[j]]; if (!x || x.lastIndexOf(pre, 0) !== 0) return null; parts.push(x.slice(pre.length)); }   // each chunk carries its version
    }
    var js = parts.join(''); _snapBytes[name] = js.length;
    if (meta.z) js = Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(js), 'application/x-gzip')).getDataAsString('UTF-8');
    var o = JSON.parse(js, function (k, val) { return val && typeof val === 'object' && '$d' in val ? new Date(val.$d) : val; });
    if (meta.f !== 2) return tableObj_(name, o.headers, o.rows);                // a snapshot written before #220
    var hs = o.headers, rows = new Array(o.a.length);
    for (var i2 = 0; i2 < o.a.length; i2++) { var a = o.a[i2], r = { _row: a[0] }; for (var j = 0; j < hs.length; j++) if (hs[j] && a[j + 1] !== null) r[hs[j]] = a[j + 1]; rows[i2] = r; }
    return tableObj_(name, hs, rows);
  } catch (e) { return null; }
}
function tabToCache_(name, t, ver) {
  try { var put = {}; if (tabSnapPut_(name, t, ver, put)) CacheService.getScriptCache().putAll(put, TAB_CACHE_SEC); } catch (e) {}
}
/** #77: the snapshot's cache entries into `put` (no cache call) → true; false when there is no version or it is too big. */
function tabSnapPut_(name, t, ver, put) {
  try {
    var v = ver;
    if (!v) return false;
    // #220 rows as arrays in header order (no key names repeated per row), gzip + base64 when big: ~10× smaller, so the
    // lock release (every answer writes Attempts / Tries) puts a few keys instead of a dozen, and a read parses less.
    var hs = t.headers, rows = t.rows.map(function (r) { var a = [r._row]; for (var j = 0; j < hs.length; j++) { var x = hs[j] ? r[hs[j]] : ''; a.push(x === undefined ? null : Object.prototype.toString.call(x) === '[object Date]' ? { $d: x.getTime() } : x); } return a; });
    var s = JSON.stringify({ headers: hs, a: rows }), z = 0;
    if (s.length > 60000) { s = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(s, 'application/json')).getBytes()); z = 1; }
    var n = Math.ceil(s.length / TAB_CHUNK) || 1;
    _snapBytes[name] = s.length;
    if (n > 60) return false;
    for (var i = 1; i < n; i++) put[tabChunkKey_(name, i)] = v + '|' + s.slice(i * TAB_CHUNK, (i + 1) * TAB_CHUNK);   // #77: the same keys every time (overwritten, no 6 h of old copies filling the cache)
    put[tabHeadKey_(name)] = JSON.stringify({ v: v, n: n, f: 2, z: z }) + '\n' + s.slice(0, TAB_CHUNK);
    return true;
  } catch (e) { return false; }
}
var _snapBytes = {};   // #77 scale check: the size of each snapshot this call wrote (bytes of JSON; > 5.4 MB = no snapshot)
function tableObj_(name, headers, rows) {
  var idx = {}; headers.forEach(function (h, i) { if (h && !(h in idx)) idx[h] = i; });
  return { name: name, headers: headers, idx: idx, rows: rows };
}
function readTable_(name) {
  if (_tables[name]) return _tables[name];
  var t = null, ver = null;
  var q0 = Date.now();
  if (!_dirtyTabs[name] && (_readMode === 'cached' || (!_forceFresh && REF_TABS_.indexOf(name) >= 0))) {   // #77: a tab this call wrote → the Sheet
    t = tabFromCache_(name);
    if (t) { t._snap = true; profAdd_('rd_cache ' + name, Date.now() - q0); return (_tables[name] = t); }
  }
  try { var c = CacheService.getScriptCache(); ver = tabToken_(name, c.getAll([tabVerKey_(name), EPOCH_KEY_]) || {}, c, true); } catch (e) {}
  var q1 = Date.now(); t = readTableSheet_(name); var q2 = Date.now(); profAdd_('rd_sheet ' + name, q2 - q1);
  tabToCache_(name, t, ver); profAdd_('cache_put ' + name, Date.now() - q2);
  return (_tables[name] = t);
}
function readTableSheet_(name) {
  var sh = sheet_(name);
  var values = withRetry_('read ' + name, function () { return sh.getDataRange().getValues(); });                                   // #35: one call (was getLastRow + getLastColumn + getValues)
  if (!values.length || !values[0].length || (values.length === 1 && values[0].join('') === '')) return tableObj_(name, [], []);
  var headers = values[0].map(function (h) { return String(h).trim(); });
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r], empty = true;
    for (var c = 0; c < row.length; c++) { if (row[c] !== '' && row[c] !== null) { empty = false; break; } }
    if (empty) continue;
    var o = { _row: r + 1 };
    headers.forEach(function (h, i) { if (h) o[h] = row[i]; });
    rows.push(o);
  }
  return tableObj_(name, headers, rows);
}
var _heads = {};                                                               // header row per tab, once per call (#8 speed)
function headers_(name) {
  if (_heads[name]) return _heads[name];
  if (_tables[name] && _tables[name].headers.length) return (_heads[name] = _tables[name].headers.map(function (h) { return String(h).trim(); }));   // #51 speed: from this call's copy
  var sh = sheet_(name), lastCol = sh.getLastColumn();
  if (lastCol < 1) return [];
  return (_heads[name] = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); }));
}
/** #77: Google's own hiccups ("reading from storage (DEADLINE_EXCEEDED)", "Service error", timeouts) — retried with back-off
 *  (0.4 s, 1.2 s, 2.5 s) inside the call; only safe, repeatable steps go through here (the same cells, the same read). quiet:
 *  log and go on (the flush: Apps Script writes the rest at the end of the call anyway). */
var TRANSIENT_RE_ = /DEADLINE_EXCEEDED|storage|Service error|Service Spreadsheets|timed out|server error|try again|Internal error|Too many simultaneous|Rate Limit|unavailable/i;
function transient_(e) { return TRANSIENT_RE_.test(String(e && e.message || e)); }
var RETRY_WAIT_ = [400, 1200, 2500];
function withRetry_(label, fn, quiet) {
  for (var k = 0; ; k++) {
    try { return fn(); }
    catch (e) {
      if (k >= RETRY_WAIT_.length || !transient_(e)) { if (quiet) { console.error(label + ' failed: ' + e); return null; } throw e; }
      console.warn('RETRY ' + label + ' (' + (k + 1) + '): ' + e); profAdd_('retry ' + label, RETRY_WAIT_[k]); Utilities.sleep(RETRY_WAIT_[k]);
    }
  }
}
var _grid = {};                                                                // grid size per sheet, once per call (#8 speed)
function ensureGrid_(sh, lastRowNeeded, lastColNeeded) {
  var k = sh.getName(), g = _grid[k] || (_grid[k] = { r: sh.getMaxRows(), c: 0 });
  if (lastRowNeeded > g.r) { sh.insertRowsAfter(g.r, lastRowNeeded - g.r + 500); g.r = lastRowNeeded + 500; }
  if (lastColNeeded) { if (!g.c) g.c = sh.getMaxColumns(); if (lastColNeeded > g.c) { sh.insertColumnsAfter(g.c, lastColNeeded - g.c); g.c = lastColNeeded; } }
}
function rowsFor_(headers, objs) {
  return objs.map(function (o) { return headers.map(function (h) { return (h in o && o[h] !== undefined && o[h] !== null) ? o[h] : ''; }); });
}
/** A value read back from the Sheet, written again as the same text ("3/4" must not become a date, "=…" never a formula). */
function keepCell_(v) {
  if (typeof v !== 'string' || v === '') return v;
  return (/^[=+\-@]/.test(v) || /^-?\d+([.\/]\d+)?$/.test(v) || /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(v) || /^\d{4}-\d{2}-\d{2}/.test(v)) ? "'" + v : v;
}
function checkTab_(name) {
  for (var k in TAB) if (TAB[k] === name) return name;
  throw new Error('Unknown tab: ' + name + ' (use TAB.*)');
}

/* ================= public API of the data layer (everything else uses only these) ================= */

/** All non-empty rows of a tab: [{_row, <header>: value, …}]. */
function dataRows_(tab) { return readTable_(checkTab_(tab)).rows; }
/** #220 the rows straight from the Sheet (no cache, no snapshot written): the question index build. */
function dataRowsSheet_(tab) { return readTableSheet_(checkTab_(tab)).rows; }
/** Headers + rows. */
function dataTable_(tab) { var t = readTable_(checkTab_(tab)); return { headers: t.headers, rows: t.rows }; }
/** First row where pred(row) is true, or null. */
function dataFind_(tab, pred) { var r = dataRows_(tab); for (var i = 0; i < r.length; i++) if (pred(r[i])) return r[i]; return null; }
/** Rows where pred(row) is true. */
function dataFilter_(tab, pred) { return dataRows_(tab).filter(pred); }

/** Append objects as rows (keys mapped to headers by name; unknown keys ignored). */
var _noWrite = false;   // #263 a pick prepared OUTSIDE the lock must never write: a write there throws and the locked path runs instead
function dataAppend_(tab, objs) {
  if (_noWrite) throw new Error('NOWRITE ' + tab);
  checkTab_(tab);
  if (!objs || !objs.length) return;
  var w0 = Date.now(); try { return dataAppendW_(tab, objs); } finally { profAdd_('w_append ' + tab, Date.now() - w0); }
}
function dataAppendW_(tab, objs) {
  var sh = sheet_(tab), headers = headers_(tab), data = rowsFor_(headers, objs);
  snapGuard_(tab, sh, 0);                                                       // #257 a hand-deleted row: the next free row is read again
  var mt = _tables[tab];
  var start = (mt && mt.headers.length ? mt.rows.reduce(function (m, r) { return Math.max(m, r._row || 0); }, 1) : sh.getLastRow()) + 1;   // #51 speed: the call's own copy knows the last row
  try {
    withRetry_('append ' + tab, function () {                                  // #77: a Google storage hiccup → the same rows again (same place)
      try { if (_grid[sh.getName()]) ensureGrid_(sh, start + data.length - 1, headers.length); sh.getRange(start, 1, data.length, headers.length).setValues(data); }
      catch (e1) { if (transient_(e1)) throw e1; ensureGrid_(sh, start + data.length - 1, headers.length); sh.getRange(start, 1, data.length, headers.length).setValues(data); }   // #51: grid size only when needed
    });
    var memo = _tables[tab];
    tabChanged_(tab);
    if (memo) { data.forEach(function (row, i) { var o = { _row: start + i }; headers.forEach(function (h, j) { if (h && !(h in o)) o[h] = memoCell_(row[j]); }); memo.rows.push(o); }); _tables[tab] = memo; }   // #35: no re-read in this call
  } catch (e) { console.error('WRITE FAILED dataAppend_(' + tab + ', ' + data.length + ' rows at row ' + start + '): ' + e); throw e; }
}
/** #257 (#253 review 4) a write under the lock uses row numbers from a cached snapshot: if rows were deleted / inserted by hand
 *  (no onEdit for that), the numbers are off and the write would land in another student's row. Once per tab per call, the
 *  Sheet's last row is compared with the snapshot's; on a mismatch the tab is read again from the Sheet and the row to update
 *  is found again by its content. Returns the row number to use (rowNum unchanged when all is well). */
var _snapChecked = {};
function snapGuard_(tab, sh, rowNum) {
  var t = _tables[tab]; if (!t || !t._snap || _snapChecked[tab]) return rowNum;
  _snapChecked[tab] = 1;
  var max = t.rows.reduce(function (m, r) { return Math.max(m, r._row || 0); }, 1), last = withRetry_('lastRow ' + tab, function () { return sh.getLastRow(); });
  if (last === max) return rowNum;
  console.warn('snapshot rows of ' + tab + ' are off (snapshot ' + max + ', Sheet ' + last + '): read again');
  var fresh = readTableSheet_(tab);
  var val = function (v) { return Object.prototype.toString.call(v) === '[object Date]' ? v.getTime() : String(v === undefined || v === null ? '' : v); };
  var keyOf = function (r) { return t.headers.map(function (h) { return h ? val(r[h]) : ''; }).join('\u0001'); };
  var byKey = {}; fresh.rows.forEach(function (r) { var k = keyOf(r); byKey[k] = byKey.hasOwnProperty(k) ? 0 : r._row; });   // 0 = two rows alike: never guessed
  var mp = {}; t.rows.forEach(function (r) { var n = byKey[keyOf(r)]; if (n) mp[r._row] = n; });
  t.rows.forEach(function (r) { r._row = mp[r._row] || -1; });                // #263 the rows this call already holds follow the Sheet too (a later write of the same call lands right; -1 = not found → refused)
  _tables[tab] = fresh; _dirtyTabs[tab] = 1;
  if (!rowNum) return rowNum;
  if (!mp[rowNum]) throw new Error('SESSION: The data sheet changed while saving. Press the button again.');
  return mp[rowNum];
}
/** Update named fields of one row (1-based Sheet row). #37 (lessons #18): writes ONLY the named cells (contiguous runs),
 *  never the whole row — a stale copy of the other cells can never be written back. Call it under scriptLock_. */
function dataUpdate_(tab, rowNum, fields) {
  if (_noWrite) throw new Error('NOWRITE ' + tab);
  var w0 = Date.now(); try { return dataUpdateW_(tab, rowNum, fields); } finally { profAdd_('w_update ' + tab, Date.now() - w0); }
}
function dataUpdateW_(tab, rowNum, fields) {
  checkTab_(tab);
  var sh = sheet_(tab), headers = headers_(tab), cols = [];
  headers.forEach(function (h, i) { if (h && headers.indexOf(h) === i && h in fields && fields[h] !== undefined) cols.push(i); });
  if (!cols.length) return;
  rowNum = snapGuard_(tab, sh, rowNum);                                         // #257
  if (!(rowNum >= 2)) throw new Error('SESSION: The data sheet changed while saving. Press the button again.');   // #263 a row the hand edit took away
  var runs = [], cur = null;
  cols.forEach(function (i) { var v = fields[headers[i]] === null ? '' : fields[headers[i]];
    if (cur && i === cur.at + cur.vals.length) cur.vals.push(v); else runs.push(cur = { at: i, vals: [v] }); });
  try {
    withRetry_('update ' + tab, function () { runs.forEach(function (r) { sh.getRange(rowNum, r.at + 1, 1, r.vals.length).setValues([r.vals]); }); });
    var memo = _tables[tab], mr = memo ? memo.rows.filter(function (x) { return x._row === rowNum; })[0] : null;
    tabChanged_(tab);
    if (mr) { cols.forEach(function (i) { mr[headers[i]] = memoCell_(fields[headers[i]] === null ? '' : fields[headers[i]]); }); _tables[tab] = memo; }   // #35: the call's copy stays right → no re-read
  }
  catch (e) { console.error('WRITE FAILED dataUpdate_(' + tab + ', row ' + rowNum + '): ' + e); throw e; }
}
/** #35: a value as a later read would see it ("'3/4" → "3/4"). Dates stay text ("yyyy-MM-dd HH:mm:ss"; toMs_ reads both). */
function memoCell_(v) { return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v; }
/** Rewrite a script-built tab: keep rows where keep(row), then add newObjs (Test Zone safe order). */
function dataRewrite_(tab, keep, newObjs) {
  checkTab_(tab);
  var t = readTableSheet_(tab), headers = t.headers, sh = sheet_(tab);
  var kept = t.rows.filter(keep).map(function (o) { return headers.map(function (h) { return keepCell_(h in o ? o[h] : ''); }); });
  var all = kept.concat(rowsFor_(headers, newObjs)), oldLast = sh.getLastRow();
  if (all.length) { ensureGrid_(sh, 1 + all.length, headers.length); sh.getRange(2, 1, all.length, headers.length).setValues(all); }
  var newLast = 1 + all.length;
  if (oldLast > newLast) sh.getRange(newLast + 1, 1, oldLast - newLast, headers.length).clearContent();
  tabChanged_(tab);
}

/* ---------------- structure (used by Setup.gs / SheetText.gs only) ---------------- */
function dataHasTab_(tab) { return !!ss_().getSheetByName(tab); }
/** Create a tab if missing; append missing header columns at the END. Returns {made, added}. */
function dataEnsureTab_(tab, cols) {
  checkTab_(tab);
  var ss = ss_(), made = false;
  var s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Trang tính1');
  if (tab === TAB.README && s1 && !ss.getSheetByName(TAB.README) && s1.getLastRow() === 0) { s1.setName(TAB.README); made = true; }
  var sh = ss.getSheetByName(tab);
  if (!sh) { sh = ss.insertSheet(tab); made = true; }
  if (!cols) return { made: made, added: 0 };
  var have = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
  var miss = cols.filter(function (h) { return have.indexOf(h) < 0; });
  if (miss.length) {
    ensureGrid_(sh, 2, have.length + miss.length);
    sh.getRange(1, have.length + 1, 1, miss.length).setValues([miss]).setFontWeight('bold'); delete _heads[tab];
    try { sh.setFrozenRows(1); } catch (e) {}
    tabChanged_(tab);
  }
  return { made: made, added: miss.length };
}
/** Tabs the app no longer uses (26/11 Class mode): renamed to _old_<name> and hidden — never deleted, rows kept (#13). */
var RETIRED_TABS_ = ['Class_Sessions', 'Class_Queue', 'Class_Events'];
function dataRetireOldTabs_() {
  var ss = ss_(), done = [];
  RETIRED_TABS_.forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (!sh || ss.getSheetByName('_old_' + n)) return;
    sh.setName('_old_' + n); try { sh.hideSheet(); } catch (e) {}
    done.push(n);
  });
  return done;
}
function dataHeaders_(tab) { checkTab_(tab); return headers_(tab); }
/** Write a text tab (README): column A lines, first line bold. */
function dataWriteText_(tab, lines) {
  checkTab_(tab);
  var sh = sheet_(tab), old = sh.getLastRow();
  ensureGrid_(sh, lines.length + 1, 1);
  if (old) sh.getRange(1, 1, old, 1).clearContent();
  sh.getRange(1, 1, lines.length, 1).setValues(lines.map(function (l) { return [l]; }));
  sh.getRange(1, 1).setFontWeight('bold');
  tabChanged_(tab);
}

/**
 * MSB — speed checks (#35 / #42, from SML's Perf.gs idea). Teacher only, READ ONLY (never writes the Sheet).
 * perfReads(code): ms of each building block of a student call on the live data, so speed work aims at the real cost.
 */
function perfReads(code, student) {
  requireTeacher_(code);
  var out = [], t = function (label, fn) { var a = Date.now(), r = fn(); out.push([label, Date.now() - a, r]); return r; };
  var c = normCode_(student || '');
  t('ping (nothing)', function () { return ''; });
  t('Attempts: full read (Sheet)', function () { _tables = {}; return readTableSheet_(TAB.ATTEMPTS).rows.length + ' rows'; });
  t('Attempts: again getDataRange', function () { return sheet_(TAB.ATTEMPTS).getDataRange().getValues().length + ' rows'; });
  t('Attempts: getRange(lastRow,lastCol)', function () { var sh = sheet_(TAB.ATTEMPTS); return sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues().length + ' rows'; });
  t('Attempts: per column (slowest 3)', function () { var sh = sheet_(TAB.ATTEMPTS), n = sh.getLastColumn(), lr = sh.getLastRow(), h = headers_(TAB.ATTEMPTS), ms = [];
    for (var i = 1; i <= n; i++) { var a = Date.now(); sh.getRange(1, i, lr, 1).getValues(); ms.push([Date.now() - a, h[i - 1]]); }
    ms.sort(function (x, y) { return y[0] - x[0]; }); return JSON.stringify(ms.slice(0, 3)) + ' sum ' + ms.reduce(function (s, x) { return s + x[0]; }, 0); });
  t('Attempts: getDisplayValues', function () { return sheet_(TAB.ATTEMPTS).getDataRange().getDisplayValues().length + ' rows'; });
  t('Tries: full read (Sheet)', function () { return readTableSheet_(TAB.TRIES).rows.length + ' rows'; });
  t('Attempts: 1 column (student_code)', function () { var sh = sheet_(TAB.ATTEMPTS), h = headers_(TAB.ATTEMPTS), i = h.indexOf('student_code'); return sh.getRange(1, i + 1, sh.getLastRow(), 1).getValues().length + ' cells'; });
  t('REF snapshot (Students, Settings, Questions …)', function () { _tables = {}; _preRef = null; _readMode = 'fresh'; return readTable_(TAB.QUESTIONS).rows.length + readTable_(TAB.STUDENTS).rows.length + ' rows'; });
  t('libQuestion_ (one question)', function () { var r = livePool_()[0]; return r ? (libQuestion_(clean_(r.qid)) ? 'ok' : 'none') : 'no pool'; });
  t('progressOf_ (one sub-skill)', function () { var r = livePool_()[0]; return c && r ? progressOf_(c, clean_(r.subskill)).level : ''; });
  t('CacheService get (1 key)', function () { return String(!!CacheService.getScriptCache().get('msb_epoch')); });
  t('LockService lock + release', function () { var l = LockService.getScriptLock(); l.waitLock(5000); l.releaseLock(); return ''; });
  t('SpreadsheetApp.flush()', function () { SpreadsheetApp.flush(); return ''; });
  return { ok: true, at: fmtDate_(new Date(), 'HH:mm:ss'), steps: out };
}

/** #45: rename a student code everywhere (call under scriptLock_): every tab with a student_code column (only that
 *  column is written, one call per tab), Assignments.target_id of a student assignment, Classes.student_codes lists.
 *  Returns {tab: n cells changed}. */
function dataRenameStudentCode_(oldC, newC) {
  var ss = ss_(), out = {};
  ss.getSheets().forEach(function (sh) {
    var name = sh.getName(); if (name.charAt(0) === '_' || sh.getLastRow() < 2) return;
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }), n = sh.getLastRow() - 1, k = 0;
    var fix = function (col, f) {
      var i = h.indexOf(col); if (i < 0) return;
      var r = sh.getRange(2, i + 1, n, 1), v = r.getValues(), ch = false;
      v.forEach(function (row, j) { var x = f(row[0], j); if (x !== null) { v[j][0] = x; ch = true; k++; } });
      if (ch) r.setValues(v);
    };
    fix('student_code', function (x) { return normCode_(x) === oldC ? newC : null; });
    if (name === TAB.ASSIGNMENTS) { var tt = h.indexOf('target_type'), tv = tt >= 0 ? sh.getRange(2, tt + 1, n, 1).getValues() : [];
      fix('target_id', function (x, j) { return tv[j] && clean_(tv[j][0]) === 'student' && normCode_(x) === oldC ? newC : null; }); }
    if (name === TAB.CLASSES) fix('student_codes', function (x) { var m = String(x || '').split(/[,;\s]+/).filter(String), hit = false;
      m = m.map(function (y) { if (normCode_(y) === oldC) { hit = true; return newC; } return y; }); return hit ? "'" + m.join(', ') : null; });
    if (k) { out[name] = k; tabChanged_(name); }
  });
  return out;
}


/* ---------------- #239 Perf_Log: light timing, no student data (date, role, fn, ms, lock_ms, path, session) ---------------- */
var PERF_BUF_KEY_ = 'msb_perf_buf', PERF_FLUSH_N_ = 25, PERF_KEEP_ = 5000;
/** One timing row → a small buffer in the script cache; written to Perf_Log (25 rows at a time) by a call that already holds
 *  the lock. Best effort: a row may be lost when two calls write the buffer at once (it is only timing). */
function perfLog_(row) {
  try {
    var c = CacheService.getScriptCache(), b = []; try { b = JSON.parse(c.get(PERF_BUF_KEY_) || '[]'); } catch (e) { b = []; }
    b.push({ date: nowIso_(), role: String(row.role || ''), fn: String(row.fn || '').slice(0, 30), ms: Math.round(Number(row.ms) || 0),
             lock_ms: Math.round(Number(row.lock_ms) || 0), path: String(row.path || '').slice(0, 30), session: String(row.session || '').slice(0, 40), held_ms: row.held_ms === undefined ? '' : Math.round(Number(row.held_ms) || 0) });   // #263 held_ms: how long the call held the lock
    if (b.length > 200) b = b.slice(-200);
    if (b.length >= PERF_FLUSH_N_ && _inLock) { c.remove(PERF_BUF_KEY_); perfWrite_(b); } else c.put(PERF_BUF_KEY_, JSON.stringify(b), 21600);
  } catch (e) { console.warn('perf log: ' + e); }
}
function perfWrite_(rows) {
  try {
    dataAppend_(TAB.PERF_LOG, rows);
    var sh = sheet_(TAB.PERF_LOG), n = sh.getLastRow() - 1;
    if (n > PERF_KEEP_ + 500) { sh.deleteRows(2, n - PERF_KEEP_); delete _tables[TAB.PERF_LOG]; tabChanged_(TAB.PERF_LOG); }   // keep the last 5 000 rows
  } catch (e) { console.warn('perf write: ' + e); }
}
