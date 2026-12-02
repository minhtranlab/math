const { chromium } = require('playwright');
// #51 speed probe on a deployment (before / after): STU=<TEST student> TEA=<teacher code> [EXEC=<…/exec>] [N=3] node tools/live_speed_51.js
// Times the calls a student / the teacher waits for (round trip from the page, ms): Start 5 (psStart + its first question),
// open a question in a TRIG4/5 sub-skill (cold + warm), a save (submitTry), Home, teacher Start (tsStart). Codes from env only.
const EXEC = process.env.EXEC || 'https://script.google.com/macros/s/AKfycbzoYJ8e0oE7iE9vM4P9cuHGk4j8jbepHcVXdUIHltdt2IadYDDW6ZjNH60Vy2PZPE5e/exec';
const STU = process.env.STU, TEA = process.env.TEA, N = Number(process.env.N) || 3;
async function app(page) { for (let i = 0; i < 160; i++) { for (const f of page.frames()) { try { if (await f.$('#login-code')) return f; } catch (e) {} } await page.waitForTimeout(500); } throw new Error('no app'); }
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
(async () => {
  const b = await chromium.launch(), out = {};
  const add = (k, v) => { (out[k] = out[k] || []).push(v); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  await p.goto(EXEC, { timeout: 90000 }); const s = await app(p); await s.fill('#login-code', STU); await s.click('#login-btn'); await s.waitForSelector('#scr-home.on', { timeout: 90000 });
  const t = (fn, arg) => s.evaluate(async ([fn, arg]) => { const t0 = performance.now(); const r = await eval(fn)(arg); return { ms: Math.round(performance.now() - t0), srv: r && r._ms, r }; }, [fn, arg]);
  const w = await t('() => API.warmUp ? API.warmUp() : null', null); add('warmUp (background)', w.ms); if (w.r && w.r.msg) console.log('   ' + w.r.msg);
  const SUBS = [['TRIG.GR.EQ', 'TRIG.CS.RAD'], ['TRIG.UC.EXACT', 'TRIG.CS.SECTOR'], ['TRIG.ID.FIND', 'TRIG.3D.LENGTH']];
  for (let i = 0; i < N; i++) {
    let x = await t('(a) => API.homeData(S.code)', null); add('home', x.ms);
    x = await t('(subs) => API.psStart(S.code, subs, 5, "speed").then(r => r.first || API.nextQuestion(S.code, { pset: r.pset_id, device: "speed" }))', SUBS[i % SUBS.length]);
    add('start5 (psStart + first question)', x.ms);
    const st = await t('(subs) => { const t0 = performance.now(); return API.psStart(S.code, subs, 5, "speed").then(r => { window._ps = r; return { _ms: Math.round(performance.now() - t0), first: !!r.first }; }); }', SUBS[(i + 1) % SUBS.length]);
    add('psStart alone', st.ms);
    const st2 = await s.evaluate(() => window._ps && window._ps._t); if (st2) console.log('   psStart phases ' + JSON.stringify(st2));
    x = await t('() => API.nextQuestion(S.code, { pset: window._ps.pset_id, device: "speed" })', null); add('first question of a set', x.ms); if (x.srv) add('  server part', x.srv);
    const q = x.r;
    const k = await s.evaluate(q => { const sp = API.decodeKey ? API.decodeKey(q.k, q.attempt_id + '|' + q.q.qid) : null; return sp ? sp.k[0] : '1'; }, q);
    x = await t('(a) => API.submitTry(S.code, a.id, a.k, { sec: 20, answer_sec: 15 }, true, { pset: a.ps })', { id: q.attempt_id, k, ps: q.pset_id || '' });
    add('save (submitTry)', x.ms); if (x.r && x.r._t) console.log('   save phases ' + JSON.stringify(x.r._t));
    if (q && q._t) console.log('   question phases ' + JSON.stringify(q._t));
  }
  await ctx.close();
  const c2 = await b.newContext({ viewport: { width: 1180, height: 820 } }); const p2 = await c2.newPage();
  await p2.goto(EXEC, { timeout: 90000 }); const tt = await app(p2); await tt.fill('#login-code', TEA); await tt.click('#login-btn'); await tt.waitForSelector('#t-refresh', { timeout: 90000 });
  for (let i = 0; i < N; i++) {
    const x = await tt.evaluate(async ([st]) => { const t0 = performance.now(); await API.tsStart(S.teacher, st, ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'], 'E', '', ''); return Math.round(performance.now() - t0); }, [STU]);
    add('teacher Start (tsStart)', x);
    const y = await tt.evaluate(async ([st]) => { const t0 = performance.now(); await API.tsLive(S.teacher, st, 'control'); return Math.round(performance.now() - t0); }, [STU]);
    add('Control Refresh (tsLive)', y);
  }
  const h = await tt.evaluate(async ([st]) => { const r = await API.tsHome(S.teacher, true); const o = (r.students.find(x => x.code === st) || {}).open; if (o) await API.tsClose(S.teacher, o.session_id); return 1; }, [STU]);
  await b.close();
  Object.keys(out).forEach(k => console.log(k.padEnd(36) + ' median ' + String(med(out[k])).padStart(6) + ' ms   [' + out[k].join(', ') + ']'));
})().catch(e => { console.log('EXC', e.message); process.exit(1); });
