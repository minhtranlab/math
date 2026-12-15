// #233 Sign In while MathQuill is still loading (or never loads): jQuery used to keep window.$ until MathQuill had loaded,
// so the login form's $('#login-code').value was jQuery's → "Cannot read properties of undefined (reading 'trim')".
const { setup, sleep, check, summary } = require('./h');
(async () => {
  const E = await setup();
  try {
    for (const how of ['slow', 'fails']) {
      console.log(how === 'slow' ? '1. MathQuill takes 4 s to load: Sign In in between' : '2. MathQuill never loads: Sign In afterwards');
      const { page: p } = await E.newPage('phone');
      await p.route(/mathquill\.min\.js/, async r => { if (how === 'fails') return r.abort(); await sleep(4000); r.fallback(); });
      await p.goto(E.url); await p.waitForFunction(() => !!window.jQuery || window.$ !== undefined, null, { timeout: 15000 });
      await p.waitForFunction(() => typeof $ === 'function' && !window.MathQuill && (window.jQuery || document.querySelectorAll('script[src*="jquery"]').length), null, { timeout: 15000 });
      if (how === 'fails') await sleep(1500);
      check(await p.evaluate(() => $('#login-code') instanceof Element), 'our $ (querySelector) is in force' + (how === 'slow' ? ' while MathQuill is still loading' : ' after MathQuill failed'));
      const n0 = E.errors.length;
      await p.fill('#login-code', 'FX-T01'); await p.click('#login-btn');
      await p.waitForSelector('#scr-home.on, #home-name, .home', { timeout: 20000 }).catch(() => {});
      check(E.errors.length === n0 && await p.evaluate(() => !!S.code), 'Sign In works (' + (await p.evaluate(() => S.code)) + '), no page error');
      if (how === 'slow') { await p.waitForFunction(() => !!(TL && TL.mq), null, { timeout: 20000 }); check(await p.evaluate(() => $('#login-code') instanceof Element && !window.jQuery), 'MathQuill loaded afterwards: our $ kept, no global jQuery'); }
      await p.context().close();
    }
  } catch (e) { check(false, 'EXCEPTION ' + e.message); }
  const f = summary(); await E.close(); process.exit(f ? 1 : 0);
})();
