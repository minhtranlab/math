// #61 in the browser (made-up FX1 + FX9, three-map Skills): the Calculator button stands out on a "stats" question
// (and not on others), a "range" question graded in the page (inside ✓, outside ✗, the answer as "any answer from …").
// Shots → SHOTS (T61_*).
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_stat');
process.env.SKILLS_FILE = path.join(__dirname, 'fixtures', 'Skills_61.gs');
const { setup, login, check, summary, shot } = require('./h');
(async () => {
  const E = await setup();
  try {
    const hot = p => p.$eval('#scr-q [data-tool="calc"]', b => b.classList.contains('hot') && !/rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\)/.test(getComputedStyle(b).backgroundColor));
    const open = async (p, sub) => { await p.evaluate(x => { S.scope = { subskill: x }; openQuestion(null); }, sub); await p.waitForFunction(x => S.cur && S.cur.q && S.cur.subskill_id !== undefined || (S.cur && document.querySelector('#q-check')), sub); await p.waitForSelector('#q-check'); };

    console.log('phone: stats question');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T01'); await sp.waitForSelector('#scr-home.on .ptree');
    const tops = await sp.evaluate(() => API.homeData(S.code).then(h => h.tree.map(t => t.name || t.topic_name || t.id)));
    check(tops.some(t => /Statistics/.test(t)) && tops.some(t => /Trigonometry/.test(t)), 'Home tree topics (with questions): ' + tops.join(' · '));
    await open(sp, 'STAT.SPR.SD');
    check(await hot(sp), 'standard deviation (calculator: stats) → the Calculator button stands out');
    check(/Desmos/.test(await sp.$eval('#scr-q [data-tool="calc"]', b => b.title)), 'its tip: "Calculator — use Desmos for this question"');
    await shot(sp, 'T61_01_stats_calculator_phone');
    await sp.click('#scr-q [data-tool="calc"]'); await sp.waitForSelector('#calc-panel.on');
    check(true, 'tap → the Desmos panel opens'); await sp.click('#calc-x');
    await sp.fill('#q-num', '2'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    await sp.click('#q-next').catch(() => {});
    await open(sp, 'STAT.CEN.LIST');
    check(!(await hot(sp)), 'mean of a list (calculator: basic) → normal button');
    await sp.fill('#q-num', '5'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');

    console.log('phone: range question');
    await sp.click('#q-next').catch(() => {});
    await open(sp, 'STAT.GRA.CUMFREQ');
    const qid = await sp.evaluate(() => S.cur.q.qid);
    const out = qid === 'FX-901' ? '26' : '40', inn = qid === 'FX-901' ? '23 min' : '43';
    await sp.fill('#q-num', out); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.no');
    check(/1 try left/.test(await sp.textContent('#q-fb')), qid + ': ' + out + ' (outside) → ✗, 1 try left');
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    await sp.fill('#q-num', inn); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    check(true, qid + ': ' + inn + ' (the edge) → ✓');
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    await sp.click('#q-next').catch(() => {});
    await open(sp, 'STAT.GRA.CUMFREQ');
    const q2 = await sp.evaluate(() => S.cur.q.qid);
    await sp.fill('#q-num', '1'); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.no');
    await sp.waitForFunction(() => /Saved/.test(document.querySelector('#q-sync').textContent));
    await sp.fill('#q-num', '99'); await sp.click('#q-check'); await sp.waitForSelector('#q-next');
    const ans = (await sp.textContent('#q-fb')).replace(/\s+/g, ' ');
    check(/any answer from (23 min to 25 min|41 to 43)/.test(ans), q2 + ': after 2 wrong → "' + (ans.match(/[^.]*any answer from[^.)]*\)?/) || [''])[0].trim() + '"');
    await shot(sp, 'T61_02_range_answer_phone');

    console.log('iPad: stats question');
    const ip = (await E.newPage()).page; await ip.setViewportSize({ width: 1180, height: 820 });
    await login(ip, E.url, 'FX-T03'); await ip.waitForSelector('#scr-home.on');
    await open(ip, 'STAT.SPR.SD'); check(await hot(ip), 'iPad: the Calculator button stands out');
    await shot(ip, 'T61_03_stats_calculator_ipad');
    await ip.click('#q-next').catch(() => {});
    await open(ip, 'TRIG.RT.SIDE_NUM'); check(!(await hot(ip)), 'iPad: a trig question → normal button');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
