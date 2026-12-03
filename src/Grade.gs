/**
 * MSB — grading. ONE source for server and browser: the functions in GRADE_SHARED_ are sent to the page as text
 * (gradeClientJs_, written into Index.html), so the instant ✓/✗ in the browser uses exactly the server's rules. The server
 * still re-grades every try (Practice.gs submitTry) and only that is stored.
 *
 * Answer spec of one question (server only, except encoded for the ONE open question):
 *   { t: 'mcq' | 'num', k: [keys], r: rounding rule, u: unit }
 *   mcq: k = ['B'] (letter). num: k = ['7.88', …] (accepted values), r = '3sf' | '2sf' | '1dp' | '2dp' | 'int' | 'exact'.
 * Numeric rule (BRAIN §5 Questions): the question always states the rounding; an answer is right when, rounded the way the
 * question asks, it equals the key, and it is at least that precise ("more precise answers are accepted": 7.884 for 3 s.f.
 * key 7.88 ✓; 7.9 ✗). A unit or "x =" typed around the number is ignored ("7.88 cm", "35°", "x = 4").
 */

function msbParseNum_(s) {
  var t = String(s === undefined || s === null ? '' : s).trim().toLowerCase().replace(/−/g, '-').replace(/\s+/g, ' ');
  t = t.replace(/^[a-zθ]{1,6}\s*=\s*/, '');                                   // "x = 4", "angle = 35"
  t = t.replace(/^([+-]?)\s*[£$€]\s*/, '$1');                                     // #68 (STAT1 money): "£12.50" = 12.50
  if (/^-?\d+,\d+$/.test(t.split(' ')[0])) t = t.replace(',', '.');          // 7,88 → 7.88 (one comma, no dot)
  t = t.replace(/^([+-]?\d+)\s*\/\s*(\d+)/, '$1/$2');                          // "3 / 4" = "3/4" (a fraction is graded by VALUE: 0.75 ✓)
  var m = /^([+-]?)(\d+)\/(\d+)(.*)$/.exec(t);
  var rest, v, dec, sf;
  if (m) {
    if (Number(m[3]) === 0) return null;
    v = (m[1] === '-' ? -1 : 1) * Number(m[2]) / Number(m[3]); dec = 99; sf = 99; rest = m[4];
  } else {
    m = /^([+-]?)(\d*)(?:\.(\d*))?(.*)$/.exec(t);
    if (!m || !(m[2] + (m[3] || '')).length) return null;
    var ip = m[2] || '', fp = m[3] || '';
    v = (m[1] === '-' ? -1 : 1) * Number((ip || '0') + '.' + (fp || '0'));
    dec = fp.length;
    var digits = (ip + fp).replace(/^0+/, '');
    sf = digits.length || 1;
    rest = m[4];
  }
  rest = String(rest || '').trim();
  // #28 (Minh 30/11, BRAIN §5 #52): ONE trailing unit word is ignored for every item — cm, m, km, mm, miles, mi, ft, m², cm², °,
  // degrees (+ the forms kept from before: º, deg, km², mm², cm^2 / cm2 …, units, square units), with or without a space, any
  // case ("65 miles" = "65", "65Miles" = "65"); #68 statistics units kg g °C km/h mph m/s and money (£ $ € in front or behind). Nothing else is stripped: "65 apples" or "65 x" is not a number.
  if (rest && !/^(%|°|º|deg|degrees?|cm|mm|m|km|miles|mi|ft|cm²|m²|km²|mm²|cm\^2|m\^2|km\^2|mm\^2|cm2|m2|cm³|m³|mm³|cm\^3|m\^3|mm\^3|cm3|m3|mm3|hours?|hrs?|h|minutes?|mins?|seconds?|secs?|s|units?|square units|kg|g|grams?|kilograms?|°c|°f|ºc|c|km\/h|kmh|kph|mph|m\/s|£|\$|€|pounds?|dollars?)\.?$/.test(rest)) return null;   // #36: + cm³ m³ mm³, hours h, minutes min, seconds s; #63: a trailing % ("40%" = 40)
  return { v: v, dec: dec, sf: sf };
}

