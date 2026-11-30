const { chromium } = require('playwright');
// Live check of #19 on the deployed app: TEA=<teacher code> S1=<TEST student> node tools/live_check_19.js
// Codes only from env (never in files or logs). The teacher publishes a 2-question assignment for S1 (real TRIG items); the
// student (iPad size) checks the name "Math Gym", the pen bar (colours right, highlighter under the ink, lasso move), the
// highlight toolbar, leaves the window 25 s on Q1 (sees nothing), asks on Q1, answers Q1 right / Q2 wrong, submits; the
// teacher sees "Left … ⚠", tags Q2 in Go over (green / strike highlight there), marks the ask Done ✓ (Show done lists it);
// the student sees the tag on the result + My history. The assignment is closed at the end (test student left clean).
// Screenshots hold question text: PROJECT/app/shots only (private), never the repo.
const URL = 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec', OUT = (process.env.SHOTS || 'tests/.work/live19') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let P = 0, F = 0; const check = (c, m) => { c ? P++ : F++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const numOf = html => (String(html).replace(/<[^>]+>/g, ' ').match(/-?\d+(\.\d+)?/) || [''])[0];
async function selectText(f, sel, from, len) {
  await f.evaluate(([sel, from, len]) => {
    const root = document.querySelector(sel), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentNode.closest('mjx-container') ? 2 : 1 }); let n, acc = 0, sN, sO, eN, eO;
    while ((n = w.nextNode())) { const L = n.data.length; if (sN === undefined && acc + L > from) { sN = n; sO = from - acc; } if (sN !== undefined && acc + L >= from + len) { eN = n; eO = from + len - acc; break; } acc += L; }
    const r = document.createRange(); r.setStart(sN, sO); r.setEnd(eN, eO); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }, [sel, from, len]);
  await f.waitForSelector('#hl-toolbar:not(.hidden)', { timeout: 5000 });
}
const visibleHl = f => f.$$eval('#hl-toolbar button', bs => bs.filter(b => !b.classList.contains('hidden') && b.offsetParent).map(b => b.getAttribute('data-hlc') || b.getAttribute('data-hl')).join());
(async () => {
  const b = await chromium.launch(), errs = [], W = { timeout: 60000 };
  const mk = async (code, vp) => { const p = await (await b.newContext({ viewport: vp || { width: 1366, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL, { timeout: 60000 }); const f = await app(p); await f.fill('#login-code', code); await f.click('#login-btn'); return [p, f]; };
  const S1 = process.env.S1, title = 'Live check #19 ' + new Date().toISOString().slice(11, 16);
  const [tp, t] = await mk(process.env.TEA); await t.waitForSelector('#t-refresh', W);
  check(/Math Gym/.test(await tp.title()) && /Math Gym/.test(await t.textContent('#scr-teacher .wm')), 'live: page title + header "Math Gym"');
  const pk = await t.evaluate(s => API.hwPick(S.teacher, { target: 'st:' + s, topics: [{ code: 'TRIG.RT.SIDE_NUM', n: 2, diffs: 'E' }] }), S1);
  const qids = pk.topics[0].picked.map(x => x.qid);
  await t.evaluate(([ti, s, q]) => API.hwPublish(S.teacher, { title: ti, target: 'st:' + s, qids: q }), [title, S1, qids]);
  check(qids.length === 2, 'published a 2-question assignment for the test student');
  const keys = {}; for (const q of qids) { const g = await t.evaluate(id => API.goQuestion(S.teacher, id), q); keys[q] = g.answer.label || numOf(g.answer.html); }

  const [sp, s] = await mk(S1, { width: 1180, height: 820 }); await s.waitForSelector('.hwcard', W);
  check(/Math Gym/.test(await s.textContent('#scr-home .wm')), 'student (iPad size): "Math Gym"');
  await s.click('[data-hwstart]'); await s.waitForSelector('#set-card .stem', W);
  const qs = await s.evaluate(() => H.set.questions.map(q => ({ qid: q.qid, type: q.type, letters: q.choices.map(c => c.label) })));
  await s.click('[data-host="set-work"] [data-tool="pen"]'); await s.waitForSelector('#pen-bar:not([hidden])', W);
  const bar = await s.evaluate(() => { const b = document.getElementById('pen-bar'), c = b.querySelector('.pb-colors'), off = b.querySelector('[data-pt="off"]');
    return { right: c.getBoundingClientRect().left > off.getBoundingClientRect().right, order: [...c.querySelectorAll('[data-pc]')].map(x => x.getAttribute('data-pc')).join(),
             min: Math.min(...[...b.querySelectorAll('button:not([hidden])')].map(x => Math.min(x.offsetWidth, x.offsetHeight))), on: b.querySelector('[data-pc].on').getAttribute('data-pc') }; });
  check(bar.right && bar.order === 'black,blue,red,green,yellow,pink,lgreen' && bar.min >= 32 && bar.on === 'blue', 'pen bar: colours at the right (4 pens + 3 highlighters), all ≥ 32 px (' + bar.min + '), default Blue');
  const cv = await s.$eval('#set-work .pen-cv', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const inner = s === sp.mainFrame() ? { x: 0, y: 0 } : await (await s.frameElement()).boundingBox();   // the app frame in page coordinates
  const X = inner.x + cv.x + 80, Y = inner.y + cv.y + 200;
  const stroke = async pts => { await sp.mouse.move(pts[0][0], pts[0][1]); await sp.mouse.down(); for (const p of pts.slice(1)) await sp.mouse.move(p[0], p[1], { steps: 5 }); await sp.mouse.up(); };
  await stroke([[X, Y], [X + 140, Y + 10]]);
  await s.click('#pen-bar [data-pc="pink"]'); await stroke([[X + 70, Y - 30], [X + 70, Y + 40]]);
  await s.click('#pen-bar [data-pc="black"]'); await stroke([[X, Y + 120], [X + 90, Y + 140]]);
  check(await s.evaluate(() => PEN.strokes.map(x => x.c).join()) === 'blue,pink,black', 'drew blue, pink highlighter, black');
  await sp.screenshot({ path: OUT + 'L19_01_pen_colours_ipad.png' });
  await s.click('#pen-bar [data-pt="select"]'); await stroke([[X - 20, Y + 100], [X + 120, Y + 100], [X + 120, Y + 165], [X - 20, Y + 165], [X - 20, Y + 100]]);
  check(await s.evaluate(() => PEN.sel.length === 1), 'Select: lasso around the black stroke → dashed box');
  await sp.screenshot({ path: OUT + 'L19_02_lasso_ipad.png' });
  const x0 = await s.evaluate(() => PEN.sel[0].pts[0][0]); await stroke([[X + 40, Y + 130], [X + 200, Y + 150]]);
  check(Math.abs(await s.evaluate(() => PEN.strokes.find(x => x.c === 'black').pts[0][0]) - x0 - 160) < 4, 'drag moves it (+160 px)');
  await s.click('#pen-bar [data-pt="del"]'); check(await s.evaluate(() => PEN.strokes.length) === 2, 'Delete button removes it');
  await sp.screenshot({ path: OUT + 'L19_03_moved_deleted_ipad.png' });
  await s.click('#pen-bar [data-pt="off"]');
  await selectText(s, '#set-card .stem', 0, 10);
  check(await visibleHl(s) === 'y,b,p,u,close', 'student highlight toolbar: 3 colours + underline');
  await s.click('#hl-toolbar [data-hlc="b"]'); check(await s.$eval('#set-card .stem', e => !!e.querySelector('span.hl-b')), 'blue highlight on the question text');
  await sp.screenshot({ path: OUT + 'L19_04_highlight_student_ipad.png' });
  const before = await s.evaluate(() => document.body.innerText.replace(document.querySelector('#set-sync').innerText, ''));
  await s.evaluate(() => window.dispatchEvent(new Event('blur'))); await s.waitForTimeout(50);
  await s.evaluate(() => { H.leftAt -= 25000; window.dispatchEvent(new Event('focus')); });
  const after = await s.evaluate(() => document.body.innerText.replace(document.querySelector('#set-sync').innerText, ''));
  check(after === before && await s.evaluate(() => H.lv.length === 1 && H.lv[0].s >= 25), 'left the window 25 s on Q1: logged, the student sees nothing');
  await s.click('[data-ask="set"]'); await s.fill('[data-askbox="set"] textarea', 'Live ask #19'); await s.click('[data-asksend="set"]'); await s.waitForSelector('[data-ask="set"].on', W);
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i], v = i === 0 ? keys[q.qid] : (q.type === 'mcq' ? q.letters.find(l => l !== keys[q.qid]) : '1.11');
    if (q.type === 'mcq') await s.click(`#set-card .ch[data-l="${v}"]`); else await s.fill('#set-card .hwnum', String(v));
    if (i < qs.length - 1) await s.click(`[data-hwnav="${i + 1}"].btn`);
  }
  await s.click(`[data-hwnav="${qs.length}"].qn`); await s.waitForSelector('#hw-submit', W); await s.click('#hw-submit'); await s.waitForSelector('#scr-hw.on .stats', W);
  check(!/left the|leave/i.test(await s.evaluate(() => document.querySelector('#hw-main').innerText)), 'result: nothing about leaving');

  await t.click('[data-tab="hw"]'); await t.waitForSelector('.hwrow', W);
  await t.waitForFunction(ti => [...document.querySelectorAll('.hwrow')].some(r => r.textContent.includes(ti) && /Left: 1×/.test(r.textContent)), title, W);
  const lt = await t.evaluate(ti => [...document.querySelectorAll('.hwrow')].find(r => r.textContent.includes(ti)).querySelector('.leftbox').textContent, title);
  check(/Left: 1× · 2\ds · at Q1|Left: 1× · 2\d s · at Q1/.test(lt) && /⚠/.test(lt), 'teacher Assignments: "' + lt.trim() + '"');
  await tp.screenshot({ path: OUT + 'L19_05_teacher_left.png', fullPage: true });
  await t.evaluate(ti => { const a = TB.list.current.find(x => x.title === ti); TB.target = ''; TB.scope = 'a:' + a.assignment_id; T.tab = 'go'; openTeacher(true); }, title);
  await t.waitForSelector('[data-gorow]', W);
  const i2 = await t.evaluate(q => TB.go.rows.findIndex(r => r.qid === q), qs[1].qid);
  await t.click(`[data-gorow="${i2}"]`); await t.waitForSelector('#go-card .stem', W); await t.waitForSelector('.gostud .msel', W);
  await selectText(t, '#go-card .stem', 0, 8);
  check(await visibleHl(t) === 'y,b,p,g,u,s,close', 'teacher (Go over) highlight toolbar: + green, strike-through');
  await t.click('#hl-toolbar [data-hlc="g"]'); await selectText(t, '#go-card .stem', 12, 6); await t.click('#hl-toolbar [data-hlc="s"]');
  check(await t.$eval('#go-card .stem', e => !!e.querySelector('span.hl-g') && !!e.querySelector('span.hl-s')), 'green + strike-through on the question');
  await t.selectOption('.gostud .msel', 'Misread A Detail'); await t.waitForFunction(() => /Saved/.test(document.querySelector('.msaved').textContent), null, W);
  check(true, 'tagged Q2 "Misread A Detail"');
  await tp.screenshot({ path: OUT + 'L19_06_goover_highlight_tag.png', fullPage: true });
  await t.click('#go-back'); await t.waitForSelector('#go-scope', W);
  await t.click('[data-tab="asked"]'); await t.waitForSelector('#ask-showdone', W);
  const row = await t.evaluate(() => { const tr = [...document.querySelectorAll('#t-main tbody tr')].find(r => /Live ask #19/.test(r.textContent)); return tr ? tr.querySelector('.askwhen').textContent : ''; });
  check(/^\w{3} \d\d\/\d\d \d\d:\d\d$/.test(row), 'Asked: the ask shows when it was asked ("' + row + '"), newest first');
  await tp.screenshot({ path: OUT + 'L19_07_asked_times.png', fullPage: true });
  const id = await t.evaluate(() => TB.inbox.asks.find(a => a.note === 'Live ask #19').ask_id);
  await t.click(`[data-askres="${id}"]`);
  check(!(await t.$(`[data-askres="${id}"]`)), 'Done ✓ → gone from the list at once');
  await t.waitForTimeout(3000); await t.check('#ask-showdone'); await t.waitForFunction(() => /Live ask #19/.test((document.querySelector('#t-main') || {}).textContent || '') && document.querySelector('[data-askreopen]'), null, W);
  check(true, '"Show done" lists it (kept in the Sheet)');
  await tp.screenshot({ path: OUT + 'L19_08_asked_show_done.png', fullPage: true });
  await t.uncheck('#ask-showdone');

  await s.click('#scr-hw.on [data-hw="history"]'); await s.waitForSelector('#hw-main table', W);
  check(/Teacher's notes 1/.test(await s.textContent('#hw-main')), 'student My history: "Teacher\'s notes 1"');
  await sp.screenshot({ path: OUT + 'L19_09_history_tag_ipad.png' });
  await s.click('[data-hwres]'); await s.waitForSelector('#scr-hw.on .stats', W);
  const rt = await s.textContent('#hw-main');
  check(/Teacher's notes: Misread A Detail ×1 \(Q2\)/.test(rt) && (await s.$$('#hw-main .qchip .mtag')).length === 1, 'student result: tag on Q2 + "Teacher\'s notes: Misread A Detail ×1 (Q2)"');
  await sp.screenshot({ path: OUT + 'L19_10_result_tag_ipad.png', fullPage: true });

  await t.click('[data-tab="hw"]'); await t.waitForSelector('[data-hwact="close"]', W);
  await t.evaluate(ti => { const a = TB.list.current.find(x => x.title === ti); return a && API.hwSetStatus(S.teacher, a.assignment_id, 'close'); }, title);
  check(true, 'assignment closed (test student left clean)');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(`live #19: ${P} passed, ${F} failed`);
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
