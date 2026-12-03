// #77 in the browser (made-up FX1): saves one at a time and in order (a quick 2nd try never overtakes the 1st), a lost reply /
// Google's storage error → a quiet "Saving …" then "Saved ✓" (never an error box, never saved twice), Check can be pressed at
// once after Next (it waits for the key and then grades), zoom on a chart drawn in the question. Shots → SHOTS (T77_*).
const { setup, login, check, summary, shot } = require('./h');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas;
    const tries = aid => gas().table('Tries').filter(r => String(r.attempt_id) === String(aid));
    const att = aid => gas().table('Attempts').find(r => String(r.attempt_id) === String(aid));
    const answer = async (p, right, noCheck) => {
      const k = await p.evaluate(() => S.spec && S.spec.k[0]), mcq = await p.$('#q-card .ch');
      if (mcq) await p.click('#q-card .ch[data-l="' + (right ? k : ['A', 'B', 'C', 'D'].find(x => x !== k)) + '"]'); else await p.fill('#q-num', right ? k : '9.99');
      if (!noCheck) await p.click('#q-check');
    };
    const boxes = p => p.evaluate(() => [...document.querySelectorAll('#msgbox:not(.hidden)')].map(b => b.innerText.replace(/\s+/g, ' ')).join(' | '));
    const saved = p => p.waitForFunction(() => /Saved/.test((document.getElementById('q-sync') || {}).textContent || ''), null, { timeout: 30000 });

    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T01'); await sp.waitForSelector('#scr-home.on');
    await sp.evaluate(() => startSet(['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 10)); await sp.waitForSelector('#q-check:not([disabled])');

    console.log('1. a quick 2nd try while the 1st is still saving (slow Google, 2.5 s a save)');
    E.st.fnLatency.submitTry = 2500; E.st.maxInflight = {};
    let aid = await sp.evaluate(() => S.cur.attempt_id);
    if (await sp.$('#q-card .ch')) { await answer(sp, false); } else { await answer(sp, false); }
    await sp.waitForSelector('#q-fb .fb.no');
    await answer(sp, true); await sp.waitForSelector('#q-fb .fb.ok');
    await saved(sp); await sp.waitForTimeout(300);
    const tr = tries(aid);
    check(E.st.maxInflight.submitTry === 1, 'never two saves at once (max in flight: ' + E.st.maxInflight.submitTry + ')');
    check(tr.length === 2 && tr[0].correct === 'No' && tr[1].correct === 'Yes' && att(aid).result === 'right_2', 'try 1 (wrong) then try 2 (right), in order → right_2 (first-try rule unchanged)');
    check(!(await boxes(sp)), 'no "This question has changed" box');

    console.log('2. the reply is lost once → "Saving …" → saved once');
    E.st.fnLatency.submitTry = 0;
    await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending, aid, { timeout: 15000 });
    aid = await sp.evaluate(() => S.cur.attempt_id);
    E.st.lose = { fn: 'submitTry', n: 1 };
    await answer(sp, true); await sp.waitForSelector('#q-fb .fb.ok');
    await sp.waitForFunction(() => /Saving/.test(document.getElementById('q-sync').textContent), null, { timeout: 5000 }).catch(() => {});
    const mid = await sp.evaluate(() => ({ sync: document.getElementById('q-sync').textContent, fb: document.getElementById('q-fb').innerText }));
    await shot(sp, 'T77_01_saving_quietly_phone');
    await saved(sp); await sp.waitForTimeout(200);
    check(/Saving/.test(mid.sync) && !/Not saved/.test(mid.fb), 'while it retries: "' + mid.sync.trim() + '" under the feedback, no error');
    check(tries(aid).length === 1 && att(aid).result === 'right_1', 'saved once (the resend was recognised): 1 try, right_1');
    check(!(await boxes(sp)), 'no box');

    console.log('3. Google says "reading from storage (DEADLINE_EXCEEDED)" 3 times → quiet retries → saved');
    await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending, aid, { timeout: 15000 });
    aid = await sp.evaluate(() => S.cur.attempt_id);
    E.st.fail = { fn: 'submitTry', n: 3 };
    await answer(sp, true); await sp.waitForSelector('#q-fb .fb.ok');
    await sp.waitForFunction(() => /slow connection/.test(document.getElementById('q-sync').textContent), null, { timeout: 12000 }).catch(() => {});
    const slow = await sp.evaluate(() => document.getElementById('q-sync').textContent);
    await saved(sp);
    check(/Saving … \(slow connection\)/.test(slow), 'after 3 failures: "' + slow.trim() + '"');
    check(tries(aid).length === 1 && !(await sp.$('#q-fb .fb.no')) && !(await boxes(sp)), 'then saved, one try, no error text, no box');

    console.log('4. Next during a slow save → Check can be pressed at once; it grades when the key arrives');
    E.st.fnLatency.submitTry = 3000;
    await sp.click('#q-next'); await sp.waitForFunction(a => S.cur && S.cur.attempt_id && S.cur.attempt_id !== a && !S.cur.pending, aid, { timeout: 15000 });
    await sp.waitForFunction(() => S.pre && S.pre.r && S.pre.from === S.cur.attempt_id, null, { timeout: 8000 });
    const a4 = await sp.evaluate(() => S.cur.attempt_id);
    await answer(sp, true); await sp.waitForSelector('#q-next');
    const q4 = await sp.evaluate(() => S.cur.q.qid), t0 = Date.now(); await sp.click('#q-next');
    await sp.waitForFunction(q => S.cur && S.cur.q.qid !== q, q4);
    const pend = await sp.evaluate(() => ({ p: !!S.cur.pending, dis: document.getElementById('q-check').disabled }));
    check(pend.p && !pend.dis, 'Next → question at once (' + (Date.now() - t0) + ' ms), Check NOT greyed while the key is on its way');
    const k = await sp.evaluate(() => S.cur.q.qid);
    gas().fresh(); const kk = String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(k)).k[0]);
    if (await sp.$('#q-card .ch')) await sp.click('#q-card .ch[data-l="' + kk + '"]'); else await sp.fill('#q-num', kk);
    await sp.click('#q-check');
    const lbl = await sp.evaluate(() => ({ t: document.getElementById('q-check').textContent, p: !!S.cur.pending }));
    await shot(sp, 'T77_02_check_waits_for_key_phone');
    check(lbl.p && /Checking/.test(lbl.t), 'pressed before the key came → "' + lbl.t.trim() + '"');
    await sp.waitForSelector('#q-fb .fb.ok', { timeout: 15000 });
    const a5 = await sp.evaluate(() => S.cur.attempt_id); await saved(sp);
    check(tries(a5).length === 1 && att(a5).result === 'right_1' && tries(a4).length === 1, 'then graded "right" and saved as a first try (and the question before: one try)');
    E.st.fnLatency.submitTry = 0;

    console.log('5. a chart drawn in the question (Statistics: inline SVG) zooms');
    await sp.evaluate(() => { document.querySelector('#q-card .stem').insertAdjacentHTML('beforeend', '<svg id="t77c" viewBox="0 0 420 310" width="420" height="310" role="img" aria-label="cumulative frequency curve" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="10" width="400" height="290" fill="#fff" stroke="#999"/><path d="M20 290 C 150 280, 250 40, 400 20" fill="none" stroke="#0f766e" stroke-width="3"/></svg>'); });
    await sp.click('#t77c'); await sp.waitForSelector('#figz.on #figz-img');
    check(await sp.evaluate(() => document.getElementById('figz-img').src.startsWith('data:image/svg+xml')), 'tap the chart → full screen');
    await shot(sp, 'T77_03_chart_zoom_phone'); await sp.click('#figz-x');
    const errs = E.errors.filter(x => !/status of 503/.test(x));   // the lost reply of step 2 (on purpose)
    check(errs.length === 0, 'no page errors (' + errs.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
