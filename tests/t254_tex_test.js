// #254-2 (Khang 21/12, TRIG4-SE-M01): MathQuill showed 16 over 3π, the box sent "16/3π" and the grader read (16/3)π → right.
// Now the box's text follows the picture: \frac{16}{3\pi} → 16/(3π) (= 16/(3π), wrong for 16π/3) · \frac{16}{3}\pi → (16/3)π
// (right) · \frac{16\pi}{3} → 16π/3 · (2√3)/3 · mixed numbers; page grade = server grade; the LaTeX goes to Tries.answer_tex.
// Also #253 review 13: an exact list "6/10, 1/7" → right (as 6/10 alone).
const { setup, check, summary } = require('./h');
const { makeGas } = require('./server');
(async () => {
  const E = await setup();
  try {
    const sp = (await E.newPage('phone')).page;
    await sp.goto(E.url); await sp.waitForFunction(() => typeof numBoxHtml === 'function' && typeof msbGradeX_ === 'function', null, { timeout: 20000 });
    await sp.evaluate(() => loadMQ());
    const X = makeGas().ctx;
    const PI = { t: 'num', y: 'pi_expr', k: ['16π/3'] };
    const cases = [   // [atype, keys or LaTeX, expected text, spec, expected right]
      ['pi_expr', ['frac', '1', '6', 'right', '3', 'pi', 'right'], '16/(3π)', PI, false],
      ['pi_expr', ['frac', '1', '6', 'right', '3', 'right', 'pi'], '(16/3)π', PI, true],
      ['pi_expr', ['frac', '1', '6', 'pi', 'right', '3', 'right'], '16π/3', PI, true],
      ['pi_expr', { tex: '\\frac{16}{3\\pi}' }, '16/(3π)', PI, false],
      ['pi_expr', { tex: '\\frac{5}{6}\\pi' }, '(5/6)π', { t: 'num', y: 'pi_expr', k: ['5π/6'] }, true],
      ['pi_expr', { tex: '\\frac{\\pi}{3},\\frac{2\\pi}{3}' }, 'π/3,2π/3', { t: 'num', y: 'pi_list', k: ['π/3, 2π/3'] }, true],
      ['pi_expr', { tex: '\\frac{5}{\\pi}' }, '5/π', { t: 'num', y: 'pi_expr', k: ['5/π'] }, true],
      ['', ['frac', '3', 'right', '4', 'right'], '3/4', { t: 'num', k: ['0.75'], r: 'exact' }, true],
      ['', ['minus', 'frac', '3', 'right', '4', 'right'], '-3/4', { t: 'num', k: ['-0.75'], r: 'exact' }, true],
      ['', { tex: '2\\ \\frac{1}{2}' }, '2 1/2', { t: 'num', k: ['2 1/2'], r: 'exact' }, true],
      ['exact', { tex: '\\frac{2\\sqrt{3}}{3}' }, '\\frac{2\\sqrt{3}}{3}', { t: 'num', y: 'exact', k: ['\\frac{2\\sqrt{3}}{3}'], x: { latex: '\\frac{2\\sqrt{3}}{3}', form: 'expression', vars: [] } }, true],
      ['pi_expr', { tex: '\\frac{2\\sqrt{3}}{3}' }, '(2√3)/3', { t: 'num', y: 'pi_expr', k: ['16π/3'] }, false],
    ];
    const out = await sp.evaluate(async cs => { const r = []; const host = document.createElement('div'); document.body.appendChild(host);
      for (const [at, ks] of cs) { host.innerHTML = numBoxHtml({ atype: at, unit: '' }, '', '', '', false); const inp = host.querySelector('input.num'); numBoxUp(host); await loadMQ(); await null; await null;
        if (Array.isArray(ks)) ks.forEach(k => kpPress(inp, k)); else { inp._mf.latex(ks.tex); }
        r.push({ v: inp.value, lt: inp._mf.latex(), back: mqLatex(inp.value) }); }
      host.remove(); return r; }, cases.map(c => [c[0], c[1]]));
    out.forEach((o, i) => {
      const [at, , want, spec, right] = cases[i];
      const page = await0(sp, spec, o.v), srv = X.msbGradeX_(spec, o.v);
      check(o.v.replace(/\s/g, '') === want.replace(/\s/g, ''), (at || 'number') + ': ' + o.lt + ' → "' + o.v + '" (want ' + want + ')');
      check(!!srv.ok === right, '   graded ' + (srv.ok ? 'right' : 'wrong') + ' against ' + spec.k[0] + (right ? '' : ' (what the screen shows is not the key)'));
      out[i].srv = !!srv.ok;
    });
    const pageOk = await sp.evaluate(xs => xs.map(x => !!msbGradeX_(x.s, x.v).ok), out.map((o, i) => ({ s: cases[i][3], v: o.v })));
    check(pageOk.every((p, i) => p === out[i].srv), 'page grade = server grade (' + pageOk.length + ' answers, 0 mismatches)');
    check(out[0].back.replace(/\s/g, '') === '\\frac{16}{3\\pi}' && out[1].back.replace(/\s/g, '') === '\\frac{16}{3}\\pi', 'the box rewritten from its text keeps the picture: ' + out[0].back + ' · ' + out[1].back);
    // #253 review 13: exact list with an unreduced fraction
    const it = { qid: 'L1', type: 'num', key: '\\frac{3}{5}, \\frac{1}{7}', stem_html: '<p>Find both probabilities.</p>', answer: { type: 'list', item_type: 'exact', items: [{ form: 'fraction', latex: '\\frac{3}{5}' }, { form: 'fraction', latex: '\\frac{1}{7}' }] } };
    const ls = X.answerSpec_(it);
    check(X.msbGradeX_(ls, '6/10, 1/7').ok && X.msbGradeX_(ls, '3/5, 1/7').ok && !X.msbGradeX_(ls, '3/5, 1/8').ok, 'exact list "6/10, 1/7" → right (as 6/10 alone); 1/8 wrong');
    check(!E.errors.length, 'no page errors ' + E.errors.join(' | '));
  } catch (e) { console.log('ERROR', e); check(false, 'exception: ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
function await0() { return null; }