function msbRoundSf_(x, n) {
  if (x === 0) return 0;
  var p = n - 1 - Math.floor(Math.log(Math.abs(x)) / Math.LN10);
  var f = Math.pow(10, p);
  return Math.round(x * f + (x > 0 ? 1e-9 : -1e-9)) / f;
}
function msbRoundDp_(x, n) { var f = Math.pow(10, n); return Math.round(x * f + (x > 0 ? 1e-9 : -1e-9)) / f; }

function msbNumMatch_(answer, key, rule) {
  var a = msbParseNum_(answer), k = msbParseNum_(key);
  if (!a || !k) return false;
  var tiny = Math.abs(a.v - k.v) <= 1e-9 * Math.max(1, Math.abs(k.v));
  if (tiny) return true;
  var r = String(rule || 'exact').toLowerCase(), m = /^(\d)(sf|dp)$/.exec(r);
  if (r === 'int') m = ['0dp', '0', 'dp'];
  if (!m) return false;                                                       // 'exact' and not equal
  var n = Number(m[1]);
  if (m[2] === 'sf') return a.sf >= n && msbRoundSf_(a.v, n) === msbRoundSf_(k.v, n);
  return a.dec >= n && msbRoundDp_(a.v, n) === msbRoundDp_(k.v, n);
}

/** #36 (BRAIN §5 #62, #67) "pi_expr": the value of an expression with π as a SYMBOL → a polynomial in π {power: coef},
 *  or null. Accepts 4π/3, (4/3)π, 4/3π (= (4/3)π, left to right), 4pi/3, 2 π, 2*π, 2·π, -π/2, π, 10π + 24, 24 + 10π, and the
 *  text the π answer box sends from MathQuill ((4)/(3)π). One trailing unit word is ignored (cm, cm², …). No π → {0: c}. */
