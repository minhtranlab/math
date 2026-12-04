// #90 (SML v0.25.2 #132, URGENT) iPad pen lag after the #85 highlighter: pointer events only collect points, the screen is
// repainted at most once per animation frame, the finished strokes live in a cached base layer (not redrawn while a stroke is
// drawn; a pen stroke is added to it, a highlighter rebuilds it once), a live stroke repaints only the area it covers, one
// rectangle read per pointer event, the canvas is capped under Safari's area limit. Visible behaviour unchanged (#19 / #71 / #85 / #88).
// The student's question screen on an iPad (1180 × 820, DPR 2). Shots → SHOTS (T90_*).
const H = require('./h'); const { check, sleep, shot } = H;
const { TEACHER } = require('./server');
(async () => {
  const E = await H.setup();
  try {
    E.st.gas.fresh(); E.st.gas.call('tsStart', [TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '']);
    const { page } = await E.newPage('ipad');
    await H.login(page, E.url, 'FX-T03'); await page.waitForSelector('[data-start="teacher"]'); await page.click('[data-start="teacher"]');
    await page.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-card .stem'));
    await page.evaluate(() => document.querySelector('[data-host="q-work"] [data-tool="pen"]').click());
    await page.waitForSelector('#pen-bar:not([hidden])'); await sleep(200);
    const st = () => page.evaluate(() => ({ frames: PEN_R.frames, rebuilds: PEN_R.rebuilds, paints: PEN_R.paints, parts: PEN_R.parts, strokes: PEN.strokes.length, px: [PEN.cv.width, PEN.cv.height] }));
    const bb = await (await page.$('#q-work canvas.pen-cv')).boundingBox();
    const X0 = await page.evaluate(() => PEN.ox);                       // the column's left edge inside the canvas
    const stroke = async (x, y, n, dx) => { await page.mouse.move(bb.x + X0 + x, bb.y + y); await page.mouse.down(); for (let i = 1; i <= n; i++) await page.mouse.move(bb.x + X0 + x + i * (dx || 10), bb.y + y + Math.sin(i / 2) * 8); await page.mouse.up(); await sleep(120); };
    await page.click('#pen-bar [data-pc="blue"]'); for (let k = 0; k < 4; k++) await stroke(60, 20 + k * 30, 12);
    await page.click('#pen-bar [data-pc="yellow"]'); for (let k = 0; k < 3; k++) await stroke(80, 160 + k * 40, 12);
    console.log('1. many pointer moves → ONE repaint per frame; the base is not redrawn while drawing');
    for (const col of ['blue', 'yellow']) {
      await page.click('#pen-bar [data-pc="' + col + '"]'); await sleep(150);
      const r = await page.evaluate(async (X0) => {
        const c = PEN.cv, b = c.getBoundingClientRect();
        const ev = (t, x, y) => new PointerEvent(t, { pointerId: 9, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, clientX: b.left + X0 + x, clientY: b.top + y, bubbles: true, cancelable: true });
        const fr = () => new Promise(res => requestAnimationFrame(() => setTimeout(res, 0)));
        let rects = 0; const gbr = c.getBoundingClientRect.bind(c); c.getBoundingClientRect = () => { rects++; return gbr(); };
        c.dispatchEvent(ev('pointerdown', 100, 300)); await fr();
        const s0 = { ...PEN_R }; rects = 0;
        for (let i = 1; i <= 30; i++) c.dispatchEvent(ev('pointermove', 100 + i * 8, 300 + (i % 5)));
        const r30 = rects, s1 = { ...PEN_R }; await fr(); const s2 = { ...PEN_R };
        for (let k = 0; k < 5; k++) { for (let i = 1; i <= 4; i++) c.dispatchEvent(ev('pointermove', 340 + k * 20 + i * 4, 305)); await fr(); }
        const s3 = { ...PEN_R };
        c.dispatchEvent(ev('pointerup', 440, 305)); await fr(); const s4 = { ...PEN_R };
        delete c.getBoundingClientRect;
        return { syncPaints: s1.paints - s0.paints, frame: s2.frames - s1.frames, paints: s2.paints - s1.paints, parts: s2.parts - s1.parts, live5: s3.frames - s2.frames, rbLive: s3.rebuilds - s0.rebuilds, rbEnd: s4.rebuilds - s3.rebuilds, r30 };
      }, X0);
      const name = col === 'blue' ? 'pen' : 'highlighter';
      check(r.syncPaints === 0 && r.frame === 1 && r.paints === 1 && r.parts === 1, name + ': 30 pointer moves in one go → no repaint during the events, ONE repaint at the next frame (of the stroke\'s area only)');
      check(r.live5 === 5, name + ': 4 moves per frame × 5 frames → 5 repaints (≤ 1 per frame)');
      check(r.rbLive === 0, name + ': the base layer (finished strokes) is NOT redrawn while the stroke is drawn');
      check(name === 'pen' ? r.rbEnd === 0 : r.rbEnd === 1, name + ' stroke done: ' + (name === 'pen' ? 'added to the base as it is (no rebuild)' : 'the base rebuilt once (the highlighter goes under the ink)'));
      check(r.r30 <= 30, name + ': one rectangle read per pointer event (' + r.r30 + ' for 30 events)');
    }
    console.log('2. the highlighter is still one even stroke; the frame-by-frame result = a full repaint');
    const px = (x, y) => page.evaluate(([x, y]) => { const c = PEN.cv, r = c.width / c.getBoundingClientRect().width; return Array.from(c.getContext('2d').getImageData(Math.round((x + PEN.ox) * r), Math.round(y * r), 1, 1).data); }, [x, y]);
    await page.click('#pen-bar [data-pc="yellow"]');
    await page.mouse.move(bb.x + X0 + 150, bb.y + 440); await page.mouse.down();
    for (const [x, y] of [[450, 440], [150, 442], [450, 440], [500, 400], [480, 500], [420, 440], [350, 440]]) await page.mouse.move(bb.x + X0 + x, bb.y + y, { steps: 6 });
    await page.mouse.up(); await sleep(150);
    const a1 = await px(475, 420), a2 = await px(300, 440), a3 = await px(440, 440);
    check(a1[3] > 40 && Math.abs(a2[3] - a1[3]) <= 2 && Math.abs(a3[3] - a1[3]) <= 2, 'highlighter back and forth / crossing itself: one even colour (alpha ' + a1[3] + ' / ' + a2[3] + ' / ' + a3[3] + ')');
    const sum = () => page.evaluate(() => { const c = PEN.cv; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.reduce((a, v, i) => i % 4 === 3 ? a + v : a, 0); });
    const live = await sum();
    await page.evaluate(() => document.querySelector('#pen-bar [data-pc="blue"]').click());   // a full repaint (tool change)
    const full = await sum();
    check(live === full, 'what the frame-by-frame drawing left on screen = a full repaint (pixel sum ' + live + ')');
    console.log('3. Undo / Redo / Eraser / Select (lasso + move)');
    const n0 = (await st()).strokes, s0 = await sum();
    await page.click('#pen-bar [data-pt="undo"]'); await sleep(100); const s1 = await sum();
    await page.click('#pen-bar [data-pt="redo"]'); await sleep(100); const s2 = await sum();
    check(s1 < s0 && s2 === s0 && (await st()).strokes === n0, 'Undo removes the last stroke, Redo puts it back (same pixels)');
    await page.click('#pen-bar [data-pt="eraser"]'); await sleep(100);
    await page.mouse.move(bb.x + X0 + 60, bb.y + 20); await page.mouse.down(); await page.mouse.move(bb.x + X0 + 120, bb.y + 20, { steps: 6 }); await page.mouse.up(); await sleep(150);
    check((await st()).strokes === n0 - 1 && (await sum()) < s0, 'Eraser: the stroke under it is gone (frame-by-frame, then a full repaint)');
    await page.click('#pen-bar [data-pt="select"]'); await sleep(100);
    await page.mouse.move(bb.x + X0 + 40, bb.y + 38); await page.mouse.down();
    for (const [x, y] of [[220, 38], [220, 125], [40, 125], [40, 40]]) await page.mouse.move(bb.x + X0 + x, bb.y + y, { steps: 4 });
    await page.mouse.up(); await sleep(150);
    const sel = await page.evaluate(() => !document.querySelector('#pen-bar [data-pt="del"]').hidden);
    const reg = (x0, y0, x1, y1) => page.evaluate(([x0, y0, x1, y1]) => { const c = PEN.cv, r = c.width / c.getBoundingClientRect().width; return c.getContext('2d').getImageData(Math.round((x0 + PEN.ox) * r), Math.round(y0 * r), Math.round((x1 - x0) * r), Math.round((y1 - y0) * r)).data.reduce((a, v, i) => i % 4 === 3 ? a + v : a, 0); }, [x0, y0, x1, y1]);
    const before = await reg(40, 38, 220, 125), beforeR = await reg(540, 38, 720, 125);
    await page.mouse.move(bb.x + X0 + 120, bb.y + 80); await page.mouse.down(); await page.mouse.move(bb.x + X0 + 620, bb.y + 80, { steps: 8 }); await page.mouse.up(); await sleep(150);
    const after = await reg(40, 38, 220, 125), moved = await reg(540, 38, 720, 125);
    check(sel && before > 0 && beforeR === 0 && after === 0 && Math.abs(moved - before) / before < 0.05, 'Select loops 3 pen strokes, dragging moves them 500 px right (old place empty, new place inked)');
    await shot(page, 'T90_01_pen_strokes_ipad');
    console.log('4. a very long page: the canvas stays under 16 M device pixels');
    await page.click('#pen-bar [data-pc="blue"]');
    await page.evaluate(() => { document.querySelector('#q-work .spaces').style.height = '20000px'; penSize(); }); await sleep(300);
    await stroke(60, 520, 6);
    const cap = (await st()).px, cssH = await page.evaluate(() => PEN.cv.getBoundingClientRect().height);
    check(cap[0] * cap[1] <= 16000000 && cssH > 20000, 'a 20 000 px page: the canvas is ' + cap.join(' × ') + ' device px (≤ 16 M, Safari\'s limit) and still covers the page (' + Math.round(cssH) + ' px tall)');
    const ink = await reg(60, 510, 130, 530);
    check(ink > 0, 'ink still drawn on the capped canvas, at the right place');
    console.log('5. Snapshot still has the ink');
    await page.evaluate(() => { document.querySelector('#q-work .spaces').style.height = ''; penSize(); });
    const snap = await page.evaluate(async () => { const url = await snapshot(document.getElementById('q-work')); const im = new Image(); im.src = url; await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data; let blue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 150 && d[i] < 90 && d[i + 1] < 140) blue++; return blue; });
    check(snap > 100, 'Snapshot: the picture has the blue ink (' + snap + ' blue pixels)');
    check(E.errors.length === 0, 'no page errors');
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(H.summary() ? 1 : 0);
})();
