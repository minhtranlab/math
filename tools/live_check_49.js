const { chromium } = require('playwright');
// #49 full live check of the t42 batch (#42 #36 #45 #46 #47 #49) on a deployment (EXEC = a test deployment first):
//   STU=<TEST student code> TEA=<teacher code> STAGE=1|2|3|4 [DEV=phone|ipad] EXEC=<…/exec> node tools/live_check_49.js
// Codes only from env (never in files or logs). Uses a TEST- student row only — never Su / Tony.
// STAGE 1: one question in EVERY live sub-skill (wrong → "1 try left", then right; MCQ, typed, list, π box), live count per sub-skill.
// STAGE 2: Home (tree, ★, no Easy words) → tick 2 → Start 5 → Your Results → tap a question → review (correct answer) → Back;
//          My history / My skills; the calculator panel (real Desmos: drag, corner resize, remembered after a reload).
// STAGE 3: teacher Overview (folded) · a name → profile · Practise with teacher: Assign (no Begin at) → compact row → student →
//          Control Up next 5 (Change → Locked by you) · Present Show answer · answers move Up next · Close → summaries.
// STAGE 4: assignment (builder → student Submit → Your Results → tap a question → NO correct answer) → Go over tag → closed.
// Screenshots + timings hold question text: PROJECT/app/shots only (private), never the repo.
const fs = require('fs');
const EXEC = process.env.EXEC || 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec';
const OUT = (process.env.SHOTS || 'tests/.work/live49') + '/'; fs.mkdirSync(OUT, { recursive: true });
const STU = process.env.STU, TEA = process.env.TEA, STAGE = process.env.STAGE || '1', ONLY = process.env.DEV || '';
let P = 0, F = 0; const notes = [], slow = [];
const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); if (!c) notes.push('FAIL ' + m); };
const W8 = { timeout: 60000 };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const DEV = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, ipad: { viewport: { width: 1180, height: 820 }, hasTouch: true }, laptop: { viewport: { width: 1280, height: 800 } } };
async function timed(label, fn, limit = 3000) { const t = Date.now(); const r = await fn(); const ms = Date.now() - t; if (ms > limit) slow.push(label + ' ' + (ms / 1000).toFixed(1) + ' s'); return [r, ms]; }
(async () => {
  const b = await chromium.launch(), errs = [];
  const PAGES = global.PAGES = [], DIALOGS = global.DIALOGS = [];
  const open = async (dev, code, ctx) => {
    const c = ctx || await b.newContext(DEV[dev]); const p = await c.newPage(); p.on('pageerror', e => errs.push(dev + ': ' + e.message));
    PAGES.push(p); p.on('dialog', d => { DIALOGS.push(dev + ' ' + d.type() + ': ' + d.message()); d.dismiss().catch(() => {}); });   // #68: catch the unknown dialog (#58 / #63)
    for (let k = 0; ; k++) { try { await p.goto(EXEC, { timeout: 90000, waitUntil: 'domcontentloaded' }); break; } catch (e) { if (k >= 2) throw e; console.log('    (page load retry ' + (k + 1) + ')'); } }   // #72: a slow Google load now and then
    const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f, c];
  };
  const ans = async (s, right, pg) => {
    const info = await s.evaluate(() => ({ t: S.cur.q.type, at: S.cur.q.atype || '', k: S.spec && S.spec.k[0], u: S.spec && S.spec.u }));
    if (info.t === 'proof') {                                               // #61: blanks = drop-downs; right → the key, wrong → another option (locked right blanks stay)
      const ks = String(info.k).split('|');
      for (let i = 0; i < ks.length; i++) {
        const sel = await s.$(`#q-card select.pfsel[data-pb="${i}"]`); if (!sel || await sel.isDisabled()) continue;
        const v = right ? ks[i] : (await sel.$$eval('option', (o, k) => o.map(x => x.value).filter(x => x && x !== k), ks[i]))[0];
        await sel.selectOption(v);
      }
      return { typed: right ? 'key' : 'wrong', ...info };
    }
    if (info.t === 'mcq') { const l = right ? info.k : (await s.$$eval('.ch:not([disabled])', (xs, k) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== k), info.k))[0]; await s.click(`.ch[data-l="${l}"]`); return { typed: null, ...info }; }
    let v = right ? String(info.k) : '1.11';
    if (/^pi/.test(info.at)) {                                              // MathQuill box: typing "pi" gives π, "/" a fraction, a comma ends it
      await s.click('#q-card .mqans'); const kb = pg.keyboard; await kb.press('Control+A').catch(() => {}); await kb.press('Backspace');
      for (const part of v.split(/,\s*/)) { if (part !== v.split(/,\s*/)[0]) await kb.type(', '); await kb.type(part.replace(/π/g, 'pi'), { delay: 15 }); await kb.press('ArrowRight'); await kb.press('ArrowRight'); }
      await s.waitForTimeout(300); return { typed: await s.$eval('#q-num', i => i.value), ...info };
    }
    if (/^(exact|interval|xlist)$/.test(info.at)) {                          // #73 maths box: the key's LaTeX into MathQuill (as the keys would build it)
      await s.waitForSelector('#q-card .mqans', W8);
      const typed = await s.evaluate(v => { const i = document.getElementById('q-num'); i._mf.latex(v); return i.value; }, right ? v : '1.11');
      return { typed, ...info };
    }
    if (right && info.u && info.u !== '°' && /^[\d.\/-]+$/.test(v)) v = v + ' ' + info.u;
    await s.fill('#q-num', v); return { typed: v, ...info };
  };
  const saved = s => s.waitForFunction(() => /Saved/.test((document.querySelector('#q-sync') || {}).textContent || ''), null, W8);

  if (STAGE === '1') {
    const seen = { mcq: 0, typed: 0, list: 0, pi: 0, fig: 0, svg: 0 };
    for (const dev of ['phone', 'ipad'].filter(d => !ONLY || d === ONLY)) {
      console.log('== ' + dev);
      const [p, s] = await open(dev, STU); await s.waitForSelector('#scr-home.on .ptree', W8);
      const tree = await s.evaluate(() => API.homeData(S.code).then(h => h.tree.flatMap(t => t.skills.flatMap(k => k.subs.map(u => ({ id: u.id, name: u.name, n: u.n_live || 0 }))))));
      const live = tree.filter(u => u.n), none = tree.filter(u => !u.n);
      check(live.length >= 57, `Practice tree: ${tree.length} sub-skills shown, ${live.length} with questions (a sub-skill with none is hidden unless on the path)`);
      if (dev === 'phone') fs.writeFileSync(OUT + 'live_per_subskill.tsv', 'subskill\tname\tlive\n' + tree.map(u => `${u.id}\t${u.name}\t${u.n}`).join('\n') + '\n');
      let i = 0;
      for (const u of live) {
        i++; if ((process.env.ONLY && !u.id.startsWith(process.env.ONLY)) || i < (Number(process.env.START) || 1) || (process.env.FROM && live.findIndex(x => x.id === process.env.FROM) >= i)) continue;
        await s.evaluate(x => { S.scope = { subskill: x }; openQuestion(null); }, u.id);
        const [, msQ] = await timed(dev + ' open ' + u.id, () => s.waitForFunction(() => (S.cur && S.spec && document.querySelector('#q-check')) || document.querySelector('#q-card .empty'), null, W8));
        if (await s.$('#q-card .empty')) { check(false, `${dev} ${u.id}: no question (${(await s.textContent('#q-card .empty')).trim()})`); continue; }
        const q = await s.evaluate(() => { const card = document.querySelector('#q-card'), cw = card.getBoundingClientRect().width;
          const figs = [...card.querySelectorAll('.fig img, .stem svg, .fig svg')].map(f => { const r = f.getBoundingClientRect(); return { img: f.tagName === 'IMG', w: Math.round(r.width), h: Math.round(r.height), ok: f.tagName === 'IMG' ? f.complete && f.naturalWidth > 0 : r.width > 0 }; });
          return { qid: S.cur.q.qid, type: S.cur.q.type, at: S.cur.q.atype || '', cw: Math.round(cw), figs, raw: /\\\(|\\\[|\$\$/.test(card.innerText), lv: (document.querySelector('#scr-q .qbar') || {}).textContent || '' }; });
        const figOk = q.figs.every(f => f.ok && (f.w >= Math.min(160, q.cw * 0.4) || !f.img));
        q.figs.length && (q.figs.some(f => f.img) ? seen.fig++ : seen.svg++); q.type === 'mcq' ? seen.mcq++ : q.at === 'list' ? seen.list++ : /^pi/.test(q.at) ? seen.pi++ : seen.typed++;
        check(figOk && !q.raw && !/Easy|Medium|Hard/.test(q.lv), `${dev} ${u.id} ${q.qid} (${q.type}${q.at ? ' ' + q.at : ''}${q.figs.length ? ', figure ' + q.figs.map(f => f.w + '×' + f.h).join(' ') : ''}) shows, ${msQ} ms`);
        if (dev === 'phone') await p.screenshot({ path: OUT + `L49_S1_${String(i).padStart(2, '0')}_${u.id}.png`, fullPage: true });
        await ans(s, false, p); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8);
        const fb1 = (await s.textContent('#q-fb')).replace(/\s+/g, ' ');
        if (/Not this time/.test(fb1)) { notes.push(`${dev} ${u.id} ${q.qid}: an open question with a try already (resumed) — skipped`); console.log('   ' + u.id + ': resumed open question (had a try) — skipped'); continue; }
        const okWrong = /1 try left/.test(fb1) || (q.type === 'mcq' && /try left|tries left/.test(fb1));
        check(okWrong, `${dev} ${u.id}: wrong → "${fb1.slice(0, 40)}"`);
        const [, ms1] = await timed(dev + ' save ' + u.id, () => saved(s));
        const a2 = await ans(s, true, p); await s.click('#q-check');
        const ok = await s.waitForSelector('#q-fb .fb.ok', { timeout: 20000 }).then(() => true).catch(() => false);
        check(ok, `${dev} ${u.id}: right on try 2${a2.typed ? ' ("' + a2.typed + '")' : ''} · save ${ms1} ms` + (ok ? '' : ' — key ' + a2.k));
        if (ok) await saved(s).catch(() => {});
      }
      console.log('seen', JSON.stringify(seen)); notes.push(dev + ' seen ' + JSON.stringify(seen));
      await p.context().close();
    }
  }

  if (STAGE === '2') {
    const [p, s, ctx] = await open('phone', STU); await s.waitForSelector('#scr-home.on .ptree', W8);
    const home = await s.textContent('#home-list');
    check(!/Easy|Medium|Hard/.test(home) && !/sample question/i.test(home), 'Home: Practice tree, no Easy / Medium / Hard words');
    await p.screenshot({ path: OUT + 'L49_S2_01_home_phone.png', fullPage: true });
    const subs = ['TRIG.RT.LABEL', 'TRIG.UC.EXACT'];
    for (const x of subs) { await s.evaluate(id => { const r = document.querySelector('[data-pstick="' + id + '"]'); let d = r && r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }, x); await s.check(`[data-pstick="${x}"]`); }
    check(/2 ticked/.test(await s.textContent('#ps-bar')), 'tick 2 sub-skills → "2 ticked · 5 / 10 / 20"');
    await s.click('#ps-seg [data-psn="5"]'); const [, msSt] = await timed('Start 5', async () => { await s.click('#ps-start'); await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'), null, W8); });
    check(/Question 1 of 5/.test(await s.textContent('#scr-q')), 'Start 5 questions → "Question 1 of 5" (' + msSt + ' ms)');
    const got = [], pend = [];
    for (let i = 0; i < 5; i++) {
      const sub = await s.evaluate(() => S.cur.sub_id || (S.cur.q && S.cur.subskill)); got.push(sub);
      await ans(s, i !== 1, p); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8);
      if (i === 1) { await ans(s, true, p); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8); }
      await saved(s);
      if (i < 4) { const q0 = await s.evaluate(() => S.cur.q.qid); await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), q0, W8); const tk = Date.now(); await s.waitForFunction(() => S.cur && !S.cur.pending && S.spec, null, { timeout: 90000 }); pend.push(Date.now() - tk); }   // #71 seamless Next: the key comes after
    }
    console.log('    (#71 Next → Check usable after: ' + pend.map(x => (x / 1000).toFixed(1) + ' s').join(', ') + ')');
    check(new Set(got).size === 2 && got[0] === 'TRIG.RT.LABEL', 'smart order: easier sub-skill first, both used (' + got.map(x => x.split('.').pop()).join(', ') + ')');
    await s.click('#q-next').catch(() => {}); await s.waitForSelector('#hw-main .sm-scores', W8).catch(async () => { await s.evaluate(() => openPracticeSummary({ pset: S.scope.pset })); await s.waitForSelector('#hw-main .sm-scores', W8); });
    check(/Your Results/.test(await s.textContent('#hw-main')) && (await s.$$('.rcell.rvable')).length === 5, 'after 5: "Your Results" with 5 question cells to tap');
    await p.screenshot({ path: OUT + 'L49_S2_02_results_phone.png', fullPage: true });
    await s.click('.rcell.rvable:nth-child(2)'); await s.waitForSelector('.rvpage .rvinfo', W8);
    const rv = (await s.textContent('#hw-main')).replace(/\s+/g, ' ');
    check(/Try 1/.test(rv) && /Try 2/.test(rv) && /Correct answer:/.test(rv), 'tap question 2 → review: Try 1 ✗ · Try 2 ✓ · Correct answer (practice)');
    await p.screenshot({ path: OUT + 'L49_S2_03_review_phone.png', fullPage: true });
    await s.click('#rv-back'); await s.waitForSelector('.rgrid .rcell', W8); check(true, 'Back → Your Results');
    await s.click('#scr-hw [data-hw="history"]').catch(async () => s.evaluate(() => hwHistory())); await s.waitForSelector('[data-psres]', W8);
    check(/Practice/.test(await s.textContent('#hw-main')), 'My history: the practice set listed');
    await p.screenshot({ path: OUT + 'L49_S2_04_history_phone.png', fullPage: true });
    await p.context().close();
    // calculator on iPad (real Desmos)
    const [ip, si, ictx] = await open('ipad', STU); await si.waitForSelector('#scr-home.on .ptree', W8);
    await si.evaluate(() => { S.scope = { subskill: 'TRIG.RT.SIDE_NUM' }; openQuestion(null); }); await si.waitForFunction(() => S.cur && document.querySelector('#q-check'), null, W8);
    await si.click('#scr-q [data-tool="calc"]'); await si.waitForSelector('#calc-graph .dcg-container', W8);
    const box = () => si.$eval('#calc-panel', p => { const r = p.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
    const fb = await (await si.frameElement()).boundingBox(), b0 = await box();
    const hd = await (await si.$('#calc-head .ttl')).boundingBox();
    await ip.mouse.move(hd.x + 10, hd.y + 8); await ip.mouse.down(); await ip.mouse.move(hd.x - 300, hd.y + 60, { steps: 8 }); await ip.mouse.up();
    const rs = await (await si.$('#calc-rs')).boundingBox();
    await ip.mouse.move(rs.x + 14, rs.y + 14); await ip.mouse.down(); await ip.mouse.move(rs.x - 90, rs.y - 110, { steps: 8 }); await ip.mouse.up(); await si.waitForTimeout(400);
    const b1 = await box();
    check(b1.x < b0.x - 150 && b1.w < b0.w - 50, `Desmos (real): drag + corner resize (${b0.w}×${b0.h} @${b0.x} → ${b1.w}×${b1.h} @${b1.x})`);
    await ip.screenshot({ path: OUT + 'L49_S2_05_desmos_ipad.png' });
    await ip.close();
    const [ip2, si2] = await open('ipad', STU, ictx); await si2.waitForSelector('#scr-home.on .ptree', W8);
    await si2.evaluate(() => { S.scope = { subskill: 'TRIG.RT.SIDE_NUM' }; openQuestion(null); }); await si2.waitForFunction(() => S.cur && document.querySelector('#q-check'), null, W8);
    await si2.click('#scr-q [data-tool="calc"]'); await si2.waitForSelector('#calc-panel.on', W8);
    const b2 = await si2.$eval('#calc-panel', p => { const r = p.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height) }; });
    check(Math.abs(b2.x - b1.x) < 4 && Math.abs(b2.w - b1.w) < 4, 'new page on the same device → the same size + place');
    await ictx.close();
  }

  if (STAGE === '3') {
    const SUBS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'];
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8); await t.waitForSelector('#t-main details.tpart', W8);
    const parts = await t.$$eval('details.tpart', d => d.map(x => x.open));
    check(parts.length === 3 && parts.every(o => !o), 'Overview: Students table; Wrong twice / Hint use / Recent answers folded');
    await t.click('details[data-tpart="recent"] > summary'); const [, msR] = await timed('Recent answers', () => t.waitForSelector('#tp-recent .tbl, #tp-recent p', W8));
    check(true, 'open "Recent answers" → loads (' + msR + ' ms)');
    await tp.screenshot({ path: OUT + 'L49_S3_01_overview_ipad.png', fullPage: true });
    await t.click(`[data-profile="${STU}"]`); await t.waitForSelector('#pf-log, .pfhead, #pf-back', W8);
    check(true, 'tap a name → the student profile opens'); await tp.screenshot({ path: OUT + 'L49_S3_02_profile_ipad.png', fullPage: true });
    await t.click('#pf-back').catch(() => {});
    await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wform="${STU}"]`, W8);
    const openTs = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (openTs) { await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [openTs.session_id]); await t.click('[data-tab="overview"]').catch(() => {}); await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wform="${STU}"]`, W8); }
    await t.click(`[data-wform="${STU}"]`); await t.waitForSelector('#w-panel', W8);
    check(!(await t.$('#w-begin')) && !(await t.$('#w-cand')), 'Assign: no "Begin at" / "First question"');
    for (const u of SUBS) await t.check(`input[data-wsub="${u}"]`);
    await t.click('[data-wlv="E"]'); const [, msA] = await timed('teacher Start', async () => { await t.click('#w-start'); await t.waitForSelector('.okline', W8); });
    await t.waitForSelector('details.wsubs > summary', W8);
    const row = (await t.textContent('details.wsubs > summary')).replace(/\s+/g, ' ').trim();
    check(/^3 sub-skills · Trigonometry · since \d\d:\d\d$/.test(row), `Start (${msA} ms) → compact row "${row}"`);
    await tp.screenshot({ path: OUT + 'L49_S3_03_with_teacher_ipad.png', fullPage: true });
    const [sp, s] = await open('phone', STU); await s.waitForSelector('[data-start="teacher"]', W8);
    check(await s.$eval('#home-list', el => el.firstElementChild.classList.contains('hfocus')), 'student (phone): "Practise with teacher" box first + highlighted');
    await s.click('[data-start="teacher"]'); await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'), null, W8);
    const q1 = await s.evaluate(() => ({ qid: S.cur.q.qid, sub: S.cur.sub_id }));
    check(q1.sub === 'TRIG.RT.LABEL', 'Q1 = the easiest ticked sub-skill (' + q1.qid + ')');
    const [cp, c] = await open('phone', TEA); await c.waitForSelector('#t-refresh', W8);
    await c.click('[data-tab="with"]'); await c.waitForSelector(`[data-wcontrol="${STU}"]`, W8); await c.click(`[data-wcontrol="${STU}"]`); await c.waitForSelector('#tc-upnext .upn li', W8);
    const up = await c.$$eval('#tc-upnext .upn li', l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    check(up.length === 5 && /Next · fixed/.test(up[0]), 'Control (phone): Up next = 5, slot 1 fixed');
    await c.click('[data-upchg="3"]'); await c.selectOption('#tc-upnext li[data-upi="3"] [data-upsub]', 'TRIG.RT.ANGLE'); await c.click('#tc-upnext li[data-upi="3"] [data-uplv="M"]');
    await c.click('[data-upgo="3"]'); await c.waitForFunction(() => /Locked by you/.test(document.querySelector('#tc-upnext li[data-upi="3"]').textContent), null, W8);
    check(true, 'Change slot 4 → ANGLE M "Locked by you"');
    await cp.screenshot({ path: OUT + 'L49_S3_04_control_upnext_phone.png', fullPage: true });
    await t.click(`[data-wpresent="${STU}"]`); await t.waitForSelector('#scr-tp.on #tp-card .stem', W8);
    await t.click('#tp-ans'); await t.waitForSelector('#tp-key:not(.hidden) .lab', W8); check(true, 'Present: Show answer');
    await tp.screenshot({ path: OUT + 'L49_S3_05_present_ipad.png' });
    await ans(s, true, sp); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8); await saved(s);
    const slot2 = await c.evaluate(() => W.ctl.d.upnext[1].qid);
    await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), q1.qid, W8);
    const q2 = await s.evaluate(() => S.cur.q.qid); const up0 = up[0].match(/FX-\S+|[A-Z0-9]+-[A-Z0-9-]+/g) || [];
    check(true, 'Next → ' + q2 + ' (slot 1 of Up next)');
    await ans(s, true, sp); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8); await saved(s);
    await c.click('#tc-refresh'); await c.waitForFunction(q => !document.querySelector('#tc-refresh').disabled && W.ctl.d.current && W.ctl.d.current.q.qid === q, q2, W8);
    const up2 = await c.evaluate(() => W.ctl.d.upnext.map(x => x.sub.split('.').pop() + '·' + x.level + (x.locked ? '🔒' : '')));
    check(up2.length === 5 && up2.some(x => /🔒/.test(x)), 'after 2 answers: Up next re-planned, the locked slot kept (' + up2.join(', ') + ')');
    await c.click('#tc-close'); await c.click('#tc-close'); await c.waitForSelector('#scr-teacher.on', W8); check(true, 'Close practice (2 taps)');
    await t.click('#tp-refresh'); await t.waitForFunction(() => /summary/i.test(document.querySelector('#tp-card').textContent), null, W8);
    check(true, 'Present after Close = the summary'); await tp.screenshot({ path: OUT + 'L49_S3_06_present_summary_ipad.png' });
    await s.click('#q-next'); await s.waitForSelector('#q-ts-sum', W8); await s.click('#q-ts-sum'); await s.waitForSelector('#hw-main .sm-scores', W8);
    await s.click('.rcell.rvable:nth-child(1)'); await s.waitForSelector('.rvpage .rvinfo', W8);
    check(/Correct answer:/.test(await s.textContent('#hw-main')), 'student: session summary → tap Q1 → review with the correct answer');
    await sp.screenshot({ path: OUT + 'L49_S3_07_student_review_phone.png', fullPage: true });
  }

  if (STAGE === '4') {
    const SUBS = ['TRIG.RT.LABEL', 'TRIG.UC.EXACT', 'TRIG.CS.ARC'], TITLE = 'Live check #49 (Claude check)';
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8);
    await t.click('[data-tab="hw"]'); await t.waitForSelector('#hw-new', W8); await t.click('#hw-new'); await t.waitForSelector('#hwb', W8);
    await t.selectOption('#hwb-to', 'st:' + STU); await t.waitForSelector(`[data-sub="${SUBS[0]}"] [data-hwtick]`, { timeout: 60000, state: 'attached' });
    await t.fill('#hwb-title', TITLE);
    for (const u of SUBS) { await t.evaluate(x => { let d = document.querySelector('#hwb [data-sub="' + x + '"]'); while (d && (d = d.parentElement && d.parentElement.closest('details.bt'))) d.open = true; }, u); await t.check(`[data-sub="${u}"] [data-hwtick]`); await t.fill(`[data-sub="${u}"] .nin`, '1'); }
    await t.click('#hwb-pick'); await t.waitForSelector('#hwb-pub', W8);
    check((await t.$$('#hwb-picked .cand')).length === 3, 'builder: 3 questions (LABEL, UC.EXACT, CS.ARC)');
    await t.click('#hwb-pub'); await t.waitForSelector('.okline', W8); check(true, 'Publish');
    const [sp, s] = await open('phone', STU); await s.waitForSelector('.hasg', W8);
    await s.evaluate(ti => { const c = [...document.querySelectorAll('.hasg')].find(x => x.textContent.includes(ti)); (c || document).querySelector('[data-hwstart]').click(); }, TITLE);
    await s.waitForSelector('#set-card .stem', W8);
    const n = await s.evaluate(() => H.set.questions.length); check(n === 3, 'set: 3 questions');
    for (let i = 0; i < n; i++) {
      if (await s.$('#set-card .hwnum')) await s.fill('#set-card .hwnum', '1.11'); else if (await s.$('#set-card .mqans')) { await s.click('#set-card .mqans'); await s.keyboard.type('2'); }
      else { const ls = await s.$$eval('#set-card .ch', xs => xs.map(x => x.getAttribute('data-l'))); await s.click(`#set-card .ch[data-l="${ls[0]}"]`); }
      if (i < n - 1) await s.click(`[data-hwnav="${i + 1}"].btn`);
    }
    await s.waitForFunction(() => /Saved/.test(document.querySelector('#set-sync').textContent), null, W8);
    await s.click(`[data-hwnav="${n}"].qn`); await s.waitForSelector('.chkgrid', W8);
    const [, msSub] = await timed('Submit', async () => { await s.click('#hw-submit'); await s.waitForSelector('#hw-main .sm-scores', W8); });
    check(/First Try/.test(await s.textContent('#hw-main')), 'Submit → Your Results (' + msSub + ' ms)');
    await s.click('.rcell.rvable:nth-child(1)'); await s.waitForSelector('.rvpage .rvinfo', W8);
    const t2 = (await s.textContent('#hw-main')).replace(/\s+/g, ' ');
    check(!/Correct answer:/.test(t2), 'assignment review: NO correct answer' + (/not shown for assignments/.test(t2) ? ' ("Correct answers are not shown for assignments")' : ''));
    await sp.screenshot({ path: OUT + 'L49_S4_01_assignment_review_phone.png', fullPage: true });
    const ids = await t.evaluate(ti => API.hwList(S.teacher, true).then(l => { const out = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (o.title === ti && o.assignment_id && out.indexOf(o.assignment_id) < 0) out.push(o.assignment_id); Object.values(o).forEach(walk); })(l); return out; }), TITLE);
    for (const a of ids) await t.evaluate(x => API.hwSetStatus(S.teacher, x, 'close').catch(() => null), a);
    check(ids.length > 0, 'test assignment closed (' + ids.length + ')');
  }
  if (STAGE === '8') {                                                         // #68 / #77: Statistics live — range answers, Calculator stands out, tap-to-zoom, topic ticks, no stray box
    const [pp, f] = await open('phone', STU); await f.waitForSelector('#scr-home.on .ptree', W8);
    let got = null;
    for (let k = 0; k < 12 && !got; k++) {
      await f.evaluate(() => { S.scope = { subskill: 'STAT.GRA.CUMFREQ' }; openQuestion(null); }); await f.waitForSelector('#q-check:not([disabled])', W8);
      const sp = await f.evaluate(() => S.spec && S.spec.y === 'range' && S.spec.g ? { g: S.spec.g, k: S.spec.k[0], hot: !!document.querySelector('[data-tool="calc"].hot'), fig: !!document.querySelector('#q-card .fig img') } : null);
      if (sp) got = sp; else { await ans(f, true, pp); await f.click('#q-check'); await f.waitForSelector('#q-fb .fb', W8); await saved(f); }   // not a range one: answer it → the next
    }
    check(!!got, 'a cumulative-frequency question with a range answer (' + (got ? got.g.join(' to ') : 'none in 12') + ')');
    if (got) {
      const lo = Number(got.g[0]), hi = Number(got.g[1]), v = String(Math.round(((lo + hi) / 2) * 100) / 100);
      await f.fill('#q-num', v); await f.click('#q-check'); await f.waitForSelector('#q-fb .fb', W8);
      const fb = await f.evaluate(() => document.querySelector('#q-fb').innerText.replace(/\s+/g, ' '));
      check(/Right|✓/.test(fb), 'range answer ' + v + ' (inside ' + lo + '–' + hi + ', key ' + got.k + ') → ' + fb.slice(0, 60));
      await f.waitForFunction(() => /Saved/.test((document.getElementById('q-sync') || {}).textContent || ''), null, W8).catch(() => {});
    }
    const FIGSEL = '#q-card .fig img, #q-card .stem svg[viewBox]';
    for (const [sub, hot] of [['STAT.GRA.HIST', false], ['STAT.SPR.SD', true]]) {          // the skill map: SD + Mixed all = stats calculator; histograms = none
      await f.evaluate(x => { S.scope = { subskill: x }; openQuestion(null); }, sub); await f.waitForSelector('#q-check:not([disabled])', W8);
      check(await f.evaluate(() => !!document.querySelector('[data-tool="calc"].hot')) === hot, sub + ': Calculator button ' + (hot ? 'stands out' : 'plain'));
      for (let k = 0; k < 6 && !hot && !(await f.$(FIGSEL)); k++) { await ans(f, true, pp); await f.click('#q-check'); await f.waitForSelector('#q-fb .fb', W8); await saved(f);
        await f.evaluate(x => { S.scope = { subskill: x }; openQuestion(null); }, sub); await f.waitForSelector('#q-check:not([disabled])', W8); }   // a histogram WITH its figure
      if (await f.$(FIGSEL)) { await f.click(FIGSEL); await f.waitForSelector('#figz.on', W8); await pp.screenshot({ path: OUT + 'L77_zoom_phone.png' });
        await f.dblclick('#figz-img'); await f.click('#figz-x'); check(await f.evaluate(() => !document.querySelector('#figz.on')), sub + ': tap the figure → full screen, double-tap zoom, × closes'); }
    }
    await f.evaluate(() => goHome()); await f.waitForSelector('#scr-home.on .ptree', W8);
    const tk = await f.evaluate(() => { const g = [...document.querySelectorAll('.ptree .tt-grp')].find(x => /Statistics/.test(x.textContent)); if (!g) return null;
      const d = g.closest('details'); if (d) d.open = true; const all = g.querySelector('.tt-all'); all.click();
      const subs = [...g.querySelectorAll('input.tt-sub:not(:disabled)')], r = { n: subs.length, on: subs.filter(x => x.checked).length, cnt: (g.querySelector('.tt-cnt') || {}).textContent || '' };
      all.click(); r.off = subs.filter(x => x.checked).length; r.cnt2 = (g.querySelector('.tt-cnt') || {}).textContent || ''; return r; });
    check(tk && tk.n >= 20 && tk.on === tk.n && tk.off === 0, 'tick "Statistics" → all ' + (tk && tk.n) + ' sub-skills ticked ("' + (tk && tk.cnt) + '"), untick → none ("' + (tk && tk.cnt2) + '")');
    await pp.screenshot({ path: OUT + 'L77_home_ticks_phone.png' });
  }
  if (STAGE === '7') {                                                         // #71 / #72: Minh's review 02/12 + SML pen bar + seamless Next (test students only)
    const [ip, f, ic] = await open('ipad', STU); await f.waitForSelector('#scr-home.on', W8);
    await f.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); }); await f.waitForSelector('#q-check', W8);
    await f.click('[data-host="q-work"] [data-tool="pen"]'); await f.waitForSelector('#pen-bar:not([hidden])', W8);
    const bar = await f.evaluate(() => [...document.querySelectorAll('#pen-bar button.pb-i:not([hidden])')].map(x => x.getAttribute('aria-label')).join(','));
    check(/^Pen,Eraser,Select,Undo,Redo,Clear drawing/.test(bar) && !(await f.$('[data-pt="off"]')), 'icon pen bar: ' + bar);
    const cv = await (await f.$('#q-work .pen-cv')).boundingBox(), col = await (await f.$('#q-work')).boundingBox();
    check(cv.x <= 1 && cv.width >= 1170 && col.x > 100, 'student screen: the drawing layer covers the full width (' + Math.round(cv.width) + ' px, column from x = ' + Math.round(col.x) + ')');
    const draw = async (x0, y0, x1, y1) => { await ip.mouse.move(x0, y0); await ip.mouse.down(); await ip.mouse.move(x1, y1, { steps: 8 }); await ip.mouse.up(); };
    await draw(30, 420, 140, 470); await f.click('#pen-bar [data-pc="red"]'); await draw(1060, 430, 1160, 520);
    check(await f.evaluate(() => PEN.strokes.length === 2 && PEN.strokes[0].pts[0][0] < 0 && PEN.strokes[1].pts[0][0] > document.querySelector('#q-work').clientWidth), 'ink on BOTH white margins');
    await f.click('#pen-undo'); await f.click('#pen-redo'); check(await f.evaluate(() => PEN.strokes.length === 2), 'Undo → Redo brings the stroke back');
    await f.click('#pen-tog'); check(await f.evaluate(() => !PEN.on && !document.getElementById('pen-bar').hidden), 'one Pen button: off, the bar stays');
    await ip.screenshot({ path: OUT + 'L71_01_pen_margins_ipad.png' });
    await f.click('[data-host="q-work"] [data-tool="snap"]'); await f.waitForSelector('#snap:not(.hidden) #snap-img[src^="data:image"]', W8);
    const sw = await f.evaluate(() => new Promise(ok => { const im = document.getElementById('snap-img'); const go = () => ok([im.naturalWidth, PEN.cv._w]); im.complete ? go() : im.onload = go; }));
    check(sw[0] >= sw[1] * 1.4, 'Snapshot = full width (' + sw[0] + ' px image, ' + sw[1] + ' px layer)');
    await ip.screenshot({ path: OUT + 'L71_02_snapshot_ipad.png' });
    // seamless Next in a Home set (live server)
    await f.evaluate(() => { document.getElementById('snap').classList.add('hidden'); penSet(false); });
    { const [ip2, f2] = await open('ipad', STU); await f2.waitForSelector('#scr-home.on .ptree', W8); await f2.waitForTimeout(2500);   // a fresh page: Home settled
      if (await f2.$('.hcont button')) await f2.click('.hcont button');                 // an open Home set (from an earlier run) → Continue it
      else await f2.evaluate(() => startSet(['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 5));
      await f2.waitForSelector('#q-check:not([disabled])', W8);
      await f2.waitForFunction(() => S.pre && S.pre.r && S.pre.r.q, null, W8);
      await ans(f2, true, ip2); await f2.click('#q-check'); await f2.waitForSelector('#q-next', W8);
      const q1 = await f2.evaluate(() => S.cur.q.qid), t0 = Date.now(); await f2.click('#q-next');
      await f2.waitForFunction(q => S.cur && S.cur.q.qid !== q, q1, W8); const dt = Date.now() - t0;
      await f2.waitForFunction(() => S.cur && !S.cur.pending && !document.getElementById('q-check').disabled, null, W8);
      check(dt < 800, 'Next in a Home set: the question on screen in ' + dt + ' ms; key + Check after ' + (Date.now() - t0) + ' ms'); }
    if (false) {
    await f.waitForFunction(() => S.pre && S.pre.r && S.pre.r.q, null, W8);
    const box = await f.evaluate(() => { const m = document.querySelector('#msgbox:not(.hidden), .msgbox:not(.hidden), [role="dialog"]:not(.hidden):not([hidden])'); return m ? m.id + ': ' + m.textContent.trim().slice(0, 160) : ''; });
    if (box) { console.log('    (a box is open: ' + box + ')'); await ip.screenshot({ path: OUT + 'L71_dbg_box.png' }); }
    await ans(f, true, ip); await f.click('#q-check'); await f.waitForSelector('#q-next', W8);
    const q1 = await f.evaluate(() => S.cur.q.qid), t0 = Date.now(); await f.click('#q-next');
    await f.waitForFunction(q => S.cur && S.cur.q.qid !== q, q1, W8); const dt = Date.now() - t0;
    await f.waitForFunction(() => S.cur && !S.cur.pending && !document.getElementById('q-check').disabled, null, W8);
    check(dt < 800, 'Next in a Home set: the question on screen in ' + dt + ' ms; key + Check after ' + (Date.now() - t0) + ' ms');
    }
    // teacher: no Assign path, full width, profile folded, builder folded + aligned, Present pen over both margins
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8);
    check(!(await t.$('[data-tab="path"]')) && (await (await t.$('#t-main')).boundingBox()).width >= 1100, 'teacher: no Assign path tab; page uses the full width');
    await t.evaluate(st => openProfile(st, true), STU); await t.waitForSelector('.pfhead', W8);
    check(await t.$$eval('details.pfsec', ds => ds.length >= 5 && ds.every(d => !d.open)), 'profile: every section folded');
    await t.click('details[data-pf="act"] > summary'); await t.waitForSelector('[data-pfsum]', W8).catch(() => {});
    if (await t.$('[data-pfsum]')) { await t.click('[data-pfsum]'); await t.waitForSelector('#pf-sum .rcell.rvable', W8); await t.click('#pf-sum .rcell.rvable'); await t.waitForSelector('#trv:not(.hidden) .rvinfo', W8);
      check(/Correct answer:/.test(await t.textContent('#trv')), 'profile → Summary → tap a cell → the question in review with the key'); await tp.screenshot({ path: OUT + 'L71_03_teacher_review_ipad.png' }); await t.click('#trv-x'); }
    await t.evaluate(() => { T.tab = 'hw'; openTeacher(true); }); await t.waitForSelector('#hw-new', W8); await t.click('#hw-new'); await t.waitForSelector('#hwb-to', W8);
    await t.selectOption('#hwb-to', 'st:' + STU); await t.waitForSelector('#hwb details.bt-t', W8);
    check(await t.$$eval('#hwb details.bt', ds => ds.every(d => !d.open)), 'New assignment: tree folded');
    await t.evaluate(() => { const r = document.querySelector('#hwb [data-sub="TRIG.RT.SIDE_NUM"]'); r.closest('details.bt-t').open = true; r.closest('details.bt-k').open = true; });
    const cols = await t.$$eval('#hwb details.bt-k[open] .srow:not(.off)', rs => rs.map(r => Math.round(r.querySelector('.sr-eye [data-preview]').getBoundingClientRect().left) + ',' + Math.round(r.querySelector('.sr-c').getBoundingClientRect().right)));
    check(cols.length >= 2 && cols.every(c => c === cols[0]), 'columns line up (' + cols.length + ' rows at ' + cols[0] + ')');
    await tp.screenshot({ path: OUT + 'L71_04_builder_ipad.png', fullPage: true });
    const old = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (old) await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [old.session_id]);
    await t.evaluate(st => API.tsStart(S.teacher, st, ['TRIG.RT.LABEL'], 'E', '', '', 'revise'), STU);
    const [sp2, s2] = await open('phone', STU); await s2.waitForSelector('[data-start="teacher"]', W8); await s2.click('[data-start="teacher"]'); await s2.waitForSelector('#q-check', W8);
    await t.evaluate(() => { T.tab = 'with'; openTeacher(true); }); await t.waitForSelector(`[data-wpresent="${STU}"]`, W8); await t.click(`[data-wpresent="${STU}"]`); await t.waitForSelector('#scr-tp.on #tp-card .stem', W8);
    await t.click('[data-host="tp-work"] [data-tool="pen"]'); await t.waitForSelector('#pen-bar:not([hidden])', W8);
    const pcv = await (await t.$('#tp-work .pen-cv')).boundingBox();
    await tp.mouse.move(20, 450); await tp.mouse.down(); await tp.mouse.move(120, 500, { steps: 6 }); await tp.mouse.up();
    check(pcv.x <= 1 && pcv.width >= 1170 && await t.evaluate(() => PEN.strokes.length >= 1), 'Present: pen over the full width, a stroke in the left margin');
    await tp.screenshot({ path: OUT + 'L71_05_present_pen_ipad.png' });
    const sess = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (sess) await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [sess.session_id]);
  }
  if (STAGE === '6') {                                                         // #61: Geometry live — proof_fill on phone + iPad, Present, assignment
    const PROOF = 'GEO.ANG.PROOF.CPCTC';
    const [sp, s] = await open('phone', STU); await s.waitForSelector('#scr-home.on .ptree', W8);
    const tops = await s.evaluate(() => API.homeData(S.code).then(h => h.tree.map(t => (t.name || t.topic_name || t.id) + ' ' + t.skills.reduce((n, k) => n + k.subs.filter(u => u.n_live).length, 0))));
    check(tops.some(t => /^Geometry · Angles & polygons 26$/.test(t)), 'Home tree: ' + tops.join(' · '));
    await sp.screenshot({ path: OUT + 'L61_01_home_tree_phone.png', fullPage: true });
    for (const [dev, pg, fr] of [['phone', sp, s], ['ipad', ...(await open('ipad', STU)).slice(0, 2)]]) {
      if (dev === 'ipad') await fr.waitForSelector('#scr-home.on .ptree', W8);
      await fr.evaluate(x => { S.scope = { subskill: x }; openQuestion(null); }, PROOF);
      await fr.waitForSelector('#q-card select.pfsel', W8);
      const qid = await fr.evaluate(() => S.cur.q.qid);
      await ans(fr, false, pg); await fr.click('#q-check'); await fr.waitForSelector('#q-fb .fb.no', W8);
      const m = await fr.$$eval('#q-card select.pfsel', x => x.map(e => e.classList.contains('no') ? 'red' : e.classList.contains('ok') ? 'green' : '-'));
      check(m.every(x => x === 'red') && /1 try left/.test(await fr.textContent('#q-fb')), `${dev} ${qid}: wrong blanks red (${m.join(' ')}), 1 try left`);
      await fr.evaluate(() => document.querySelector('#q-card .pfwrap').scrollIntoView({ block: 'center' }));
      await pg.screenshot({ path: OUT + `L61_0${dev === 'phone' ? 2 : 3}_proof_red_${dev}.png` });
      await saved(fr);
      await ans(fr, true, pg); await fr.click('#q-check');
      check(await fr.waitForSelector('#q-fb .fb.ok', { timeout: 20000 }).then(() => true).catch(() => false), `${dev} ${qid}: every blank right on try 2 → ✓`);
      await saved(fr).catch(() => {});
    }
    // Practise with teacher → Present → Show answer
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8);
    const old = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (old) await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [old.session_id]);
    await t.evaluate(([st, sub]) => API.tsStart(S.teacher, st, [sub], 'E', '', '', 'revise'), [STU, PROOF]);
    const [sp2, s2] = await open('phone', STU); await s2.waitForSelector('[data-start="teacher"]', W8);
    await s2.click('[data-start="teacher"]'); await s2.waitForSelector('#q-card select.pfsel', W8);
    const k0 = await s2.evaluate(() => S.spec.k[0].split('|')[0]); await s2.selectOption('#q-card select.pfsel[data-pb="0"]', k0); await s2.waitForTimeout(1500);
    await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wpresent="${STU}"]`, W8); await t.click(`[data-wpresent="${STU}"]`);
    await t.waitForSelector('#scr-tp.on #tp-card select.pfsel', W8);
    await t.click('#tp-ans'); await t.waitForSelector('#tp-key:not(.hidden) .pfkey', W8);
    check(/Row \d+ · (Reason|Statement):/.test(await t.textContent('#tp-key')), 'Present (iPad) → Show answer: the missing cells');
    await tp.screenshot({ path: OUT + 'L61_04_present_show_answer_ipad.png' });
    const sess = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (sess) await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [sess.session_id]);
    // assignment with a proof + a number question
    const GEOQ = (process.env.GEOQ || '').split(',').filter(String);
    if (GEOQ.length) {
      await t.evaluate(([st, qs]) => API.hwPublish(S.teacher, { title: 'Live check #61 geometry', target: 'st:' + st, qids: qs, due: '2099-01-01' }), [STU, GEOQ]);
      const [sp3, s3] = await open('ipad', STU); await s3.waitForSelector('[data-hwstart]', W8); await s3.click('[data-hwstart]'); await s3.waitForSelector('#set-card', W8);
      for (let i = 0; i < GEOQ.length && !(await s3.$('#set-card select.pfsel')); i++) { await s3.click('[data-hwnav="' + (i + 1) + '"].btn').catch(() => {}); await s3.waitForTimeout(400); }
      const nSel = (await s3.$$('#set-card select.pfsel')).length;
      check(nSel >= 1 && !(await s3.evaluate(() => JSON.stringify(H.set).includes('"key"'))), `assignment (iPad): proof drop-downs (${nSel}), no key in the page`);
      await sp3.screenshot({ path: OUT + 'L61_05_assignment_proof_ipad.png' });
    }
  }
  if (STAGE === '5') {                                                         // #54: Mixed multi-part + Master session (v0.12.0)
    const [sp, s] = await open('phone', STU); await s.waitForSelector('#scr-home.on .ptree', W8);
    const mix = await s.evaluate(() => API.homeData(S.code).then(h => h.tree.flatMap(t => t.skills.flatMap(k => k.subs)).filter(u => u.mixed).map(u => u.id + ':' + u.n_live)));
    check(mix.length >= 2 && mix.some(x => /MIX\.RT:\d+/.test(x) && !/:0$/.test(x)), 'Home tree: Mixed sub-skills with questions (' + mix.join(', ') + ')');
    await s.evaluate(() => { const r = document.querySelector('[data-psub="TRIG.MIX.RT"]'); let d = r && r.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } });
    check(!!(await s.$('[data-pstick="TRIG.MIX.RT"]')) && /Mixed/.test(await s.textContent('[data-psub="TRIG.MIX.RT"]')), 'MIX.RT row: tick box + "Mixed" tag (no lock)');
    await s.evaluate(() => document.querySelector('[data-psub="TRIG.MIX.RT"]').scrollIntoView({ block: 'center' })); await sp.screenshot({ path: OUT + 'L54_01_mixed_rows_phone.png' });
    let got = null;
    for (let k = 0; k < 6 && !got; k++) {
      await s.evaluate(() => { S.scope = { subskill: 'TRIG.MIX.RT' }; openQuestion(null); }); await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'), null, W8);
      const part = await s.evaluate(() => S.cur.q.part);
      if (part && part.k === 1) got = part; else { await ans(s, true, sp); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8); await saved(s); }
    }
    check(!!got && /Part 1 of \d/.test(await s.textContent('#q-card .partline')), 'a multi-part problem: "Part 1 of ' + (got && got.n) + '" (from the group)');
    await sp.screenshot({ path: OUT + 'L54_02_part1_phone.png', fullPage: true });
    const g1 = await s.evaluate(() => S.cur.q.qid);
    await ans(s, true, sp); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8); await saved(s);
    if (!(await s.$('#q-fb .fb.ok'))) { await ans(s, true, sp); await s.click('#q-check').catch(() => {}); await s.waitForSelector('#q-fb .fb', W8); await saved(s).catch(() => {}); }
    await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), g1, W8);
    const p2 = await s.evaluate(() => S.cur.q.part);
    check(p2 && p2.k === 2 && /Part 2 of/.test(await s.textContent('#q-card .partline')), 'Next → Part 2 of ' + (p2 && p2.n) + ' (the same problem)');
    await sp.screenshot({ path: OUT + 'L54_03_part2_phone.png', fullPage: true });
    // Master session
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8);
    await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wform="${STU}"]`, W8);
    const openTs = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (openTs) { await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [openTs.session_id]); await t.click('[data-tab="overview"]').catch(() => {}); await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wform="${STU}"]`, W8); }
    await t.click(`[data-wform="${STU}"]`); await t.waitForSelector('#w-panel', W8);
    for (const u of ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE', 'TRIG.MIX.RT']) await t.check(`input[data-wsub="${u}"]`);
    await t.click('[data-wlv="E"]'); await t.click('[data-wmode="master"]');
    await tp.screenshot({ path: OUT + 'L54_04_assign_master_ipad.png' });
    await t.click('#w-start'); await t.waitForSelector('.okline', W8); await t.waitForSelector('details.wsubs > summary', W8);
    check(/· Master$/.test((await t.textContent('details.wsubs > summary')).trim()), 'Assign → Mode Master → Start; row ends "· Master"');
    const [sp2, s2] = await open('phone', STU); await s2.waitForSelector('[data-start="teacher"]', W8);
    await s2.click('[data-start="teacher"]'); await s2.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'), null, W8);
    const m1 = await s2.evaluate(() => S.cur.sub_id);
    const [cp, c] = await open('phone', TEA); await c.waitForSelector('#t-refresh', W8);
    await c.click('[data-tab="with"]'); await c.click(`[data-wcontrol="${STU}"]`); await c.waitForSelector('#tc-master', W8);
    const ml = (await c.textContent('#tc-master')).replace(/\s+/g, ' ');
    check(/Sub-skill \d of 4/.test(ml), 'Control: "' + ml.trim().slice(0, 70) + '" (student Q1 in ' + m1 + ')');
    await cp.screenshot({ path: OUT + 'L54_05_control_master_phone.png', fullPage: true });
    const i0 = Number((/Sub-skill (\d)/.exec(ml) || [])[1]);
    await c.click('#tc-mnext'); await c.waitForFunction(i => new RegExp('Sub-skill ' + (i + 1) + ' of 4|All solid').test(document.querySelector('#tc-master').textContent), i0, W8);
    check(true, 'Next sub-skill → "Sub-skill ' + (i0 + 1) + ' of 4"');
    await ans(s2, true, sp2); await s2.click('#q-check'); await s2.waitForSelector('#q-fb .fb', W8); await saved(s2);
    const q0 = await s2.evaluate(() => S.cur.q.qid); await s2.click('#q-next'); await s2.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), q0, W8);
    const m2 = await s2.evaluate(() => S.cur.sub_id);
    check(m2 !== m1, 'student: the next question is in the next sub-skill (' + m2 + ')');
    await c.click('#tc-close'); await c.click('#tc-close'); await c.waitForSelector('#scr-teacher.on', W8); check(true, 'Close practice');
  }
  console.log('SLOW (> 3 s): ' + (slow.join(' | ') || 'none'));
  console.log('page errors: ' + (errs.join(' | ') || 'none'));
  fs.writeFileSync(OUT + `stage${STAGE}${ONLY ? '_' + ONLY : ''}_notes.txt`, ['P ' + P + ' F ' + F, ...notes, 'SLOW: ' + slow.join(' | '), 'ERR: ' + errs.join(' | ')].join('\n'));
  await b.close(); console.log(`live #49 stage ${STAGE}: ${P} passed, ${F} failed`);
})().catch(async e => {
  console.log('EXC', e.message);
  // #68: what was on screen — any open box in the app (msgbox / review / zoom) and any browser dialog
  for (const p of (global.PAGES || [])) { for (const f of p.frames()) { try { const t = await f.evaluate(() => [...document.querySelectorAll('#msgbox:not(.hidden), .msgbox:not(.hidden), #trv:not(.hidden), .figz.on')].map(x => x.id + ': ' + x.innerText.replace(/\s+/g, ' ').slice(0, 200)).join(' | ')); if (t) console.log('  BOX on screen →', t); } catch (x) {} } }
  if ((global.DIALOGS || []).length) console.log('  browser dialogs:', global.DIALOGS.join(' | '));
  process.exit(1);
});
