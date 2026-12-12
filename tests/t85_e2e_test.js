// #85 Practise with teacher (made-up FX1): Present without ★; the student's pick (also made while the next question was still
// arriving) on Present AND Control; Control in two columns on iPad / laptop (question left, Up next right), phone = question
// first; Topics ▸ closed → a vertical tick list → Use these changes the practice; Show answer from Control; one highlighter
// stroke = one even colour (a second stroke darkens); "without a calculator" items. Shots → SHOTS (T85_*).
const fs = require('fs'), path = require('path');
{ const LIB = path.join(require('./paths').WORK, 'lib85e'); fs.rmSync(LIB, { recursive: true, force: true }); fs.mkdirSync(path.join(LIB, 'questions'), { recursive: true }); fs.mkdirSync(path.join(LIB, 'examples'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'fixtures/library/questions/FX1.json'), path.join(LIB, 'questions/FX1.json'));
  fs.copyFileSync(path.join(__dirname, 'fixtures/library/examples/FXEX.json'), path.join(LIB, 'examples/FXEX.json'));
  fs.writeFileSync(path.join(LIB, 'questions/FX85.json'), JSON.stringify({ batch: 'FX85', title: 'Made-up #85', source_type: 'fixture', schema: 'msb.q/0.1', live_default: 'Yes', questions: [{ qid: 'FX85-01', batch: 'FX85', source: { note: 'made-up fixture' }, type: 'exact',
    stem_html: '<p>Made-up: simplify \\(\\sqrt{48}\\).</p>', figures: [], choices: [], key: '4\\sqrt{3}', accepted: [], answer: { type: 'exact', form: 'surd', latex: '4\\sqrt{3}', value: 6.928203230275509, round: '', unit: '' }, wrong_answers: [],
    tags: { topic: 'NUM', skill: 'NUM.SURD', subskill: 'NUM.SURD.SIMP', difficulty: 'E', level: 1 }, params: null, seed: null, hint_html: '<p>Made-up hint.</p>', hint_status: 'reviewed', solution_html: '', status: 'keep', version: 'A', version_of: null, code: 'FX8501' }] }));
  process.env.LIB_DIR = LIB; }
