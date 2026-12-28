// #286 browser (made-up FX1): the student's letters read A, B, C … from the top while the saved letter stays the item's own;
// page grade = server grade; the answer line and the teacher's Present / Control show the same order. Shots → SHOTS (T286_*).
const { setup, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, tries = aid => gas().table('Tries').filter(r => String(r.attempt_id) === String(aid));
    const read = (p, sel, at) => p.evaluate(([s, a]) => [...document.querySelectorAll(s)].map(b => ({ l: b.getAttribute(a), s: b.querySelector('.lt').textContent, t: b.children[1].innerText.trim() })), [sel, at]);
    const { gas: g0 } = E.st; g0.fresh(); const ts = g0.call('tsStart', [TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '']);
    check(ts.ok, 'session started');
    const sp = (await E.newPage('phone')).page; await login(sp, E.url, 'FX-T01'); await sp.waitForSelector('#scr-home.on');
    const tp = (await E.newPage('ipad')).page; await login(tp, E.url, TEACHER);
    await sp.evaluate(() => { const b = [...document.querySelectorAll('#scr-home button')].find(x => /teacher|Start|Continue/i.test(x.textContent)); b.click(); });
    await sp.waitForSelector('#q-card .ch'); let ok = 0, moved = 0, n = 0;
    for (let i = 0; i < 3; i++) {
      await sp.waitForSelector('#q-check:not([disabled])'); await sp.waitForFunction(() => S.spec && S.cur && S.cur.attempt_id && !S.cur.pending);
      const aid = await sp.evaluate(() => S.cur.attempt_id), k = await sp.evaluate(() => S.spec.k[0]), c = await read(sp, '#q-card .ch', 'data-l'), w = c.find(x => x.l !== k);
      n++; if (c.some(x => x.s !== x.l)) moved++;
      if (c.map(x => x.s).join('') === 'ABCD'.slice(0, c.length)) ok++;
      await sp.click('#q-card .ch[data-l="' + w.l + '"]'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.no');
      await sp.waitForFunction(() => /Saved/.test(document.getElementById('q-sync').textContent), null, { timeout: 20000 });
      const t = tries(aid)[0]; if (t.answer === w.l && t.answer_shown === w.s && t.correct === 'No' && t.client_said === 'No') ok++;
      if (i === 0) {
        await tp.evaluate(() => openPresent('FX-T01')).catch(() => {}); await tp.waitForSelector('#tp-card .ch', { timeout: 15000 });
        const pc = await read(tp, '#tp-card .ch', 'data-tl');
        check(JSON.stringify(pc.map(x => x.s + x.t)) === JSON.stringify(c.map(x => x.s + x.t)), 'Present shows the same letters and order as the student\'s phone');
        check(await tp.evaluate(l => document.querySelector('#tp-card .ch[data-tl="' + l + '"]').classList.contains('tried'), w.l), 'Present crosses out the choice the student tried');
        await tp.click('#tp-ans'); await tp.waitForSelector('#tp-key:not(.hidden)');
        check((await tp.evaluate(() => document.querySelector('#tp-key b').textContent)) === c.find(x => x.l === k).s, 'Present · Show answer names the letter on the screen');
        await shot(tp, 'T286_01_present'); await shot(sp, 'T286_02_student_phone');
      }
      await sp.click('#q-card .ch[data-l="' + k + '"]'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
      await sp.waitForFunction(() => /Saved/.test(document.getElementById('q-sync').textContent), null, { timeout: 20000 });
      if (i < 2) { await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a, aid); if (!(await sp.$('#q-card .ch'))) break; }
    }
    check(ok === 2 * n && moved > 0, n + ' questions (' + moved + ' in another order): letters A, B, C from the top; saved = the item\'s letter + the letter seen; page = server');
  } finally { await E.close(); }
  summary('t286 e2e');
})().catch(e => { console.error(e); process.exit(1); });
