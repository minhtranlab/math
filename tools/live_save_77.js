const { chromium } = require('playwright');
// #77 save-speed probe on a deployment: STU=<TEST student> [STU2=<2nd TEST student, runs at the same time>] [EXEC=<…/exec>] [N=6]
//   [SUBS=STAT.CEN.LIST,TRIG.RT.SIDE_NUM] [READ=2000] node tools/live_save_77.js
// Plays a Home set like a student: question shown → peekNext (the page does it after 0.7 s) → READ ms → Check (submitTry with the
// next question, as the page sends it) → READ ms of feedback → Next. Per save prints the round trip, the server part and the
// server steps (lock wait, reads, writes, progress, next question; sub-timers per tab: rd_cache / rd_sheet / w_append / w_update /
// cache_put) and the last lock release (flush + snapshot). "Check ready after Next" = how long Check would stay "Check …" when the
// student presses Next READ ms after the feedback. Codes only from env; TEST- students only; output holds qids + numbers only.
const EXEC = process.env.EXEC || 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec';
const N = Number(process.env.N) || 6, READ = Number(process.env.READ) || 2000;
const SUBS = (process.env.SUBS || 'STAT.CEN.LIST,TRIG.RT.SIDE_NUM').split(',');
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const p90 = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * 0.9))]; };
async function student(b, code, tag, out) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  for (let k = 0; ; k++) { try { await p.goto(EXEC, { timeout: 90000, waitUntil: 'domcontentloaded' }); break; } catch (e) { if (k >= 2) throw e; } }
  const s = await app(p); await s.fill('#login-code', code); await s.click('#login-btn'); await s.waitForSelector('#scr-home.on', { timeout: 90000 });
  await p.waitForTimeout(3000);                                                         // Home settled (warmUp in the background)
  const call = (fn, arg) => s.evaluate(async ([fn, arg]) => { const t0 = performance.now(); try { const r = await eval(fn)(arg); return { ms: Math.round(performance.now() - t0), r }; }
                                                            catch (e) { return { ms: Math.round(performance.now() - t0), err: String(e && e.message || e) }; } }, [fn, arg]);
  for (let k = 0; k < 3; k++) { const pg = await call('() => API.ping()', null); out.push({ who: tag, step: 'ping', ms: pg.ms }); }   // the floor: an empty call
  let st = await call('(subs) => API.psStart(S.code, subs, ' + Math.max(N, 5) + ', "speed77")', SUBS);
  if (st.err || !st.r || !st.r.pset_id) { console.log(tag + ' psStart failed ' + (st.err || JSON.stringify(st.r).slice(0, 200))); await ctx.close(); return; }
  const ps = st.r.pset_id; let q = st.r.first; out.push({ who: tag, step: 'psStart+first', ms: st.ms });
  if (!q) { const x = await call('(ps) => API.nextQuestion(S.code, { pset: ps, device: "speed77" })', ps); q = x.r; out.push({ who: tag, step: 'nextQuestion', ms: x.ms }); }
  for (let i = 0; i < N && q && q.ok !== false && q.attempt_id; i++) {
    const pk = await call('(a) => API.peekNext(S.code, { pset: a.ps, after: a.qid, device: "speed77" })', { ps, qid: q.q.qid });
    await p.waitForTimeout(READ);
    const k = await s.evaluate(q => { const sp = API.decodeKey(q.k, q.attempt_id + '|' + q.q.qid); return sp ? sp.k[0] : '1'; }, q);
    const right = i % 3 !== 2, ans = right ? k : (q.q.type === 'mcq' ? (k === 'A' ? 'B' : 'A') : '99999');
    const x = await call('(a) => API.submitTry(S.code, a.id, a.ans, { sec: 25, answer_sec: 20 }, a.ok, { pset: a.ps, device: "speed77" })', { id: q.attempt_id, ans, ok: right, ps });
    const r = x.r || {}; const row = { who: tag, step: 'submitTry', i: i + 1, ms: x.ms, srv: r._ms, ph: r._t, peek: pk.ms, err: x.err, finished: r.finished };
    out.push(row);
    console.log(`${tag} save ${i + 1}: ${x.ms} ms (server ${r._ms}) peek ${pk.ms} ms ${x.err ? 'ERR ' + x.err : ''}`);
    if (r._t) console.log('   ' + JSON.stringify(r._t));
    if (!x.err && !r.finished) {                                                       // a wrong first try: the 2nd try (wrong again → finished)
      const y = await call('(a) => API.submitTry(S.code, a.id, a.ans, { sec: 10, answer_sec: 8 }, false, { pset: a.ps, device: "speed77" })', { id: q.attempt_id, ans: ans + '1', ps });
      const r2 = y.r || {}; out.push({ who: tag, step: 'submitTry2', i: i + 1, ms: y.ms, srv: r2._ms, ph: r2._t, err: y.err });
      console.log(`${tag} save ${i + 1} (2nd try): ${y.ms} ms (server ${r2._ms})`); if (r2._t) console.log('   ' + JSON.stringify(r2._t));
      q = r2.next; await p.waitForTimeout(READ); continue;
    }
    q = r.next; await p.waitForTimeout(READ);
  }
  await ctx.close();
}
(async () => {
  const b = await chromium.launch(), out = [], t0 = new Date();
  const who = [['A', process.env.STU]]; if (process.env.STU2) who.push(['B', process.env.STU2]);
  await Promise.all(who.map(([tag, code]) => student(b, code, tag, out).catch(e => console.log(tag + ' EXC ' + e.message))));
  await b.close();
  const saves = out.filter(o => /^submitTry/.test(o.step) && !o.err), ms = saves.map(o => o.ms), srv = saves.map(o => o.srv).filter(Number.isFinite);
  const wait = saves.filter(o => o.step === 'submitTry').map(o => Math.max(0, o.ms - READ));
  const phases = {}; saves.forEach(o => Object.keys(o.ph || {}).forEach(k => { if (typeof o.ph[k] === 'number') (phases[k] = phases[k] || []).push(o.ph[k]); }));
  const subs = {}; saves.forEach(o => Object.keys((o.ph || {}).sub || {}).forEach(k => (subs[k] = subs[k] || []).push(o.ph.sub[k].ms)));
  const rel = saves.map(o => o.ph && o.ph.rel_prev && o.ph.rel_prev.flush).filter(Number.isFinite);
  console.log('\n== ' + t0.toISOString() + ' · ' + EXEC.slice(-20) + ' · students ' + who.length + ' · saves ' + saves.length + ' (errors ' + out.filter(o => o.err).length + ')');
  const pings = out.filter(o => o.step === 'ping').map(o => o.ms);
  console.log('empty call (ping)       median ' + med(pings) + ' ms · max ' + Math.max(...pings));
  console.log('submitTry round trip    median ' + med(ms) + ' ms · p90 ' + p90(ms) + ' · max ' + Math.max(...ms));
  console.log('server part             median ' + med(srv) + ' ms · p90 ' + p90(srv));
  console.log('Check ready after Next  median ' + med(wait) + ' ms · p90 ' + p90(wait) + '  (Next pressed ' + READ + ' ms after the feedback)');
  console.log('lock release flush      median ' + med(rel) + ' ms · p90 ' + p90(rel));
  Object.keys(phases).forEach(k => console.log(('  step ' + k).padEnd(26) + 'median ' + med(phases[k]) + ' · max ' + Math.max(...phases[k])));
  Object.keys(subs).sort().forEach(k => console.log(('    ' + k).padEnd(34) + 'median ' + med(subs[k]) + ' · max ' + Math.max(...subs[k])));
  if (process.env.JSON) require('fs').writeFileSync(process.env.JSON, JSON.stringify({ at: t0.toISOString(), exec: EXEC.slice(-12), read: READ, out }, null, 1));
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
