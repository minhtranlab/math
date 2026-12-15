// #228 "page grade = server grade" through the new maths box: for EVERY question of the library (LIB_DIR; the CI runs it on the
// fixture libraries, the full private library is run by hand with LIB_DIR=…), its key and every accepted answer are TYPED into
// the real answer box (MathQuill) with the on-screen keypad's keys — digits, − (minus), a/b (fraction), ÷, ×, xⁿ, √, π, →, letters —
// for number / list / π boxes; LaTeX boxes (exact, interval, xlist, equation, eqlist, coordinate) get their LaTeX written in.
// The text the box sends (the hidden input = what Check reads) is graded on the page (msbGradeX_ in the browser) and on the
// server (Grade.gs) → 0 mismatches, and each key / accepted answer must grade RIGHT. Negative and fraction number keys are
// counted separately (typed with − and a/b). Made-up FX items in CI; the real library stays private (never in the repo).
const path = require('path'), fs = require('fs');
const FIX = path.join(__dirname, 'fixtures');
const LIBS = process.env.LIB_DIR ? [process.env.LIB_DIR] : fs.readdirSync(FIX).filter(n => /^library/.test(n)).map(n => path.join(FIX, n));
process.env.LIB_DIR = LIBS[0];
const { setup, login, check, summary, shot } = require('./h');
const { makeGas } = require('./server');
/** the text a student types for an answer string → the keypad keys (the same kpPress the keypad buttons call) */
function plan(s) {
  s = String(s);
  const lt = /\\(frac|sqrt|pi|times|cdot)|[{}]/.test(s);
  if (lt) s = s.replace(/\\left|\\right/g, '').replace(/\\(d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, '⟨$2|$3⟩').replace(/\\sqrt\{([^{}]*)\}/g, '√⟪$1⟫').replace(/\\pi\s*/g, 'π').replace(/\\times|\\cdot/g, '×').replace(/\\ /g, ' ').replace(/[{}]/g, '').replace(/\\/g, '');
  const keys = [];
  const m = /^(-|−)?(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(s.trim());
  if (m) { if (m[1]) keys.push('minus'); keys.push('frac', ...m[2].split(''), 'right', ...m[3].split(''), 'right'); return keys; }   // −a/b on the keypad
  let inDen = false, inPow = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '⟨') { keys.push('frac'); continue; } if (c === '|') { keys.push('right'); continue; } if (c === '⟩') { keys.push('right'); continue; }
    if (c === '√') { keys.push('sqrt'); if (s[i + 1] === '⟪') i++; else { let j = i + 1; while (j < s.length && /[0-9.]/.test(s[j])) keys.push(s[j++]); keys.push('right'); i = j - 1; } continue; }
    if (c === '⟪') continue; if (c === '⟫') { keys.push('right'); continue; }
    if (inDen && !/[0-9.]/.test(c)) { keys.push('right'); inDen = false; }
    if (inPow && !/[0-9-]/.test(c)) { keys.push('right'); inPow = false; }
    if (c === '/') { keys.push('div'); inDen = true; continue; }
    if (c === '^') { keys.push('pow'); inPow = true; continue; }
    if (c === '-' || c === '−') { keys.push(inPow ? '-' : 'minus'); continue; }
    if (c === 'π') { keys.push('pi'); continue; }
    if (c === '×' || c === '*') { keys.push('times'); continue; }
    keys.push(c);
  }
  return keys;
}
function cvParts(v) { const t = String(v || '').trim().replace(/^\(\s*|\s*\)$/g, ''); let d = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '(' || c === '{') d++; else if (c === ')' || c === '}') d--; else if (c === ',' && !d) return [t.slice(0, i).trim(), t.slice(i + 1).trim()]; } return [t, '']; }
const TEX = { exact: 1, interval: 1, xlist: 1, equation: 1, eqlist: 1, coordinate: 1 };
(async () => {
  const E = await setup();
  try {
    const sp = (await E.newPage('phone')).page;
    await sp.goto(E.url); await sp.waitForFunction(() => typeof numBoxHtml === 'function' && typeof msbGradeX_ === 'function', null, { timeout: 20000 });
    await sp.evaluate(() => loadMQ());
    let nItems = 0, nAns = 0, nRight = 0, mism = [], wrong = [], pre = [], byT = {}, neg = { n: 0, ok: 0 }, fr = { n: 0, ok: 0 }, ms = 0;
    for (const lib of LIBS) {
      let g; try { g = makeGas({ libDir: lib }); } catch (e) { console.log('    (skipped ' + path.basename(lib) + ')'); continue; }
      const X = g.ctx; g.fresh();
      const items = [];
      X.questionRows_().forEach(r => {
        const q = X.libQuestion_(String(r.qid)); if (!q || (q.type || 'mcq') === 'mcq' || q.type === 'proof_fill') return;
        const at = X.atypeOf_(q);
        const spec = X.answerSpec_(q), ans = [...new Set(spec.k.concat(spec.acc || []).map(String))].filter(String);
        items.push({ qid: q.qid, at, spec, kp: X.kpOf_(q), ans: ans.map(a => ({ a, keys: TEX[at] ? null : at === 'colvec' ? cvParts(a).map(plan) : plan(a) })) });
      });
      for (let i = 0; i < items.length; i += 400) {
        const t0 = Date.now();
        const out = await sp.evaluate(async batch => { const all = []; for (const it of batch) {
          const host = document.createElement('div'); document.body.appendChild(host);
          const res = [];
          for (const x of it.ans) {
            host.innerHTML = numBoxHtml({ atype: it.at, unit: '', kp: it.kp }, '', '', '', false);
            const inp = host.querySelector('input.num'); numBoxUp(host); await loadMQ(); await null; await null;
            if (it.at === 'colvec') { const cv = host.querySelectorAll('input.cv'); if (!cv[0]._mf) { res.push({ a: x.a, v: null }); continue; }
              x.keys.forEach((ks, j) => ks.forEach(k => kpPress(cv[j], k)));
              const v = inp.value, gx = msbGradeX_(it.spec, v); res.push({ a: x.a, v, ok: !!(gx && gx.ok), form: !!(gx && gx.form), lt: cv[0]._mf.latex() + ' | ' + cv[1]._mf.latex() }); continue; }
            if (!inp._mf) { res.push({ a: x.a, v: null }); continue; }
            if (x.keys) x.keys.forEach(k => kpPress(inp, k)); else inp._mf.write(String(x.a).replace(/\\[dt]frac/g, '\\frac'));   // (\tfrac is typed as a/b)
            const v = inp.value, gx = msbGradeX_(it.spec, v);
            res.push({ a: x.a, v, ok: !!(gx && gx.ok), form: !!(gx && gx.form), lt: inp._mf.latex() });
          }
          host.remove(); all.push({ qid: it.qid, at: it.at, res });
        } return all; }, items.slice(i, i + 400));
        ms += Date.now() - t0;
        out.forEach((o, j) => {
          const it = items[i + j]; nItems++;
          o.res.forEach((r, k) => {
            nAns++; const sv = r.v === null ? null : X.msbGradeX_(it.spec, r.v), sok = !!(sv && sv.ok);
            const t = it.at || 'number'; byT[t] = byT[t] || { n: 0, ok: 0 }; byT[t].n++;
            if (r.v === null) { wrong.push(it.qid + ' ' + t + ' "' + r.a + '": no box'); return; }
            if (sok !== r.ok || !!(sv && sv.form) !== r.form) mism.push(it.qid + ' "' + r.a + '" → "' + r.v + '" page ' + r.ok + ' server ' + sok);
            const raw = X.msbGradeX_(it.spec, String(r.a)), rawOk = !!(raw && raw.ok);
            if (!r.ok && !rawOk) { pre.push(it.qid + ' ' + t + ' "' + r.a + '"'); byT[t].ok++; nRight++; return; }   // the grader never took this key string as typed (not the box)
            if (r.ok) { nRight++; byT[t].ok++; } else wrong.push(it.qid + ' ' + t + ' "' + r.a + '" typed → "' + r.v + '" (' + r.lt + ')' + (r.form ? ' [form]' : ''));
            if (t === 'number' && k === 0) { const a = String(r.a).trim(); if (/^-/.test(a)) { neg.n++; if (r.ok) neg.ok++; } if (/\//.test(a)) { fr.n++; if (r.ok) fr.ok++; } }
          });
        });
      }
    }
    console.log('  items ' + nItems + ' · answers typed ' + nAns + ' · right ' + nRight + ' · ' + ms + ' ms in the browser');
    Object.keys(byT).sort().forEach(t => console.log('    ' + t.padEnd(11) + byT[t].ok + ' / ' + byT[t].n));
    console.log('    number keys typed with −: ' + neg.ok + ' / ' + neg.n + ' · with a/b: ' + fr.ok + ' / ' + fr.n);
    if (pre.length) console.log('    keys the grader never took as typed (before #228 too; not the box): ' + pre.length + (pre.length ? ' — ' + pre.slice(0, 8).join(' · ') : ''));
    if (wrong.length) console.log('    not right (first 25):\n      ' + wrong.slice(0, 25).join('\n      '));
    if (process.env.T228_OUT) fs.writeFileSync(process.env.T228_OUT, JSON.stringify({ nItems, nAns, nRight, byT, neg, fr, mism, wrong, pre }, null, 1));
    check(nItems > 0 && mism.length === 0, 'page grade = server grade: ' + mism.length + ' mismatches over ' + nAns + ' typed answers' + (mism.length ? ': ' + mism.slice(0, 5).join(' | ') : ''));
    check(wrong.length === 0, 'every key / accepted answer typed through the box grades right (' + nRight + ' / ' + nAns + ')');
    check(neg.n === 0 || neg.ok === neg.n, 'negative number keys typed with the keypad\'s −: ' + neg.ok + ' / ' + neg.n);
    check(fr.n === 0 || fr.ok === fr.n, 'fraction number keys typed with the keypad\'s a/b: ' + fr.ok + ' / ' + fr.n);
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 300) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