const { setup, login, check, summary, shot } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    srv('tsStart', TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '');
    const sid = () => gas().table('Teacher_Sessions').slice(-1)[0];

    console.log('1. the student picks a choice — also on a question shown before it was confirmed (seamless Next)');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
    await sp.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-card .ch'));
    const k1 = await sp.evaluate(() => S.spec.k[0]); await sp.click(`.ch[data-l="${k1}"]`); await sp.click('#q-check'); await sp.waitForSelector('#q-fb .fb.ok');
    await sp.waitForFunction(() => S.pre && S.pre.r, null, { timeout: 15000 }).catch(() => {});
    E.st.fnLatency.nextQuestion = 2500; E.st.fnLatency.submitTry = 1500;
    await sp.click('#q-next'); await sp.waitForFunction(() => S.cur && S.cur.q && document.querySelector('#q-card .ch'));
    const pend = await sp.evaluate(() => !!S.cur.pending);
    const pick = await sp.evaluate(() => { const ls = [...document.querySelectorAll('#q-card .ch')].map(b => b.getAttribute('data-l')); return ls[ls.length - 1]; });
    await sp.click(`.ch[data-l="${pick}"]`);
    await sp.waitForFunction(() => S.cur && !S.cur.pending, null, { timeout: 15000 });
    E.st.fnLatency = {};
    await sp.waitForTimeout(2000);
    const typedLog = E.st.rpcLog.filter(r => r.fn === 'liveTyping').map(r => JSON.parse(r.req).args[2]);
    check(typedLog.indexOf(pick) >= 0, 'the pick made while the question was arriving (' + (pend ? 'pending' : 'already confirmed') + ') reaches the teacher: liveTyping "' + pick + '"');

    console.log('2. Present (iPad): no ★, the choices + the student\'s pick');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'with'); await tp.click('[data-wpresent="FX-T03"]'); await tp.waitForSelector('#scr-tp.on #tp-card .ch');
    const pr = await tp.evaluate(() => ({ stars: /★/.test(document.querySelector('#scr-tp .tpq').textContent), n: document.querySelectorAll('#tp-card .ch').length, sel: [...document.querySelectorAll('#tp-card .ch.sel')].map(b => b.getAttribute('data-tl')).join('') }));
    check(!pr.stars, 'Present: no difficulty stars');
    check(pr.n >= 2 && pr.sel === pick, 'Present: ' + pr.n + ' choices, the student\'s pick ' + pr.sel + ' marked');
    await shot(tp, 'T85_01_present_pick_no_stars_ipad');

    console.log('3. Control (iPad landscape 1180): two columns — the question left, Up next right; no side margins');
    const cp = (await E.newPage()).page; await cp.setViewportSize({ width: 1180, height: 820 });
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await goTab(cp, 'with'); await cp.click('[data-wcontrol="FX-T03"]'); await cp.waitForSelector('#tc-upnext .upn li'); await cp.waitForSelector('#tc-q .ch');
    const L = await cp.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const q = r('#tc-q'), u = r('#tc-upnext'), w = r('#scr-tc .cwrap');
      return { qL: q.left, qR: q.right, uL: u.left, qT: q.top, uT: u.top, qB: q.bottom, wL: w.left, wR: w.right, vw: innerWidth, sel: [...document.querySelectorAll('#tc-q .ch.sel')].map(b => b.getAttribute('data-tl')).join(''), stars: (document.querySelector('#tc-state .clv') || {}).textContent || '', now: /Now chosen: /.test(document.querySelector('#tc-state').innerText) }; });
    check(L.uL >= L.qR && L.uT < L.qB, 'two columns: question (x ' + Math.round(L.qL) + '–' + Math.round(L.qR) + ') | Up next (x ' + Math.round(L.uL) + '), both at the top');
    check(L.wL <= 24 && L.wR >= L.vw - 24, 'full width (no empty side margins): ' + Math.round(L.wL) + '–' + Math.round(L.wR) + ' of ' + L.vw);
    check(L.sel === pick && L.now, 'Control: the question with its choices open (no folded box), the pick ' + L.sel + ' marked + "Now chosen"');
    check(/^[EMH]$/.test(String(L.stars).trim()), '#226 Control shows the level as a letter E / M / H, no stars (' + L.stars + ')');
    await shot(cp, 'T85_02_control_two_columns_ipad');
    await cp.setViewportSize({ width: 1440, height: 900 }); await cp.waitForTimeout(300);
    const LL = await cp.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { q: r('#tc-q').right, u: r('#tc-upnext').left, w: r('#scr-tc .cwrap').right }; });
    check(LL.u >= LL.q && LL.w >= 1440 - 30, 'laptop 1440: still two columns, full width');
    await shot(cp, 'T85_03_control_two_columns_laptop');

    console.log('4. Topics ▸ closed; opens to a vertical list; Use these changes the practice');
    const t0 = await cp.evaluate(() => ({ open: document.querySelector('#tc-topics details.ctopd').open, chips: !!document.querySelector('#tc-state .cline') && /,/.test(document.querySelector('#tc-state .cline').textContent) }));
    check(!t0.open && !t0.chips, 'Topics closed by default; the sub-skill names are no longer a comma row on top');
    await cp.click('#tc-topics .ctopd > summary');
    const rows = await cp.$$eval('#tc-topics .crowsub', xs => xs.map(x => Math.round(x.getBoundingClientRect().left)));
    check(rows.length >= 2 && new Set(rows).size === 1, 'open: ' + rows.length + ' sub-skills, one per line (same left edge)');
    const cnt = await cp.evaluate(() => { const g = [...document.querySelectorAll('#tc-topics .tt-grp')].find(x => x.querySelector('input.tt-sub:checked')); return g ? g.querySelector(':scope > summary .tt-cnt').textContent : ''; });
    check(/1 of \d+ ticked/.test(cnt), '"' + cnt + '"');
    await cp.check('#tc-topics input[data-csub="TRIG.RT.SIDE_NUM"]'); await cp.click('#tc-subsave');
    await cp.waitForFunction(() => /2 sub-skills/.test(document.querySelector('#tc-state').textContent));
    check(String(sid().subskills).split(',').sort().join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'Use these → the practice has TRIG.RT.LABEL + SIDE_NUM; Topics closed again');
    await cp.click('#tc-topics .ctopd > summary'); await shot(cp, 'T85_04_control_topics_open_ipad'); await cp.click('#tc-topics .ctopd > summary');

    console.log('5. Show answer from Control');
    const aid = await cp.evaluate(() => W.ctl.d.current.attempt_id);
    await cp.click('#tc-show'); await cp.waitForFunction(() => /Answer shown/.test(document.querySelector('#tc-show').textContent));
    gas().fresh(); const shown = gas().ctx.dataRows_('Attempts').find(r => String(r.attempt_id) === aid);
    check(/Yes|true/.test(String(shown.answer_shown || shown.shown || '')) || /answer shown/.test(await cp.textContent('#tc-state')), 'Show answer → shown to the student ("Answer shown", status says so)');

    console.log('6. phone portrait: one column, the question first');
    const pp = (await E.newPage()).page; await pp.setViewportSize({ width: 390, height: 844 });
    await login(pp, E.url, TEACHER); await pp.waitForSelector('#t-refresh');
    await goTab(pp, 'with'); await pp.click('[data-wcontrol="FX-T03"]'); await pp.waitForSelector('#tc-q .stem');
    const P = await pp.evaluate(() => ({ q: document.querySelector('#tc-q').getBoundingClientRect().top, u: document.querySelector('#tc-upnext').getBoundingClientRect().top, sw: document.documentElement.scrollWidth, vw: innerWidth }));
    check(P.q < P.u && P.sw <= P.vw, 'phone: question above Up next, no sideways scroll');
    await shot(pp, 'T85_05_control_phone');

    console.log('7. highlighter: one stroke = one even colour; a second stroke darkens');
    await sp.evaluate(() => { const b = document.querySelector('[data-host="q-work"] [data-tool="pen"]') || document.querySelector('[data-tool="pen"]'); b.click(); });
    await sp.waitForSelector('#pen-bar:not([hidden])');
    const hl = await sp.evaluate(() => {
      PEN.strokes = [{ c: 'yellow', w: 1, pts: [[40, 60], [200, 60], [40, 70], [200, 70], [40, 60], [200, 65]] }]; penDraw();
      const c = PEN.cv, g = c.getContext('2d'), r = window.devicePixelRatio || 1, px = (x, y) => g.getImageData(Math.round((x + PEN.ox) * r), Math.round(y * r), 1, 1).data[3];
      const once = px(120, 52), many = px(120, 65);
      PEN.strokes.push({ c: 'yellow', w: 1, pts: [[100, 65], [160, 65]] }); penDraw();
      const two = px(120, 65); PEN.strokes = []; penDraw();
      return { once, many, two };
    });
    check(Math.abs(hl.once - hl.many) <= 2 && hl.many > 60, 'one stroke drawn back and forth 5 times: the same strength everywhere (alpha ' + hl.once + ' / ' + hl.many + ')');
    check(hl.two > hl.many + 30, 'a NEW stroke on top darkens (alpha ' + hl.many + ' → ' + hl.two + ')');

    console.log('8. "without a calculator"');
    gas().fresh(); const ctx = gas().ctx;
    check(ctx.noCalc_({ calculator: 'none', stem_html: '' }) && ctx.noCalc_({ tags: { calculator: 'none' }, stem_html: '<p>Work out 3/4 + 1/8 without a calculator.</p>' }) && !ctx.noCalc_({ tags: { calculator: 'none' }, stem_html: '<p>Simplify 3/12.</p>' }) && !ctx.noCalc_({ tags: { calculator: 'basic' }, stem_html: 'without a calculator' }),
      'item calculator none, or content\'s tags.calculator none + "without a calculator" in the stem → Calculator hidden; a sub-skill default "none" alone → not hidden');
    console.log('9. assignment review: "right value — not simplest form" (BRAIN #73 q3)');
    const asg = srv('hwPublish', TEACHER, { title: 'Surds', target: 'st:FX-T01', qids: ['FX85-01'], due: '2099-01-01' }).assignment_id;
    const hs = srv('hwStart', 'FX-T01', asg, 'dev9'); srv('hwSubmit', 'FX-T01', hs.set_id, { copy: hs.copy, state: { ans: { 'FX85-01': '2\\sqrt{12}' } } });
    const rp = (await E.newPage('phone')).page; await login(rp, E.url, 'FX-T01'); await rp.waitForSelector('#scr-home.on');
    await rp.evaluate(s => hwFixOpen(s, true), hs.set_id); await rp.waitForSelector('#scr-fix.on .ftag', { timeout: 15000 }).catch(() => {});
    const tg = await rp.evaluate(() => { const t = document.querySelector('#scr-fix .ftag'); return t ? t.textContent : ''; });
    await rp.waitForTimeout(400); await shot(rp, 'T85_06_review_not_simplest_form_phone');
    check(/right value — not simplest form/.test(tg), 'Open (review) of a submitted assignment: 2√12 shows "' + tg + '"');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
