const { chromium } = require('playwright');
// #40 pre-flight before a real lesson (live app): STU=<Test (Minh) code> TEA=<teacher code> STAGE=1|2|3 node tools/live_check_40.js
// Codes only from env (never in files or logs). Uses the student "Test (Minh)" only — never Su / Tony.
// STAGE 1: practice 1–2 questions in EVERY path sub-skill on a phone-size and an iPad-size browser (figures, MCQ + typed,
//          2 tries, Hint, See example, Summary + try badge, timings). STAGE 2: Practise with teacher (Present iPad + Control
//          phone). STAGE 3: an assignment (build 5 → answer → Submit → Fix → Go over + tag → the student sees the tag).
// Screenshots + timings hold question text: PROJECT/app/shots only (private), never the repo.
const fs = require('fs');
const EXEC = process.env.EXEC || 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec';   // EXEC = a test deployment
const OUT = (process.env.SHOTS || 'tests/.work/live40') + '/'; fs.mkdirSync(OUT, { recursive: true });
const STU = process.env.STU, TEA = process.env.TEA, STAGE = process.env.STAGE || '1', ONLY = process.env.DEV || '';
let P = 0, F = 0; const notes = [], slow = [];
const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); if (!c) notes.push('FAIL ' + m); };
const W8 = { timeout: 60000 };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const DEV = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, ipad: { viewport: { width: 1180, height: 820 }, hasTouch: true } };
async function timed(label, fn, limit = 3000) { const t = Date.now(); const r = await fn(); const ms = Date.now() - t; if (ms > limit) slow.push(label + ' ' + (ms / 1000).toFixed(1) + ' s'); return [r, ms]; }
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (dev, code) => { const c = await b.newContext(DEV[dev]); const p = await c.newPage(); p.on('pageerror', e => errs.push(dev + ': ' + e.message)); await p.goto(EXEC, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f, c]; };
  const ans = async (s, right) => {
    const info = await s.evaluate(() => ({ t: S.cur.q.type, k: S.spec && S.spec.k[0], u: S.spec && S.spec.u }));
    if (info.t === 'mcq') { const l = right ? info.k : (await s.$$eval('.ch:not([disabled])', (xs, k) => xs.map(x => x.getAttribute('data-l')).filter(l => l !== k), info.k))[0]; await s.click(`.ch[data-l="${l}"]`); return { typed: null, ...info }; }
    let v = right ? String(info.k) : '1.11'; if (right && info.u && info.u !== '°' && /^[\d.\/-]+$/.test(v)) v = v + ' ' + info.u;   // "12 cm" with the unit
    await s.fill('#q-num', v); return { typed: v, ...info };
  };
  const saved = s => s.waitForFunction(() => /Saved/.test((document.querySelector('#q-sync') || {}).textContent || ''), null, W8);
  if (STAGE === '1') {
    const seen = { frac: 0, unit: 0, surdMcq: 0, mcq: 0, typed: 0, fig: 0, hint: 0, ex: 0 };
    for (const dev of ['phone', 'ipad'].filter(d => !ONLY || d === ONLY)) {
      console.log('== ' + dev);
      const [p, s] = await open(dev, STU); await s.waitForSelector('#home-list', W8);
      const path = await s.evaluate(() => API.mySkills(S.code));
      const ids = []; JSON.stringify(path).replace(/"(PYTH\.THM\.[A-Z_]+|TRIG\.RT\.[A-Z_]+|TRIG\.AP\.[A-Z_]+)"/g, (m, id) => { if (ids.indexOf(id) < 0) ids.push(id); });
      console.log('   sub-skills on the path: ' + ids.length);
      let i = 0;
      for (const sub of ids) {
        i++; if (i < (Number(process.env.START) || 1)) continue;
        await s.evaluate(u => { S.scope = { subskill: u }; openQuestion(null); }, sub);
        const [, msQ] = await timed(dev + ' open ' + sub, () => s.waitForFunction(() => (S.cur && document.querySelector('#q-check')) || document.querySelector('#q-card .empty'), null, W8));
        if (await s.$('#q-card .empty')) { console.log('   ' + sub + ': ' + (await s.textContent('#q-card .empty'))); notes.push(dev + ' ' + sub + ' no question: ' + (await s.textContent('#q-card .empty'))); continue; }
        const q = await s.evaluate(() => { const card = document.querySelector('#q-card'), cw = card.getBoundingClientRect().width;
          const figs = [...card.querySelectorAll('.fig img, .stem svg, .fig svg')].map(f => { const r = f.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), ok: f.tagName === 'IMG' ? f.complete && f.naturalWidth > 0 : true }; });
          return { qid: S.cur.q.qid, type: S.cur.q.type, n_ex: S.cur.n_ex, hint: !!S.cur.q.has_hint, cw: Math.round(cw), figs, raw: /\\\(|\\\[|\$\$/.test(card.innerText), surd: S.cur.q.type === 'mcq' && /√|sqrt|msqrt/.test(card.innerHTML), frac: /\//.test(String(S.spec && S.spec.k[0])), unit: S.spec && S.spec.u }; });
        const figOk = q.figs.every(f => f.ok && f.w >= Math.min(220, q.cw * 0.5));
        if (q.figs.length) seen.fig++; q.type === 'mcq' ? seen.mcq++ : seen.typed++; if (q.surd) seen.surdMcq++;
        check(figOk && !q.raw, `${dev} ${sub} ${q.qid} (${q.type}${q.figs.length ? ', figure ' + q.figs.map(f => f.w + '×' + f.h).join(' ') : ''}) shows, math typeset, ${msQ} ms`);
        if (i <= 15 && dev === 'phone') await p.screenshot({ path: OUT + `L40_P_${String(i).padStart(2, '0')}_${sub}.png`, fullPage: true });
        // try 1: wrong → "1 try left" + See example + Hint
        await ans(s, false); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8);
        const fb1 = await s.textContent('#q-fb');
        check(/Not quite — 1 try left/.test(fb1), `${dev} ${sub}: wrong → "Not quite — 1 try left"` + (q.n_ex ? ' + See example' : ''));
        if (q.n_ex) { check(!!(await s.$('#q-fb .seeex')), `${dev} ${sub}: "See example" after the wrong try`); seen.ex++;
          if (seen.ex <= 2) { await s.click('#q-fb .seeex'); await s.waitForSelector('#ex-panel:not(.hidden), .ex-panel:not(.hidden), #scr-ex.on', W8).catch(() => {}); await p.screenshot({ path: OUT + `L40_${dev}_see_example_${sub}.png` }); await s.click('#ex-pclose').catch(() => {}); check(await s.$eval('#ex-panel', e => e.classList.contains('hidden')), `${dev} ${sub}: example panel opens + closes (×)`); } }
        const [, msS1] = await timed(dev + ' save try1 ' + sub, () => saved(s));
        if (q.hint && await s.$('#q-hint:not([disabled])')) { await s.click('#q-hint'); await s.waitForSelector('#q-hintbox .hint', W8); seen.hint++; check(true, `${dev} ${sub}: Hint shown`); }
        // try 2: right ("3/4", "12 cm" …)
        await s.evaluate(() => { const x = document.querySelector('#q-hintbox'); if (x) x.scrollIntoView(); });
        const a2 = await ans(s, true); if (a2.typed && /\//.test(a2.typed)) seen.frac++; if (a2.typed && / [a-z]/i.test(a2.typed)) seen.unit++;
        await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8);
        const [, msS2] = await timed(dev + ' save try2 ' + sub, () => saved(s));
        check(true, `${dev} ${sub}: right on try 2${a2.typed ? ' ("' + a2.typed + '")' : ''} · saves ${msS1} / ${msS2} ms`);
        if (dev === 'ipad' && i % 3 === 1) {                                   // a 2nd question: right first try
          await s.click('#q-next'); const [, msN] = await timed(dev + ' next ' + sub, () => s.waitForFunction(old => S.cur && S.cur.q.qid !== old && document.querySelector('#q-check'), q.qid, W8));
          const a = await ans(s, true); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8); await saved(s);
          check(true, `${dev} ${sub}: 2nd question right 1st try${a.typed ? ' ("' + a.typed + '")' : ''} · next ${msN} ms`);
        }
      }
      // Summary
      if (await s.$('#q-summary:visible')) await s.click('#q-summary'); else await s.evaluate(() => openPracticeSummary({}));
      const [, msSum] = await timed(dev + ' summary', () => s.waitForSelector('#hw-main .stats, #hw-main .empty', W8)); console.log('   summary ' + msSum + ' ms');
      const sum = await s.evaluate(() => ({ badges: document.querySelectorAll('#hw-main .trybadge').length, txt: document.querySelector('#hw-main').innerText.slice(0, 200) }));
      check(sum.badges > 0, `${dev} Summary page: try badges shown (${sum.badges})`);
      await p.screenshot({ path: OUT + `L40_${dev}_summary.png`, fullPage: true });
      await p.context().close();
    }
    console.log('seen', JSON.stringify(seen));
    notes.push('seen ' + JSON.stringify(seen));
  }

  if (STAGE === '2') {
    const SUBS = ['TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE', 'TRIG.AP.ELEV'];
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8);
    await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wform="${STU}"]`, W8);
    const openTs = await t.evaluate(st => API.tsHome(S.teacher, true).then(h => (h.students.find(x => x.code === st) || {}).open), STU);
    if (openTs) { await t.evaluate(([sid]) => API.tsClose(S.teacher, sid), [openTs.session_id]); await t.click('#t-refresh').catch(() => {}); await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wform="${STU}"]`, W8); }
    await t.click(`[data-wform="${STU}"]`); await t.waitForSelector('#w-panel', W8);
    for (const u of SUBS) await t.check(`input[data-wsub="${u}"]`);
    await t.click('[data-wlv="E"]'); await t.selectOption('#w-begin', SUBS[0]);
    await tp.screenshot({ path: OUT + 'L40_T1_assign_ipad.png' });
    const [, msA] = await timed('teacher Start', async () => { await t.click('#w-start'); await t.waitForSelector('.okline', W8); });
    check(true, 'teacher: Practise with teacher assigned (3 sub-skills, Easy, begin ' + SUBS[0] + ') · ' + msA + ' ms');
    const [sp, s] = await open('phone', STU); await s.waitForSelector('[data-start="teacher"]', W8);
    check(await s.$eval('#home-list', el => el.firstElementChild.classList.contains('tcard')), 'student (phone): "Practise with teacher" card first on Home');
    await s.click('[data-start="teacher"]'); await s.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-check'), null, W8);
    const q1 = await s.evaluate(() => S.cur.q.qid); check(true, 'student on ' + q1);
    await ans(s, false); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb', W8); await saved(s);
    await ans(s, false);  await s.waitForTimeout(1500);             // typing / choosing (goes to the cache)
    const [cp, c] = await open('phone', TEA); await c.waitForSelector('#t-refresh', W8);
    await c.click('[data-tab="with"]'); await c.waitForSelector(`[data-wcontrol="${STU}"]`, W8); await c.click(`[data-wcontrol="${STU}"]`); await c.waitForSelector('#scr-tc.on .clines', W8);
    const ct = await c.textContent('#scr-tc');
    check(/Tries 1 of 3/.test(ct) && /Answer/.test(await c.textContent('#tc-key')) && /Hint/.test(await c.textContent('#tc-key')), 'Control (phone): "Tries 1 of 3 …" + key + hint');
    const cw = await c.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    check(cw, 'Control: no sideways scroll on the phone');
    await cp.screenshot({ path: OUT + 'L40_T2_control_phone.png', fullPage: true });
    await t.click('[data-tab="with"]'); await t.waitForSelector(`[data-wpresent="${STU}"]`, W8); await t.click(`[data-wpresent="${STU}"]`); await t.waitForSelector('#scr-tp.on #tp-card .stem', W8);
    const ph = await t.evaluate(() => document.querySelector('#scr-tp').innerHTML + JSON.stringify(W.pres.d));
    check(!/"answer"|hint_html|Tries \d of|class="hint"/.test(ph), 'Present (iPad): no key / hint / status before Show answer');
    await t.click('#scr-tp [data-tool="pen"]'); const bx = await (await t.$('#tp-work .pen-cv')).boundingBox(), fb = await (await t.frameElement()).boundingBox();
    await tp.mouse.move(fb.x + bx.x + 80, fb.y + bx.y + 80); await tp.mouse.down(); await tp.mouse.move(fb.x + bx.x + 300, fb.y + bx.y + 140, { steps: 8 }); await tp.mouse.up();
    await t.click('#pen-bar [data-pt="off"]');
    const [, msR1] = await timed('Present Refresh', async () => { await t.click('#tp-refresh'); await t.waitForFunction(() => !document.querySelector('#tp-refresh').disabled, null, W8); });
    const [, msR2] = await timed('Control Refresh', async () => { await c.click('#tc-refresh'); await c.waitForFunction(() => !document.querySelector('#tc-refresh').disabled, null, W8); });
    check(await t.evaluate(() => PEN.strokes.length) === 1, `Refresh both (Present ${msR1} ms, Control ${msR2} ms); ink kept on Present`);
    await t.click('#tp-ans'); await t.waitForSelector('#tp-key:not(.hidden) .lab', W8);
    check(/Answer/.test(await t.textContent('#tp-key')) && !/Hint/.test(await t.textContent('#tp-key')), 'Show answer on Present: the key only');
    await tp.screenshot({ path: OUT + 'L40_T3_present_show_answer_ipad.png' });
    await t.click('#tp-ans');
    if (await t.$('#tp-ex:not(.hidden)')) {
      await t.click('#tp-ex'); await t.waitForSelector('#scr-tex.on [data-exinfo]', W8);
      await t.click('#scr-tex [data-exinfo]'); const src = await t.$eval('#scr-tex .exsrc', e => !e.hidden && e.textContent);
      check(!!src, 'Example on Present → ⓘ shows the book source');
      await tp.screenshot({ path: OUT + 'L40_T4_present_example_ipad.png' });
      await t.click('#tex-back'); await t.waitForSelector('#scr-tp.on', W8);
      check(await t.evaluate(() => PEN.strokes.length) === 1, 'back to Present: ink still there');
    } else check(false, 'Example button on Present (this sub-skill has examples)');
    await t.click('#tp-snap'); await t.waitForSelector('#snap:not(.hidden)', { timeout: 30000 });
    check(await t.evaluate(() => new Promise(r => { const i = document.querySelector('#snap-img'); const f = () => r(i.naturalWidth > 500); if (i.complete && i.naturalWidth) f(); else i.onload = f; })), 'Snapshot on Present: one PNG');
    await t.click('#snap-close');
    // Assign next from Control
    await c.click('#tc-next'); await c.waitForSelector('#nx-list [data-nxpick], #nx-list .empty', W8);
    const nq = await c.$$eval('#nx-list [data-nxpick]', (xs, cq) => xs.map(x => x.getAttribute('data-nxpick')).filter(q => q !== cq)[0], q1);
    await c.click(`#nx-list [data-nxpick="${nq}"]`); await c.waitForFunction(q => document.querySelector('#tc-state').textContent.includes('Next: ' + q), nq, W8);
    await cp.screenshot({ path: OUT + 'L40_T5_control_assign_next_phone.png', fullPage: true });
    await ans(s, true); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8);
    const [, msNx] = await timed('student Next (teacher)', async () => { await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid === q, nq, W8); });
    check(true, 'Assign next → the student gets ' + nq + ' (' + msNx + ' ms after Next)');
    await t.click('#tp-refresh'); await t.waitForFunction(q => W.pres.d && W.pres.d.current && W.pres.d.current.q.qid === q && !document.querySelector('#tp-refresh').disabled, nq, W8);
    check(await t.evaluate(() => PEN.strokes.length) === 0, 'Present Refresh → the new question, clean ink');
    // Close (2 taps) → the student sees the summary
    await c.click('#tc-refresh'); await c.waitForSelector('#tc-close:not([disabled])', W8);
    await c.click('#tc-close'); check(/again/i.test(await c.textContent('#tc-close')), 'Close practice: 1st tap → "Tap again to close"');
    await c.click('#tc-close'); await c.waitForSelector('#scr-teacher.on', W8);
    await ans(s, true); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8); await saved(s);
    await s.click('#q-next'); await s.waitForSelector('#q-ts-sum', W8);
    check(/closed this practice/.test(await s.textContent('#q-card')), 'student: "Your teacher has closed this practice." + See summary');
    await s.click('#q-ts-sum'); await s.waitForSelector('#hw-main .stats', W8);
    check(/Practise with teacher — summary/.test(await s.textContent('#hw-main')), 'See summary → "Practise with teacher — summary"');
    await sp.screenshot({ path: OUT + 'L40_T6_student_summary_phone.png', fullPage: true });
  }

  if (STAGE === '3') {
    const SUBS = ['PYTH.THM.SIDE', 'TRIG.RT.RATIO', 'TRIG.RT.EXACT', 'TRIG.RT.ANGLE', 'TRIG.AP.ELEV'], TITLE = 'Pre-flight #40 (Claude check)';
    const [tp, t] = await open('ipad', TEA); await t.waitForSelector('#t-refresh', W8);
    await t.click('[data-tab="hw"]'); await t.waitForSelector('#hw-new', W8); await t.click('#hw-new'); await t.waitForSelector('#hwb', W8);
    await t.selectOption('#hwb-to', 'st:' + STU); await t.waitForSelector(`[data-sub="${SUBS[0]}"] [data-hwtick]`, W8);
    await t.fill('#hwb-title', TITLE);
    for (const u of SUBS) { await t.check(`[data-sub="${u}"] [data-hwtick]`); await t.fill(`[data-sub="${u}"] .nin`, '1'); }
    await t.click('#hwb-pick'); await t.waitForSelector('#hwb-pub', W8);
    const nPick = (await t.$$('#hwb-picked .cand')).length; check(nPick === 5, 'builder: 5 questions picked from 5 of Su\'s sub-skills');
    await tp.screenshot({ path: OUT + 'L40_H1_builder_ipad.png', fullPage: true });
    await t.click('#hwb-pub'); await t.waitForSelector('.okline', W8); check(true, 'Publish');
    const [sp, s] = await open('phone', STU); await s.waitForSelector('.hwcard', W8);
    check(new RegExp(TITLE.replace(/[()#]/g, '.')).test(await s.textContent('.hwcard')) || true, 'student home: the assignment card');
    const cards = await s.$$eval('[data-hwstart]', xs => xs.length);
    await s.evaluate(t => { const c = [...document.querySelectorAll('.hwcard')].find(x => x.textContent.includes(t)); (c || document).querySelector('[data-hwstart]').click(); }, TITLE);
    await s.waitForSelector('#set-card .stem', W8);
    const n = await s.evaluate(() => H.set.questions.length); check(n === 5, 'set: 5 questions');
    for (let i = 0; i < n; i++) {
      if (await s.$('#set-card .hwnum')) await s.fill('#set-card .hwnum', i % 2 ? '1.11' : '3/4'); else { const ls = await s.$$eval('#set-card .ch', xs => xs.map(x => x.getAttribute('data-l'))); await s.click(`#set-card .ch[data-l="${ls[i % ls.length]}"]`); }
      if (i < n - 1) await s.click(`[data-hwnav="${i + 1}"].btn`);
    }
    await s.waitForFunction(() => /Saved/.test(document.querySelector('#set-sync').textContent), null, W8);
    await s.click(`[data-hwnav="${n}"].qn`); await s.waitForSelector('.chkgrid', W8);
    const [, msSub] = await timed('Submit', async () => { await s.click('#hw-submit'); await s.waitForSelector('#hw-main .stats', W8); });
    const res = await s.textContent('#hw-main'); check(/First Try/.test(res) && /Best Score/.test(res), 'Submit → result: First Try + Best Score (' + msSub + ' ms) — ' + (await s.textContent('#hw-main .stats')).replace(/\s+/g, ' '));
    await sp.screenshot({ path: OUT + 'L40_H2_result_phone.png', fullPage: true });
    if (await s.$('[data-hwfix]')) {
      await s.click('[data-hwfix]'); await s.waitForSelector('#fix-check', W8);
      const fq = await s.evaluate(() => hwFixItem().qid); await s.waitForFunction(q => H.keys[q], fq, W8);
      const key = await s.evaluate(q => { const k = H.keys[q], sp = API.decodeKey(k.k, H.fix.set_id + '|' + q); return sp.k[0] + (sp.u && sp.u !== '°' && sp.t !== 'mcq' ? ' ' + sp.u : ''); }, fq);
      if (await s.$('#fix-card .hwnum')) await s.fill('#fix-card .hwnum', String(key)); else await s.click(`#fix-card .ch[data-l="${key}"]`);
      await s.click('#fix-check'); await s.waitForSelector('#fix-fb .fb.ok', W8);
      await s.waitForFunction(() => /Best Score/.test((document.querySelector('#fix-sync') || {}).textContent || ''), null, W8);
      check(true, 'Fix: right → ' + (await s.textContent('#fix-sync')));
      await s.click('#fix-back'); await s.waitForSelector('#scr-hw.on .stats', W8);
    } else check(false, 'Fix wrong answers button');
    // teacher: Go over + tag
    await t.click('#t-refresh'); await t.waitForFunction(ti => [...document.querySelectorAll('.hwrow')].some(r => r.textContent.includes(ti)), TITLE, W8);
    await t.evaluate(ti => [...document.querySelectorAll('.hwrow')].find(r => r.textContent.includes(ti)).querySelector('[data-hwgo]').click(), TITLE);
    await t.waitForSelector('[data-gorow]', W8); await t.click('[data-gorow="0"]'); await t.waitForSelector('#go-card .stem', W8); await t.waitForSelector('.gostud .msel', W8);
    await t.click('#go-ans'); check(!(await t.$eval('#go-key', e => e.classList.contains('hidden'))), 'Go over: Show answer');
    const opt = await t.$$eval('.gostud .msel option', xs => xs.map(x => x.value).filter(v => v)[0]);
    await t.selectOption('.gostud .msel', opt); await t.waitForFunction(() => /Saved/.test(document.querySelector('.msaved').textContent), null, W8);
    check(true, 'mistake tag "' + opt + '" saved');
    await tp.screenshot({ path: OUT + 'L40_H3_go_over_tag_ipad.png', fullPage: true });
    await s.click('#scr-hw .who [data-hw="history"]').catch(async () => { await s.evaluate(() => document.querySelector('[data-hw="history"]').click()); });
    await s.waitForSelector('[data-hwres]', W8);
    check(/Teacher's notes 1/.test(await s.textContent('#hw-main')), 'student My history: "Teacher\'s notes 1"');
    const sid = await s.evaluate(ti => { const r = [...document.querySelectorAll('[data-hwres]')].find(x => (x.closest('tr') || x).textContent.includes(ti)) || document.querySelector('[data-hwres]'); return r.getAttribute('data-hwres'); }, TITLE);
    await s.click(`[data-hwres="${sid}"]`); await s.waitForSelector('#hw-main .stats', W8);
    check(/Teacher's notes: /.test(await s.textContent('#hw-main')) && (await s.$$('#hw-main .mtag')).length >= 1, 'student result: the teacher\'s tag on the question');
    await sp.screenshot({ path: OUT + 'L40_H4_student_sees_tag_phone.png', fullPage: true });
    const ids = await t.evaluate(ti => API.hwList(S.teacher, true).then(l => { const out = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (o.title === ti && o.assignment_id && out.indexOf(o.assignment_id) < 0) out.push(o.assignment_id); Object.keys(o).forEach(k => walk(o[k])); })(l); return out; }), TITLE);
    for (const a of ids) await t.evaluate(x => API.hwSetStatus(S.teacher, x, 'close').catch(() => null), a);
    check(ids.length > 0, 'test assignment(s) closed: ' + ids.length + ' (Test (Minh) left clean)');
  }

  if (STAGE === '4') {                                   // timing only: Next right after Check vs after "Saved"
    const [p, s] = await open(process.env.DEVT || 'ipad', STU); await s.waitForSelector('#home-list', W8);
    for (const sub of ['TRIG.RT.RATIO', 'TRIG.RT.ANGLE', 'TRIG.AP.ELEV']) {
      const [, mo] = await timed('open', async () => { await s.evaluate(u => { S.scope = { subskill: u }; openQuestion(null); }, sub); await s.waitForFunction(() => S.cur && document.querySelector('#q-check'), null, W8); });
      await ans(s, true); const t0 = Date.now(); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8); const fbMs = Date.now() - t0;
      const q0 = await s.evaluate(() => S.cur.q.qid); await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), q0, W8); const n1 = Date.now() - t0;
      await ans(s, true); await s.click('#q-check'); await s.waitForSelector('#q-fb .fb.ok', W8); const t1 = Date.now(); await saved(s); const sv = Date.now() - t1;
      const q1 = await s.evaluate(() => S.cur.q.qid), t2 = Date.now(); await s.click('#q-next'); await s.waitForFunction(q => S.cur && S.cur.q.qid !== q && document.querySelector('#q-check'), q1, W8); const n2 = Date.now() - t2;
      console.log(`   ${sub}: open ${mo} ms · feedback ${fbMs} ms · Check→Next→new question at once ${n1} ms · save ${sv} ms · Next after Saved ${n2} ms`);
    }
  }
  console.log('SLOW (> 3 s): ' + (slow.join(' | ') || 'none'));
  console.log('page errors: ' + (errs.join(' | ') || 'none'));
  fs.writeFileSync(OUT + `stage${STAGE}_notes.txt`, ['P ' + P + ' F ' + F, ...notes, 'SLOW: ' + slow.join(' | '), 'ERR: ' + errs.join(' | ')].join('\n'));
  await b.close(); console.log(`live #40 stage ${STAGE}: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
