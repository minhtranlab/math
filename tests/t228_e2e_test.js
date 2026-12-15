// #228 the maths keypad + every answer box typed as maths (made-up library_102).
//  Phone (touch): the phone keyboard never opens (MathQuill's textarea inputmode="none"); the app's keypad docks at the bottom,
//  the box stays above it, the footer (Check …) stays reachable; − and a/b type "-3/4"; digits + Check → graded right; a key on
//  a hardware keyboard hides the keypad until the next tap. Exact box with √, interval box with ∞ ≤ keys. iPad (touch): the
//  keypad. Laptop: no keypad, typing on the keyboard sends exactly the text it sent before ("-3/4", "1/2, 3/4"), the small key
//  row under the box. Next speed (mock) reported. Shots T228_01–06.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_102');
const { setup, login, check, summary, shot, sleep } = require('./h');
const ST = 'FX-T03';
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; }, call = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const keyOf = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const open = async (p, sub) => { await p.evaluate(s => { S.scope = { subskill: s }; openQuestion(); }, sub); await p.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-card .mqans'), null, { timeout: 15000 }); await sleep(250); };
    const tap = async (p, ks) => { for (const k of ks) await p.click('#mkpad [data-kp="' + k + '"]'); };
    const kpOn = p => p.evaluate(() => !!document.querySelector('#mkpad:not(.hidden)'));
    const val = p => p.evaluate(() => document.querySelector('#q-num').value);
    const forceQ = (sub, qid) => { for (let i = 0; i < 12; i++) { const r = call('nextQuestion', ST, { subskill: sub }); if (r.q.qid === qid) return r; X().dataUpdate_('Attempts', X().attemptRow_(ST, r.attempt_id)._row, { status: 'done', result: 'right_1', correct: 'Yes', try1_correct: 'Yes', finished_at: new Date().toISOString() }); } return null; };

    console.log('1. iPhone (touch): the keypad, no phone keyboard, − and a/b');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('#home-list');
    await open(sp, 'STAT.CEN.GROUP');
    check(await kpOn(sp), 'the maths keypad is on screen with the question');
    check(await sp.evaluate(() => { const t = document.activeElement; return t && t.tagName === 'TEXTAREA' && t.getAttribute('inputmode') === 'none'; }), 'the box\'s textarea has inputmode="none" (the phone keyboard does not open)');
    const kb = await sp.evaluate(() => { const k = document.querySelector('#mkpad').getBoundingClientRect(), b = document.querySelector('#q-card .mqans').getBoundingClientRect(), f = document.querySelector('#scr-q .qfoot').getBoundingClientRect(); return { kTop: k.top, bBot: b.bottom, fBot: f.bottom, fTop: f.top }; });
    check(kb.bBot < kb.fTop && kb.fBot <= kb.kTop + 1, 'the box (bottom ' + Math.round(kb.bBot) + ') stays above the footer, the footer (Check, ‹ ›) sits just above the keypad (top ' + Math.round(kb.kTop) + ')');
    await tap(sp, ['minus', 'frac', '3', 'right', '4']);
    check(await val(sp) === '-3/4' && /\\frac\{3\}\{4\}/.test(await sp.evaluate(() => document.querySelector('#q-num')._mf.latex())), '− a/b 3 → 4: the box shows −¾, Check reads "' + await val(sp) + '"');
    await shot(sp, 'T228_01_number_fraction_iphone');
    for (let i = 0; i < 6; i++) await tap(sp, ['bksp']);
    await tap(sp, ['2', 'frac', '5', 'right', '1', '2']);
    const gap = await sp.evaluate(() => { const f = document.querySelector('#q-card .mqans .mq-fraction'); return f ? parseFloat(getComputedStyle(f).marginLeft) : -1; });
    check(await val(sp) === '2 5/12' && gap > 2, '#231 mixed number: 2 then a/b 5/12 → Check reads "' + await val(sp) + '", a small gap before the fraction (' + gap + ' px)');
    await shot(sp, 'T231_mixed_number_iphone');
    for (let i = 0; i < 8; i++) await tap(sp, ['bksp']);
    const q1 = await sp.evaluate(() => S.cur.q.qid), k1 = keyOf(q1);
    await tap(sp, k1.split('').map(c => c === '-' ? 'minus' : c)); await tap(sp, ['check']);
    await sp.waitForSelector('#q-next', { timeout: 10000 });
    check(/fb ok/.test(await sp.innerHTML('#q-fb')), 'the key ' + k1 + ' tapped on the keypad + the keypad\'s Check → right');
    const ns = [];
    for (let i = 0; i < 2; i++) {
      const a0 = await sp.evaluate(() => S.cur.attempt_id), t0 = Date.now(); await sp.click('#q-next');
      await sp.waitForFunction(a => S.cur && S.cur.attempt_id !== a && S.spec && document.querySelector('#q-card .mqans'), a0, { timeout: 15000 }); ns.push(Date.now() - t0);
      const k = keyOf(await sp.evaluate(() => S.cur.q.qid)); await tap(sp, k.split('').map(c => c === '-' ? 'minus' : c));
      await tap(sp, ['check']); await sp.waitForSelector('#q-next', { timeout: 10000 });
    }
    console.log('   Next → the box ready (mock): ' + ns.join(' / ') + ' ms');
    await sp.click('#q-next'); await sp.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-card .mqans'), null, { timeout: 15000 }); await sleep(200);
    await sp.keyboard.press('7');
    check(!(await kpOn(sp)), 'a key on a hardware keyboard hides the keypad');
    await sp.tap('#q-card .mqans'); await sleep(450);
    check(await kpOn(sp), 'tap on the box → the keypad again');

    console.log('2. exact box with √, interval box (∞ ≤ keys)');
    const ex = forceQ('ALG.FRAC.ADDALG', 'FX-Q08');
    await sp.evaluate(r => { S.scope = { subskill: 'ALG.FRAC.ADDALG' }; show('scr-q'); renderQuestion(r); }, ex); await sp.waitForSelector('#q-card .mqans'); await sleep(300);
    await sp.tap('#q-card .mqans'); await sleep(450);
    await tap(sp, ['2', 'sqrt', '3', 'right', '+', 'frac', '1', 'right', '2']);
    check(/2\\sqrt\{3\}\+\\frac\{1\}\{2\}/.test(await val(sp)), 'exact: 2 √3 → + a/b 1 2 → "' + await val(sp) + '" (LaTeX, as before)');
    await shot(sp, 'T228_02_exact_sqrt_iphone');
    const iv = forceQ('STAT.GRA.CUMFREQ', 'FX-Q04');
    await sp.evaluate(r => { S.scope = { subskill: 'STAT.GRA.CUMFREQ' }; show('scr-q'); renderQuestion(r); }, iv); await sp.waitForSelector('#q-card .mqans'); await sleep(300);
    await sp.tap('#q-card .mqans'); await sleep(450);
    const ivKeys = await sp.$$eval('#mkpad .mk-x [data-kp]', b => b.map(x => x.getAttribute('data-kp')));
    check(['inf', 'cup', 'le', 'ge'].every(k => ivKeys.includes(k)), 'interval: extra keys ' + ivKeys.join(' '));
    await tap(sp, ['1', '.', '5', '<', 'h', 'le', '1', '.', '6']);
    check(await sp.evaluate(() => S.cur && msbGradeX_(S.spec, document.querySelector('#q-num').value).ok), 'typed 1.5 < h ≤ 1.6 on the keypad → right (page grader): "' + await val(sp) + '"');
    await shot(sp, 'T228_03_interval_iphone');
    await tap(sp, ['abc']); check(await sp.evaluate(() => document.querySelectorAll('#mkpad .mk-abc [data-kp]').length >= 26), '"abc" → the letter panel (the app\'s own, not the phone keyboard)');
    await tap(sp, ['abc']);

    console.log('3. iPad (touch)');
    const ip = (await E.newPage('ipadt')).page;
    await login(ip, E.url, 'FX-T01'); await ip.waitForSelector('#home-list');
    await open(ip, 'STAT.CEN.GROUP');
    check(await kpOn(ip), 'iPad: the keypad');
    await tap(ip, ['2', '7', '.', '9']);
    await shot(ip, 'T228_04_number_ipad');

    console.log('4. laptop: typing as before, no keypad, the small key row');
    const lp = (await E.newPage()).page;
    await login(lp, E.url, 'FX-T01'); await lp.waitForSelector('#home-list');
    await lp.evaluate(() => { S.scope = { subskill: 'STAT.CEN.GROUP' }; openQuestion(); }); await lp.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-card .mqans'), null, { timeout: 15000 }); await sleep(250);
    check(!(await kpOn(lp)) && (await lp.$$('#q-card .mqkeys .mqk')).length >= 4, 'no keypad on a laptop; the small key row under the box (a/b ×10ⁿ xⁿ π →)');
    await lp.click('#q-card .mqans'); await lp.keyboard.type('-3/4'); await sleep(100);
    check(await val(lp) === '-3/4', 'typing "-3/4" on the keyboard → "' + await val(lp) + '" (as before)');
    for (let i = 0; i < 8; i++) await lp.keyboard.press('Backspace');
    await lp.keyboard.type('1/2, 3/4'); await sleep(100);
    check(await val(lp) === '1/2, 3/4', 'typing "1/2, 3/4" → "' + await val(lp) + '" (a comma ends the fraction)');
    for (let i = 0; i < 12; i++) await lp.keyboard.press('Backspace');
    await lp.keyboard.type('2 5/12'); await sleep(100);
    check(await val(lp) === '2 5/12', 'a mixed number "2 5/12" → "' + await val(lp) + '"');
    await shot(lp, 'T228_05_number_laptop');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 300) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
