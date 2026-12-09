// #208b browser (made-up library_164, FX-F1 has "Source: Flipped Math — AP Precalculus 3.12A … (made up)"): the source line
// shows only AFTER the student has answered (right, or after the last try), and only the source NAME ("Source: Flipped Math");
// the teacher's Control / Go over keep the whole line; Present shows the name once answered; homework only on answered
// (read-only) questions. Shots T208B_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_164');
const { setup, login, check, summary, shot, practise } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, ST = 'FX-T03', FULL = 'Source: Flipped Math — AP Precalculus 3.12A Equivalent Representations of Trig Functions (made up)';
    gas().fresh(); gas().call('teacherSetPath', [TEACHER, ST, ['TRIG.GR.PERIODIC'], true, '']);
    console.log('1. own Practice: hidden while answering, the name after');
    const { page: sp } = await E.newPage('phone');
    await login(sp, E.url, ST); await practise(sp, 'TRIG.GR.PERIODIC', 5);
    check(await sp.evaluate(() => S.cur.q.qid) === 'FX-F1', 'the Flipped Math item is open');
    const vis = () => sp.evaluate(() => { const x = document.getElementById('q-src'); return x ? (x.classList.contains('hidden') || !x.checkVisibility() ? 'hidden' : x.textContent) : 'none'; });
    check(await vis() === 'hidden', 'while answering: no source line');
    await shot(sp, 'T208B_01_answering_no_source_phone');
    await sp.evaluate(() => { const i = document.getElementById('q-num'); numBoxSet(i, '7'); }); await sp.click('#q-check');
    await sp.waitForFunction(() => /Not quite/.test((document.getElementById('q-fb') || {}).textContent || ''));
    check(await vis() === 'hidden', 'after a wrong try (tries left): still no source line');
    await sp.evaluate(() => { const i = document.getElementById('q-num'); numBoxSet(i, '1'); }); await sp.click('#q-check');
    await sp.waitForSelector('#q-next, #q-res');
    check(await vis() === 'Source: Flipped Math', 'right → "Source: Flipped Math" (no unit / lesson / topic code): "' + await vis() + '"');
    await shot(sp, 'T208B_02_answered_source_name_phone');
    console.log('2. the helpers on each screen');
    const q = { qid: 'X', type: 'num', stem_html: '<p>x</p>', figures: [], choices: [], source_display: FULL };
    const h = await sp.evaluate(q => ({ name: srcName(q), stu: srcLine(q), full: srcLine(q, true), none: srcLine({ source_display: '' }), cb: srcName({ source_display: 'Source: Corbettmaths' }),
      sat: srcName({ source_display: 'Source: SAT (College Board, older paper test)' }) }), q);
    check(h.name === 'Source: Flipped Math' && h.stu === '<p class="srcline">Source: Flipped Math</p>' && h.full === '<p class="srcline">' + FULL + '</p>' && h.none === '', 'srcLine: students the name, teacher screens (full) the whole line, nothing without a source');
    check(h.cb === 'Source: Corbettmaths' && h.sat === 'Source: SAT (College Board, older paper test)', 'names without a " — " part stay as they are');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    const t = await tp.evaluate(q => { const a = document.createElement('div'), b = document.createElement('div'); a.innerHTML = qBody(q, 'tp'); b.innerHTML = qBody(q, 'tc');
      const s = a.querySelector('#tp-src'); return { tp: s && s.textContent, tpHid: s && s.classList.contains('hidden'), tc: (b.querySelector('.srcline') || {}).textContent }; }, q);
    check(t.tp === 'Source: Flipped Math' && t.tpHid && t.tc === FULL, 'Present: the name, hidden until answered · Control: the whole line');
    const hw = await sp.evaluate(q => typeof qHtml === 'function' ? { open: /srcline/.test(qHtml(q, '', '', false)), ro: qHtml(q, '', '1', true) } : null, q);
    check(!hw || (!hw.open && /Source: Flipped Math</.test(hw.ro) && !/3\.12A/.test(hw.ro)), 'homework: no source on an open question, the name on an answered one' + (hw ? '' : ' (homework page not loaded)'));
    check(E.errors.length === 0, 'no page errors');
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
