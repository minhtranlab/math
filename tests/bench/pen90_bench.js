// #90 bench (not in CI; copy of SML #132 pen132_bench): iPad emulation 1180 × 820 DPR 2, CPU throttled 4×, a ~4 300 px page
// (the student's question screen + More space), 40 pen strokes + N highlighters; the cost of ONE frame while drawing
// (pointer move handler + that frame's repaint + the canvas raster it causes, forced by a 1-px read), median / p95 over MOVES moves.
//   node tests/bench/pen90_bench.js [label]
const H = require('../h'); const { sleep } = H;
const MOVES = +(process.env.MOVES || 40);
(async () => {
  const E = await H.setup(); const out = [];
  try {
    const gas = () => E.st.gas; gas().fresh(); gas().call('tsStart', [require('../server').TEACHER, 'FX-T03', ['TRIG.RT.LABEL'], 'E', 'TRIG.RT.LABEL', '']);
    const { ctx, page } = await E.newPage('ipad');
    await page.addInitScript(() => {
      const o = window.requestAnimationFrame.bind(window); window.__raf = 0;
      window.requestAnimationFrame = cb => o(t => { const s = performance.now(); try { cb(t); } finally { window.__raf += performance.now() - s; } });
    });
    const cdp = await ctx.newCDPSession(page);
    await H.login(page, E.url, 'FX-T03'); await page.waitForSelector('[data-start="teacher"]'); await page.click('[data-start="teacher"]');
    await page.waitForFunction(() => S.cur && S.spec && document.querySelector('#q-card .stem'));
    await page.evaluate(() => { document.querySelector('[data-host="q-work"] [data-tool="pen"]').click(); });
    await page.waitForSelector('#pen-bar:not([hidden])'); console.log('pen open');
    await page.evaluate(() => { document.querySelector('#q-work .spaces').style.height = '4200px'; penSize(); });
    const stroke = async (x, y, n) => { await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= n; i++) await page.mouse.move(x + i * 26, y + Math.sin(i / 2) * 14); await page.mouse.up(); };
    let nHL = 0;
    const addStrokes = async (color, n, y0) => {
      await page.click('#pen-bar [data-pc="' + color + '"]');
      for (let k = 0; k < n; k++) await stroke(60 + (k % 4) * 260, y0 + Math.floor(k / 4) * 34, 8);
    };
    const measure = async (color) => {
      await page.click('#pen-bar [data-pc="' + color + '"]'); await sleep(200);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const r = await page.evaluate(async (N) => {
        const c = PEN.cv, b = c.getBoundingClientRect();
        const ev = (type, x, y) => new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, clientX: b.left + x, clientY: b.top + y, bubbles: true, cancelable: true });
        const fr = () => new Promise(res => requestAnimationFrame(() => setTimeout(res, 0)));
        c.dispatchEvent(ev('pointerdown', 220, 400)); await fr();
        const ms = [];
        for (let i = 1; i <= N; i++) {
          const r0 = window.__raf, s = performance.now();
          c.dispatchEvent(ev('pointermove', 220 + i * 6, 400 + Math.sin(i / 3) * 30));
          const d = performance.now() - s; await fr();
          const f0 = performance.now(); c.getContext('2d').getImageData(0, 0, 1, 1); const fl = performance.now() - f0;
          ms.push(d + (window.__raf - r0) + fl);
        }
        c.dispatchEvent(ev('pointerup', 220 + N * 6, 400)); await fr();
        ms.sort((a, b) => a - b);
        return { med: ms[Math.floor(N / 2)], p95: ms[Math.floor(N * 0.95) - 1], max: ms[N - 1], px: [c.width, c.height], css: [c._w, c._h] };
      }, MOVES);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await page.click('#pen-bar [data-pt="undo"]'); await sleep(200);
      return r;
    };
    await addStrokes('blue', 40, 80);
    for (const want of [0, 10, 40]) {
      if (want > nHL) { await addStrokes('yellow', want - nHL, 520 + nHL / 4 * 34); nHL = want; }
      for (const tool of ['blue', 'yellow']) {
        const r = await measure(tool);
        const row = { hl: nHL, pen: 40, drawing: tool === 'blue' ? 'pen' : 'highlighter', med: +r.med.toFixed(1), p95: +r.p95.toFixed(1), max: +r.max.toFixed(1), canvas: r.px.join('×'), css: r.css.join('×') };
        out.push(row); console.log('ROW ' + (process.argv[2] || '') + ' ' + JSON.stringify(row));
      }
    }
  } catch (e) { console.error(e); }
  console.log(JSON.stringify({ label: process.argv[2] || '', rows: out }));
  await E.close(); process.exit(0);
})();