function msbPiVal_(s) {
  var t = String(s === undefined || s === null ? '' : s).toLowerCase().replace(/−/g, '-').replace(/pi/g, 'π').replace(/[×·*]/g, '*').replace(/\s+/g, '');
  t = t.replace(/^[a-zθ]{1,6}=/, '').replace(/(cm|mm|km|m)(²|³|\^2|\^3|2|3)?$|(units?|radians?|rad)$/, '');
  if (!t || !/^[0-9.π()*\/+-]+$/.test(t)) return null;
  var i = 0;
  function P(c, p) { var o = {}; if (c !== 0) o[p] = c; return o; }
  function add(a, b, sg) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = (o[k] || 0) + sg * b[k]; if (Math.abs(o[k]) < 1e-12) delete o[k]; }); return o; }
  function mul(a, b) { var o = {}; Object.keys(a).forEach(function (x) { Object.keys(b).forEach(function (y) { var k = Number(x) + Number(y); o[k] = (o[k] || 0) + a[x] * b[y]; }); }); return o; }
  function div(a, b) { var k = Object.keys(b); if (k.length !== 1) return null; var o = {}; Object.keys(a).forEach(function (x) { o[Number(x) - Number(k[0])] = a[x] / b[k[0]]; }); return o; }
  function num() { var m = /^\d*\.?\d+/.exec(t.slice(i)); if (!m) return null; i += m[0].length; return P(Number(m[0]), 0); }
  function factor() {
    var ch = t.charAt(i);
    if (ch === '-') { i++; var f = factor(); return f ? mul(f, P(-1, 0)) : null; }
    if (ch === '+') { i++; return factor(); }
    if (ch === 'π') { i++; return P(1, 1); }
    if (ch === '(') { i++; var e = expr(); if (!e || t.charAt(i) !== ')') return null; i++; return e; }
    return num();
  }
  function term() {
    var a = factor(); if (!a) return null;
    for (;;) {
      var ch = t.charAt(i);
      if (ch === '*' || ch === '/') { i++; var b = factor(); if (!b) return null; a = ch === '*' ? mul(a, b) : div(a, b); if (!a) return null; }
      else if (ch === 'π' || ch === '(' || /\d|\./.test(ch)) { var d = factor(); if (!d) return null; a = mul(a, d); }   // 2π, (4/3)π
      else return a;
    }
  }
  function expr() {
    var a = term(); if (!a) return null;
    while (t.charAt(i) === '+' || t.charAt(i) === '-') { var sg = t.charAt(i) === '-' ? -1 : 1; i++; var b = term(); if (!b) return null; a = add(a, b, sg); }
    return a;
  }
  var v = expr();
  if (!v || i !== t.length) return null;
  for (var k in v) if (!isFinite(v[k])) return null;
  return v;
}
function msbPiMatch_(answer, key) {
  var a = msbPiVal_(answer), k = msbPiVal_(key); if (!a || !k) return false;
  var ks = Object.keys(a).concat(Object.keys(k));
  return ks.every(function (p) { var x = a[p] || 0, y = k[p] || 0; return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)); });
}
/** #36 a comma list ("list" / "pi_list"): split at commas outside brackets; empty parts are kept (so "30,,150" is wrong). */
function msbSplit_(s) {
  var out = [], cur = '', d = 0, t = String(s === undefined || s === null ? '' : s);
  for (var i = 0; i < t.length; i++) { var c = t.charAt(i); if (c === '(') d++; if (c === ')') d--; if (c === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += c; }
  out.push(cur.trim());
  return out;
}
/** every key value matched by exactly one answer value (any order); missing or extra = wrong. */
function msbListMatch_(answer, key, one, ordered) {
  var a = msbSplit_(answer), k = msbSplit_(key), used = [];
  if (a.length !== k.length || a.some(function (x) { return !x; })) return false;
  if (ordered) return k.every(function (kk, i) { return one(a[i], kk); });   // #63 answer.ordered = true: same order as the key
  return k.every(function (kk) { for (var j = 0; j < a.length; j++) if (!used[j] && one(a[j], kk)) { used[j] = true; return true; } return false; });
}

/** #57 proof_fill: one true / false per blank ("id|id|id" in blank order, an empty blank = ''). */
function msbProofMarks_(answer, key) {
  var a = String(answer === undefined || answer === null ? '' : answer).split('|'), k = String(key || '').split('|');
  return k.map(function (x, i) { return !!x && String(a[i] || '').trim() === String(x).trim(); });
}
/** true / false for one answer against an answer spec {t, k, r}. */
/** #61 "range" (BRAIN §5 #86, graph readings): right when the number is from low to high, both included (units ignored as usual). */
function msbRangeMatch_(answer, g) {
  var a = msbParseNum_(answer);
  if (!a || !g || g.length !== 2 || !isFinite(Number(g[0])) || !isFinite(Number(g[1]))) return false;
  var lo = Math.min(Number(g[0]), Number(g[1])), hi = Math.max(Number(g[0]), Number(g[1])), e = 1e-9 * Math.max(1, Math.abs(lo), Math.abs(hi));
  return a.v >= lo - e && a.v <= hi + e;
}
function msbGrade_(spec, answer) {
  if (!spec || answer === undefined || answer === null || String(answer).trim() === '') return false;
  var keys = Array.isArray(spec.k) ? spec.k : [spec.k];
  if (spec.t === 'mcq') return keys.some(function (k) { return String(k).trim().toUpperCase() === String(answer).trim().toUpperCase(); });
  if (spec.t === 'proof') return keys.some(function (k) { var m = msbProofMarks_(answer, k); return m.length > 0 && m.every(Boolean) && String(answer).split('|').length === m.length; });   // #57 every blank right
  if (spec.y === 'range') return msbRangeMatch_(answer, spec.g);   // #61
  if (spec.y === 'list') return keys.some(function (k) { return msbListMatch_(answer, k, function (x, y) { return msbNumMatch_(x, y, spec.r); }, !!spec.o); });   // #36
  if (spec.y === 'pi_expr') return keys.some(function (k) { return msbPiMatch_(answer, k); });
  if (spec.y === 'pi_list') return keys.some(function (k) { return msbListMatch_(answer, k, msbPiMatch_, !!spec.o); });
  return keys.some(function (k) { return msbNumMatch_(answer, k, spec.r); });
}

var GRADE_SHARED_ = [msbParseNum_, msbRoundSf_, msbRoundDp_, msbNumMatch_, msbPiVal_, msbPiMatch_, msbSplit_, msbListMatch_, msbProofMarks_, msbRangeMatch_, msbGrade_];
/** Source text of the shared grading functions, for the page (Index.html). */
function gradeClientJs_() { return GRADE_SHARED_.map(function (f) { return f.toString(); }).join('\n'); }

/** Answer spec of a library question (Sheet key wins over the file, see Library.gs libQuestions_). */
function answerSpec_(q) {
  if (q.type === 'proof_fill') return { t: 'proof', k: [String(q.key || (q.proof && q.proof.blanks || []).map(function (b) { return b.key; }).join('|'))], r: '', u: '' };   // #57
  var t = (q.type || 'mcq') === 'mcq' ? 'mcq' : 'num';
  var k = Array.isArray(q.key) ? q.key.slice() : (q.key === undefined || q.key === null || q.key === '' ? [] : [q.key]);
  (q.accepted || []).forEach(function (a) { if (k.indexOf(a) < 0) k.push(a); });
  var a = q.answer || {};
  var o = { t: t, k: k.map(String), r: a.round || (t === 'num' ? 'exact' : ''), u: a.unit || '' };
  if (t === 'num' && /^(list|pi_expr|pi_list)$/.test(a.type || '')) o.y = a.type;   // #36 answer types
  if (o.y && /list$/.test(o.y) && a.ordered === true) o.o = 1;              // #63: lists are unordered unless answer.ordered = true
  if (t === 'num' && a.type === 'range') {                                    // #61: [low, high] inclusive; key = the reading shown (optional)
    var g = rangeOf_(q);
    if (g) { o.y = 'range'; o.g = g; if (!o.k.length || (Array.isArray(q.key) && q.key.length === 2 && !a.range && !a.value)) o.k = [g[0] + ' to ' + g[1]]; }
  }
  return o;
}
/** #61 The interval of a "range" item: answer.range, answer.value or answer.low / high, else a key [low, high]. null = none. */
function rangeOf_(q) {
  var a = q.answer || {}, c = [a.range, a.value, a.low !== undefined ? [a.low, a.high] : null, Array.isArray(q.key) ? q.key : null];
  for (var i = 0; i < c.length; i++) {
    var x = c[i];
    if (Array.isArray(x) && x.length === 2 && x.every(function (v) { return v !== '' && v !== null && isFinite(Number(v)); })) {
      var lo = Math.min(Number(x[0]), Number(x[1])), hi = Math.max(Number(x[0]), Number(x[1])); return [lo, hi];
    }
  }
  return null;
}
/** What the student sees after the 2nd wrong try: the correct answer (no solution). */
function answerText_(q) {
  var s = answerSpec_(q);
  if (s.t === 'proof') return { label: '', html: proofKeyHtml_(q) };              // #57 the missing cells, in order
  if (s.t === 'mcq') {
    var ch = (q.choices || []).filter(function (c) { return String(c.label).toUpperCase() === String(s.k[0]).toUpperCase(); })[0];
    return { label: s.k[0], html: ch ? ch.html : '' };
  }
  var unit = s.u ? (s.u === '°' || s.u === '%' ? s.u : ' ' + s.u) : '';
  if (s.y === 'range') {                                                       // #61 "24 (any answer from 23 to 25)"
    var span = s.g[0] + unit + ' to ' + s.g[1] + unit;
    return { label: '', html: s.k[0] === s.g[0] + ' to ' + s.g[1] ? 'any answer from ' + span : s.k[0] + unit + ' (any answer from ' + span + ')' };
  }
  return { label: '', html: s.k[0] + unit };
}

/** SAT Math Lib #43: a key for the browser, never plain: JSON → UTF-8 → XOR with the salt (attempt|qid) + position → hex.
 *  Only ever for the ONE question the student has open. Obfuscation only — the server re-grades everything that counts. */
function encKey_(obj, salt) {
  var t = unescape(encodeURIComponent(JSON.stringify(obj))), out = '';
  salt = String(salt || 'msb');
  for (var i = 0; i < t.length; i++) { var c = (t.charCodeAt(i) ^ salt.charCodeAt(i % salt.length) ^ (37 + i * 11) % 251) & 255; out += (c < 16 ? '0' : '') + c.toString(16); }
  return out;
}
