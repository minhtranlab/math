// #71 in the browser (made-up FX1): the icon pen bar (one Pen button, Redo), ink on the white side margins + Snapshot full width,
// seamless Next (set + Practise with teacher, slow server), the teacher's student profile (folded, tip → row), the teacher's
// review of a summary cell, Rushed / Slow in the cell centre, the Assignments builder folded + full width + aligned columns,
// no Assign path. Shots → SHOTS (T71_*).
const { setup, login, check, summary, shot, SHOTS } = require('./h'); const { sleep } = require('./h');
const { TEACHER } = require('./server');
const path = require('path');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => { gas().fresh(); return String(gas().ctx.answerSpec_(gas().ctx.libQuestion_(qid)).k[0]); };
    const answer = async (p, right) => {           // right / wrong answer on the open question (MCQ or number)
      const k = await p.evaluate(() => S.spec && S.spec.k[0]), mcq = await p.$('#q-card .ch');
      if (mcq) await p.click('#q-card .ch[data-l="' + (right ? k : ['A', 'B', 'C', 'D'].find(x => x !== k)) + '"]'); else await p.fill('#q-num', right ? k : '9.99');
      await p.click('#q-check');
    };

    console.log('iPad student: the icon pen bar + ink on the side margins');
    const ip = (await E.newPage()).page; await ip.setViewportSize({ width: 1180, height: 820 });
    await login(ip, E.url, 'FX-T01'); await ip.waitForSelector('#scr-home.on');
    await ip.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await ip.waitForSelector('#q-check');
    await ip.click('[data-host="q-work"] [data-tool="pen"]'); await ip.waitForSelector('#pen-bar:not([hidden])');
    const bar = await ip.evaluate(() => { const b = document.getElementById('pen-bar'), bs = [...b.querySelectorAll('button.pb-i:not([hidden])')];
      return { first: bs[0].id, labels: bs.map(x => x.getAttribute('aria-label')).join(','), sz: Math.min(...bs.map(x => x.getBoundingClientRect().width)), icons: bs.every(x => x.querySelector('svg') && !x.textContent.trim()),
               off: !!b.querySelector('[data-pt="off"]'), undo: document.getElementById('pen-undo').getAttribute('aria-disabled'), redo: document.getElementById('pen-redo').getAttribute('aria-disabled'), pressed: document.getElementById('pen-tog').getAttribute('aria-pressed') }; });
    check(bar.first === 'pen-tog' && bar.labels === 'Pen,Eraser,Select,Undo,Redo,Clear drawing,Finger draws,Thin,Thick' && bar.icons && bar.sz >= 44 && !bar.off, 'bar = icons (44 px, aria-label each): ' + bar.labels);
    check(bar.pressed === 'true' && bar.undo === 'true' && bar.redo === 'true', 'Pen on (one button), Undo / Redo look off with nothing to do');
    const geo = await ip.evaluate(() => { const c = document.querySelector('#q-work .pen-cv').getBoundingClientRect(), w = document.querySelector('#q-work').getBoundingClientRect(); return { cl: c.left, cw: c.width, wl: w.left, ww: w.width, vw: document.documentElement.clientWidth, sx: document.documentElement.scrollWidth }; });
    check(geo.cl <= 1 && geo.cw >= geo.vw - 2 && geo.wl > 100 && geo.sx <= geo.vw, '#71 D: the drawing layer covers the full width (' + Math.round(geo.cw) + ' px; question column ' + Math.round(geo.ww) + ' px from x = ' + Math.round(geo.wl) + '), no sideways scroll');
    const draw = async (x0, y0, x1, y1) => { await ip.mouse.move(x0, y0); await ip.mouse.down(); await ip.mouse.move(x1, y1, { steps: 8 }); await ip.mouse.up(); };
    await draw(30, 420, 140, 470);                              // in the LEFT white margin
    await ip.click('#pen-bar [data-pc="red"]'); await draw(geo.vw - 150, 430, geo.vw - 30, 520);   // in the RIGHT margin
    check(await ip.evaluate(() => PEN.strokes.length === 2 && PEN.strokes[0].pts[0][0] < 0 && PEN.strokes[1].pts[0][0] > document.querySelector('#q-work').clientWidth), 'ink on BOTH side margins (column coordinates < 0 and > the column width)');
    await ip.click('#pen-undo'); check(await ip.evaluate(() => PEN.strokes.length === 1 && document.getElementById('pen-redo').getAttribute('aria-disabled') === 'false'), 'Undo → 1 stroke, Redo lights up');
    await ip.click('#pen-redo'); check(await ip.evaluate(() => PEN.strokes.length === 2), 'Redo → the red stroke is back');
    await ip.click('#pen-undo'); await draw(200, 600, 260, 640);
    check(await ip.evaluate(() => PEN.redo.length === 0 && document.getElementById('pen-redo').getAttribute('aria-disabled') === 'true'), 'a new stroke empties Redo');
    await ip.click('#pen-tog');
    check(await ip.evaluate(() => !PEN.on && !document.getElementById('pen-bar').hidden && document.getElementById('pen-tog').getAttribute('aria-pressed') === 'false' && PEN.strokes.length === 2), 'Pen button → off, the bar stays open, the ink stays');
    await ip.click('#pen-bar [data-pc="green"]'); check(await ip.evaluate(() => PEN.on), 'choosing a colour turns the pen on again');
    await ip.click('#pen-bar [data-pt="eraser"]'); await ip.click('#pen-tog'); await ip.click('#pen-bar [data-pt="eraser"]');
    check(await ip.evaluate(() => PEN.on && PEN.tool === 'eraser'), 'Eraser turns it on too');
    await ip.click('#pen-bar [data-pc="blue"]');
    await shot(ip, 'T71_04_pen_side_margins_ipad');
    await ip.click('[data-host="q-work"] [data-tool="snap"]'); await ip.waitForSelector('#snap:not(.hidden) #snap-img[src^="data:image"]');
    const snap = await ip.evaluate(() => new Promise(ok => { const im = document.getElementById('snap-img'); const go = () => ok({ w: im.naturalWidth, cw: PEN.cv._w }); im.complete ? go() : im.onload = go; }));
    check(snap.w >= snap.cw * 1.4, 'Snapshot = the full width too (' + snap.w + ' px image for a ' + snap.cw + ' px layer)');
    await shot(ip, 'T71_05_snapshot_full_width_ipad');
    await ip.evaluate(() => document.getElementById('snap').classList.add('hidden'));
    await ip.click('[data-host="q-work"] [data-tool="pen"]');
    check(await ip.evaluate(() => document.getElementById('pen-bar').hidden && !PEN.on), 'the top-bar Pen tool closes the bar');

    console.log('seamless Next — a Home set, slow server (1.5 s)');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on');
    await sp.evaluate(() => startSet(['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 5)); await sp.waitForSelector('#q-check:not([disabled])');
    await sp.waitForFunction(() => S.pre && S.pre.r && S.pre.r.q, null, { timeout: 8000 });
    check(await sp.evaluate(() => !S.pre.r.k && !JSON.stringify(S.pre).includes('"key"')), 'the next question\'s content is in the page — without its key');
    E.st.latency = 1500;
    await answer(sp, true); await sp.waitForSelector('#q-next');
    const q1 = await sp.evaluate(() => S.cur.q.qid), want = await sp.evaluate(() => S.pre && S.pre.r.q.qid);
    const t0 = Date.now(); await sp.click('#q-next');
    await sp.waitForFunction(q => S.cur && S.cur.q.qid !== q, q1);
    const dt = Date.now() - t0, shown = await sp.evaluate(() => ({ qid: S.cur.q.qid, pending: !!S.cur.pending, btn: document.getElementById('q-check').disabled, txt: document.getElementById('q-check').textContent }));
    check(!shown.pending && !shown.btn && /^Check$/.test(shown.txt.trim()), '#226b Next → the question only once the server chose it (' + dt + ' ms, the save took 1.5 s; the peek only preloads)');
    await sp.waitForFunction(() => S.cur && !S.cur.pending && !document.getElementById('q-check').disabled, null, { timeout: 15000 });
    await sleep(1600); check(await sp.evaluate(w => S.cur.q.qid === w && !!S.spec && !!S.cur.attempt_id, shown.qid), 'it stays: the same question 1.6 s later, key + attempt, Check on');
    await answer(sp, true); await sp.waitForSelector('#q-fb .fb.ok');
    check(true, 'graded on the page with the key that came later');
    E.st.latency = 0;

    console.log('seamless Next — Practise with teacher');
    srv('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '');
    await sp.evaluate(() => goHome()); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]'); await sp.waitForSelector('#q-check:not([disabled])');
    await answer(sp, true); await sp.waitForSelector('#q-next');
    await sp.waitForFunction(() => S.pre && S.pre.r && S.pre.from === S.cur.attempt_id, null, { timeout: 8000 });
    E.st.latency = 1500;
    const tq = await sp.evaluate(() => S.cur.q.qid), t1 = Date.now(); await sp.click('#q-next');
    await sp.waitForFunction(q => S.cur && S.cur.q.qid !== q, tq); const dt2 = Date.now() - t1;
    const tq2 = await sp.evaluate(() => S.cur.q.qid); await sleep(1600); check(await sp.evaluate(q => S.cur.q.qid === q && !S.cur.pending, tq2), '#226b Practise with teacher: Next → the question the server opened (' + dt2 + ' ms), never swapped after');
    await sp.waitForFunction(() => S.cur && !S.cur.pending, null, { timeout: 15000 }); E.st.latency = 0;
    check(await sp.evaluate(() => !!S.spec), 'then the key came (server agreed)');

    console.log('teacher (iPad): profile, tip → row, summary cell → review, centred tags');
    const fast = { sec: 2, answer_sec: 2 };
    for (let i = 0; i < 3; i++) { const r = srv('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.SIDE_NUM' }); srv('submitTry', 'FX-T01', r.attempt_id, i ? key(r.q.qid) : '9.99', fast, !i ? false : true); if (!i) srv('submitTry', 'FX-T01', r.attempt_id, '9.98', fast, true); }
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    check(!(await tp.$('[data-tab="path"]')), 'no Assign path tab');
    const mw = await tp.$eval('#t-main', m => m.getBoundingClientRect().width);
    check(mw >= 1100, '#71 B7: teacher page uses the full width (' + Math.round(mw) + ' of 1180 px)');
    await tp.evaluate(() => openProfile('FX-T01', true)); await tp.waitForSelector('.pfhead');
    check(await tp.$$eval('details.pfsec', ds => ds.length === 6 && ds.every(d => !d.open)), 'profile: every folded section closed (6 with #214 Placement; #191 Recent sets + Skills always shown)');
    await shot(tp, 'T71_01_profile_folded_ipad');
    await tp.click('details[data-pf="go"] > summary'); await tp.waitForSelector('[data-pfb="go"] .tips', { timeout: 5000 }).catch(() => {});
    const tip = await tp.$('[data-pftip]');
    if (tip) {
      const sub = await tip.getAttribute('data-pftip'); await tip.click();
      await tp.waitForSelector('.pfsk tr.pfhl'); await tp.waitForTimeout(900);   // #191 smooth scroll to the always-shown Skills
      check(await tp.$eval('.pfsk tr.pfhl', (r, s) => r.getAttribute('data-sub') === s && r.getBoundingClientRect().top > 0 && r.getBoundingClientRect().bottom < innerHeight, sub), 'tip "' + sub + '" → Skills opens, its row scrolled into view + lit');
      await shot(tp, 'T71_02_tip_to_row_ipad');
    } else check(false, 'a tip with a sub-skill name');
    const di = await tp.evaluate(() => PF.d.sets.findIndex(x => x.kind === 'own' && x.n));
    await tp.click('[data-pfview="' + di + '"]'); await tp.waitForSelector('#pf-sum .rgrid[data-rvstu] .rcell.rvable');   // #191 Recent sets → View result
    const cells = await tp.$$eval('#pf-sum .rcell', cs => cs.map(c => ({ p: c.getAttribute('data-pace'), mid: !!c.querySelector('.rs .bdg'), top: !c.querySelector('.qbadges .bdg'), b: (c.querySelector('.trybadge') || {}).textContent || '' })));
    check(cells.some(c => c.p === 'R' && c.mid) && cells.every(c => c.top && (!!c.p === c.mid)), '#71 A5: Rushed / Slow in the CENTRE of the cell, try badge top-right (' + cells.map(c => (c.p || '·') + (c.b ? c.b : '')).join(' ') + ')');
    await tp.evaluate(() => document.querySelector('#pf-sum').scrollIntoView({ block: 'start' }));
    await shot(tp, 'T71_03_cells_tags_centre_ipad');
    await tp.click('#pf-sum .rcell.rvable'); await tp.waitForSelector('#trv:not(.hidden) .rvinfo', { timeout: 8000 });
    const rv = (await tp.textContent('#trv')).replace(/\s+/g, ' ');
    check(/Correct answer:/.test(rv) && /Try 1/.test(rv) && /Su's answer|answer/.test(rv) && !!(await tp.$('#trv .rvq .stem')), '#71 A4: tap a cell → the question in review (question, the student\'s tries, the key)');
    await shot(tp, 'T71_07_teacher_review_ipad');
    await tp.click('#trv-x'); check(await tp.$eval('#trv', b => b.classList.contains('hidden')) && !!(await tp.$('#pf-sum .rgrid')), 'Close → back on the profile, same place');

    console.log('Assignments builder: folded, full width, aligned');
    await tp.evaluate(() => { T.tab = 'hw'; openTeacher(true); }); await tp.waitForSelector('#hw-newfix'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb-to');
    await tp.selectOption('#hwb-to', 'st:FX-T01'); await tp.waitForSelector('#hwb details.bt-t');
    check(await tp.$$eval('#hwb details.bt', ds => ds.every(d => !d.open)), 'builder tree: every topic + skill folded');
    await tp.evaluate(() => { const r = document.querySelector('#hwb [data-sub="TRIG.RT.LABEL"]'); r.closest('details.bt-t').open = true; });
    await tp.evaluate(() => document.querySelector('#hwb [data-sub="TRIG.RT.LABEL"]').closest('details.bt-k').querySelector('summary').click());
    const cols = await tp.$$eval('#hwb details.bt-k[open] .srow:not(.off)', rs => rs.map(r => { const e = r.querySelector('.sr-eye [data-preview]').getBoundingClientRect(), d = [...r.querySelectorAll('.sr-c .dcount')].map(x => Math.round(x.getBoundingClientRect().right)); return [Math.round(e.left + e.width / 2)].concat(d, [Math.round(r.querySelector('.sr-o').getBoundingClientRect().right)]); }));
    console.log('    columns:', JSON.stringify(cols.slice(0, 3)));
    check(cols.length >= 2 && cols.every(c => c.join() === cols[0].join()), 'rows line up: eye · E · M · H counts · ticks in fixed columns (' + cols.length + ' rows at x ' + cols[0].join(', ') + ')');
    await tp.check('#hwb details.bt-k[open] .srow [data-hwtick]:not([disabled])');
    check(/1 of \d+ ticked/.test(await tp.evaluate(() => document.querySelector('#hwb [data-sub="TRIG.RT.LABEL"]').closest('details.bt-t').querySelector('summary').textContent)), 'its topic line shows "1 ticked"');
    await shot(tp, 'T71_06_builder_folded_aligned_ipad');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
