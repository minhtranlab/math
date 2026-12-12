// #19 in the browser (made-up FX1): one pen bar (tools left · 4 pens + 3 highlighters right, ≥ 32 px, default Blue,
// highlighters under the ink), Select = lasso → dashed box → drag / Delete / Undo, strokes stay put with More space, Notes
// open in math; highlight toolbar (students 3 colours + underline; teacher + green + strike-through); homework leave log
// (student sees nothing; teacher "Left: …" + ⚠); teacher mistake tags on the student's result / history / Open; Asked with
// times + Done ✓ + Show done; the app is called Math Gym; site manifest (iPad full screen). Screenshots → SHOTS (T19_*).
const fs = require('fs'), path = require('path');
const { setup, sleep, shot, login, check, summary, practise } = require('./h'); const { goTab } = require('./h');
const { TEACHER } = require('./server');
const KEY = { 'FX-001': 'B', 'FX-005': 'A', 'FX-006': 'C', 'FX-007': 'A', 'FX-002': '5.00', 'FX-003': '36.9' };
async function stroke(page, pts) {                                // a pen stroke (mouse = the "pen" on a laptop)
  await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 });
  await page.mouse.up();
}
async function selectText(page, sel, from, len) {                 // select words in the question text, then "mouse up"
  await page.evaluate(([sel, from, len]) => {
    const root = document.querySelector(sel), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n, acc = 0, sN, sO, eN, eO;
    while ((n = w.nextNode())) { const L = n.data.length; if (sN === undefined && acc + L > from) { sN = n; sO = from - acc; } if (sN !== undefined && acc + L >= from + len) { eN = n; eO = from + len - acc; break; } acc += L; }
    const r = document.createRange(); r.setStart(sN, sO); r.setEnd(eN, eO); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }, [sel, from, len]);
  await page.waitForSelector('#hl-toolbar:not(.hidden)');
}
const visibleHl = page => page.$$eval('#hl-toolbar button', bs => bs.filter(b => !b.classList.contains('hidden') && b.offsetParent).map(b => b.getAttribute('data-hlc') || b.getAttribute('data-hl')));
(async () => {
  const E = await setup();
  try {
    const sp = (await E.newPage()).page, tp = (await E.newPage()).page, gas = E.st.gas;
    console.log('app name');
    await login(sp, E.url, 'FX-T03'); await sp.waitForSelector('#scr-home.on .ptree');
    check(/Math Gym/.test(await sp.textContent('#scr-home .wm')) && !/Math Skill Bank/.test(await sp.content()), 'the app shows "Math Gym" (header, sign-in)');

    console.log('pen bar');
    await practise(sp, 'TRIG.RT.LABEL');
    await sp.click('[data-host="q-work"] [data-tool="pen"]'); await sp.waitForSelector('#pen-bar:not([hidden])');
    const bar = await sp.evaluate(() => {
      const b = document.getElementById('pen-bar'), kids = [...b.children], cols = b.querySelector('.pb-colors'), off = b.querySelector('[data-pw="2"]');
      const pcs = [...cols.querySelectorAll('[data-pc]')];
      return { last: kids[kids.length - 1] === cols, right: cols.getBoundingClientRect().left > off.getBoundingClientRect().right, order: pcs.map(x => x.getAttribute('data-pc')).join(),
               gap: !!cols.querySelector('.pb-gap'), min: Math.min(...[...b.querySelectorAll('button:not([hidden])')].map(x => Math.min(x.getBoundingClientRect().width, x.getBoundingClientRect().height))),
               on: (b.querySelector('[data-pc].on') || {}).getAttribute && b.querySelector('[data-pc].on').getAttribute('data-pc'), hl: pcs.filter(x => x.classList.contains('pb-hl')).length,
               tools: kids.filter(x => x.tagName === 'BUTTON').slice(0, 4).map(x => x.getAttribute('data-pt')).join() };
    });
    check(bar.last && bar.right && bar.order === 'black,blue,red,green,yellow,pink,lgreen' && bar.gap && bar.hl === 3, 'colours at the RIGHT end: Black · Blue · Red · Green · gap · Yellow · Pink · Light green (tools on the left)');
    check(bar.min >= 32 && bar.on === 'blue' && bar.tools === 'pen,eraser,select,del', 'every button ≥ 32 px (' + bar.min + '), default Blue; Pen · Eraser · Select · Delete first (#71 icons)');
    check(await sp.evaluate(() => PEN_C.black === '#1b1b1b' && PEN_C.pink === 'rgba(255,111,181,0.34)' && PEN_C.lgreen === 'rgba(110,214,110,0.36)' && PEN_C.yellow === 'rgba(245,196,0,0.38)'), 'exact colours from the SML entry (#1b1b1b, see-through pink / light green / yellow)');
    const cv = await sp.$eval('#q-work .pen-cv', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const X = cv.x + 60, Y = cv.y + 120;
    await stroke(sp, [[X, Y], [X + 120, Y]]);                                         // blue ink
    await sp.click('#pen-bar [data-pc="yellow"]'); await stroke(sp, [[X + 60, Y - 30], [X + 60, Y + 30]]);   // highlighter across it, drawn later
    const px = await sp.evaluate(([x, y]) => { const c = document.querySelector('#q-work .pen-cv'), r = c.getBoundingClientRect(), k = devicePixelRatio || 1; return [...c.getContext('2d').getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data]; }, [X + 60, Y]);
    check(px[2] > 150 && px[0] < 90 && px[3] > 240, 'highlighter drawn UNDER the ink: where they cross the pixel stays blue ink (rgba ' + px.join(',') + ')');
    await sp.click('#pen-bar [data-pc="black"]'); await stroke(sp, [[X, Y + 200], [X + 80, Y + 220]]);
    check(await sp.evaluate(() => PEN.strokes.map(s => s.c).join()) === 'blue,yellow,black', '3 strokes: blue, yellow highlighter, black');
    await shot(sp, 'T19_01_pen_colours');

    console.log('Select (lasso)');
    await sp.click('#pen-bar [data-pt="select"]');
    check(await sp.$eval('#pen-bar [data-pt="del"]', b => b.hidden), 'Delete hidden until something is selected');
    await stroke(sp, [[X - 20, Y + 180], [X + 110, Y + 180], [X + 110, Y + 245], [X - 20, Y + 245], [X - 20, Y + 180]]);   // loop around the black stroke
    check(await sp.evaluate(() => PEN.sel.length === 1 && PEN.sel[0].c === 'black') && !(await sp.$eval('#pen-bar [data-pt="del"]', b => b.hidden)), 'lasso around the black stroke → selected (dashed box), Delete shown');
    await shot(sp, 'T19_02_lasso_box');
    const x0 = await sp.evaluate(() => PEN.sel[0].pts[0][0]);
    await stroke(sp, [[X + 40, Y + 210], [X + 140, Y + 260]]);                          // drag inside the box
    const x1 = await sp.evaluate(() => PEN.strokes.find(s => s.c === 'black').pts[0][0]);
    check(Math.abs(x1 - x0 - 100) < 3, 'drag inside the box moves the selection (+' + Math.round(x1 - x0) + ' px)');
    await sp.click('#pen-bar [data-pt="undo"]');
    check(Math.abs(await sp.evaluate(() => PEN.strokes.find(s => s.c === 'black').pts[0][0]) - x0) < 1, 'Undo puts it back');
    await stroke(sp, [[X - 20, Y + 180], [X + 110, Y + 180], [X + 110, Y + 245], [X - 20, Y + 245], [X - 20, Y + 180]]);
    await sp.click('#pen-bar [data-pt="del"]');
    check(await sp.evaluate(() => PEN.strokes.map(s => s.c).join()) === 'blue,yellow', 'Delete button removes the selected stroke (iPad: no keyboard needed)');
    await sp.click('#pen-bar [data-pt="undo"]');
    await stroke(sp, [[X - 20, Y + 180], [X + 110, Y + 180], [X + 110, Y + 245], [X - 20, Y + 245], [X - 20, Y + 180]]);
    await sp.keyboard.press('Delete');
    check(await sp.evaluate(() => PEN.strokes.length) === 2, 'keyboard Delete works too');
    const before = await sp.evaluate(() => ({ h: PEN.cv._h, p: JSON.stringify(PEN.strokes[0].pts) }));
    await sp.click('.screen.on [data-tool="pen"]'); await sp.click('[data-host="q-work"] [data-tool="space"]'); await sp.click('[data-host="q-work"] [data-tool="pen"]');
    const after = await sp.evaluate(() => ({ h: PEN.cv._h, p: JSON.stringify(PEN.strokes[0].pts), n: PEN.strokes.length }));
    check(after.h > before.h && after.p === before.p && after.n === 2, 'More space: the area grows (' + before.h + ' → ' + after.h + ' px), the drawing stays where it was');
    await sp.click('.screen.on [data-tool="pen"]');
    check(await sp.evaluate(() => PEN.strokes.length === 2 && !PEN.on), 'Pen off: the drawing stays visible');
    await sp.click('[data-host="q-work"] [data-tool="notes"]'); await sp.waitForSelector('#notes-lines .nl');
    check(await sp.$eval('#notes-lines .nl', n => n.classList.contains('nm')), 'Notes pad opens with a math line (MSB is all math)');
    await sp.click('[data-close="notes"]');

    console.log('highlight toolbar (student)');
    await selectText(sp, '#q-stem', 0, 8);
    check(JSON.stringify(await visibleHl(sp)) === '["y","b","p","u","close"]', 'student: 3 colours + underline (no green, no strike-through)');
    await shot(sp, 'T19_03_highlight_student');
    await sp.click('#hl-toolbar [data-hlc="y"]');
    check(await sp.$eval('#q-stem', s => s.querySelectorAll('span.hl-y').length > 0) && await sp.$eval('#hl-toolbar', t => t.classList.contains('hidden')), 'yellow applied, toolbar closed');
    await sp.click('#q-stem span.hl-y'); await sp.waitForSelector('#hl-toolbar:not(.hidden)');
    check((await visibleHl(sp)).includes('del'), 'click a highlight → toolbar with Remove');
    await sp.click('#hl-toolbar [data-hlc="u"]');
    check(await sp.$eval('#q-stem', s => s.querySelectorAll('span.hl-u').length > 0 && !s.querySelector('span.hl-y')), 'changed to underline');
    await sp.click('[data-host="q-work"] [data-tool="pen"]'); await selectText(sp, '#q-stem', 0, 3).catch(() => {});
    check(await sp.$eval('#hl-toolbar', t => t.classList.contains('hidden')), 'never while the pen is on');
    await sp.click('.screen.on [data-tool="pen"]');

    console.log('homework: leave log (silent) + teacher tags for the student');
    const aid = gas.call('hwPublish', [TEACHER, { title: 'Trig HW', target: 'st:FX-T03', qids: ['FX-007', 'FX-001'] }]).assignment_id;
    await sp.click('#scr-q .qexit'); await sp.waitForSelector('[data-hwstart]');
    await sp.click('[data-hwstart]'); await sp.waitForSelector('#set-card .stem');
    const txt = () => sp.evaluate(() => document.body.innerText.replace(document.querySelector('#set-sync').innerText, ''));
    const bodyBefore = await txt();
    await sp.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(30);
    await sp.evaluate(() => { H.leftAt -= 30000; window.dispatchEvent(new Event('focus')); });           // away 30 s on Q1
    await sp.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(30);
    await sp.evaluate(() => { H.leftAt -= 900; window.dispatchEvent(new Event('focus')); });             // < 2 s: ignored
    const bodyAfter = await txt();
    check(await sp.evaluate(() => H.lv.length === 1 && H.lv[0].q === 1 && H.lv[0].s === 30 && H.lv[0].a === ''), 'leave logged: Q1, 30 s, no answer yet; < 2 s ignored');
    if (bodyAfter !== bodyBefore) { let i = 0; while (bodyAfter[i] === bodyBefore[i]) i++; console.log('DIFF at', i, JSON.stringify(bodyBefore.slice(i - 40, i + 60)), '→', JSON.stringify(bodyAfter.slice(i - 40, i + 60))); }
    check(bodyAfter === bodyBefore && !(await sp.$('.toast')) && !/record|left the|leave/i.test(bodyAfter), 'student sees nothing (no notice line, no toast)');
    check(await sp.evaluate(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); return document.querySelector('#set-card .stem').dispatchEvent(e); }), 'nothing blocked (right-click menu still allowed)');
    const q0 = await sp.evaluate(() => H.set.questions[0].qid), q1 = await sp.evaluate(() => H.set.questions[1].qid);
    await sp.click(`#set-card .ch[data-l="${KEY[q0]}"]`); await sp.click('[data-hwnav="1"].btn'); await sp.waitForSelector('#set-card .stem');
    await sp.click(`#set-card .ch[data-l="${q1 === 'FX-001' ? 'A' : 'B'}"]`);
    await sp.click('[data-hwnav="2"].btn'); await sp.waitForSelector('#hw-submit'); await sp.click('#hw-submit'); await sp.waitForSelector('#hw-main .sm-scores');
    check(!/left|leave/i.test(await sp.textContent('#hw-main')), 'result page: nothing about leaving');
    const sid = gas.table('Sets').find(s => s.assignment_id === aid).set_id;
    gas.call('homeData', ['FX-T03']);
    gas.call('tagMistake', [TEACHER, { set_id: sid, qid: q1 }, 'Misread A Detail', 'private note']);
    await sp.click('#scr-hw .who [data-hw="history"]'); await sp.waitForSelector('[data-hwres]');
    check(/Teacher's notes 1/.test(await sp.textContent('#hw-main')), 'My history: "Teacher\'s notes 1" on the set');
    await shot(sp, 'T19_04_history_tag');
    await sp.click(`[data-hwres="${sid}"]`); await sp.waitForSelector('#hw-main .sm-scores');
    const resTxt = await sp.textContent('#hw-main');
    check(/Teacher's note: Misread A Detail\s*1\s*Q2/.test(resTxt) && (await sp.$$('#hw-main .rcell .mtag')).length === 1 && !/private note/.test(resTxt), 'result: label on Q2 + "Teacher\'s notes: Misread A Detail ×1 (Q2)"; the private note is not shown');
    await shot(sp, 'T19_05_result_teacher_tag');
    await sp.click(`[data-hwopen="${sid}"]`); await sp.waitForSelector('#fix-card .stem');
    await sp.click('[data-fixnav="1"]'); await sp.waitForSelector('#fix-card .mtag');
    check(/Teacher: Misread A Detail/.test(await sp.textContent('#fix-card')), 'Open: "Teacher: Misread A Detail" on the question');

    console.log('teacher: Left line, Go over, highlight extras, Asked');
    gas.call('askTeacher', ['FX-T03', { set_id: sid, qid: q0 }, true, 'Why?']);
    await login(tp, E.url, 'TEACH-FX-9'); await tp.waitForSelector('#t-refresh');
    await goTab(tp, 'hw'); await tp.waitForSelector('.hwrow');
    const lt = await tp.textContent('.hwrow .leftbox');
    check(/Left: 1× · 30 s · at Q1/.test(lt) && /⚠/.test(lt), 'Assignments: "Left: 1× · 30 s · at Q1" ⚠ (left 30 s, then answered Q1 right)');
    await shot(tp, 'T19_06_teacher_left');
    await tp.click(`[data-hwgo="${aid}"]`); await tp.waitForSelector('[data-gorow]');
    const rowQ0 = await tp.$$eval('[data-gorow]', (rs, q) => { const r = rs.find(x => x.textContent.trim() === q); return r && r.getAttribute('data-gorow'); }, q0);
    await tp.click(`[data-gorow="${rowQ0}"]`); await tp.waitForSelector('#go-card .stem'); await tp.waitForSelector('.gostud');
    const gs = await tp.textContent('#go-students');
    check(/Left the window 1× · 30 s on this question/.test(gs) && /⚠/.test(gs), 'Go over: "Left the window 1× · 30 s on this question" ⚠');
    check(/\w{3} \d\d\/\d\d \d\d:\d\d/.test(await tp.textContent('.gostud .askwhen')) && !!(await tp.$('[data-godone]')), 'Go over: the ask badge shows its time + Done ✓');
    await selectText(tp, '#go-card .stem', 0, 6);
    check(JSON.stringify(await visibleHl(tp)) === '["y","b","p","g","u","s","close"]', 'teacher: + green and strike-through');
    await tp.click('#hl-toolbar [data-hlc="s"]');
    check(await tp.$eval('#go-card .stem', s => !!s.querySelector('span.hl-s')), 'strike-through applied');
    await shot(tp, 'T19_07_teacher_highlight');
    await tp.click('[data-godone]'); await tp.waitForFunction(() => !document.querySelector('[data-godone]'));
    check(gas.table('Asks').find(a => a.note === 'Why?').status === 'resolved', 'Done ✓ in Go over → resolved');
    gas.call('askTeacher', ['FX-T03', { set_id: sid, qid: q1 }, true, 'Second one']);
    await tp.click('#go-back'); await tp.waitForSelector('[data-gorow]');
    await goTab(tp, 'asked'); await tp.waitForSelector('.askwhen');
    check(/^\w{3} \d\d\/\d\d \d\d:\d\d$/.test((await tp.textContent('#t-main tbody .askwhen')).trim()) && /Done ✓/.test(await tp.textContent('#t-main')) && !/Resolve/.test(await tp.textContent('#t-main')), 'Asked: each ask shows when ("Mon 30/11 09:12" style), "Done ✓" (no "Resolve")');
    await shot(tp, 'T19_08_asked_times');
    await tp.click('[data-askres]');
    check(!(await tp.$('[data-askres]')), 'Done ✓ → the ask leaves the list at once');
    await sleep(300);
    check(gas.table('Asks').find(a => a.note === 'Second one').status === 'resolved', 'kept in the Sheet (status resolved)');
    await tp.check('#ask-showdone'); await tp.waitForSelector('[data-askreopen]');
    check((await tp.$$('[data-askreopen]')).length === 2 && /Second one/.test(await tp.textContent('#t-main')), '"Show done" lists the old ones (Reopen)');
    await shot(tp, 'T19_09_asked_show_done');

    console.log('site (iPad Home Screen)');
    const site = path.join(__dirname, '..', 'site'), idx = fs.readFileSync(path.join(site, 'index.html'), 'utf8'), man = JSON.parse(fs.readFileSync(path.join(site, 'manifest.webmanifest'), 'utf8'));
    check(man.name === 'Math Gym' && man.short_name === 'Math Gym' && man.display === 'standalone' && man.start_url === '.' && man.background_color === '#ffffff' && man.icons.some(i => i.sizes === '512x512'), 'manifest: Math Gym · standalone · white · icons 180/192/512/SVG');
    check(/apple-mobile-web-app-capable" content="yes"/.test(idx) && /apple-mobile-web-app-title" content="Math Gym"/.test(idx) && /viewport-fit=cover/.test(idx) && /safe-area-inset-top/.test(idx) && /<title>Math Gym<\/title>/.test(idx) && !/Math Skill Bank<\/b>/.test(idx), 'site page: apple tags, title Math Gym, iframe inside the safe areas, white');
    check(E.errors.length === 0, 'no page errors (' + E.errors.length + ')');
  } catch (e) { console.log('  ✗ FAIL: exception ' + e.stack); check(false, 'no exception'); }
  await E.close();
  process.exit(summary() ? 1 : 0);
})();
