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

/** #257 ¼ ½ ¾ ⅓ … → " 1/4" (a list "¼, ½" and a mixed number "3¼" = "3 1/4"). */
function msbVulgar_(t) {
  var V = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅐': '1/7', '⅑': '1/9', '⅒': '1/10' };
  return String(t).replace(/[¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒]/g, function (c) { return ' ' + V[c]; }).replace(/^\s+/, '').replace(/([-−+(,])\s+(?=\d+\/)/g, '$1');
}
/** #257 (§5 #257, Minh 22/12) a decimal COMMA in a single number ("1,5", "7,88", "12,5000"): not read — the page says "Use a point
 *  for decimals" and the try is not used. A thousands comma (every comma followed by exactly 3 digits: "1,500", "12,500,000") is fine. */
function msbDecComma_(s) {
  var t = String(s === undefined || s === null ? '' : s).trim().toLowerCase().replace(/−/g, '-').replace(/^[a-zθ]{1,6}\s*=\s*/, '').replace(/^([+-]?)\s*[£$€]\s*/, '$1');
  var m = /^[+-]?\s*(\d+(?:,\d+)+)(?:\.\d+)?(?![\d,])/.exec(t); if (!m) return false;
  return !/^\d{1,3}(,\d{3})+$/.test(m[1]);
}
/** #298 a fraction of two plain numbers written another way → the typed form: \frac{11}{2}, (11)/(2), 11÷2 → 11/2 · 5\frac{1}{2} → 5 1/2. */
function msbFracTxt_(s) {
  var t = String(s === undefined || s === null ? '' : s); if (!/frac|÷|\)\s*\/|\/\s*\(/.test(t)) return t;
  return t.replace(/\\left|\\right/g, '').replace(/(\d)\s*\\[dt]?frac\s*\{\s*(\d+)\s*\}\s*\{\s*(\d+)\s*\}/g, '$1 $2/$3').replace(/\\[dt]?frac\s*\{\s*(-?\d+)\s*\}\s*\{\s*(\d+)\s*\}/g, '$1/$2')
    .replace(/^(\s*-?\s*)\(\s*(\d+)\s*\)\s*\/\s*\(\s*(\d+)\s*\)/, '$1$2/$3').replace(/^(\s*-?\s*\d+)\s*÷\s*(\d+)/, '$1/$2');
}
function msbParseNum_(s) {
  var t = msbVulgar_(msbFracTxt_(s).trim()).toLowerCase().replace(/−/g, '-').replace(/\s+/g, ' ');
  t = t.replace(/^[a-zθ]{1,6}\s*=\s*/, '');                                   // "x = 4", "angle = 35"
  t = t.replace(/^([+-]?)\s*[£$€]\s*/, '$1');                                     // #68 (STAT1 money): "£12.50" = 12.50
  t = t.replace(/^([+-])\s+(?=[\d.])/, '$1');                                  // #257 (#253-14) "- 3" = -3
  var th = /^([+-]?\d{1,3})((?:,\d{3})+|(?: \d{3})+)(?![\d\/,])/.exec(t);     // #257 (§5 #257) "1,500" / "1 500" = 1500 (exactly 3 digits after each comma / space)
  if (th) t = th[1] + th[2].replace(/[, ]/g, '') + t.slice(th[0].length);
  else if (/^-?\d+,\d+/.test(t)) return null;                                  // #257 a decimal comma ("1,5") is not read (msbDecComma_: "Use a point for decimals")
  t = t.replace(/^([+-]?\d+)\s*\/\s*(\d+)/, '$1/$2');                          // "3 / 4" = "3/4" (a fraction is graded by VALUE: 0.75 ✓)
  var mx = /^([+-]?)(\d+) (\d+)\/(\d+)(.*)$/.exec(t);                           // #257 a mixed number "3 1/4" = 3.25
  if (mx) { if (Number(mx[4]) === 0) return null; t = mx[1] + String(Number(mx[2]) * Number(mx[4]) + Number(mx[3])) + '/' + mx[4] + mx[5]; }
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
  var SUPN = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };   // #136b 7.78×10⁶ = 7780000
  var sci = /^(?:×|x|\*|·|\\times|\\cdot)\s*10\s*(?:\^\s*\{?\s*([+-]?\d+)\s*\}?|([⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))(.*)$/.exec(rest) || /^e([+-]?\d+)(.*)$/.exec(rest);
  if (sci) {
    var ex = sci.length === 4 ? (sci[1] !== undefined ? sci[1] : sci[2].split('').map(function (c) { return SUPN[c]; }).join('')) : sci[1];
    ex = Number(ex); if (!isFinite(ex) || Math.abs(ex) > 300) return null;
    v = Number((v * Math.pow(10, ex)).toPrecision(15)); dec = Math.max(0, dec - ex); rest = String(sci[sci.length - 1] || '').trim();
  }
  // #28 (Minh 30/11, BRAIN §5 #52): ONE trailing unit word is ignored for every item — cm, m, km, mm, miles, mi, ft, m², cm², °,
  // degrees (+ the forms kept from before: º, deg, km², mm², cm^2 / cm2 …, units, square units), with or without a space, any
  // case ("65 miles" = "65", "65Miles" = "65"); #68 statistics units kg g °C km/h mph m/s and money (£ $ € in front or behind). Nothing else is stripped: "65 apples" or "65 x" is not a number.
  if (rest && !/^(%|°|º|deg|degrees?|cm|mm|m|km|miles|mi|ft|cm²|m²|km²|mm²|cm\^2|m\^2|km\^2|mm\^2|cm2|m2|cm³|m³|mm³|cm\^3|m\^3|mm\^3|cm3|m3|mm3|hours?|hrs?|h|minutes?|mins?|seconds?|secs?|s|units?|square units|kg|g|grams?|kilograms?|°c|°f|ºc|c|km\/h|kmh|kph|mph|m\/s|£|\$|€|pounds?|dollars?|years?|yrs?|months?|weeks?|days?|ml|l|litres?|liters?|g\/cm³|g\/cm\^3|g\/cm3|kg\/m³|kg\/m\^3|kg\/m3|m\/s²|m\/s\^2|km²\/h)\.?$/.test(rest)) return null;   // #36: + cm³ m³ mm³, hours h, minutes min, seconds s; #63: a trailing % ("40%" = 40)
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

/** #277 (#273 note) the answer is one of the item's ACCEPTED alternatives (spec.k after the key), typed as listed (spaces and
 *  case ignored): "3/2" accepted for the key 1.5 of a "give your answer as a decimal" item is right, not a form retry. */
function msbAccTyped_(spec, answer) {
  var ks = Array.isArray(spec && spec.k) ? spec.k : [], n = function (v) { return msbFracTxt_(v).replace(/\s+/g, '').replace(/−/g, '-').toLowerCase(); };
  var a = n(answer); if (!a) return false;
  for (var i = 1; i < ks.length; i++) if (n(ks[i]) === a) return true;
  return false;
}
/** #275 (APP_PENDING 44, 45) an exact decimal key with more than 3 s.f. (0580 items: "exact, or correct to 3 s.f."; a long
 *  calculated key such as 0.968503): the key correctly rounded to the student's own precision, at least 3 s.f., is right
 *  (51.84 → 51.8 ✓, 51.84 ✓; 52 ✗, 51.80 ✗, 51.9 ✗). */
function msbC3_(answer, key) {
  var a = msbParseNum_(answer), k = msbParseNum_(key);
  if (!a || !k || a.dec === 99 || k.dec === 99 || a.sf < 3 || a.sf >= k.sf) return false;
  return Math.abs(msbRoundSf_(k.v, a.sf) - a.v) <= 1e-9 * Math.max(1, Math.abs(k.v));
}
/** #275 (APP_PENDING 51) "Give your answer to 1 d.p." / to the nearest whole number: the right value NOT yet rounded (200.5 for
 *  "round 200.5", 3.4567 for 3.5) is "right value — now round it" (the try is not used); 3.50 / 200.0 are already rounded.
 *  An answer equal to a key or an accepted answer stays right. '' = fine. */
function msbUnrounded_(spec, answer) {
  var r = String(spec && spec.r || '').toLowerCase(), m = r === 'int' ? ['', '0'] : /^(\d)dp$/.exec(r);
  if (!m) return '';
  var a = msbParseNum_(answer); if (!a) return '';
  var n = Number(m[1]), ks = Array.isArray(spec.k) ? spec.k : [spec.k];
  if (ks.some(function (k) { var kv = msbParseNum_(k); return kv && Math.abs(kv.v - a.v) <= 1e-9 * Math.max(1, Math.abs(kv.v)); })) return '';
  if (a.dec !== 99 && a.dec <= n) return '';
  if (Math.abs(msbRoundDp_(a.v, n) - a.v) <= 1e-9 * Math.max(1, Math.abs(a.v))) return '';
  return n ? 'round_' + n + 'dp' : 'round_int';
}
/** #257 (§5 #258, Minh 22/12) the key 8.00 (3 s.f.) and the student typed "8": right, with the note "3 s.f. = 8.00" ('' = no note). */
function msbSfNote_(spec, answer) {
  if (!spec || spec.t !== 'num' || spec.y) return '';
  var r = String(spec.r || '').toLowerCase(), m = /^(\d)(sf|dp)$/.exec(r); if (!m) return '';
  var a = msbParseNum_(answer), ks = Array.isArray(spec.k) ? spec.k : [spec.k], n = Number(m[1]);
  if (!a) return '';
  for (var i = 0; i < ks.length; i++) {
    var k = msbParseNum_(ks[i]); if (!k || Math.abs(a.v - k.v) > 1e-9 * Math.max(1, Math.abs(k.v))) continue;
    if (m[2] === 'sf' ? a.sf >= n : a.dec >= n) return '';
    var w = m[2] === 'sf' ? Number(k.v).toPrecision(n) : Number(k.v).toFixed(n);
    if (/e/.test(w)) return '';
    return n + (m[2] === 'sf' ? ' s.f.' : ' d.p.') + ' = ' + w;
  }
  return '';
}
/** #257 a plain number: digits, one point, a sign, thousands commas / spaces, a unit or "x =" around — no ×10ⁿ, power, fraction,
 *  root or brackets left ("Write as an ordinary number", "Evaluate"). integer: no decimal point either. */
function msbPlainOk_(answer, integer, dec) {
  var t = msbVulgar_(String(answer === undefined || answer === null ? '' : answer)).trim().toLowerCase().replace(/−/g, '-').replace(/\\[,; !]|\\ /g, ' ').replace(/\s+/g, ' ');
  t = t.replace(/^[a-zθ]{1,6}\s*=\s*/, '').replace(/^([+-]?)\s*[£$€]\s*/, '$1').replace(/^([+-])\s+/, '$1');
  var m = /^[+-]?(\d{1,3}(?:[, ]\d{3})+|\d+)(\.\d+)?(.*)$/.exec(t) || /^[+-]?()(\.\d+)(.*)$/.exec(t);
  if (!m || (integer && m[2])) return false;
  var rest = m[3].trim();
  if (rest && /^\d/.test(rest)) return false;                                // #271 "70 8/10", "1 3/16": a mixed number is not an ordinary number / a decimal
  if (dec && rest && !/^[a-zA-Z%°£$€²³ ]+$/.test(rest)) return false;        // #271 decimal: only a unit word may follow
  return !rest || (!/^[×x*·^\/√(e⁰¹²³⁴⁵⁶⁷⁸⁹⁻\\]/.test(rest) && msbParseNum_('1 ' + rest) !== null);   // only a unit may follow
}
/** #36 (BRAIN §5 #62, #67) "pi_expr": the value of an expression with π as a SYMBOL → a polynomial in π {power: coef},
 *  or null. Accepts 4π/3, (4/3)π, 4/3π (= (4/3)π, left to right), 4pi/3, 2 π, 2*π, 2·π, -π/2, π, 10π + 24, 24 + 10π, and the
 *  text the π answer box sends from MathQuill ((4)/(3)π). One trailing unit word is ignored (cm, cm², …). No π → {0: c}. */
function msbPiVal_(s) {
  var t = String(s === undefined || s === null ? '' : s).replace(/\\left|\\right|\\[,;! ]/g, '').replace(/\\(d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($2)/($3)').replace(/\\pi/g, 'π').replace(/\\cdot|\\times/g, '*').replace(/[{}]/g, '').toLowerCase().replace(/−/g, '-').replace(/pi/g, 'π').replace(/[×·*]/g, '*').replace(/\s+/g, '');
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

/** #299 4(a) an ordered list typed as the textbook writes it, "(5, 1)": one pair of brackets around the WHOLE answer (with a comma
 *  inside) is dropped — unless the key itself is written in brackets. Anything else is returned as it is. */
function msbOuterPar_(s, key) {
  var t = String(s === undefined || s === null ? '' : s).replace(/\\left|\\right/g, '').trim();
  if (/^\s*\(/.test(String(key || '').replace(/\\left|\\right/g, ''))) return s;
  if (t.charAt(0) !== '(' || t.charAt(t.length - 1) !== ')') return s;
  for (var i = 0, d = 0; i < t.length; i++) { var c = t.charAt(i); if (c === '(') d++; else if (c === ')') { d--; if (d === 0 && i < t.length - 1) return s; } }
  var inner = t.slice(1, -1); return msbSplit_(inner).length > 1 ? inner : s;
}
/** #299 4(g) a ratio asked, the key stored as a list ("1, 2"): "1:2" (or 1 : 2 : 3) is read as that list, in that order. null = not a ratio. */
function msbRatioList_(answer) {
  var t = String(answer === undefined || answer === null ? '' : answer).replace(/\\colon|\\mathbin\{:\}|∶/g, ':');
  if (!/:/.test(t) || /,/.test(t)) return null;
  var p = t.split(':').map(function (x) { return x.trim(); });
  return p.length >= 2 && p.every(function (x) { return /^\d+(\.\d+)?$/.test(x); }) ? p.join(', ') : null;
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
/** #239 add-on: an item that declares its unit (params.unit → spec.pu, e.g. "dB") accepts the answer with that unit after it —
 *  any case, with or without a space (also MathQuill's "\\ " / "\\text{dB}"). Only that unit; nothing else is stripped. */
function msbUnitStrip_(spec, answer) {
  if (typeof answer === 'string' && /\\[%$]/.test(answer)) answer = answer.replace(/\\%/g, '%').replace(/\\\$/g, '$');   // #299 4(h) the MathQuill keyboard sends "50\%" / "\$12": read like "50%" / "$12"
  var pp = spec && spec.pp ? String(spec.pp).trim() : '';
  if (pp && answer !== undefined && answer !== null) {                         // #257 (§5 #259) the label before the box typed again ("f(x) = 2x+1", "u_{n}=3n", "€ 26 000") → dropped
    var SB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ₙ': 'n', 'ₖ': 'k', 'ᵢ': 'i' };
    var cn = function (x) { return String(x).replace(/\\left|\\right|\\[,;!: ]|\\(text|mathrm|operatorname)/g, '').replace(/[ₙₖᵢ₀-₉]/g, function (c) { return SB[c]; }).replace(/[\s{}_]/g, '').replace(/−/g, '-').toLowerCase(); };
    var pc = cn(pp), sa = String(answer);
    if (pc) for (var i = 1; i <= Math.min(sa.length, 80); i++) { var c = cn(sa.slice(0, i)); if (c === pc) { answer = sa.slice(i).replace(/^(\s|\\[,;!: ])+/, ''); break; } if (c.length > pc.length + 12) break; }
  }
  var u = spec && spec.pu ? String(spec.pu).trim() : '';
  if (!u || answer === undefined || answer === null) return answer;
  var e = u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return String(answer).replace(new RegExp('(?:\\s|\\\\ |\\\\,|~)*(?:\\\\(?:text|mathrm)\\{\\s*)?' + e + '(?:\\s*\\})?\\s*$', 'i'), '');
}
/** #298 an expression in numbers (+ − × ÷ powers roots π) equal to the key; sin 30, log 8 … typed back is not an answer. */
function msbExprEq_(answer, key) { return !/sin|cos|tan|sec|csc|cot|log|ln|!|%/i.test(String(answer)) && msbValEq_(answer, key); }
/** #298 "find the ratio": the answer a : b (whole numbers or decimals) equal to the key a/b; 2:1 is not 1/2. */
function msbRatio_(answer, key) {
  var m = /^\s*(\d+(?:\.\d+)?)\s*(?::|∶)\s*(\d+(?:\.\d+)?)\s*$/.exec(String(answer === undefined || answer === null ? '' : answer).replace(/\\colon|\\mathbin\{:\}/g, ':')); if (!m || Number(m[2]) === 0) return false;
  return msbValEq_(m[1] + '/' + m[2], key);
}
/** #306 ONE GRADER: every place that grades (practice, Learn new, sets, placement, homework Submit, fix, page copies) calls
 *  msbGradeX_. msbGrade_ is kept only as a thin wrapper (= msbGradeX_(…).ok) for old callers; the value matcher below is
 *  msbGradeCore_, called by msbGradeX_ alone. */
function msbGrade_(spec, answer) { return msbGradeX_(spec, answer).ok; }
function msbGradeCore_(spec, answer) {                                         // the answer is already through msbUnitStrip_ (msbGradeX_)
  if (!spec || answer === undefined || answer === null || String(answer).trim() === '') return false;
  if (spec.y === 'exact' || spec.y === 'xlist' || spec.y === 'interval' || spec.y === 'equation' || spec.y === 'eqlist' || spec.y === 'coord') return msbGradeX_(spec, answer).ok;   // #111 eqlist · #73 ("simplest form" = not right yet) · #98
  var keys = Array.isArray(spec.k) ? spec.k : [spec.k];
  if (spec.t === 'mcq') return keys.some(function (k) { return String(k).trim().toUpperCase() === String(answer).trim().toUpperCase(); });
  if (spec.t === 'proof') return keys.some(function (k) { var m = msbProofMarks_(answer, k); return m.length > 0 && m.every(Boolean) && String(answer).split('|').length === m.length; });   // #57 every blank right
  if (spec.y === 'range') return msbRangeMatch_(answer, spec.g);   // #61
  if (spec.y === 'list' && keys.some(function (k) { return /[a-z]{2}/i.test(k) && msbTxtEq_(answer, k); })) return true;   // #271 the key with words typed as shown ("5 faces, 9 edges")
  var rl = spec.y === 'list' && spec.rl ? msbRatioList_(answer) : null;     // #299 4(g) "1:2" for a ratio kept as the list "1, 2" (order counts)
  if (rl) return keys.some(function (k) { return msbListMatch_(rl, k, function (x, y) { return msbNumMatch_(x, y, spec.r) || (!spec.r || spec.r === 'exact') && msbValEq_(x, y); }, true); });
  if (spec.y === 'list') return keys.some(function (k) { return msbListMatch_(spec.o ? msbOuterPar_(answer, k) : answer, k, function (x, y) { return msbNumMatch_(x, y, spec.r) || (!spec.r || spec.r === 'exact') && msbValEq_(x, y); }, !!spec.o); });   // #36 · #73 exact items (√, π, ×10ⁿ) by value · #299 4(a) "(5, 1)"
  if (spec.y === 'pi_expr') return keys.some(function (k) { return msbPiMatch_(answer, k); });
  if (spec.y === 'pi_list') return keys.some(function (k) { return msbListMatch_(spec.o ? msbOuterPar_(answer, k) : answer, k, msbPiMatch_, !!spec.o); });
  return keys.some(function (k) { return msbNumMatch_(answer, k, spec.r) || (spec.c3 && msbC3_(answer, k)) || ((msbParseNum_(k) === null || /frac/.test(k)) && msbValEq_(answer, k)) || (spec.ex === 1 && msbExprEq_(answer, k)) || (spec.rt && msbRatio_(answer, k)); });   // #298 ex: an expression equal to the key · rt: 1:2 for 1/2 · #275 c3 · #123 an accepted "\\sqrt{41}" / "\\frac{29}{12}" by value
}

/* ===== #306 one rule for typed units (2e, 2i), variable prefixes (2d) and plain numbers (2h) — page and server alike ===== */
/** #306 a typed unit word / sign → its family ('' = not a unit). Powers are ignored (cm² = cm³ = cm: the base unit decides). */
function msbUnitFam_(w) {
  var t = String(w || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/\.$/, '').replace(/(²|³|\^2|\^3|\^\{2\}|\^\{3\})/g, '').replace(/^(sq|square|cubic|cu)\.? /, '').trim();
  var F = { mm: 'mm', millimetre: 'mm', millimeter: 'mm', millimetres: 'mm', millimeters: 'mm', cm: 'cm', centimetre: 'cm', centimeter: 'cm', centimetres: 'cm', centimeters: 'cm',
    m: 'm', metre: 'm', meter: 'm', metres: 'm', meters: 'm', km: 'km', kilometre: 'km', kilometer: 'km', kilometres: 'km', kilometers: 'km', mi: 'mi', mile: 'mi', miles: 'mi',
    ft: 'ft', foot: 'ft', feet: 'ft', inch: 'in', inches: 'in', yd: 'yd', yard: 'yd', yards: 'yd', ml: 'ml', millilitre: 'ml', milliliter: 'ml', millilitres: 'ml', milliliters: 'ml',
    l: 'l', litre: 'l', liter: 'l', litres: 'l', liters: 'l', mg: 'mg', g: 'g', gram: 'g', grams: 'g', kg: 'kg', kilogram: 'kg', kilograms: 'kg', tonne: 't', tonnes: 't',
    s: 's', sec: 's', secs: 's', second: 's', seconds: 's', min: 'min', mins: 'min', minute: 'min', minutes: 'min', h: 'h', hr: 'h', hrs: 'h', hour: 'h', hours: 'h',
    day: 'day', days: 'day', week: 'week', weeks: 'week', month: 'month', months: 'month', year: 'year', years: 'year', yr: 'year', yrs: 'year',
    '°': 'deg', 'º': 'deg', deg: 'deg', degree: 'deg', degrees: 'deg', rad: 'rad', radian: 'rad', radians: 'rad', '°c': 'degC', 'ºc': 'degC', c: 'degC', '°f': 'degF', 'ºf': 'degF',
    '%': 'pct', percent: 'pct', '£': 'gbp', pound: 'gbp', pounds: 'gbp', '$': 'usd', dollar: 'usd', dollars: 'usd', '€': 'eur', euro: 'eur', euros: 'eur',
    'km/h': 'km/h', kmh: 'km/h', kph: 'km/h', mph: 'mph', 'm/s': 'm/s', 'g/cm': 'g/cm', 'kg/m': 'kg/m', 'km/h': 'km/h',
    unit: 'units', units: 'units', u: 'units' };
  return F[t] || '';
}
/** #306 an answer (one list element) → {u: the typed unit family ('' = none), b: the text without it}. Reads MathQuill too
 *  (\text{cm}, \ , ^{\circ}, \%, \$). A leading money sign counts as the unit. */
function msbUnitTok_(s) {
  var t = String(s === undefined || s === null ? '' : s).replace(/\\(?:text|mathrm|operatorname)\s*\{\s*([^{}]*?)\s*\}/g, ' $1').replace(/\^\s*\{?\s*\\circ\s*\}?|\\circ|\\degree/g, '°')
    .replace(/\\%/g, '%').replace(/\\\$/g, '$').replace(/\\[,;!: ]/g, ' ').replace(/\^\s*\{\s*([23])\s*\}/g, '^$1').replace(/\s+/g, ' ').trim();
  var u = '', m = /^([+-]?)\s*([£$€])\s*/.exec(t);
  if (m) { u = msbUnitFam_(m[2]); t = (m[1] + t.slice(m[0].length)).trim(); }
  var e = /(^|[\d.)}⦄π]|\s)\s*((?:sq\.?\s|square\s|cubic\s)?(?:[a-zA-Z]{1,12}(?:\/[a-zA-Z]{1,3})?|[°º]\s*[cCfF]?|%|£|\$|€)(?:²|³|\^[23])?)\s*\.?\s*$/.exec(t);
  var f = e ? msbUnitFam_(e[2]) : '';
  if (f && e.index + e[1].length > 0) { t = t.slice(0, e.index + e[1].length).trim(); u = u && u !== f ? u + '+' + f : f; }
  return { u: u, b: t };
}
/** #306 (2e, 2i) ONE unit rule: the item's own unit may be typed or left out (spec.uu = its families from the answer unit, the box
 *  label, the key, the stem and the figure text; "units" always fine); another unit is wrong. An item with no unit anywhere:
 *  a typed unit (0.026%, 20 kg) → 'nounit' = right number → "type the number only" (nudge), wrong number → wrong. A picture
 *  figure (spec.ui, labels unreadable) does not judge a length / area / volume / angle / mass / time unit. → true = fine. */
function msbUnitOk_(spec, el) {
  var u = msbUnitTok_(el).u; if (!u || u === 'units') return true;
  if (/\+/.test(u)) return false;                                               // £5 kg: two units
  var U = spec.uu || [];
  if (U.indexOf(u) >= 0) return true;
  if (u === 'deg' && (U.indexOf('degC') >= 0 || U.indexOf('degF') >= 0)) return true;
  if (/\//.test(u) && u.split('/').every(function (p) { return U.indexOf(p) >= 0 || U.indexOf(u) >= 0; })) return true;   // km/h when the stem says km and h
  if (spec.ui && !U.length && /^(mm|cm|m|km|mi|ft|in|yd|ml|l|mg|g|kg|t|s|min|h|deg)$/.test(u)) return true;
  return U.length ? false : 'nounit';
}
/** #306 (2d) the variable letter typed in front ("x = 4", "\theta=30", "x_{1} = 2") → that letter in lower case; '' when none
 *  (a word such as "angle =" is not judged). */
function msbPreLet_(el) {
  var t = String(el === undefined || el === null ? '' : el).replace(/\\left|\\right/g, '').replace(/\\(theta|alpha|beta|gamma|phi)\b\s*/g, function (m, w) { return { theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', phi: 'φ' }[w]; }).trim();
  var m = /^([a-zA-Zθαβγφ])\s*(?:_\s*\{?\s*\w+\s*\}?|[₀-₉]+)?\s*=(?!=)/.exec(t);
  return m ? m[1].toLowerCase() : '';
}
/** #306 the answer without a leading "x =" / money sign and a trailing unit: the value as written (for the plain-number check). */
function msbBare_(s) {
  var t = String(s === undefined || s === null ? '' : s).replace(/^\s*(?:[a-zA-Zθ]{1,6}|\\theta)\s*(?:_\s*\{?\s*\w+\s*\}?)?\s*=\s*/, '');
  return msbUnitTok_(t).b;
}
/** #306 an allowed unit taken off each element (a "x =" in front stays; % is left to the number rules). */
function msbUnitsOff_(spec, answer) {
  var off = function (el) {
    var m = /^\s*(?:[a-zA-Zθ]{1,6}|\\theta)\s*(?:_\s*\{?\s*\w+\s*\}?)?\s*=\s*/.exec(el), pre = m ? m[0] : '', r = el.slice(pre.length), t = msbUnitTok_(r);
    return t.u && t.u !== 'pct' && t.u !== 'units' && t.b ? pre + t.b : el;
  };
  return /list$/.test(spec.y || '') ? msbSplit_(String(answer)).map(off).join(', ') : off(String(answer));
}
/** #306 every element of the answer passes the unit (2e, 2i) and prefix (2d) rules of this item. Only for items whose spec carries
 *  them (answerSpec_ sets uu / vl); equations, intervals and points read letters their own way. */
function msbTypedOk_(spec, answer) {
  if (!spec || spec.t !== 'num' || /^(equation|eqlist|interval|coord)$/.test(spec.y || '')) return true;
  var els = /list$/.test(spec.y || '') ? msbSplit_(String(answer)) : [String(answer)], res = true;
  for (var i = 0; i < els.length; i++) {
    if (spec.vl !== undefined) { var L = msbPreLet_(els[i]); if (L && String(spec.vl).indexOf(L) < 0) return false; }
    var u = spec.uu === undefined ? true : msbUnitOk_(spec, els[i].replace(/^\s*(?:[a-zA-Zθ]{1,6}|\\theta)\s*(?:_\s*\{?\s*\w+\s*\}?)?\s*=\s*/, ''));
    if (u === false) return false; if (u === 'nounit') res = 'nounit';
  }
  return res;
}
/* ===== #73 (BRAIN §5 #95) answer types "exact" (surd / fraction / standard_form / expression + shapes) and "interval" ===== */
/** The text a student sends (MathQuill LaTeX or typed: 3√2, 5/7, 3×10⁵, x <= 2, (-inf, -2) U (3, inf)) → one plain form:
 *  √ ÷ × ≤ ≥ ∞ ∪ ± π; LaTeX groups \frac{a}{b} → ⦃a⦄/⦃b⦄, x^{2} → x^⦃2⦄, \sqrt{3} → √⦃3⦄ (⦃ ⦄ = a group the student did not
 *  type as brackets). nox: x is not a letter of this answer (then "3x10^5" = 3×10^5). */
function msbMathNorm_(s, nox) {
  var t = String(s === undefined || s === null ? '' : s);
  t = t.replace(/\\left|\\right|\\displaystyle|\\[,;:! ]|\\quad/g, ' ').replace(/\\(d|t)frac/g, '\\frac');
  t = t.replace(/\\text\s*\{\s*(or|and)\s*\}/g, ' $1 ').replace(/\\(text|mathrm|mathbf|operatorname)\s*\{([^{}]*)\}/g, '$2');
  t = t.replace(/\\mathbb\s*\{?\s*R\s*\}?/g, 'ℝ');
  var W = { cdot: '×', times: '×', div: '÷', pi: 'π', infty: '∞', infinity: '∞', cup: '∪', cap: '∩', leqslant: '≤', geqslant: '≥', leq: '≤', geq: '≥', le: '≤', ge: '≥', lt: '<', gt: '>', pm: '±', mp: '∓', in: '∈', mid: '|', neq: '≠', ne: '≠', lbrace: '{', rbrace: '}' };
  t = t.replace(/\\([a-zA-Z]+)/g, function (m, w) { return W[w] !== undefined ? ' ' + W[w] + ' ' : (w === 'frac' || w === 'sqrt' ? '\\' + w : /^(text|mathrm|mathbf|operatorname|mathit)$/.test(w) ? ' ' : ' ' + w + ' '); });
  t = t.replace(/\\\{|\\\}/g, ' ');
  function grp(x, i) {                                                          // {…} with nested braces, or one character
    while (x.charAt(i) === ' ') i++;
    if (x.charAt(i) !== '{') return { s: x.charAt(i), e: i + 1 };
    var d = 0, j = i; for (; j < x.length; j++) { if (x.charAt(j) === '{') d++; if (x.charAt(j) === '}') { d--; if (!d) break; } }
    return { s: x.slice(i + 1, j), e: j + 1 };
  }
  function conv(x) {
    var o = '', i = 0;
    while (i < x.length) {
      if (x.slice(i, i + 5) === '\\frac') { var A = grp(x, i + 5), B = grp(x, A.e); o += '⦃' + conv(A.s) + '⦄/⦃' + conv(B.s) + '⦄'; i = B.e; continue; }
      if (x.slice(i, i + 5) === '\\sqrt') { var j = i + 5, ix = ''; while (x.charAt(j) === ' ') j++; if (x.charAt(j) === '[') { var j2 = x.indexOf(']', j); ix = x.slice(j + 1, j2).replace(/\s+/g, ''); j = j2 + 1; } var C = grp(x, j); o += (ix && ix !== '2' ? '⁅' + ix + '⁆' : '') + '√⦃' + conv(C.s) + '⦄'; i = C.e; continue; }   // #136b ⁿ√ keeps its index
      if (x.charAt(i) === '{') { var D = grp(x, i); o += '⦃' + conv(D.s) + '⦄'; i = D.e; continue; }
      o += x.charAt(i); i++;
    }
    return o;
  }
  t = conv(t).replace(/\}/g, ' ').replace(/\\/g, ' ');
  t = t.replace(/[−–—]/g, '-').replace(/[·∙⋅]/g, '×').replace(/\*/g, '×').replace(/\s+/g, ' ');
  t = t.replace(/∛/g, '⁅3⁆√').replace(/∜/g, '⁅4⁆√').replace(/[∣｜]/g, '|');                     // #136b cube / fourth root signs
  var SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
  t = t.replace(/[₀-₉]+/g, function (m) { return '_⦃' + m.split('').map(function (c) { return SUB[c]; }).join('') + '⦄'; });   // #136b log₂x
  t = t.replace(/<=|=</g, '≤').replace(/>=|=>/g, '≥').replace(/\+-|\+\/-/g, '±').replace(/sqrt\s*/gi, '√').replace(/(^|[^a-zA-Z])pi(?![a-zA-Z])/gi, '$1π').replace(/\b(infinity|inf)\b/gi, '∞');   // #306 "2pi/3" (a number right before pi, typed when the maths box did not load) = 2π/3
  var SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, function (m) { return '^⦃' + m.split('').map(function (c) { return SUP[c]; }).join('') + '⦄'; });
  t = t.replace(/(\d) (?=\d{3}(?![\d\/.⦄]))/g, '$1');                         // 174 000 → 174000 (not "1 4/7")
  if (nox) t = t.replace(/([\d⦄)])\s*[xX]\s*(?=[\d(⦃])/g, '$1×');                // 3x10^5, 2 x 3² (no letter x in this answer)
  return t.trim();
}
/** Tokens of a normalised text: numbers (with their text), letters, symbols. null when an unknown character is left. */
function msbTok_(t) {
  var out = [], i = 0, m;
  while (i < t.length) {
    var c = t.charAt(i);
    if (c === ' ') { i++; continue; }
    if ((m = /^(\d+\.?\d*|\.\d+)/.exec(t.slice(i)))) { out.push({ k: 'n', v: Number(m[1]), s: m[1] }); i += m[1].length; continue; }
    if ((m = /^(ln|log|exp)/.exec(t.slice(i)))) { out.push({ k: 'fn', s: m[1] }); i += m[1].length; continue; }   // #136 ln x, log x, log_b x, exp
    if ((m = /^⁅\s*(\d+)\s*⁆/.exec(t.slice(i)))) { out.push({ k: 'rt', v: Number(m[1]), s: m[1] }); i += m[0].length; continue; }   // #136b ⁿ√
    if (c !== 'π' && /[a-zA-Zθα-ω]/.test(c)) { out.push({ k: 'x', s: c }); i++; continue; }
    if ('+-×÷/^()⦃⦄√π∞[],≤≥<>=∪∩±|ℝ∈_≠'.indexOf(c) >= 0) { out.push({ k: c, s: c }); i++; continue; }
    return null;
  }
  return out;
}
/** AST of a maths expression (no relations / commas). Nodes: n (number, s = as typed) · x (letter) · pi · inf ·
 *  + - * / ^ (a, b; * has imp = implicit) · neg · sqrt · par (brackets the student typed) · grp (a LaTeX group). null = not maths. */
function msbParse_(s, nox) {
  var tk = typeof s === 'string' ? msbTok_(msbMathNorm_(s, nox)) : s; if (!tk || !tk.length) return null;
  var i = 0, absD = 0;
  function pk() { return tk[i] ? tk[i].k : ''; }
  function startsAtom(k) { return k === 'n' || k === 'x' || k === 'π' || k === '∞' || k === '(' || k === '⦃' || k === '√' || k === 'fn' || k === 'rt' || (k === '|' && !absD); }
  function atom() {
    var t = tk[i]; if (!t) return null;
    if (t.k === 'fn') {                                                         // #136 ln x · log x (base 10) · log_b x · exp x: the argument binds like √
      i++; var base = null;
      if (t.s === 'log' && pk() === '_') { i++; base = atom(); if (!base) return null; }
      var arg = pow(); return arg ? { k: 'fn', f: t.s, a: arg, b: base } : null;
    }
    if (t.k === 'rt') { i++; if (pk() !== '√') return null; i++; var rr = pow(); return rr ? { k: 'root', n: t.v, a: rr } : null; }   // #136b ∛x, \sqrt[n]{x}
    if (t.k === '|' && !absD) { i++; absD++; var ab = expr(); absD--; if (!ab || pk() !== '|') return null; i++; return { k: 'abs', a: ab }; }   // #136 |x|
    if (t.k === 'n') { i++; return { k: 'n', v: t.v, s: t.s }; }
    if (t.k === 'x') { i++; return { k: 'x', n: t.s }; }
    if (t.k === 'π') { i++; return { k: 'pi' }; }
    if (t.k === '∞') { i++; return { k: 'inf' }; }
    if (t.k === '√') { i++; var r = pow(); return r ? { k: 'sqrt', a: r } : null; }
    if (t.k === '(' || t.k === '⦃') { var cl = t.k === '(' ? ')' : '⦄'; i++; var e = expr(); if (!e || pk() !== cl) return null; i++; return { k: cl === ')' ? 'par' : 'grp', a: e }; }
    return null;
  }
  function pow() {
    var b = atom(); if (!b) return null;
    if (pk() === '^') { i++; var neg = false; if (pk() === '-') { neg = true; i++; } var e = pk() === '√' ? atom() : pow(); if (!e) return null; return { k: '^', a: b, b: neg ? { k: 'neg', a: e } : e }; }
    return b;
  }
  function unary() {
    if (pk() === '-') { i++; var a = unary(); return a ? { k: 'neg', a: a } : null; }
    if (pk() === '+') { i++; return unary(); }
    return pow();
  }
  function term() {
    var a = unary(); if (!a) return null;
    for (;;) {
      var k = pk();
      if (k === '×' || k === '/' || k === '÷') { i++; var b = unary(); if (!b) return null; a = { k: k === '×' ? '*' : '/', a: a, b: b }; }
      else if (startsAtom(k)) { var c = pow(); if (!c) return null; a = { k: '*', a: a, b: c, imp: true }; }
      else return a;
    }
  }
  function expr() {
    var a = term(); if (!a) return null;
    while (pk() === '+' || pk() === '-') { var op = pk(); i++; var b = term(); if (!b) return null; a = { k: op, a: a, b: b }; }
    return a;
  }
  var r = expr();
  return r && i === tk.length ? r : null;
}
/** The value of an AST (letters from env; π; √ of a negative = NaN). */
function msbEv_(n, env) {
  if (!n) return NaN;
  switch (n.k) {
    case 'n': return n.v;
    case 'x': return env && env[n.n] !== undefined ? env[n.n] : n.n === 'e' ? Math.E : NaN;   // #136 e = Euler's number unless the item names e a variable
    case 'fn': var fv = msbEv_(n.a, env);
      if (n.f === 'exp') return Math.exp(fv);
      if (!(fv > 0)) return NaN;
      if (n.f === 'ln') return Math.log(fv);
      if (!n.b) return Math.log(fv) / Math.LN10;
      var bv = msbEv_(n.b, env); return bv > 0 && bv !== 1 ? Math.log(fv) / Math.log(bv) : NaN;
    case 'root': var rv = msbEv_(n.a, env), ri = n.n; if (!(ri >= 2)) return NaN;
      if (rv < 0) return ri % 2 ? -Math.pow(-rv, 1 / ri) : NaN; return Math.pow(rv, 1 / ri);
    case 'abs': return Math.abs(msbEv_(n.a, env));
    case 'pi': return Math.PI;
    case 'inf': return Infinity;
    case 'neg': return -msbEv_(n.a, env);
    case 'par': case 'grp': return msbEv_(n.a, env);
    case 'sqrt': var v = msbEv_(n.a, env); return v < 0 ? NaN : Math.sqrt(v);
    case '+': return msbEv_(n.a, env) + msbEv_(n.b, env);
    case '-': return msbEv_(n.a, env) - msbEv_(n.b, env);
    case '*': return msbEv_(n.a, env) * msbEv_(n.b, env);
    case '/': var d = msbEv_(n.b, env); return d === 0 ? NaN : msbEv_(n.a, env) / d;
    case '^': return Math.pow(msbEv_(n.a, env), msbEv_(n.b, env));
  }
  return NaN;
}
/** Letters used in an AST. */
function msbVars_(n, o) {
  o = o || {}; if (!n) return o;
  if (n.k === 'x' && n.n !== 'e') o[n.n] = 1;                                   // #136 e is Euler's number (an item can still list "e" in its vars)
  if (n.a) msbVars_(n.a, o); if (n.b) msbVars_(n.b, o);
  return o;
}
/** Same value (|diff| ≤ 1e-9 relative). */
function msbSame_(a, b) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)); }
/** Two expressions equal at 5 fixed points of their letters (the same points in the page and on the server). */
function msbEquiv_(a, b, vars, at) {
  var P = [1.37, -0.73, 2.19, 0.61, -1.83], Q = [0.83, 1.91, -1.27, 2.47, -0.59], R = [2.29, 0.47, -1.61, 1.13, 3.07];
  var vs = (vars || []).slice(), seen = {}; vs.forEach(function (v) { seen[v] = 1; });
  Object.keys(msbVars_(a)).concat(Object.keys(msbVars_(b))).forEach(function (v) { if (!seen[v]) { seen[v] = 1; vs.push(v); } });
  var good = 0, ext = [];
  if (at && typeof at === 'object' && vs.every(function (v) { return isFinite(Number(at[v])); }))   // #130 the item's own point ("value_at", e.g. I = 50, M = 2, c = 3) + two near it:
    [1, 1.07, 0.93].forEach(function (f, i) { var e = {}; vs.forEach(function (v, j) { e[v] = Number(at[v]) * (i ? Math.pow(f, 1 + j % 3) : 1); }); ext.push(e); });   // √(I/M − c²) is not real at the fixed points
  var POS = [[2.71, 3.43, 1.57], [1.29, 4.13, 2.37], [3.67, 1.73, 5.11], [5.21, 2.63, 3.83], [4.41, 6.07, 1.41], [7.13, 2.89, 4.67]];   // #136 more points with every letter > 1 (ln x, √(x−1), log(ab))
  for (var p = 0; p < 5 + ext.length + POS.length; p++) {
    if (p >= 5 + ext.length && good >= 3) break;
    var env = {}; if (p >= 5 + ext.length) { var row = POS[p - 5 - ext.length]; vs.forEach(function (v, j) { env[v] = row[j % 3] + Math.floor(j / 3) * 0.17; }); }
    else if (p >= 5) env = ext[p - 5]; else vs.forEach(function (v, j) { var L = j % 3 === 0 ? P : j % 3 === 1 ? Q : R; env[v] = L[(p + Math.floor(j / 3)) % 5] + Math.floor(j / 3) * 0.17; });
    var x = msbEv_(a, env), y = msbEv_(b, env);
    if (!isFinite(y) || !isFinite(x)) continue;                               // #136 a point outside either domain proves nothing (2 ln x vs ln x², log a + log b vs log ab)
    if (!msbSame_(x, y)) return false;
    good++;
  }
  if (good < (vs.length ? 2 : 1) && vs.length) {                             // #257 (−2)^(n−1), (−1)ⁿ: real only at whole numbers → whole-number points (a sequence's n)
    var INT = [[2, 3, 4], [3, 5, 2], [4, 2, 5], [5, 4, 3], [7, 6, 2], [6, 7, 3]];
    for (var q = 0; q < INT.length; q++) {
      var en = {}; vs.forEach(function (v, j) { en[v] = INT[q][j % 3] + Math.floor(j / 3); });
      var xi = msbEv_(a, en), yi = msbEv_(b, en);
      if (!isFinite(xi) || !isFinite(yi)) continue;
      if (!msbSame_(xi, yi)) return false;
      good++;
    }
  }
  return good >= (vs.length ? 2 : 1);
}
function msbGcd_(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { var t = a % b; a = b; b = t; } return a; }
function msbUnwrap_(n) { while (n && (n.k === 'par' || n.k === 'grp')) n = n.a; return n; }
function msbUngrp_(n) { while (n && n.k === 'grp') n = n.a; return n; }
/** The factors of a product (explicit or implicit ×), brackets the student typed stay as one factor; sign pulled out. */
function msbFactors_(n, out) {
  out = out || { sign: 1, f: [] }; n = msbUngrp_(n);
  if (n.k === 'neg') { out.sign *= -1; return msbFactors_(n.a, out); }
  if (n.k === '*') { msbFactors_(n.a, out); msbFactors_(n.b, out); return out; }
  out.f.push(n); return out;
}
/** #116 a product of whole-number powers → its prime factorisation {p: e} (exact, no floats): 995×199^56 → {5: 1, 199: 57}.
 *  null when it is not such a product (a sum, a decimal, a letter, a base over 10⁹, a negative). */
function msbPfMap_(n) {
  if (!n) return null;
  var fs = msbFactors_(n), out = {}, ok = fs.sign === 1;
  fs.f.forEach(function (f) {
    if (!ok) return;
    var g = msbUnwrap_(f), b = g, e = 1;
    if (g && g.k === '^') { b = msbUnwrap_(g.a); e = msbIntExp_(g.b); }
    if (!b || b.k !== 'n' || e === null || e < 0 || !/^\d+$/.test(String(b.s || b.v)) || b.v > 1e9) { ok = false; return; }
    var v = b.v;
    for (var d = 2; d * d <= v; d++) while (v % d === 0) { out[d] = (out[d] || 0) + e; v /= d; }
    if (v > 1) out[v] = (out[v] || 0) + e;
  });
  return ok ? out : null;
}
/** The terms of a sum, each with its sign: [{s: ±1, n}]. */
function msbTerms_(n, sg, out) {
  out = out || []; sg = sg || 1; n = msbUngrp_(n);
  if (n.k === '+') { msbTerms_(n.a, sg, out); msbTerms_(n.b, sg, out); return out; }
  if (n.k === '-') { msbTerms_(n.a, sg, out); msbTerms_(n.b, -sg, out); return out; }
  if (n.k === 'neg') return msbTerms_(n.a, -sg, out);
  out.push({ s: sg, n: n }); return out;
}
function msbIsInt_(n) { n = msbUnwrap_(n); return !!n && n.k === 'n' && /^\d+$/.test(n.s); }
function msbIntExp_(n) { n = msbUnwrap_(n); if (n && n.k === 'neg') { var v = msbIntExp_(n.a); return v === null ? null : -v; } return msbIsInt_(n) ? Number(n.s) : null; }
/** One simplified term: [−] [number or a/b] × letters (each once, power = an integer) — 6x⁵y², ½x, −x, a²/b⁵ (letters only
 *  once on either side, number part in lowest terms). Returns {coef, pw: {x: 5, …}} or null. */
function msbMono_(n) {
  n = msbUngrp_(n);
  if (n.k === '/') {
    var top = msbMono_(msbUnwrap_(n.a)), bot = msbMono_(msbUnwrap_(n.b)); if (!top || !bot) return null;
    if (bot.c < 0) return null;
    var ok = true, pw = {}; Object.keys(top.pw).forEach(function (v) { pw[v] = top.pw[v]; });
    Object.keys(bot.pw).forEach(function (v) { if (pw[v] !== undefined) ok = false; pw[v] = -bot.pw[v]; });
    var tn = Math.abs(top.c), bn = bot.c;
    if (!ok || !Object.keys(bot.pw).length && bn === 1 || Math.round(tn) !== tn || Math.round(bn) !== bn || msbGcd_(tn, bn) !== 1) return null;
    return { c: top.c / bn, pw: pw, nums: top.nums + bot.nums };
  }
  var fs = msbFactors_(n), c = fs.sign, nums = 0, pw2 = {}, bad = false, one = false;
  fs.f.forEach(function (f) {
    f = msbUngrp_(f);
    if (f.k === 'n') { nums++; c *= f.v; if (f.v === 1) one = true; return; }
    if (f.k === 'x') { if (pw2[f.n] !== undefined) bad = true; pw2[f.n] = 1; return; }
    if (f.k === '^' && msbUngrp_(f.a).k === 'x') { var e = msbIntExp_(f.b), v = msbUngrp_(f.a).n; if (e === null || e === 0 || e === 1 || pw2[v] !== undefined) bad = true; else pw2[v] = e; return; }
    if (f.k === '/' && msbIsInt_(f.a) && msbIsInt_(f.b)) { nums++; var p = Number(msbUngrp_(f.a).s), q = Number(msbUngrp_(f.b).s); if (q < 2 || msbGcd_(p, q) !== 1) bad = true; c *= p / q; return; }
    bad = true;
  });
  if (bad || nums > 1 || (one && Object.keys(pw2).length) || c === 0) return null;   // "1x", "2·3x" are not simplest
  return { c: c, pw: pw2, nums: nums };
}
function msbMonoKey_(pw) { return Object.keys(pw).sort().map(function (v) { return v + pw[v]; }).join('·'); }
/** Polynomial of an AST: {monomial key: coefficient} with key "x2·y1" ('' = the number). null when not a polynomial. */
function msbPoly_(n) {
  if (!n) return null;
  function mul(a, b) { var o = {}; Object.keys(a).forEach(function (x) { Object.keys(b).forEach(function (y) { var pw = {}; [x, y].forEach(function (k) { if (k) k.split('·').forEach(function (t) { var m = /^(.+?)(-?\d+)$/.exec(t); pw[m[1]] = (pw[m[1]] || 0) + Number(m[2]); }); }); Object.keys(pw).forEach(function (v) { if (!pw[v]) delete pw[v]; }); var k = msbMonoKey_(pw); o[k] = (o[k] || 0) + a[x] * b[y]; }); }); return o; }
  function add(a, b, s) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b).forEach(function (k) { o[k] = (o[k] || 0) + s * b[k]; if (Math.abs(o[k]) < 1e-12) delete o[k]; }); return o; }
  switch (n.k) {
    case 'n': return n.v ? { '': n.v } : {};
    case 'x': var o = {}; o[n.n + '1'] = 1; return o;
    case 'par': case 'grp': return msbPoly_(n.a);
    case 'neg': var p = msbPoly_(n.a); return p ? add({}, p, -1) : null;
    case '+': case '-': var a = msbPoly_(n.a), b = msbPoly_(n.b); return a && b ? add(a, b, n.k === '+' ? 1 : -1) : null;
    case '*': var c = msbPoly_(n.a), d = msbPoly_(n.b); return c && d ? mul(c, d) : null;
    case '/': var e = msbPoly_(n.a), f = msbPoly_(n.b); if (!e || !f) return null; var fk = Object.keys(f); if (fk.length !== 1 || fk[0] !== '') return null; return add({}, e, 1 / f['']);
    case '^': var g = msbPoly_(n.a), x = msbIntExp_(n.b); if (!g || x === null || x < 0 || x > 12) return null; var r = { '': 1 }; for (var j = 0; j < x; j++) r = mul(r, g); return r;
  }
  return null;
}
function msbDeg_(key) { if (!key) return 0; return key.split('·').reduce(function (s, t) { return s + Number(/(-?\d+)$/.exec(t)[1]); }, 0); }
/** Is this polynomial factor finished (over the integers)? integer coefficients, no common number, no letter in every term,
 *  not a splittable quadratic (one letter, or ax² + bxy + cy²), no whole-number root for one letter of degree ≥ 3. */
function msbIrreducible_(p) {
  var ks = Object.keys(p); if (!ks.length) return false;
  if (ks.some(function (k) { return Math.abs(p[k] - Math.round(p[k])) > 1e-9; })) return false;
  if (ks.reduce(function (g, k) { return msbGcd_(g, p[k]); }, 0) !== 1) return false;
  if (ks.length === 1) return msbDeg_(ks[0]) <= 1 && ks[0].split('·').length <= 1;     // a lone letter / ±1
  var vars = {}; ks.forEach(function (k) { if (k) k.split('·').forEach(function (t) { vars[/^(.+?)-?\d+$/.exec(t)[1]] = 1; }); });
  var vl = Object.keys(vars);
  if (vl.some(function (v) { return ks.every(function (k) { return k && k.split('·').some(function (t) { return /^(.+?)-?\d+$/.exec(t)[1] === v; }); }); })) return false;   // x in every term
  var deg = Math.max.apply(null, ks.map(msbDeg_));
  if (deg <= 1) return true;
  var sq = function (d) { if (d < 0) return false; var r = Math.round(Math.sqrt(d)); return r * r === Math.round(d); };
  if (vl.length === 1) {
    var v = vl[0], c = []; for (var e = 0; e <= deg; e++) c[e] = p[e ? v + e : ''] || 0;
    if (deg === 2) return !sq(c[1] * c[1] - 4 * c[2] * c[0]);
    var lead = Math.abs(c[deg]), cst = Math.abs(c[0]);
    if (!cst) return false;
    var dv = function (x) { var o = []; for (var i = 1; i <= x; i++) if (x % i === 0) o.push(i); return o; };
    var hit = false; dv(cst).forEach(function (a) { dv(lead).forEach(function (b) { [a / b, -a / b].forEach(function (r) { var s = 0; for (var e2 = deg; e2 >= 0; e2--) s = s * r + c[e2]; if (Math.abs(s) < 1e-9) hit = true; }); }); });
    return !hit;
  }
  if (vl.length === 2 && deg === 2 && ks.every(function (k) { return msbDeg_(k) === 2; })) {
    var x = vl[0], y = vl[1], A = p[x + '2'] || 0, B = p[[x + '1', y + '1'].sort().join('·')] || 0, C = p[y + '2'] || 0;
    return !sq(B * B - 4 * A * C);
  }
  return true;
}
/** Shape rules (BRAIN §5 #95 + answers to #74/#75): true when the AST is written in that shape. */
function msbShape_(n, shape) {
  n = msbUngrp_(n);
  if (shape === 'single_fraction') return msbOneFrac_(n);                   // #102
  if (shape === 'single_term') return !!msbMono_(n);
  if (shape === 'positive_exponents') {                                         // #299 4(b) no negative index written (pq⁻¹ → p/q), each term simplified
    var negx = false; (function walk(x) { if (!x || negx) return; if (x.k === '^') { var e = msbUnwrap_(x.b); if (e && e.k === 'neg' || !Object.keys(msbVars_(x.b)).length && msbEv_(x.b) < 0) negx = true; } if (x.a) walk(x.a); if (x.b) walk(x.b); })(n);
    return !negx && msbTerms_(n).every(function (t) { return !!msbMono_(t.n); });
  }
  if (shape === 'rational_expanded') {                                          // #136b P/Q with P and Q written out (expanded), one bar
    var rn = n.k === 'neg' ? msbUngrp_(n.a) : n, top = rn, bot = null;
    if (rn.k === '/') { top = msbUnwrap_(rn.a); bot = msbUnwrap_(rn.b); }
    var flat = function (x) { return !!x && x.k !== '/' && (!x.a || flat(x.a)) && (!x.b || flat(x.b)); };
    if (!flat(top) || (bot && !flat(bot))) return false;
    return msbShape_(top, 'expanded') && (!bot || msbShape_(bot, 'expanded'));
  }
  if (shape === 'expanded') {
    var ts = msbTerms_(n), seen = {}, ok = true;
    ts.forEach(function (t) { var m = msbMono_(t.n); if (!m) { ok = false; return; } var k = msbMonoKey_(m.pw); if (seen[k]) ok = false; seen[k] = 1; });
    return ok;
  }
  if (shape === 'factorised') {
    var fs = msbFactors_(n), nums = 0, letters = {}, polys = 0, good = true;
    fs.f.forEach(function (f) {
      var g = msbUngrp_(f), base = g, ex = 1;
      if (g.k === '^') { base = msbUngrp_(g.a); ex = msbIntExp_(g.b); if (ex === null || ex < 1) { good = false; return; } }
      if (base.k === 'n') { if (g !== base || !/^\d+$/.test(base.s)) { good = false; return; } nums++; return; }
      if (base.k === 'x') { if (letters[base.n]) good = false; letters[base.n] = 1; return; }
      if (base.k === 'par') { var p = msbPoly_(base.a); if (!p || !msbIrreducible_(p) || Object.keys(p).length < 2) good = false; else polys++; return; }
      good = false;
    });
    return good && nums <= 1 && polys >= 1;
  }
  if (shape === 'completed_square') {
    var tt = msbTerms_(n), sqs = 0, cs = 0, fine = true;
    tt.forEach(function (t) {
      var x = msbUngrp_(t.n);
      if (!Object.keys(msbVars_(x)).length) { var v = msbEv_(x); if (!isFinite(v)) fine = false; cs++; return; }
      var fs2 = msbFactors_(x), sqf = null, k2 = 0;
      fs2.f.forEach(function (f) { var g = msbUngrp_(f); if (g.k === '^' && msbIntExp_(g.b) === 2 && msbUngrp_(g.a).k === 'par') sqf = msbUngrp_(g.a); else if (!Object.keys(msbVars_(g)).length && isFinite(msbEv_(g))) k2++; else fine = false; });
      if (!sqf || k2 > 1) { fine = false; return; }
      var lin = msbPoly_(sqf.a), lk = lin ? Object.keys(lin) : [];
      if (!lin || lk.length !== 2 || lk.indexOf('') < 0) { fine = false; return; }
      var vk = lk.filter(function (k) { return k; })[0];
      if (!/^[^·]+1$/.test(vk) || Math.abs(Math.abs(lin[vk]) - 1) > 1e-12) fine = false;
      sqs++;
    });
    return fine && sqs === 1 && cs <= 1;
  }
  if (shape === 'prime_factors') {
    var pf = msbFactors_(n), bases = {}, okp = pf.sign === 1;
    var prime = function (q) { if (q < 2 || q !== Math.round(q)) return false; for (var d = 2; d * d <= q; d++) if (q % d === 0) return false; return true; };
    pf.f.forEach(function (f) {
      var g = msbUngrp_(f), b = g, e = 1;
      if (g.k === '^') { b = msbUngrp_(g.a); e = msbIntExp_(g.b); }
      if (!b || b.k !== 'n' || !prime(b.v) || e === null || e < 1 || (g.k === '^' && e === 1) || bases[b.v]) { okp = false; return; }
      bases[b.v] = 1;
    });
    return okp;
  }
  return true;                                                                 // no shape: equivalent is enough
}
/** #102 (BRAIN §5 #127) algebraic fractions, shape "single_fraction": ONE fraction P/Q (or a polynomial) in lowest terms —
 *  P and Q polynomials with whole-number coefficients (factorised or expanded), no fraction inside them, no common number,
 *  no letter in every term of both, no common factor in x (one letter: the polynomial gcd of P and Q has degree 0); Q ≠ ±1. */
function msbOneFrac_(n) {
  n = msbUngrp_(n); if (n && n.k === 'neg') n = msbUngrp_(n.a);
  var noDiv = function (x) { return !!x && x.k !== '/' && (!x.a || noDiv(x.a)) && (!x.b || noDiv(x.b)); };
  var top = n, bot = null;
  if (n && n.k === '/') { top = msbUnwrap_(n.a); bot = msbUnwrap_(n.b); }
  if (!noDiv(top) || (bot && !noDiv(bot))) return false;
  var collected = function (x) { var ts = msbTerms_(x), seen = {}; if (ts.length < 2) return true;   // #299 4(f) (10+21)/(12v): a sum on the bar must be collected
    return ts.every(function (t) { var m = msbMono_(t.n); if (!m) return false; var k = msbMonoKey_(m.pw); if (seen[k]) return false; seen[k] = 1; return true; }); };
  if (!collected(top) || (bot && !collected(bot))) return false;
  var P = msbPoly_(top), Q = bot ? msbPoly_(bot) : { '': 1 };
  if (!P || !Q || !Object.keys(P).length || !Object.keys(Q).length) return false;
  var ks = Object.keys(P).concat(Object.keys(Q)), cs = Object.keys(P).map(function (k) { return P[k]; }).concat(Object.keys(Q).map(function (k) { return Q[k]; }));
  if (cs.some(function (c) { return Math.abs(c - Math.round(c)) > 1e-9; })) return false;
  if (!bot) return true;                                                       // a polynomial: equivalent was checked
  var qk = Object.keys(Q); if (qk.length === 1 && qk[0] === '' && Math.abs(Q['']) === 1) return false;   // "…/1"
  if (cs.reduce(function (g, c) { return msbGcd_(g, c); }, 0) !== 1) return false;   // 2x/4, (2x+2)/(4x)
  var vars = {}; ks.forEach(function (k) { if (k) k.split('·').forEach(function (t) { vars[/^(.+?)-?\d+$/.exec(t)[1]] = 1; }); });
  var vl = Object.keys(vars), inAll = function (M, v) { return Object.keys(M).every(function (k) { return k && k.split('·').some(function (t) { return /^(.+?)-?\d+$/.exec(t)[1] === v; }); }); };
  if (vl.some(function (v) { return inAll(P, v) && inAll(Q, v); })) return false;   // x in every term of both: x(x+1)/(x²)
  if (vl.length !== 1) return true;
  var v = vl[0], arr = function (M) { var d = 0, o = []; Object.keys(M).forEach(function (k) { d = Math.max(d, msbDeg_(k)); }); for (var e = 0; e <= d; e++) o[e] = Math.round(M[e ? v + e : ''] || 0); return o; };
  var trim = function (a) { while (a.length && !a[a.length - 1]) a.pop(); return a; };
  var prim = function (a) { var g = a.reduce(function (g, c) { return msbGcd_(g, c); }, 0); return g > 1 ? a.map(function (c) { return c / g; }) : a; };
  var a = trim(arr(P)), b = trim(arr(Q)), guard = 0;
  if (a.length < b.length) { var t0 = a; a = b; b = t0; }
  while (b.length > 1 && guard++ < 40) {                                       // primitive pseudo-remainders (whole numbers all the way)
    var r = a.slice();
    while (r.length >= b.length && r.length) {
      var la = r[r.length - 1], lb = b[b.length - 1], sh = r.length - b.length;
      r = r.map(function (c) { return c * lb; });
      for (var i = 0; i < b.length; i++) r[i + sh] -= la * b[i];
      r = prim(trim(r));
      if (r.some(function (c) { return Math.abs(c) > 1e15; })) return true;   // too big to judge: accept
    }
    a = b; b = r;
  }
  return !b.length ? a.length <= 1 : true;                                     // b = 0 → gcd = a (degree ≥ 1 → a common factor)
}
/** Simplified surd (BRAIN §5 #95): every √ of a whole number with no square factor; no decimals; no √ under a bar when the
 *  stem says "rationalise" (ra); the numbers of a fraction have no common factor ((6+2√5)/4 ✗). */
function msbSurdOk_(n, ra) {
  var ok = true;
  function walk(x, under) {
    if (!x || !ok) return;
    if (x.k === 'n' && /\./.test(x.s)) ok = false;
    if (x.k === 'x') ok = false;
    if (x.k === 'sqrt') {
      if (under && ra) ok = false;
      var a = msbUnwrap_(x.a), v = msbEv_(a);
      if (!a || a.k !== 'n' || !/^\d+$/.test(a.s) || v < 2) { ok = false; return; }
      for (var d = 2; d * d <= v; d++) if (v % (d * d) === 0) ok = false;
      return;
    }
    if (x.k === 'root') {                                                       // #136b ∛54 is not simplest (3∛2): no n-th power factor
      if (under && ra) ok = false;
      var ar = msbUnwrap_(x.a), neg = false; if (ar && ar.k === 'neg') { neg = true; ar = msbUnwrap_(ar.a); }
      var w = msbEv_(ar);
      if (neg || !ar || ar.k !== 'n' || !/^\d+$/.test(ar.s) || w < 2) { ok = false; return; }
      for (var e = 2; Math.pow(e, x.n) <= w; e++) if (w % Math.pow(e, x.n) === 0) ok = false;
      return;
    }
    if (x.k === '/') { walk(x.a, under); walk(x.b, true); return; }
    if (x.a) walk(x.a, under); if (x.b) walk(x.b, under);
  }
  walk(n, false);
  var u = msbUngrp_(n); if (u && u.k === 'neg') u = msbUngrp_(u.a);
  if (ok && u && u.k === '/') {                                              // (a + b√c)/d: a, b, d share no factor
    var nums = [], den = msbUngrp_(u.b);
    if (den && den.k === 'n') nums.push(den.v);
    msbTerms_(msbUnwrap_(u.a)).forEach(function (t) { var f = msbFactors_(t.n).f, c = 1; f.forEach(function (g) { g = msbUngrp_(g); if (g.k === 'n') c *= g.v; }); nums.push(c); });
    if (nums.length > 1 && nums.reduce(function (g, x) { return msbGcd_(g, x); }, 0) > 1) ok = false;
  }
  return ok;
}
/** Fraction in lowest terms: [−] whole · [−] a/b · [−] w a/b (mixed); b ≥ 2; no decimals. s = the normalised text. */
function msbFracOk_(t) {
  t = t.replace(/\(\s*(\d+)\s*\)/g, ' $1 ').replace(/\s+/g, ' ').trim();          // (11)/(7) = 11/7 · 3(1)/(12) = 3 1/12
  var m = /^(-?)\s*(\d+)\s*(?:⦃\s*(\d+)\s*⦄\s*\/\s*⦃\s*(\d+)\s*⦄|(\d+)\s*\/\s*(\d+))?$/.exec(t.replace(/^\(\s*(.*?)\s*\)$/, '$1'));
  var m2 = /^(-?)\s*(?:⦃\s*(-?\d+)\s*⦄\s*\/\s*⦃\s*(\d+)\s*⦄|(-?\d+)\s*\/\s*(\d+))$/.exec(t);
  if (m2) { var a = Math.abs(Number(m2[2] || m2[4])), b = Number(m2[3] || m2[5]); return b >= 2 && msbGcd_(a, b) === 1; }
  if (!m) return false;
  if (m[3] || m[5]) { var p = Number(m[3] || m[5]), q = Number(m[4] || m[6]); return q >= 2 && p < q && p > 0 && msbGcd_(p, q) === 1; }   // mixed: 3 1/12
  return true;                                                                  // a whole number
}
/** #247 (Minh 18/12) a plain fraction p/q (normalised text, ⦃p⦄/⦃q⦄ too) NOT in lowest terms → its lowest terms "3/5" (or "2" for 4/2);
 *  '' otherwise (already lowest, not a plain fraction). The answer is right by value; the page adds "Correct — simplify to 3/5". */
function msbSimp_(t) {
  var m = /^\(?\s*(-?)\s*(?:⦃\s*(-?\d+)\s*⦄\s*\/\s*⦃\s*(\d+)\s*⦄|\(?\s*(-?\d+)\s*\)?\s*\/\s*\(?\s*(\d+)\s*\)?)\s*\)?$/.exec(String(t || '').trim());
  if (!m) return '';
  var p = Number(m[2] || m[4]), q = Number(m[3] || m[5]); if (!q || !isFinite(p)) return '';
  var g = msbGcd_(p, q); if (g <= 1) return '';
  var sg = (m[1] === '-') !== (p < 0) ? '-' : '', a = Math.abs(p) / g, b = q / g;
  return sg + (b === 1 ? String(a) : a + '/' + b);
}
/** #247 x is a fraction whose lowest-terms denominator has only the factors 2 and 5 (3/5, 7/8, −11/20): its decimal is exact. */
function msbTermDec_(x) {
  if (!isFinite(x)) return false;
  for (var q = 1; q <= 100000; q++) { var p = x * q; if (Math.abs(p - Math.round(p)) < 1e-9 * Math.max(1, Math.abs(p))) { while (q % 2 === 0) q /= 2; while (q % 5 === 0) q /= 5; return q === 1; } }
  return false;
}
/** #247 a right answer typed as a plain fraction not in lowest terms, on an item whose key is a fraction → "3/5" ('' otherwise). */
function msbSimpNote_(spec, answer) {
  var ks = [].concat(spec && spec.k || []).concat(spec && spec.x ? [spec.x.latex || spec.x.key || ''] : []).map(String);
  if (spec && spec.x && spec.x.ls) return '';                                   // the item asks for lowest terms: graded as before
  if (!ks.some(function (k) { return /\/|\\frac/.test(k); })) return '';
  return msbSimp_(msbMathNorm_(String(answer), true));
}
/** Standard form a × 10ⁿ, 1 ≤ a < 10 (or 10ⁿ), n a whole number. */
function msbSfOk_(n) {
  n = msbUngrp_(n); if (n.k === 'neg') n = msbUngrp_(n.a);
  var tenPow = function (x) { x = msbUngrp_(x); return x && x.k === '^' && msbUngrp_(x.a).k === 'n' && msbUngrp_(x.a).s === '10' && msbIntExp_(x.b) !== null; };
  if (tenPow(n)) return true;
  if (n.k !== '*' || n.imp) return false;
  var a = msbUngrp_(n.a); if (a.k === 'neg') a = msbUngrp_(a.a); return a.k === 'n' && a.v >= 1 && a.v < 10 && tenPow(n.b);
}
/** #257 one term of a tidy surd answer: [whole number or a/b] × [one √n], or that over [a whole number or one √m] → its radicand
 *  ('1' = no root) · null when the term still has work left (2×3√2, √2×√5, (3√2)³, brackets, √3/√30, decimals, letters). */
function msbSurdTerm_(x) {
  var fs = msbFactors_(x), nums = 0, rad = '', ok = true;
  var root = function (f) { var a = msbUnwrap_(f.a); if (!a || a.k !== 'n' || !/^\d+$/.test(a.s)) return null; return (f.k === 'root' ? f.n + 'r' : '') + a.s; };
  fs.f.forEach(function (f) {
    if (!ok) return; f = msbUngrp_(f);
    if (f.k === 'n') { if (!/^\d+$/.test(f.s) || ++nums > 1) ok = false; return; }
    if (f.k === 'sqrt' || f.k === 'root') { var r = root(f); if (!r || rad) ok = false; else rad = r; return; }
    if (f.k === '/') {
      var top = msbUnwrap_(f.a), bot = msbUngrp_(msbUnwrap_(f.b)), tr = msbSurdTerm_(top);
      if (tr === null || !bot) { ok = false; return; }
      var tf = msbFactors_(top).f.filter(function (g) { return msbUngrp_(g).k === 'n'; }).length;
      if ((nums += tf) > 1) { ok = false; return; }
      if (tr !== '1') { if (rad) { ok = false; return; } rad = tr; }
      if (bot.k === 'n') { if (!/^\d+$/.test(bot.s) || bot.v < 2) ok = false; return; }
      if (bot.k === 'sqrt' || bot.k === 'root') { var br = root(bot); if (!br || rad) ok = false; else rad = '/' + br; return; }
      ok = false; return;
    }
    ok = false;
  });
  return ok ? rad || '1' : null;
}
/** #257 (§5 Questions: format & grading) form "surd_simplified": the simplified-surd rules (msbSurdOk_) AND the work done — every
 *  term k√n (or k√n / d), like surds collected (each √n once, one number term), no brackets or powers left ((3√2)³, √2(3−√2),
 *  3√3 + 4√3 and √2 × √5 are the question typed back: right value, not the form). A whole fraction (a + b√c)/d is fine. */
function msbSurdTidy_(n) {
  n = msbUngrp_(n); if (n && n.k === 'neg') n = msbUngrp_(n.a);
  var body = n;
  if (n && n.k === '/' && msbTerms_(msbUnwrap_(n.a)).length > 1) {
    var bot = msbUngrp_(msbUnwrap_(n.b)); if (!bot || bot.k !== 'n' || !/^\d+$/.test(bot.s)) return false;
    body = msbUnwrap_(n.a);
  }
  var seen = {}, ok = true;
  msbTerms_(body).forEach(function (t) { var k = ok ? msbSurdTerm_(t.n) : null; if (k === null || seen[k]) ok = false; else seen[k] = 1; });
  return ok;
}
/** #299 4(f) one written number with no work left: a number (decimals too), a/b in lowest terms, a mixed number, k√n · kπ · k∛n
 *  · ln n, each over a whole number d ≥ 2 with no common factor (n with no square factor, no root or π under the bar), a sum
 *  of such terms of different kinds (24 + 10π, 2 + √3) or one such sum over a whole number ((6 + √5)/4).
 *  NOT: 11 + 27, 6/4, 2π/12, 1/√2, √12/4, 2^{10}, 5(2^{14} − 1), 2π/(3/4). Letters, units or an unreadable text → true (not judged here). */
function msbSimpleVal_(s, rootsOk) {
  var t = String(s === undefined || s === null ? '' : s).replace(/^\s*\+\s*/, '');
  if (/^\s*-?\s*\d+\s+\d+\s*\/\s*\d+\s*$|^\s*-?\s*\d+\s*⦃\s*\d+\s*⦄\s*\/\s*⦃\s*\d+\s*⦄\s*$|^\s*-?\s*\d+\s*\\frac\s*\{\s*\d+\s*\}\s*\{\s*\d+\s*\}\s*$/.test(t)) return true;   // 3 1/4: a mixed number is simplest
  var n = msbParse_(msbMathNorm_(t, true), true);
  if (!n || Object.keys(msbVars_(n)).length) return true;
  var whole = function (x) { x = msbUngrp_(msbUnwrap_(x)); return x && x.k === 'n' && /^\d+$/.test(x.s) ? x.v : 0; };
  var sqFree = function (v, e) { for (var d = 2; Math.pow(d, e) <= v; d++) if (v % Math.pow(d, e) === 0) return false; return true; };
  function term(x) {                                                            // → {p, q, dec, kind} or null
    var p = 1, q = 1, lits = 0, dec = false, kind = [], ok = true;
    function fac(f) {
      if (!ok) return; f = msbUngrp_(f);
      while (f && f.k === 'neg') f = msbUngrp_(f.a);
      if (!f) { ok = false; return; }
      if (f.k === 'n') { if (++lits > 1) ok = false; if (/^\d+$/.test(f.s)) p *= f.v; else { dec = true; p *= f.v; } return; }
      if (f.k === 'pi') { kind.push('π'); return; }
      if (f.k === 'x' && f.n === 'e') { kind.push('e'); return; }
      if (f.k === 'inf') { kind.push('∞'); return; }
      if (f.k === 'sqrt' || f.k === 'root') { var e = f.k === 'root' ? f.n : 2, v = whole(f.a); if (v < 2 || !rootsOk && !sqFree(v, e)) ok = false; else kind.push(e + 'r' + v); return; }
      if (f.k === 'fn') { var w = whole(f.a); if (!w || f.b && !whole(f.b)) ok = false; else kind.push(f.f + (f.b ? whole(f.b) : '') + ':' + w); return; }
      if (f.k === 'par') { var i = msbUngrp_(f.a); if (i && i.k !== '+' && i.k !== '-') fac(i); else ok = false; return; }   // (4/3)π, (−3): one term in brackets
      if (f.k === '/') {
        var d = whole(f.b); if (d < 2 || q !== 1) { ok = false; return; }
        q = d; msbFactors_(msbUnwrap_(f.a)).f.forEach(fac); return;
      }
      if (f.k === '*') { msbFactors_(f).f.forEach(fac); return; }
      ok = false;                                                               // powers, brackets with a sum, |x| …: work left
    }
    msbFactors_(x).f.forEach(fac);
    if (!ok || lits > 1 || (dec && q > 1)) return null;
    kind.sort(); for (var k = 1; k < kind.length; k++) if (kind[k] === kind[k - 1]) return null;   // π·π, √2·√3
    if (!dec && msbGcd_(p, q) !== 1) return null;
    return { p: p, q: q, dec: dec, kind: kind.join('·') };
  }
  var u = msbUngrp_(n); while (u && u.k === 'neg') u = msbUngrp_(u.a);
  var top = u && u.k === '/' ? msbUnwrap_(u.a) : null;
  if (top && msbTerms_(top).length > 1) {                                       // (a + b√c)/d
    var den = whole(u.b); if (den < 2) return false;
    var g = den, seen = {};
    return msbTerms_(top).every(function (x) { var r = term(x.n); if (!r || r.q !== 1 || r.dec || seen[r.kind]) return false; seen[r.kind] = 1; g = msbGcd_(g, r.p); return true; }) && g === 1;
  }
  var kinds = {};
  return msbTerms_(u).every(function (x) { var r = term(x.n); if (!r || kinds[r.kind]) return false; kinds[r.kind] = 1; return true; });
}
/** #257 form "single_power": ONE base and ONE index (2⁻⁴, 3^(a+2), 2^(4/3), a^(n+5), (−2)⁵) with the key's own base ("Write as a power
 *  of 2": 16^(1/3) is not it); a numeric index is one number (−3, 4/3 in lowest terms), a letter index is expanded. The key's
 *  base alone counts for an index of 1 (2 for 2¹). 2³×2¹, (2²)³, 1/16, ∛16 → right value, not the form. */
function msbPowOk_(a, k) {
  var parts = function (x) { x = msbUngrp_(x); var sg = 1; if (x && x.k === 'neg') { sg = -1; x = msbUngrp_(x.a); } return x && x.k === '^' ? { sg: sg, b: msbUngrp_(x.a), e: x.b } : x ? { sg: sg, b: x, e: null } : null; };
  var baseKey = function (b) { b = msbUngrp_(b); if (!b) return null; if (b.k === 'n' && /^\d+$/.test(b.s)) return 'n' + Number(b.s); if (b.k === 'x') return 'x' + b.n;
    if (b.k === 'par') { var i = msbUngrp_(b.a); if (i && i.k === 'neg' && msbUngrp_(i.a).k === 'n' && /^\d+$/.test(msbUngrp_(i.a).s)) return 'n-' + Number(msbUngrp_(i.a).s); if (i && (i.k === 'n' || i.k === 'x')) return baseKey(i); } return null; };
  var A = parts(a), K = parts(k); if (!A || !K) return false;
  var ab = baseKey(A.b), kb = baseKey(K.b); if (!ab || !kb) return false;
  if (K.e && ab !== kb) return false;
  if (!A.e) return !!K.e && ab === kb && A.sg === K.sg && msbSame_(msbEv_(K.e), 1);   // 2 for 2¹
  var e = msbUnwrap_(A.e), neg = false; if (e && e.k === 'neg') { neg = true; e = msbUnwrap_(e.a); }
  if (!e) return false;
  if (Object.keys(msbVars_(e)).length) return !neg && msbShape_(e, 'expanded') || neg && !!msbMono_(e);
  if (e.k === 'n') return /^\d+(\.\d+)?$/.test(e.s);
  if (e.k === '/') { var p = msbUngrp_(msbUnwrap_(e.a)), q = msbUngrp_(msbUnwrap_(e.b)); if (p && p.k === 'neg' && !neg) p = msbUngrp_(msbUnwrap_(p.a));   /* -⦃3⦄/⦃4⦄ reads as (−3)/4 */ return !!p && !!q && p.k === 'n' && q.k === 'n' && /^\d+$/.test(p.s) && /^\d+$/.test(q.s) && q.v >= 2 && msbGcd_(p.v, q.v) === 1; }
  return false;
}
/** #271 the same text: case, spaces and spaces around commas ignored ("5 Faces ,9 edges" = "5 faces, 9 edges"). */
function msbTxtEq_(a, b) { var n = function (v) { return String(v === undefined || v === null ? '' : v).toLowerCase().replace(/−/g, '-').replace(/\s*,\s*/g, ',').replace(/\s+/g, ' ').trim(); }; return !!n(a) && n(a) === n(b); }
/** #257 the "right value, not the asked form" words for each form (page and server: the same text). */
function msbFormText_(fm) {
  var W = { single_power: 'now write it as a single power.', surd_simplified: 'now simplify it fully: collect like surds, no brackets or powers left.',
    plain_number: 'now write it as an ordinary number.', decimal: 'now write it as a decimal (e.g. 70.8).', integer: 'now write it as a whole number.', simplest_fraction: 'now write it as a fraction in simplest form.',
    standard_form: 'now write it in standard form (a × 10ⁿ, 1 ≤ a < 10).', expanded: 'now expand it: no brackets, like terms collected.', factorised: 'now factorise it fully.' };
  if (fm === 'decimal_comma') return 'Use a point for decimals (e.g. 1.5).';
  if (fm === 'line_standard') return 'Right line — now write it in standard form Ax + By = C (whole numbers, no common factor, A ≥ 0).';   // #299 4(c)
  if (fm === 'line_point_slope') return 'Right line — now write it in point-slope form y − y₁ = m(x − x₁).';
  if (fm === 'one_inequality') return 'Right values — now write them as one inequality.';   // #299 4(e)
  if (fm === 'positive_exponents') return 'Right value — now write it with positive exponents only.';   // #299 4(b)
  if (fm === 'no_unit') return 'Right number — this answer has no unit: type the number only.';   // #306 (2i)
  if (fm === 'interval_notation') return 'Right set — now write it in interval notation, e.g. [2, 5).';   // #306 (2a)
  if (fm === 'inequality') return 'Right set — now write it as an inequality, e.g. 2 ≤ x < 5.';
  if (fm === 'mixed_bounds') return 'Right values — now write the ends as improper fractions or decimals (no mixed numbers).';   // #306 (2g)
  if (fm === 'round_int') return 'Right value — now round it to the nearest whole number.';   // #275
  var rd = /^round_(\d)dp$/.exec(String(fm || '')); if (rd) return 'Right value — now round it to ' + rd[1] + ' d.p.';
  return W[fm] ? 'Right value — ' + W[fm] : 'Right value — now write it in simplest form.';
}
/** A mixed number "3 1/12" / 3\frac{1}{12} (normalised text) → (3+1/12) so it is read as a value, not 3 × 1/12. */
function msbMixed_(t) {
  t = t.replace(/^(-?)\s*(\d+)\s*\(\s*(\d+)\s*\)\s*\/\s*\(\s*(\d+)\s*\)$/, '$1$2 $3/$4');
  return t.replace(/^(-?)\s*(\d+)\s*⦃\s*(\d+)\s*⦄\s*\/\s*⦃\s*(\d+)\s*⦄$/, '$1(⦃$2⦄+⦃$3⦄/⦃$4⦄)').replace(/^(-?)\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/, '$1(⦃$2⦄+⦃$3⦄/⦃$4⦄)');
}
/** One exact answer against one item {form, shape, latex, value, vars, ra}: true · false · 'form' (right value, not the asked form). */
function msbExactMatch_(ans, it) {
  if (!it) return false;
  var vars = it.vars || [], nox = vars.indexOf('x') < 0;
  var t = msbMathNorm_(String(ans === undefined || ans === null ? '' : ans).replace(/^\s*[a-zA-Z]{1,2}\s*=\s*/, ''), nox);
  var lv = vars.map(function (v) { return String(v).toLowerCase(); });
  var units = ['cm', 'mm', 'km', 'm', 'kg', 'g', 'units', 'years', 'ml'].filter(function (u) { return lv.indexOf(u) < 0; });
  t = t.replace(new RegExp('\\s*(' + units.join('|') + ')(\\^⦃[23]⦄)?$', 'i'), '');   // #136 "√29 KM" too
  var a = msbParse_(msbMixed_(t), nox), k = msbParse_(msbMixed_(msbMathNorm_(it.latex || it.key || '', nox)), nox);
  if (!a) return false;
  var form = it.form || 'expression', shape = it.shape || (form === 'expression' ? '' : '');
  if (form === 'expanded' || form === 'factorised') { shape = shape || form; form = 'expression'; }   // #257 the shape named as the form
  if (form === 'simplest_fraction') { form = 'fraction'; it = Object.assign({}, it, { ls: 1 }); }   // #257 = fraction + "simplest form" in the stem
  var same, kv = NaN;
  if ((form === 'expression' || form === 'single_power') && (vars.length || Object.keys(msbVars_(k || {})).length)) same = !!k && msbEquiv_(a, k, vars, it.at);   // #257 a^(n+5)
  else {
    if (Object.keys(msbVars_(a)).length) return false;
    kv = k ? msbEv_(k) : NaN; if (!isFinite(kv)) kv = Number(it.value);
    same = msbSame_(msbEv_(a), kv);
  }
  if (!same) return false;
  var ra = it.ra === 2 ? !!k && msbSurdOk_(k, true) : !!it.ra;               // #299 4(d)
  if (form === 'surd_simplified' && !ra) ra = !!k && msbSurdOk_(k, true);    // #306 (2c) simplest surd form = a rational denominator too (26/√26 → √26), unless the book's key keeps the root under the bar
  if (form === 'surd') { if (!/√/.test(t) && /\d\.\d/.test(t)) return false; return msbSurdOk_(a, ra) ? true : 'form'; }   // 6.9282… is not the surd
  if (form === 'surd_simplified') { if (!/√/.test(t) && /\d\.\d/.test(t)) return false; return msbSurdOk_(a, ra) && msbSurdTidy_(a) ? true : 'form'; }   // #257
  if (form === 'single_power') return msbPowOk_(a, k) ? true : 'form';                                                           // #257
  if (form === 'plain_number' || form === 'integer') return msbPlainOk_(ans, form === 'integer') ? true : 'form';                 // #257
  if (form === 'fraction' && !it.ls && !/π|√/.test(msbMathNorm_(it.latex || '', nox)) && !msbFracOk_(t)) {   // #247 (Minh 18/12) 6/10 for 3/5 → right + "simplify to 3/5"; 0.6 (exact) → right
    var sf = msbSimp_(t); if (sf) return 'simp:' + sf;
    if (/^\s*-?\s*\d*\.\d+\s*$/.test(t) && msbTermDec_(kv)) return true;
  }
  if (form === 'fraction') return /π|√/.test(msbMathNorm_(it.latex || '', nox)) ? (shape && shape !== 'expression' ? (msbShape_(a, shape) ? true : 'form') : true) : (msbFracOk_(t) ? true : 'form');   // #111 a π / surd key (a√b/3 π): no plain-fraction test
  if (form === 'standard_form') return msbSfOk_(a) ? true : 'form';
  if ((!shape || shape === 'expression') && !vars.length && !it.ls && form === 'expression' && isFinite(kv)) { var s2 = msbSimp_(t); if (s2) return 'simp:' + s2; }   // #298 20/6 for 10/3: right + "simplify to 10/3", as for a fraction item (#247)
  if (shape === 'prime_factors' && msbUngrp_(a).k === 'n') return false;      // 360 for 2³×3²×5: no
  if (shape === 'prime_factors') {                                              // #116 exact, not by float (5×199⁵⁷ ≈ 5.4×10¹³¹)
    var km = msbPfMap_(k), am = msbPfMap_(a);
    if (km && am) { var ks = Object.keys(km).concat(Object.keys(am)); if (!ks.every(function (p) { return (km[p] || 0) === (am[p] || 0); })) return false; }
    else if (km && !am && Math.abs(msbEv_(k)) >= 9007199254740992) return false;   // a sum / decimal next to a huge key: floats cannot tell
  }
  if (shape) return msbShape_(a, shape) ? true : 'form';
  return true;
}
/** ± → both answers: "2 ± √3" → ["2+√3", "2-√3"]; a list split at top-level commas. */
function msbXSplit_(s) {
  var out = [];
  msbSplit_(String(s === undefined || s === null ? '' : s).replace(/\\pm/g, '±').replace(/\+-|\+\/-/g, '±')).forEach(function (p) {
    var i = p.indexOf('±'); if (i < 0) { out.push(p); return; }
    out.push(p.slice(0, i) + '+' + p.slice(i + 1)); out.push(p.slice(0, i) + '-' + p.slice(i + 1));
  });
  return out;
}
/** A list of exact answers (roots …), any order unless ordered: true · false · 'form'. */
function msbXListMatch_(ans, items, ordered) {
  if (ordered) ans = msbOuterPar_(ans, (items || []).map(function (x) { return x.latex; }).join(', '));   // #299 4(a) "(5, 1)"
  var a = msbXSplit_(String(ans).replace(/\\left|\\right/g, '')).map(function (x) { return x.trim(); });
  if (a.some(function (x) { return x === ''; })) return false;
  if (!items || a.length !== items.length) return false;
  var used = [], form = false;
  for (var i = 0; i < items.length; i++) {
    var hit = -1;
    for (var j = 0; j < a.length; j++) {
      if (used[j] || (ordered && j !== i)) continue;
      var r = msbExactMatch_(a[j], items[i]); if (r === true || (typeof r === 'string' && r.indexOf('simp:') === 0)) { hit = j; break; }   // #254 (#253 review 13) 6/10 in a list: right like on its own
      if (r === 'form' && hit < 0) hit = j + 1000;
    }
    if (hit < 0) return false;
    if (hit >= 1000) { form = true; hit -= 1000; }
    used[hit] = true;
  }
  return form ? 'form' : true;
}
/** #306 (2b) set-builder {x | x ≥ 0} / {x ∈ ℝ : x > 1, x < 5} (normalised text) → the conditions alone ("x ≥ 0", "x > 1 and x < 5");
 *  anything else is returned as it is. The letter in front must be one of the item's letters (vars). */
function msbSetB_(t, vars) {
  var s = String(t || '').trim().replace(/^⦃\s*([\s\S]*?)\s*⦄$/, '$1').trim();
  var m = /^([a-zA-Zθ])\s*(?:∈\s*ℝ\s*)?(?:\||:)\s*([\s\S]+)$/.exec(s);
  if (!m || (vars && vars.length && vars.indexOf(m[1]) < 0)) return t;
  var b = m[2].replace(new RegExp('(^|,|\\band\\b)\\s*' + m[1] + '\\s*∈\\s*ℝ\\s*(?=,|\\band\\b|$)', 'g'), '$1').replace(/^\s*(?:,|\band\b)\s*|\s*(?:,|\band\b)\s*$/g, '').trim();
  return b.replace(/\s*,\s*(?=[^,]*[<>≤≥≠])/g, ' and ').replace(/\s+/g, ' ').trim() || t;
}
/** An interval answer → [[lo, hi, loClosed, hiClosed], …] sorted + joined; vars = the letters it may use (also y → f(x)). null = unreadable. */
function msbIvParse_(s, vars) {
  var t = msbMathNorm_(String(s === undefined || s === null ? '' : s), false);
  var vs = (vars && vars.length ? vars : ['x']).slice();
  t = msbSetB_(t, vs);                                                          // #306 (2b) {x | …}
  if (vs.indexOf('y') >= 0 || vs.some(function (v) { return /\(/.test(v); })) t = t.replace(/\b[a-zA-Z]\s*\(\s*[a-zA-Z]\s*\)/g, 'y');   // f(x) ≥ 6 = y ≥ 6
  vs = vs.filter(function (v) { return !/\(/.test(v); }); if (!vs.length) vs = ['y'];
  t = t.replace(/^\s*[a-zA-Z]\s*∈\s*/, '').replace(/([\d)\]∞⦄])\s*(or|and)\s*(?=[a-zA-Z(\[\-\d])/g, '$1 $2 ').replace(/\s+/g, ' ').trim();   // MathQuill: "x<-2orx>3"
  var units = ['cm', 'mm', 'km', 'm', 'kg', 'g', 's', 'ml', 'l'].filter(function (u) { return vs.indexOf(u) < 0; });
  t = t.replace(new RegExp('([\\d⦄])\\s*(' + units.join('|') + ')(\\^⦃[23]⦄)?(?![a-zA-Z])', 'g'), '$1');
  t = t.replace(/^ℝ\s*,?\s*(?=[a-zA-Z]\s*≠)/, '').replace(/\s*,\s*(?=[a-zA-Z]\s*≠)/g, ' and ');   // #136 "x > 1, x ≠ 3", "ℝ, x ≠ 2"
  if (t === 'ℝ') return [[-Infinity, Infinity, false, false]];
  var num = function (x) { var n = msbParse_(msbMixed_(x.trim()), true); if (!n) return NaN; var v = msbEv_(n); return Object.keys(msbVars_(n)).length ? NaN : v; };   // #306 (2g) 3 1/2 = 3.5 (not 3 × 1/2)
  var parts = t.split(/\s*(?:∪|\bor\b|\bU\b|;)\s*/);
  var out = [];
  for (var p = 0; p < parts.length; p++) {
    var q = parts[p].trim(); if (!q) return null;
    var m = /^([(\[])\s*([^,]+?)\s*,\s*([^,]+?)\s*([)\]])$/.exec(q);
    if (m) { var lo = num(m[2]), hi = num(m[3]); if (isNaN(lo) || isNaN(hi) || lo > hi) return null; out.push([lo, hi, m[1] === '[' && isFinite(lo), m[4] === ']' && isFinite(hi)]); continue; }
    var ands = q.split(/\s*(?:\band\b|∩)\s*/), cur = [-Infinity, Infinity, false, false], excl = [];
    for (var a = 0; a < ands.length; a++) {
      var ne = /^(.+?)\s*≠\s*(.+)$/.exec(ands[a]);                                    // #136 "x ≠ a" (one or more values: x ≠ 1, 2 · x ≠ ±2)
      if (ne) {
        if (vs.indexOf(ne[1].trim()) < 0) return null;
        var nvs = msbXSplit_(ne[2]).map(function (x) { return num(x); });
        if (nvs.some(function (x) { return isNaN(x); })) return null;
        excl = excl.concat(nvs); continue;
      }
      var seg = ands[a].split(/(≤|≥|<|>)/).map(function (x) { return x.trim(); });
      if (seg.length !== 3 && seg.length !== 5) return null;
      var vi = -1; for (var z = 0; z < seg.length; z += 2) if (vs.indexOf(seg[z]) >= 0) vi = z;
      if (vi < 0) return null;
      var lims = [-Infinity, Infinity, false, false];
      for (var w = 0; w < seg.length - 1; w += 2) {
        var L = seg[w], op = seg[w + 1], R = seg[w + 2], val, varLeft;
        if (w === vi) { varLeft = true; val = num(R); } else if (w + 2 === vi) { varLeft = false; val = num(L); } else return null;
        if (isNaN(val)) return null;
        var less = op === '<' || op === '≤', cl = op === '≤' || op === '≥';
        if (varLeft === less) { if (val < lims[1] || (val === lims[1] && !cl)) { lims[1] = val; lims[3] = cl; } }   // x < val · val > x
        else { if (val > lims[0] || (val === lims[0] && !cl)) { lims[0] = val; lims[2] = cl; } }
      }
      if (lims[0] > cur[0] || (lims[0] === cur[0] && !lims[2])) { cur[0] = lims[0]; cur[2] = lims[2]; }
      if (lims[1] < cur[1] || (lims[1] === cur[1] && !lims[3])) { cur[1] = lims[1]; cur[3] = lims[3]; }
    }
    if (cur[0] > cur[1]) return null;
    var pieces = [cur];
    excl.forEach(function (e) {                                                  // #136 cut each excluded value out
      var nx = [];
      pieces.forEach(function (iv) {
        if (e < iv[0] || e > iv[1]) { nx.push(iv); return; }
        if (e === iv[0]) { nx.push([iv[0], iv[1], false, iv[3]]); return; }
        if (e === iv[1]) { nx.push([iv[0], iv[1], iv[2], false]); return; }
        nx.push([iv[0], e, iv[2], false]); nx.push([e, iv[1], false, iv[3]]);
      });
      pieces = nx;
    });
    pieces.forEach(function (iv) { out.push(iv); });
  }
  out.sort(function (x, y) { return x[0] - y[0] || (x[2] ? -1 : 1); });
  var res = [];
  out.forEach(function (iv) {
    var l = res[res.length - 1];
    if (l && (iv[0] < l[1] || (iv[0] === l[1] && (iv[2] || l[3])))) { if (iv[1] > l[1] || (iv[1] === l[1] && iv[3])) { l[1] = iv[1]; l[3] = iv[3]; } }
    else res.push(iv.slice());
  });
  return res;
}
/** The key's set ([["-inf", -2, "open", "open"], …]) in the same shape. */
function msbIvKey_(set) {
  var v = function (x) { return x === '-inf' ? -Infinity : x === 'inf' || x === '+inf' ? Infinity : Number(x); };
  return (set || []).map(function (s) { return [v(s[0]), v(s[1]), s[2] === 'closed' && isFinite(v(s[0])), s[3] === 'closed' && isFinite(v(s[1]))]; });
}
function msbIvMatch_(ans, set, vars, key, one, rootsOk, opt) {
  var a = msbIvParse_(ans, vars), k = msbIvKey_(set);
  if (!a || !k.length || a.length !== k.length) return false;
  var eq = function (x, y) { return x === y || msbSame_(x, y); };
  if (!k.every(function (iv, i) { var b = a[i]; return eq(b[0], iv[0]) && eq(b[1], iv[1]) && (!isFinite(iv[0]) || b[2] === iv[2]) && (!isFinite(iv[1]) || b[3] === iv[3]); })) return false;
  var t = msbIvText_(ans, vars), J = /\s*(?:∪|\bor\b|\bU\b|;)\s*/, A = /\s*(?:\band\b|∩)\s*/, kt = key ? msbIvText_(key) : '', both = /∪|∩|\bor\b|\band\b|\bU\b|;/;
  if (one && k.length === 1 && both.test(t) && !both.test(kt)) return 'one';   // #299 4(e) the item asks for ONE combined inequality
  var same = function (x) { var p = msbIvParse_(x, vars); return !!p && JSON.stringify(p) === JSON.stringify(a); };
  var ors = t.split(J);                                                         // #299 4(e) a part that changes nothing: "z<4 or z≤1", "v≥−2 and v≥1"
  for (var i = 0; one && i < ors.length; i++) {                               // only when the item asks for one inequality (t73: a redundant ∪ part stays right otherwise)
    if (ors.length > 1 && same(ors.filter(function (x, j) { return j !== i; }).join(' or '))) return 'one';
    var ands = ors[i].split(A);
    for (var j = 0; ands.length > 1 && j < ands.length; j++) {
      var o2 = ors.slice(); o2[i] = ands.filter(function (x, m) { return m !== j; }).join(' and ');
      if (!/≠/.test(ands[j]) && same(o2.join(' or '))) return 'one';
    }
  }
  var bounds = function (x) { var out = [];                                     // #299 4(h) the numbers of the answer (not the letters)
    x.split(/\s*(?:∪|\bor\b|\bU\b|;|\band\b|∩)\s*/).forEach(function (c) {
      var m = /^([(\[])\s*([^,]+?)\s*,\s*([^,]+?)\s*([)\]])$/.exec(c.trim());
      (m ? [m[2], m[3]] : c.split(/≤|≥|<|>|≠/)).forEach(function (b) { b = b.trim(); if (b && !/^-?\s*∞$/.test(b)) msbXSplit_(b).forEach(function (y) { out.push(y); }); });
    });
    return out; };
  opt = opt || {};
  if (!opt.mx && bounds(t).some(function (b) { return /^-?\s*\d+\s+\d+\s*\/\s*\d+$|^-?\s*\d+\s*⦃\s*\d+\s*⦄\s*\/\s*⦃\s*\d+\s*⦄$/.test(b.trim()); })) return 'mixed';   // #306 (2g) a mixed number at an end: only where the item accepts one
  if (opt.f && t !== 'ℝ') {                                                     // #306 (2a) the notation the item asks for
    var ineq = /[<>≤≥]/.test(t), br = /[(\[][^,()\[\]]*,[^,()\[\]]*[)\]]/.test(t);
    if (opt.f === 'iv' && (ineq || !br)) return 'ivn';
    if (opt.f === 'ineq' && !ineq) return 'ineq';
  }
  return msbElemsTidy_(bounds(t), kt ? bounds(kt) : [], rootsOk) ? true : 'form';      // x < 6/2, x ≥ 11 − 4: right set, bounds not simplified
}
/** #299 the interval text as msbIvParse_ reads it (normalised; "x ∈" dropped; MathQuill's "x<-2orx>3" spaced). */
function msbIvText_(s, vars) {
  var t = msbSetB_(msbMathNorm_(String(s === undefined || s === null ? '' : s), false), vars && vars.length ? vars : ['x']);   // #306 (2b)
  return t.replace(/^\s*[a-zA-Z]\s*∈\s*/, '').replace(/([\d)\]∞⦄])\s*(or|and)\s*(?=[a-zA-Z(\[\-\d])/g, '$1 $2 ').replace(/\s+/g, ' ').trim();
}
/** #73 two written values are the same number (3√3 = √27, 6.5×10^-2 = 0.065, 34% = 34%); letters → false. */
function msbValEq_(x, y) {
  var v = function (s) { var t = String(s === undefined || s === null ? '' : s).trim(), pc = /%$/.test(t); var n = msbParse_(msbMixed_(msbMathNorm_(t.replace(/%$/, ''), true)), true); if (!n || Object.keys(msbVars_(n)).length) return NaN; return msbEv_(n) * (pc ? 1 : 1); };
  var a = v(x), b = v(y); return isFinite(a) && msbSame_(a, b) && /%$/.test(String(x).trim()) === /%$/.test(String(y).trim());
}
/* ===== #98 (BRAIN §5 #125) answer types "equation" (a line / curve, graded by equivalence) and "coordinate" (points) ===== */
/** "L = R" → {L, R, lt, rt} (ASTs of both sides), letters only from vars (when given). null = not one equation. */
function msbEqSides_(s, vars) {
  var t = msbMathNorm_(String(s === undefined || s === null ? '' : s), false);
  var p = t.split('='); if (p.length !== 2 || !p[0].trim() || !p[1].trim()) return null;
  var L = msbParse_(p[0].trim(), false), R = msbParse_(p[1].trim(), false); if (!L || !R) return null;
  if (vars && vars.length) { var used = Object.keys(msbVars_(L)).concat(Object.keys(msbVars_(R))); if (used.some(function (v) { return vars.indexOf(v) < 0; })) return null; }
  return { L: L, R: R, lt: p[0].trim(), rt: p[1].trim() };
}
/** Same line / curve: (La − Ra) = c·(Lk − Rk) for one non-zero constant c at 8 fixed points (both sides 0 together where the key is 0). */
function msbEqSame_(a, k, vars) {
  var vs = (vars || []).slice(), seen = {}; vs.forEach(function (v) { seen[v] = 1; });
  [a.L, a.R, k.L, k.R].forEach(function (n) { Object.keys(msbVars_(n)).forEach(function (v) { if (!seen[v]) { seen[v] = 1; vs.push(v); } }); });
  if (!vs.length) return false;
  var P = [1.37, -0.73, 2.19, 0.61, -1.83, 3.11, -2.41, 0.29], Q = [0.83, 1.91, -1.27, 2.47, -0.59, -3.07, 1.53, -0.37], c = null, n = 0;
  for (var p = 0; p < 8; p++) {
    var env = {}; vs.forEach(function (v, j) { var Lst = j % 2 ? Q : P; env[v] = Lst[(p + Math.floor(j / 2) * 3) % 8] + Math.floor(j / 2) * 0.11; });
    var fa = msbEv_(a.L, env) - msbEv_(a.R, env), fk = msbEv_(k.L, env) - msbEv_(k.R, env);
    if (!isFinite(fk) || !isFinite(fa)) continue;                             // #136 outside a domain (y = ln x at x < 0): skip the point
    if (Math.abs(fk) <= 1e-9) { if (Math.abs(fa) > 1e-7) return false; continue; }
    var r = fa / fk;
    if (Math.abs(r) < 1e-12) return false;
    if (c === null) c = r; else if (!msbSame_(r, c) && Math.abs(r - c) > 1e-7 * Math.max(1, Math.abs(c))) return false;
    n++;
  }
  return n >= 3;
}
/** One equation answer against {latex, vars, form}: true · false · 'form' (the right line, not the asked form "y=mx+c"). */
function msbEqMatch_(ans, eq) {
  if (!eq) return false;
  var vars = eq.vars && eq.vars.length ? eq.vars : ['x', 'y'];
  var a = msbEqSides_(ans, vars), k = msbEqSides_(eq.latex || '', null);
  if (!a || !k || !msbEqSame_(a, k, vars)) return false;
  var form = String(eq.form || '').replace(/\s+/g, '');
  if (!form) return true;
  var ef = msbEqFm_(form);                                                              // #299 4(c)
  if (ef === 'line_standard') return msbStdLine_(a) ? true : 'form';
  if (ef === 'line_point_slope') return msbPtSlope_(a) ? true : 'form';
  var dep = /^([a-zA-Z])=/.exec(form); dep = dep ? dep[1] : 'y';
  var l = msbUnwrap_(a.L);
  if (!l || l.k !== 'x' || l.n !== dep || msbVars_(a.R)[dep]) return 'form';             // y = … with no y on the right
  if (/^[a-zA-Z]=mx\+c$/.test(form)) {                                                   // y = mx + c: expanded, degree ≤ 1
    var pl = msbPoly_(a.R), ts = [], keys = {}, ok = !!pl;
    var sum = function (n) { return !!n && (n.k === '+' || n.k === '-' || sum(n.a) || sum(n.b)); };
    if (ok) { msbTerms_(a.R, 1, ts); ts.forEach(function (t) { var tp = msbPoly_(t.n), ks = tp ? Object.keys(tp) : null;    // each term: a number or one number × x, no brackets with a sum
      if (!ks || ks.length > 1 || sum(t.n) || (ks[0] && msbDeg_(ks[0]) !== 1) || keys[ks[0] || '']) ok = false; else keys[ks[0] || ''] = 1; }); }
    if (!ok) return 'form';
  }
  return true;
}
/** #299 4(c) the line forms an equation item may ask for: "Ax+By=C" / "standard" → line_standard · "y-y1=m(x-x1)" / "point_slope" → line_point_slope. */
function msbEqFm_(form) {
  var f = String(form || '').replace(/[\s_₁]/g, '').toLowerCase();
  if (f === 'ax+by=c' || f === 'standard' || f === 'standardform') return 'line_standard';
  if (f === 'y-y1=m(x-x1)' || f === 'y-y=m(x-x)' || f === 'pointslope' || f === 'point-slope') return 'line_point_slope';
  return '';
}
/** #299 4(c) standard form Ax + By = C: x / y terms on the left only (each once, no brackets, no number), one whole number on the
 *  right; A, B, C whole numbers with no common factor, A ≥ 0 (B > 0 when A = 0) — the textbook's rule (Glencoe). */
function msbStdLine_(a) {
  var L = msbUngrp_(a.L), R = msbUnwrap_(a.R), rn = R && R.k === 'neg' ? msbUnwrap_(R.a) : R;
  if (!rn || rn.k !== 'n' || !/^\d+$/.test(rn.s) || Object.keys(msbVars_(L)).some(function (v) { return v !== 'x' && v !== 'y'; })) return false;
  if (!msbShape_(L, 'expanded')) return false;
  var P = msbPoly_(L); if (!P || P[''] !== undefined) return false;
  var ks = Object.keys(P); if (!ks.length || ks.some(function (k) { return k !== 'x1' && k !== 'y1'; })) return false;
  var A = P.x1 || 0, B = P.y1 || 0, C = msbEv_(a.R);
  if ([A, B, C].some(function (c) { return Math.abs(c - Math.round(c)) > 1e-9; })) return false;
  if ([A, B, C].reduce(function (g, c) { return msbGcd_(g, c); }, 0) !== 1) return false;
  return A > 0 || (A === 0 && B > 0);
}
/** #299 4(c) point-slope form y − y₁ = m(x − x₁): left y ± a number (or y), right m(x ± a number) with m a number or fraction
 *  (or m·x when x₁ = 0), the bracket NOT multiplied out. Any point of the line is fine (the line was checked first). */
function msbPtSlope_(a) {
  var PL = msbPoly_(a.L); if (!PL || Math.abs((PL.y1 || 0) - 1) > 1e-12 || Object.keys(PL).some(function (k) { return k !== 'y1' && k !== ''; })) return false;
  if (msbTerms_(a.L).length > 2) return false;
  var fs = msbFactors_(msbUngrp_(a.R)).f, pars = 0, xs = 0, ok = true;
  fs.forEach(function (f) {
    f = msbUngrp_(f); var vs = Object.keys(msbVars_(f));
    if (!vs.length) { if (!isFinite(msbEv_(f))) ok = false; return; }
    if (f.k === 'x' && f.n === 'x') { xs++; return; }
    if (f.k === 'par') { var p = msbPoly_(f.a); if (!p || Math.abs((p.x1 || 0) - 1) > 1e-12 || Object.keys(p).some(function (k) { return k !== 'x1' && k !== ''; }) || msbTerms_(f.a).length !== 2) ok = false; else pars++; return; }
    ok = false;
  });
  return ok && pars + xs === 1;
}
/** #111 (BRAIN §5 #127) a list of equations (two line equations…): split at top-level commas / ";" / "and"; each answer
 *  matches one key equation by equivalence (msbEqMatch_), any order unless "ordered"; right line in the wrong form → 'form'. */
function msbEqListMatch_(ans, eqs, ordered) {
  var t = String(ans === undefined || ans === null ? '' : ans).replace(/\\text\s*\{\s*(and|or)\s*\}/g, ';').replace(/\s+(and|or)\s+/gi, ';');
  var a = [], cur = '', d = 0;
  for (var i = 0; i < t.length; i++) { var c = t.charAt(i); if (c === '(' || c === '{' || c === '[') d++; else if (c === ')' || c === '}' || c === ']') d--;
    if ((c === ',' || c === ';') && !d) { a.push(cur.trim()); cur = ''; } else cur += c; }
  a.push(cur.trim());
  if (!eqs || !eqs.length || a.length !== eqs.length || a.some(function (x) { return !x; })) return false;
  var used = [], form = false;
  for (var k = 0; k < eqs.length; k++) {
    var hit = -1;
    for (var j = 0; j < a.length; j++) {
      if (used[j] || (ordered && j !== k)) continue;
      var r = msbEqMatch_(a[j], eqs[k]); if (r === true) { hit = j; break; } if (r === 'form' && hit < 0) hit = j + 1000;
    }
    if (hit < 0) return false;
    if (hit >= 1000) { form = true; hit -= 1000; }
    used[hit] = true;
  }
  return form ? 'form' : true;
}
/** Points written as "(3, −2)", "(3,-2), (1, 4)", "3, -2" (one point without brackets) → [["3","-2"], …] (texts). null = unreadable. */
function msbPts_(s) {
  var t0 = String(s === undefined || s === null ? '' : s).replace(/\\left|\\right/g, '');
  t0 = t0.replace(/\\begin\s*\{[pbv]?matrix\}([\s\S]*?)\\end\s*\{[pbv]?matrix\}/g, function (m, b) { return '(' + b.split(/\\\\|&/).map(function (x) { return x.trim(); }).join(', ') + ')'; });   // #136 column vector (4 \\ -1) = (4, -1)
  var t = msbMathNorm_(t0, true).replace(/\)\s*(and|;)\s*\(/g, '), (').trim();
  if (!t) return null;
  var pts = [], d = 0, cur = '', inP = false, rest = '';
  for (var i = 0; i < t.length; i++) {
    var ch = t.charAt(i);
    if (ch === '(' ) { if (d === 0) { inP = true; cur = ''; d = 1; continue; } d++; }
    else if (ch === ')') { d--; if (d === 0 && inP) { pts.push(cur); inP = false; continue; } if (d < 0) return null; }
    if (inP) cur += ch; else rest += ch;
  }
  if (d !== 0) return null;
  if (!pts.length) pts = [t];                                                            // "3, -2" = one point
  else if (rest.replace(/[\s,]/g, '')) return null;                                      // only commas between the points
  var out = pts.map(function (p) { return msbSplit_(p).map(function (x) { return x.trim(); }); });
  return out.some(function (p) { return p.length < 2 || p.some(function (x) { return x === ''; }); }) ? null : out;
}
/** One value of a point: rounded like the item (msbNumMatch_) or the same exact value (3/2 = 1.5, 2√3 = √12). */
function msbPtVal_(a, k, r) {
  var ap = String(a).replace(/⦃|⦄/g, function (c) { return c === '⦃' ? '(' : ')'; }), kp = String(k);
  return (/^-?[\d.]+$/.test(ap) && msbNumMatch_(ap, kp, r || 'exact')) || msbValEq_(ap, kp);
}
/** Coordinate answer against key points [[x, y], …] (texts): every point matched once, any order unless ordered. */
function msbCoordMatch_(ans, kpts, r, ordered, rootsOk) {
  var a = msbPts_(ans); if (!a || !kpts || a.length !== kpts.length) return false;
  var one = function (p, q) { return p.length === q.length && q.every(function (kv, i) { return msbPtVal_(p[i], kv, r); }); };
  var ok;
  if (ordered) ok = kpts.every(function (q, i) { return one(a[i], q); });
  else { var used = []; ok = kpts.every(function (q) { for (var j = 0; j < a.length; j++) if (!used[j] && one(a[j], q)) { used[j] = true; return true; } return false; }); }
  if (!ok) return false;
  return msbElemsTidy_(a, kpts, rootsOk) ? true : 'form';                              // #299 4(f) (−3, 11+27), (6/4, −20): right value, not simplified
}
/** #299 4(f) every value of the answer has no work left (msbSimpleVal_) — judged only when every value of the key has none
 *  either (a key written as a formula is never a reason to refuse an answer). a / k: lists or lists of points (texts). */
function msbElemsTidy_(a, k, rootsOk) {   // rootsOk: √12 for 2√3 is fine (#269: surds by value unless the stem asks for simplest form)
  var flat = function (x) { return [].concat.apply([], x.map(function (y) { return Array.isArray(y) ? y : [y]; })); };
  var kf = flat(k).map(String); if (!kf.length || !kf.every(function (x) { return msbSimpleVal_(x); })) return true;
  return flat(a).every(function (x) { return msbSimpleVal_(String(x), rootsOk); });
}
var ANS_MAX_ = 200;                                                             // #73: an answer in LaTeX ((-∞,-2)∪(3,∞) …) is longer than 80
var FORM_MSG_ = 'Right value — now write it in simplest form.';                 // #73 (BRAIN §5 #95)
var FORM_MSG_LINE_ = 'Right line — now write it as y = mx + c.';                // #102 (BRAIN §5 #127, answer to #98 q4)
var FORM_MSG_PI_ = 'Give your answer in terms of π.';                           // #111 (BRAIN §5 #127)
/** #111 the stem asks for π in the answer: "in terms of π", "a multiple of π", "in the form a + kπ" / "…π". */
function piAsked_(q) {
  var s = String((q && q.stem_html) || '').replace(/<[^>]+>/g, ' ').replace(/\\\(|\\\)/g, '').replace(/\\pi/g, 'π').replace(/\s+/g, ' ');
  return /in terms of\s*π|multiple of\s*π|in the form[^.]{0,40}π/i.test(s);
}
/** #102 the "right value, not the asked form" message for this question: equation items with "form": "y=mx+c" get their own;
 *  #111 a list of lines in y = mx + c, and "in terms of π" items, too. */
function formMsg_(q, gx) {
  if (gx && gx.pi) return FORM_MSG_PI_;
  if (gx && gx.fm) return msbFormText_(gx.fm);                                // #257 the item's own form (single power, surd, ordinary number, "1,5" …)
  var a = (q && q.answer) || {}, line = function (f) { return /^[a-zA-Z]=mx\+c$/.test(String(f || '').replace(/\s+/g, '')); };
  if (a.type === 'equation' && line(a.form)) return FORM_MSG_LINE_;
  if (a.type === 'list' && (a.items || []).some(function (x) { return x && x.type === 'equation' && line(x.form); })) return FORM_MSG_LINE_;
  return FORM_MSG_;
}
/** #85 an answer with the right value but not the asked form (assignments: counted wrong at Submit; the review says why). */
function formOnly_(q, ans) { try { return !!(q && ans && gradeItem_(q, ans).form); } catch (e) { return false; } }
/** #306 the ONE server entry point: a library question + the typed answer → msbGradeX_ {ok, form, fm, …}. Practice (every mode:
 *  own practice, Learn new, sets, placement, Mixed, Smart, Practice with teacher, adaptive homework, review / retry), homework
 *  Submit (hwGrade_, also a Daily goal set closed at the end of its period), the homework fix and the review notes all call this;
 *  the page copies call msbGradeX_ on the same spec (encKey_). An assignment has no retry: a "form" answer counts wrong at Submit. */
function gradeItem_(q, ans) { return msbGradeX_(answerSpec_(q), ans); }
/** #73 graded with the "simplest form" state: {ok, form} (form = right value, not the asked form → the try is not used up). */
/** #111 the question says "in terms of π" (spec.pt): a decimal that rounds the right value (3 s.f. or better) → 'form'
 *  ("Give your answer in terms of π.", the try is not used); the π answer itself is graded as before. */
function msbPiForm_(answer, spec) {
  var ok = spec.y === 'exact' ? msbExactMatch_(answer, spec.x) : msbGradeCore_(spec, answer);
  if (ok === true || ok === 'form') return ok;
  var t = String(answer).replace(/−/g, '-').replace(/\s+/g, '').replace(/(cm|mm|km|m)(²|³|\^\{?[23]\}?)?$|units?$/, '');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return false;
  var v = NaN;
  if (spec.y === 'exact') { var k = msbParse_(msbMathNorm_(spec.x.latex || '', true), true); v = k ? msbEv_(k) : NaN; if (!isFinite(v)) v = Number(spec.x.value); }
  else { var pv = msbPiVal_(spec.k[0]); if (pv) { v = 0; Object.keys(pv).forEach(function (p) { v += pv[p] * Math.pow(Math.PI, Number(p)); }); } }
  if (!isFinite(v) || v === 0) return false;
  var x = Number(t), dp = (t.split('.')[1] || '').length, sig = String(Math.abs(x)).replace('.', '').replace(/^0+/, '').length;
  return sig >= 3 && Math.abs(x - v) <= 0.5 * Math.pow(10, -dp) + 1e-9 ? 'pi' : false;
}
/** #123 an answer equals one "accepted" value: same number (0.25 = .25 = 0.250) or the same text (spaces, case, − ignored). */
function msbAccEq_(answer, acc) {
  var n = function (v) { return String(v === undefined || v === null ? '' : v).replace(/−/g, '-').replace(/\s+/g, '').toLowerCase(); };
  var a = n(answer), b = n(acc); if (!a) return false;
  if (a === b) return true;
  var x = msbParseNum_(answer), y = msbParseNum_(acc);
  if (x !== null && y !== null) return isFinite(x.v) && isFinite(y.v) && !/\/|frac/.test(a) === !/\/|frac/.test(b) && Math.abs(x.v - y.v) <= 1e-12 * Math.max(1, Math.abs(y.v));
  return y === null && msbValEq_(answer, acc);                                  // an accepted expression (\\sqrt{41}) by value
}
function msbGradeX_(spec, answer) {
  answer = msbUnitStrip_(spec, answer);                                       // #239 add-on
  if (!spec || answer === undefined || answer === null || String(answer).trim() === '') return { ok: false, form: false };
  var tk = msbTypedOk_(spec, answer);                                          // #306 (2d, 2e, 2i) a wrong variable letter in front / a unit that is not the item's
  if (tk === false) return { ok: false, form: false };
  if (tk === true && spec.uu !== undefined) answer = msbUnitsOff_(spec, answer);   // the item's own unit, however typed (\text{cm}, centimetres, ^{\circ}): read once, then graded as before
  if (tk === 'nounit') { var s2 = {}; for (var kk in spec) s2[kk] = spec[kk]; s2.uu = undefined; var g2 = msbGradeX_(s2, answer); return g2.ok || g2.form ? { ok: false, form: true, fm: 'no_unit' } : g2; }   // the right number with a unit the item does not have: "type the number only" 
  var r, fm0 = '';
  if ((spec.y === 'pi_expr' || spec.y === 'exact') && spec.pt) { r = msbPiForm_(answer, spec); if (r === true && spec.y === 'pi_expr' && !spec.k.some(function (k) { return msbElemsTidy_([answer], [k], !spec.sq); })) r = 'form'; }   // #111 "in terms of π" · #299 4(f) 8π/6
  else if (spec.y === 'exact') {
    r = msbExactMatch_(answer, spec.x); if (r === false && spec.rt && msbRatio_(answer, spec.x.latex)) r = true;   // #298 1:2
    if (r === true && spec.cl && !msbSimpleVal_(msbBare_(answer), !spec.sq)) r = 'form';   // #306 (2j) 18π + 78π, 5 + 15: right value, not collected
    if (spec.pn && typeof r === 'string' && r.indexOf('simp:') === 0) r = 'form';   // #306 (2h) 40/2 for the whole-number key 20: a calculation, not the number
  }
  else if (spec.y === 'xlist') r = msbXListMatch_(answer, spec.xi, !!spec.o);
  else if (spec.y === 'interval') { r = msbIvMatch_(answer, spec.iv, spec.vars, spec.k[0], !!spec.one, !spec.sq, { mx: spec.mx, f: spec.ivf }); var IVF = { one: 'one_inequality', mixed: 'mixed_bounds', ivn: 'interval_notation', ineq: 'inequality' }; if (IVF[r]) { fm0 = IVF[r]; r = 'form'; } }   // #299 4(e) · #306 (2a, 2g)
  else if (spec.y === 'equation') { r = msbEqMatch_(answer, spec.eq); if (r === 'form') fm0 = msbEqFm_(spec.eq.form); }   // #98 · #299 4(c)
  else if (spec.y === 'eqlist') { r = msbEqListMatch_(answer, spec.eqs, !!spec.o); if (r === 'form') fm0 = (spec.eqs || []).map(function (x) { return msbEqFm_(x.form); }).filter(String)[0] || ''; }   // #111
  else if (spec.y === 'coord') r = msbCoordMatch_(answer, spec.pts, spec.r, !!spec.o, !spec.sq);   // #98
  else {
    if (spec.t === 'num' && (!spec.y || spec.y === 'range') && msbDecComma_(answer)) return { ok: false, form: true, fm: 'decimal_comma' };   // #257 "1,5": not read, the try is not used
    var okn = msbGradeCore_(spec, answer);
    if (okn && (spec.y === 'list' || spec.y === 'pi_list') && !spec.k.some(function (k) { return msbElemsTidy_(msbSplit_(msbRatioList_(answer) || msbOuterPar_(answer, k)), msbSplit_(k), !spec.sq); })) return { ok: false, form: true };   // #299 4(f) 5(2^{14}−1), 2π/(3/4), 2π/12 in a list: right value, not simplified (an accepted list written that way stays right)
    if (okn && spec.y === 'pi_expr' && !spec.k.some(function (k) { return msbElemsTidy_([answer], [k], !spec.sq); })) return { ok: false, form: true };   // #299 4(f) 2π/12 for π/6
    if (okn && spec.t === 'num' && !spec.y && msbAccTyped_(spec, answer)) return { ok: true, form: false };   // #277 an accepted alternative typed as listed (3/2 for 1.5) is never a "form" retry
    if (okn && spec.pn && !spec.y && !(msbParseNum_(msbBare_(answer)) && !/\/|frac|÷/.test(msbBare_(answer))) && !msbSimpleVal_(msbBare_(answer), false)) return { ok: false, form: true, fm: /^\s*-?\s*(\d+\s*\/\s*\d+|\\[dt]?frac\s*\{\s*\d+\s*\}\s*\{\s*\d+\s*\})\s*$/.test(msbBare_(answer)) ? '' : 'plain_number' };   // #306 (2h) 40/2, 5 + 15, √49 for 20 / 7: a calculation, not the number (a fraction in lowest terms such as 11/2 for 5.5 stays right)
    if (okn && spec.t === 'num' && !spec.y) { var ur = msbUnrounded_(spec, answer); if (ur) return { ok: false, form: true, fm: ur }; }   // #275 right value, not rounded yet
    if (spec.pf && spec.t === 'num' && !spec.y) {                              // #257 "Write as an ordinary number" / "Evaluate": 3×10², (−7)⁶ are the question typed back
      if (okn && !msbPlainOk_(answer, spec.pf === 'integer', spec.pf === 'decimal')) return { ok: false, form: true, fm: spec.pf };
      if (!okn && (Array.isArray(spec.k) ? spec.k : [spec.k]).some(function (k) { return msbValEq_(answer, k); })) return { ok: false, form: true, fm: spec.pf };
    }
    if (!okn && spec.ex === 2 && !spec.y && spec.k.some(function (k) { return msbExprEq_(answer, k); })) return { ok: false, form: true, fm: 'plain_number' };   // #298 "Work out 2³": 2³ or 2×4 typed back is the question, not the answer
    var sn = okn && spec.t === 'num' ? msbSimpNote_(spec, answer) : '';
    if (sn) return { ok: true, form: false, simp: sn };                        // #247 6/10 for a fraction key: right + "simplify to 3/5"
    var sfn = okn ? msbSfNote_(spec, answer) : '';                             // #257 "8" for 8.00 (3 s.f.): right + "3 s.f. = 8.00"
    return sfn ? { ok: true, form: false, sfn: sfn } : { ok: okn, form: false };
  }
  if (r !== true && spec.y === 'coord' && spec.acc && spec.acc.some(function (x) { var p = msbPts_(x); return !!p && msbCoordMatch_(answer, p, 'exact', !!spec.o, !spec.sq) === true; })) r = true;   // #130 accepted point sets (any order unless ordered)
  if (r !== true && spec.acc && spec.acc.length && spec.acc.some(function (x) { return r === 'form' && spec.x && (spec.x.ls || spec.x.form === 'simplest_fraction') ? msbFracTxt_(x).replace(/\s+/g, '') === msbFracTxt_(answer).replace(/\s+/g, '') : msbAccEq_(answer, x); })) r = true;   // #123 the file's "accepted" (MS decimals) for exact / interval / list items
  if (typeof r === 'string' && r.indexOf('simp:') === 0) return { ok: true, form: false, simp: r.slice(5) };   // #247 right, not in lowest terms
  var fm = r === 'form' ? fm0 : '';
  if (r === 'form' && spec.y === 'exact' && spec.x) {                         // #257 which form the item asks for: the page and the server say the same words
    var xf = spec.x.form || '', xs = spec.x.shape || '';
    fm = /^(single_power|surd_simplified|plain_number|integer|simplest_fraction|standard_form|expanded|factorised)$/.test(xf) ? xf : xf === 'fraction' && spec.x.ls ? 'simplest_fraction' : /^(expanded|factorised|positive_exponents)$/.test(xs) ? xs : '';
  }
  return fm ? { ok: false, form: true, pi: false, fm: fm } : { ok: r === true, form: r === 'form' || r === 'pi', pi: r === 'pi' };   // #111 pi: a decimal for an "in terms of π" question
}

var GRADE_SHARED_ = [msbUnitsOff_, msbSetB_, msbUnitFam_, msbUnitTok_, msbUnitOk_, msbPreLet_, msbBare_, msbTypedOk_, msbIvText_, msbEqFm_, msbStdLine_, msbPtSlope_, msbSimpleVal_, msbElemsTidy_, msbOuterPar_, msbRatioList_, msbFracTxt_, msbRatio_, msbExprEq_, msbAccTyped_, msbC3_, msbUnrounded_, msbTxtEq_, msbVulgar_, msbDecComma_, msbSfNote_, msbPlainOk_, msbSurdTerm_, msbSurdTidy_, msbPowOk_, msbFormText_, msbUnitStrip_, msbMathNorm_, msbTok_, msbParse_, msbEv_, msbVars_, msbSame_, msbEquiv_, msbGcd_, msbUnwrap_, msbUngrp_, msbFactors_, msbPfMap_, msbTerms_, msbIsInt_, msbIntExp_,
  msbMono_, msbMonoKey_, msbPoly_, msbDeg_, msbIrreducible_, msbShape_, msbOneFrac_, msbSurdOk_, msbFracOk_, msbSimp_, msbTermDec_, msbSimpNote_, msbSfOk_, msbMixed_, msbExactMatch_, msbXSplit_, msbXListMatch_,
  msbAccEq_, msbIvParse_, msbIvKey_, msbIvMatch_, msbValEq_, msbEqSides_, msbEqSame_, msbEqMatch_, msbEqListMatch_, msbPiForm_, msbPts_, msbPtVal_, msbCoordMatch_, msbGradeX_, msbParseNum_, msbRoundSf_, msbRoundDp_, msbNumMatch_, msbPiVal_, msbPiMatch_, msbSplit_, msbListMatch_, msbProofMarks_, msbRangeMatch_, msbGradeCore_, msbGrade_];
/** Source text of the shared grading functions, for the page (Index.html). */
function gradeClientJs_() { return GRADE_SHARED_.map(function (f) { return f.toString(); }).join('\n'); }

/** #275 the rounding the stem asks for: "correct to 3 decimal places" / "2 d.p." → '3dp'; "3 significant figures" / "3 s.f." → '3sf';
 *  "nearest whole number / integer" → 'int'; "nearest tenth / hundredth" → '1dp' / '2dp'; none → ''. */
function stemRound_(html) {
  var t = String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').toLowerCase();
  var m = /(\d)\s*(?:decimal places?|d\.\s?p\.?)/.exec(t); if (m) return m[1] + 'dp';
  m = /(\d)\s*(?:significant figures?|s\.\s?f\.?)/.exec(t); if (m) return m[1] + 'sf';
  if (/nearest (?:whole number|integer)/.test(t)) return 'int';
  if (/nearest tenth/.test(t)) return '1dp';
  if (/nearest hundredth/.test(t)) return '2dp';
  return '';
}
/** #298 the question itself shows an expression worth the key ("Find \\(12\\div6+8\\)"). */
function stemHasValue_(html, key) {
  var m, re = /\\\(([\s\S]*?)\\\)/g, t = String(html || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ');
  while ((m = re.exec(t))) if (m[1].split('=').some(function (x) { return !/^\s*-?[\d.]+\s*$/.test(x) && msbExprEq_(x, key); })) return true;
  return false;
}
/** #298 the question asks for a ratio ("Find the ratio AB : BC"), not a common ratio, a fraction of a whole or a quantity given "in the ratio". */
function ratioAsked_(q) {
  var s = String((q && q.stem_html) || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return /\b(find|write|state|work out|what is|determine|give|calculate|express)\b[^.?]*(?<!common )(?<!in the )\bratio\b/i.test(s) && !/as a (fraction|decimal|percentage)|in the form 1 ?: ?n|= ?_+ ?: ?1/i.test(s);
}
/** #306 (2e, 2i) the unit families an item uses: answer.unit, params.unit, units written with the key / accepted answers, and the
 *  stem + figure text (SVG labels, a picture's alt text): "%", "°", "£", unit words, and short units after a number ("5 cm", "(m)",
 *  "in cm", "km/h"). [] = an item with no unit. */
function itemUnits_(q, keys) {
  var U = {}, add = function (f) { String(f || '').split('+').forEach(function (x) { if (x && x !== 'units') U[x] = 1; }); };
  var a = q.answer || {}, pr = q.params && typeof q.params === 'object' ? q.params : {};
  [a.unit, pr.unit].forEach(function (x) { if (x) add(msbUnitFam_(x) || msbUnitTok_('1 ' + x).u); });
  (keys || []).forEach(function (k) { msbSplit_(String(k)).forEach(function (el) { add(msbUnitTok_(el.replace(/^\s*[a-zA-Zθ]{1,6}\s*=\s*/, '')).u); }); });
  var fg = q.figure && typeof q.figure === 'object' ? ' ' + (q.figure.alt || '') + ' ' + (q.figure.caption || '') : '';
  var t = (String(q.stem_html || '') + fg).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&deg;/g, '°').replace(/&pound;/g, '£').replace(/&euro;/g, '€').replace(/&#37;|&percnt;/g, '%')
    .replace(/\\(?:text|mathrm|operatorname)\s*\{\s*([^{}]*?)\s*\}/g, ' $1 ').replace(/\^\s*\{?\s*\\circ\s*\}?|\\circ|\\degree/g, '°').replace(/\\%/g, '%').replace(/\\\$/g, '$').replace(/\\[,;!: ]/g, ' ');
  if (/%|\bper ?cent|\bpercentage/i.test(t)) add('pct');
  if (/[°º]\s*C\b|\bcelsius\b/i.test(t)) add('degC');
  if (/[°º]\s*F\b|\bfahrenheit\b/i.test(t)) add('degF');
  if (/[°º](?!\s*[CF]\b)|\bdegrees?\b|\bangles?\b|\bbearings?\b|∠|\\angle/i.test(t)) add('deg');
  if (/\bradians?\b/i.test(t)) add('rad');
  if (/£/.test(t)) add('gbp'); if (/\$/.test(t)) add('usd'); if (/€/.test(t)) add('eur');
  (t.match(/\b(millimet(?:re|er)s?|centimet(?:re|er)s?|kilomet(?:re|er)s?|met(?:re|er)s?|miles?|feet|foot|inch(?:es)?|yards?|millilit(?:re|er)s?|lit(?:re|er)s?|grams?|kilograms?|tonnes?|seconds?|minutes?|hours?|days?|weeks?|months?|years?|pounds?|dollars?|euros?)\b/gi) || []).forEach(function (w) { add(msbUnitFam_(w)); });
  (t.match(/(?:\d|\(|\bin\s|\bnearest\s|\bper\s|\/)\s*(?:mm|cm|m|km|mi|ft|yd|ml|l|mg|g|kg|s|sec|min|mins|h|hr|hrs|kmh|kph|mph)(?:²|³|\^2|\^3)?(?![a-zA-Z])/g) || []).forEach(function (x) {
    var m = /(mm|cm|m|km|mi|ft|yd|ml|l|mg|g|kg|s|sec|min|mins|h|hr|hrs|kmh|kph|mph)(?:²|³|\^2|\^3)?$/.exec(x); if (m) add(msbUnitFam_(m[1])); });
  return Object.keys(U).sort();
}
/** #306 (2d) the letters a student may write in front of the answer ("x = 4"): the box label (params.prefix), the letters written with
 *  the key / accepted answers, the letters of the stem's maths and figure labels, and "find x" / "angle x" in the words.
 *  '' = none known → not judged. */
function itemLetters_(q, keys) {
  var L = {}, add = function (c) { if (c) L[String(c).toLowerCase()] = 1; };
  var pr = q.params && typeof q.params === 'object' ? q.params : {};
  if (pr.prefix) add(msbPreLet_(String(pr.prefix).replace(/\\\(|\\\)/g, '') + ' 0'));
  (keys || []).forEach(function (k) { msbSplit_(String(k)).forEach(function (el) { add(msbPreLet_(el)); }); });
  var G = { theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', phi: 'φ' }, h = String(q.stem_html || ''), m, re = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
  while ((m = re.exec(h))) {
    var x = String(m[1] || m[2] || '').replace(/\\(?:text|mathrm|operatorname|mbox)\s*\{[^{}]*\}/g, ' ').replace(/\\(theta|alpha|beta|gamma|phi)\b/g, function (z, w) { return ' ' + G[w] + ' '; })
      .replace(/\\[a-zA-Z]+/g, ' ').replace(/(arcsin|arccos|arctan|sin|cos|tan|sec|csc|cot|log|ln|exp|lim|max|min)/g, ' ');
    (x.match(/[a-zA-Zθαβγφ]/g) || []).forEach(add);
  }
  var sv; re = /<text[^>]*>([\s\S]*?)<\/text>/g;
  while ((sv = re.exec(h))) (sv[1].replace(/<[^>]+>/g, ' ').match(/(?:^|[^a-zA-Z])([a-zA-Zθ])(?![a-zA-Z])/g) || []).forEach(function (z) { add(z.slice(-1)); });
  var w = h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\\(([\s\S]*?)\\\)/g, ' ');
  (w.replace(/&[a-z]+;/g, ' ').match(/(?:^|[^a-zA-Z'’&\\])[a-zA-Zθ](?![a-zA-Z'’])/g) || []).forEach(function (z) { var c = z.slice(-1); if (!/^[aAI]$/.test(c)) add(c); });   // letters in the words too ("x-intercept", "f(x)", "Find y")
  (w.match(/\b(?:find|value of|solve for|angle|side|length|unknown|letter|variable)\s+([a-zA-Zθ])\b(?!')/gi) || []).forEach(function (z) { add(z.slice(-1)); });
  return Object.keys(L).sort().join('');
}
/** Answer spec of a library question (Sheet key wins over the file, see Library.gs libQuestions_). */
function answerSpec_(q) {
  if (q.type === 'proof_fill') return { t: 'proof', k: [String(q.key || (q.proof && q.proof.blanks || []).map(function (b) { return b.key; }).join('|'))], r: '', u: '' };   // #57
  var t = (q.type || 'mcq') === 'mcq' ? 'mcq' : 'num';
  var k = Array.isArray(q.key) ? q.key.slice() : (q.key === undefined || q.key === null || q.key === '' ? [] : [q.key]);
  (q.accepted || []).forEach(function (a) { if (k.indexOf(a) < 0) k.push(a); });
  var a = q.answer || {};
  var o = { t: t, k: k.map(String), r: a.round || (t === 'num' ? 'exact' : ''), u: a.unit || '' };
  var pr = q.params && typeof q.params === 'object' ? q.params : {};
  if (t === 'num' && (pr.unit || a.unit)) o.pu = String(pr.unit || a.unit).slice(0, 20);   // #239 add-on: the item's own unit is accepted after the answer · #257 the label after the box
  if (t === 'num' && pr.prefix) o.pp = String(pr.prefix).slice(0, 20);      // #257 (§5 #259) the label before the box ("f(x) =", "uₙ =", "€"): typed again by the student → dropped
  if (t === 'num' && !o.u && pr.unit) o.u = String(pr.unit).slice(0, 20);
  if (t === 'num' && /^(plain_number|integer|decimal)$/.test(a.form || '') && !/^(exact|list|pi_expr|pi_list|interval|equation|coordinate|range)$/.test(a.type || '')) o.pf = a.form;   // #257 · #271 decimal
  if (t === 'num' && (!a.form || a.form === 'plain_number') && !/^(exact|list|pi_expr|pi_list|interval|equation|coordinate|range)$/.test(a.type || '') &&
      /\bas a decimal\b|\bin decimal form\b|\bto decimal form\b|\b(?:in)?to a decimal\b|\binto decimal form\b|\bas a decimal number\b/i.test(String(q.stem_html || '')) && /^-?\d*\.?\d+$/.test(String(o.k[0] || ''))) o.pf = 'decimal';   // #271 "write as a decimal": 70 8/10 is the value, not the asked form
  if (t === 'num' && !a.type && o.r === 'exact' && o.k.length) {             // #275 (APP_PENDING 44, 45) exact decimal keys
    var kn = msbParseNum_(o.k[0]);
    if (kn && kn.dec !== 99 && kn.dec > 0) {
      var lng = kn.dec >= 4, sr = lng ? stemRound_(q.stem_html) : '';
      if (sr) o.r = sr;                                                      // a long key + "to 3 d.p." in the stem: the stem's rule
      else if (kn.sf > 3 && (lng || String(q.exam || '') === '0580' || /^X0580/.test(String(q.qid || '')))) o.c3 = 1;   // 3 s.f. or better also right
    }
  }
  if (t === 'num' && /^(list|pi_expr|pi_list)$/.test(a.type || '') && a.item_type !== 'exact') o.y = a.type;   // #36 answer types
  if (t === 'num' && !o.y && !o.pf && !o.c3 && o.r === 'exact' && !/^(exact|list|pi_expr|pi_list|interval|equation|coordinate|range)$/.test(a.type || '') && o.k.length && msbParseNum_(o.k[0])) {   // #298 a typed fraction / expression equal to the key
    var sx = String(q.stem_html || '').replace(/<[^>]+>/g, ' ');
    if (!stemRound_(q.stem_html) && !/\bdecimal\b|\bround(ed|ing)?\b|\bnearest\b|\bestimate\b|standard form|scientific notation|ordinary number|whole number|\binteger\b/i.test(sx)) o.ex = /\b(work out|evaluate|calculate|simplify|compute|find the value of|write down the value of|convert|write .{0,40} as)\b|\bwhat is\s*(\\\()?\s*[-−\d(]/i.test(sx) || stemHasValue_(q.stem_html, o.k[0]) ? 2 : 1;
  }
  if (t === 'num' && ratioAsked_(q) && /\/|frac/.test(String(a.latex || o.k[0] || '')) && (!a.type || a.type === 'num' || a.type === 'exact')) o.rt = 1;   // #298 "find the ratio", key 1/2: 1:2 too
  if (o.y && /list$/.test(o.y) && a.ordered === true) o.o = 1;              // #63: lists are unordered unless answer.ordered = true
  if (/simplest|simplif/i.test(String(q.stem_html || ''))) o.sq = 1;            // #299 4(f) + #269: an unsimplified surd (√12) counts as worked only when the stem asks for simplest form
  if (o.y === 'list' && ratioAsked_(q) && (a.items ? a.items.length : msbSplit_(o.k[0] || '').length) >= 2) o.rl = 1;   // #299 4(g) a ratio kept as a list: 1:2 too
  if (t === 'num' && /^(exact|interval)$/.test(a.type || '') || (a.type === 'list' && a.item_type === 'exact')) {   // #73
    var ra = /rationali[sz]e/i.test(String(q.stem_html || '')) ? 1 : /simplest|simplif/i.test(String(q.stem_html || '')) ? 2 : 0;   // #299 4(d) a surd asked in simplest form: a rational denominator too (1/√2 → √2/2) — 2 = unless the book's key keeps the root under the bar
    var item = function (x) { var o2 = { form: x.form || 'expression', shape: x.shape || '', latex: String(x.latex || ''), value: x.value, vars: x.vars || a.vars || [], ra: ra }; if (x.value_at || a.value_at) o2.at = x.value_at || a.value_at; return o2; };   // #130 at
    if (a.type === 'exact') { o.y = 'exact'; o.x = item(a); if (!o.x.latex) o.x.latex = o.k[0] || ''; o.k = [o.x.latex]; if (o.x.form === 'fraction' && /simplest|lowest terms|simplif|reduced? form/i.test(String(q.stem_html || ''))) o.x.ls = 1; }   // #247 the stem asks for lowest terms: 6/10 stays "now write it in simplest form"
    else if (a.type === 'interval') { o.y = 'interval'; o.iv = a.set || []; o.vars = a.vars || []; o.k = [String(a.latex || o.k[0] || '')]; if (a.form === 'single_inequality' || a.combined === true) o.one = 1; }   // #299 4(e)
    else { o.y = 'xlist'; o.xi = (a.items || []).map(item); o.k = [o.xi.map(function (x) { return x.latex; }).join(', ')]; if (a.ordered === true) o.o = 1; }   // #299 4(f) the order holds when the items carry a form
    o.r = '';
  }
  if (o.y === 'list' && (a.items || []).length && a.items.every(function (x) { return x && x.latex !== undefined && x.type !== 'equation'; })) {   // #130 a key with words ("5 faces, 9 edges"): the items as typed also count
    var bare = a.items.map(function (x) { return String(x.latex); }).join(', '); if (o.k.indexOf(bare) < 0) o.k.push(bare);
  }
  if (o.y && o.y !== 'list' && o.y !== 'pi_expr' && o.y !== 'pi_list' && (q.accepted || []).length) o.acc = q.accepted.map(String);   // #123 kept for exact / interval / xlist (o.k now holds the latex)
  if (t === 'num' && a.type === 'list' && (a.items || []).length && a.items.every(function (x) { return x && x.type === 'equation'; })) {   // #111 a list of equations
    o.y = 'eqlist'; o.eqs = a.items.map(function (x) { return { latex: String(x.latex || ''), vars: x.vars || a.vars || ['x', 'y'], form: x.form || '' }; });
    o.k = [o.eqs.map(function (x) { return x.latex; }).join(', ')]; o.r = ''; if (a.ordered === true) o.o = 1; else delete o.o;
  }
  if (t === 'num' && (a.type === 'pi_expr' || (a.type === 'exact' && /\\pi|π/.test(String(a.latex || o.k[0] || '')))) && piAsked_(q)) o.pt = 1;   // #111 "in terms of π"
  if (t === 'num' && a.type === 'equation') {                                // #98 a line / curve: {latex: "y=2x-3", vars: ["x","y"], form?: "y=mx+c"}
    o.y = 'equation'; o.eq = { latex: String(a.latex || o.k[0] || ''), vars: a.vars || ['x', 'y'], form: a.form || '' }; o.k = [o.eq.latex]; o.r = '';
  }
  if (t === 'num' && a.type === 'coordinate') {                              // #98 points: answer.points [[x, y], …] (or the key "(3, -2), (1, 4)")
    var pts = Array.isArray(a.points) && a.points.length ? a.points.map(function (p) { return p.map(String); }) : (msbPts_(o.k[0] || '') || []).map(function (p) { return p.map(function (x) { return x.replace(/⦃|⦄/g, ''); }); });
    o.y = 'coord'; o.pts = pts; o.r = a.round || 'exact'; if (a.ordered === true || a.display === 'column') o.o = 1;
    if (a.display === 'column') o.d = 'column';                              // #102 a column vector: two boxes stacked, graded as an ordered pair
    o.k = [pts.map(function (p) { return '(' + p.join(', ') + ')'; }).join(', ')];
    if ((q.accepted || []).length) o.acc = q.accepted.map(String);           // #130 (#128) whole other answers, e.g. "(7, -3), (-1.67, 5.67)"
  }
  if (t === 'num' && a.type === 'range') {                                    // #61: [low, high] inclusive; key = the reading shown (optional)
    var g = rangeOf_(q);
    if (g) { o.y = 'range'; o.g = g; if (!o.k.length || (Array.isArray(q.key) && q.key.length === 2 && !a.range && !a.value)) o.k = [g[0] + ' to ' + g[1]]; }
  }
  if (t === 'num') {                                                         // #306 one rule for typed units, letters in front, plain numbers, collected exact answers, intervals
    var all = o.k.concat((q.accepted || []).map(String)).concat(a.latex !== undefined ? [String(a.latex)] : []).concat((a.items || []).map(function (x) { return String(x && x.latex || ''); }));
    var xv = o.y === 'exact' ? (o.x.vars || []).length : o.y === 'xlist' ? (o.xi || []).some(function (x) { return (x.vars || []).length; }) : 0;
    var img = !!(q.figure && typeof q.figure === 'object' && q.figure.type === 'image') || /<img\b/i.test(String(q.stem_html || ''));
    if (!/^(equation|eqlist|interval|coord)$/.test(o.y || '') && !xv) {
      o.uu = itemUnits_(q, all); if (img) o.ui = 1;                           // (2e, 2i)
      var vl = img ? '' : itemLetters_(q, all); if (vl) o.vl = vl;            // (2d)
    }
    var plain = function (x) { return /^\s*[-−]?\s*\d*\.?\d+\s*$/.test(msbBare_(x)); };
    if (!o.y && !o.pf && o.k.length && plain(o.k[0]) && !all.some(function (x) { return /\/|frac|√|sqrt|π|pi\b|\^/.test(x); })) o.pn = 1;   // (2h) the item asks for a number
    if (o.y === 'exact' && !xv) {
      var xf = o.x.form || 'expression', xs = o.x.shape || '';
      if (o.k.length && plain(o.k[0]) && !all.some(function (x) { return /\/|frac/.test(x); })) o.pn = 1;   // (2h) 40/2 for 20
      if ((xf === 'expression' && (!xs || xs === 'expression')) || (xf === 'fraction' && /π|pi|√|sqrt/.test(o.x.latex))) {
        if (msbSimpleVal_(o.x.latex, !o.sq) && msbParse_(msbMathNorm_(o.x.latex, true), true)) o.cl = 1;   // (2j) collected form, judged only when the key is collected itself (surd items keep their own rules)
      }
    }
    if (o.y === 'interval') {
      var ivf = String(a.form || '').toLowerCase().replace(/[\s-]+/g, '_');
      if (/^interval(_notation)?$/.test(ivf)) o.ivf = 'iv'; else if (/^(inequality|inequalities|inequality_notation|set_builder)$/.test(ivf)) o.ivf = 'ineq';   // (2a)
      if (all.some(function (x) { return /(^|[^\d.\/])\d+\s*\\[dt]?frac\s*\{\s*\d+\s*\}\s*\{\s*\d+\s*\}|(^|[^\d.\/])\d+\s+\d+\s*\/\s*\d+/.test(x); })) o.mx = 1;   // (2g) the item accepts mixed numbers
    }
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
function answerText_(q, who) {                                                   // #286 who = the student whose order of choices is on the screen
  var s = answerSpec_(q);
  if (s.t === 'proof') return { label: '', html: proofKeyHtml_(q) };              // #57 the missing cells, in order
  if (s.t === 'mcq') {
    var ch = (q.choices || []).filter(function (c) { return String(c.label).toUpperCase() === String(s.k[0]).toUpperCase(); })[0];
    return { label: mcqShown_(q, s.k[0], who), id: s.k[0], html: ch ? ch.html : '' };   // label = the letter shown, id = the item's own
  }
  var unit = s.u ? (s.u === '°' || s.u === '%' ? s.u : ' ' + s.u) : '';
  if (s.y === 'range') {                                                       // #61 "24 (any answer from 23 to 25)"
    var span = s.g[0] + unit + ' to ' + s.g[1] + unit;
    return { label: '', html: s.k[0] === s.g[0] + ' to ' + s.g[1] ? 'any answer from ' + span : s.k[0] + unit + ' (any answer from ' + span + ')' };
  }
  if (s.y === 'coord' && s.d === 'column' && s.pts.length === 1) { var cv = '\\begin{pmatrix}' + s.pts[0].join('\\\\') + '\\end{pmatrix}'; return { label: '', html: '\\(' + escTex_(cv) + '\\)' + unit, tex: cv }; }   // #102
  var pre = s.pp ? escTex_(s.pp) + ' ' : '';                                   // #257 "f(x) = …", "€ 26 000"
  if (s.y === 'exact' || s.y === 'interval' || s.y === 'xlist' || s.y === 'equation' || s.y === 'coord') return { label: '', html: pre + '\\(' + escTex_(s.k[0]) + '\\)' + unit, tex: s.k[0] };   // #73 in maths · #98
  return { label: '', html: pre + s.k[0] + unit };
}
/** LaTeX inside \( … \) on a page: only < > & need escaping (MathJax reads the text). */
function escTex_(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/** SAT Math Lib #43: a key for the browser, never plain: JSON → UTF-8 → XOR with the salt (attempt|qid) + position → hex.
 *  Only ever for the ONE question the student has open. Obfuscation only — the server re-grades everything that counts. */
function encKey_(obj, salt) {
  var t = unescape(encodeURIComponent(JSON.stringify(obj))), out = '';
  salt = String(salt || 'msb');
  for (var i = 0; i < t.length; i++) { var c = (t.charCodeAt(i) ^ salt.charCodeAt(i % salt.length) ^ (37 + i * 11) % 251) & 255; out += (c < 16 ? '0' : '') + c.toString(16); }
  return out;
}
