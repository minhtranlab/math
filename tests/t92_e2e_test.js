// #92 browser (made-up FX1 + FX0580 with cropped images, Apps Script mock): the teacher's Path section → "GCSE 0580 · Extended"
// (ticks + "Questions: … only"), Save; the student's Home on a phone (only the 0580 sub-skills, no GCSE / paper text) and a
// question with a cropped image (fits the phone, tap = zoom); Practice with teacher started with "GCSE 0580 · Extended only"
// + "Tick the path": Present shows the image, the pen draws over it, Snapshot keeps it; Control shows the paper reference;
// Assignments "0580 only". Shots T92_*.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_0580');
const { setup, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const ST = 'FX-T01';
    console.log('1. teacher, iPad: profile → Path → "GCSE 0580 · Extended" → Save');
    const { page: tp } = await E.newPage('ipad');
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(c => openProfile(c), ST); await tp.waitForSelector('.pfhead');
    await tp.click('details.pfsec[data-pf="path"] > summary'); await tp.click('#pa-cust > summary'); await tp.waitForSelector('#pa-tree');   // #215 Customize (folded)
    const gx = await tp.$$eval('.pagrades .pagx', xs => xs.map(x => x.textContent));
    check(gx.join(',') === 'GCSE 0580 · Extended,GCSE 0580 · Core', 'two GCSE buttons after the grades: ' + gx.join(' · '));
    const fl0 = await tp.$$eval('.pafl [data-pafl]', xs => xs.map(x => x.textContent + (x.classList.contains('on') ? '*' : '')));
    check(fl0.join('|') === 'Every question*|GCSE 0580 · Extended only|GCSE 0580 · Core only', '"Questions": Every question (on) / … only');
    await tp.click('[data-paexam="0580:Extended"]'); await tp.waitForTimeout(150);
    const a1 = await tp.evaluate(() => ({ n: document.querySelectorAll('#pa-tree input[data-pasub]:checked').length, on: (document.querySelector('.pafl .on') || {}).textContent, hint: document.getElementById('pa-flhint').textContent, sum: document.getElementById('pa-sum').textContent, msg: document.getElementById('pa-msg').textContent }));
    check(a1.n === 4 && a1.on === 'GCSE 0580 · Extended only' && /Not saved/.test(a1.msg), 'GCSE 0580 · Extended → 4 sub-skills ticked, "Questions: GCSE 0580 · Extended only", not saved yet');
    check(/never sees the paper/.test(a1.hint) && /Extended only/.test(a1.sum), 'hint: "' + a1.hint.slice(0, 70) + '…" · summary "' + a1.sum + '"');
    await tp.check('#pa-notes');                                       // #98 FX-P01 / FX-P04 are in the paper notes: include them
    await tp.evaluate(() => { document.querySelectorAll('#pa-tree details').forEach(d => { if (d.querySelector('input[data-pasub]:checked')) d.open = true; }); document.querySelector('.pathed').scrollIntoView(); });
    await shot(tp, 'T92_01_teacher_path_gcse_ipad');
    await tp.click('#pa-save'); await tp.click('#pa-yes'); await tp.waitForFunction(() => /Saved/.test(document.getElementById('pa-msg').textContent));
    const stRow = gas().table('Students').find(s => s.student_code === ST);
    check(stRow.path_filter === '0580:Extended|notes' && /GCSE 0580 · Extended only \+ notes questions/.test(await tp.textContent('#pa-msg')), 'Save → Students.path_filter = 0580:Extended|notes · "' + (await tp.textContent('#pa-msg')) + '"');

    console.log('2. student, phone: Home = the 0580 sub-skills only; a question with a cropped image');
    const { page: sp } = await E.newPage('phone');
    await login(sp, E.url, ST); await sp.waitForSelector('#scr-home.on');
    const hm = await sp.evaluate(() => ({ subs: [...document.querySelectorAll('#home-list [data-pstick]')].map(b => b.getAttribute('data-pstick')), txt: document.body.innerText }));
    check(hm.subs.length === 4 && !/0580|GCSE|Cambridge|Extended|MADE-UP/.test(hm.txt), 'Home: 4 sub-skills to practise, no GCSE / 0580 / paper text' + (hm.subs.length === 4 ? '' : ' — ' + hm.subs.join(',') + ' | ' + (hm.txt.match(/.{0,40}(0580|GCSE|Extended|MADE-UP).{0,40}/) || [''])[0]));
    await shot(sp, 'T92_02_student_home_phone');
    await sp.evaluate(() => { S.scope = { subskill: 'TRIG.RT.LABEL' }; openQuestion(null); });
    await sp.waitForSelector('#scr-q.on #q-card .fig img');
    await sp.waitForFunction(() => { const i = document.querySelector('#q-card .fig img'); return i.complete && i.naturalWidth > 0; });
    const im = await sp.evaluate(() => { const i = document.querySelector('#q-card .fig img'), r = i.getBoundingClientRect(); return { nw: i.naturalWidth, w: r.width, vw: innerWidth, src: i.src.slice(0, 22), alt: i.alt, sw: document.documentElement.scrollWidth, txt: document.getElementById('q-card').innerText }; });
    check(im.src === 'data:image/png;base64,' && im.nw === 640 && im.alt === 'Triangle from the paper', 'the crop arrives as a data URL (640 px PNG), alt text kept');
    check(im.w <= im.vw && im.w >= 300 && im.sw <= im.vw + 1, 'phone: the image fits the screen (' + Math.round(im.w) + ' of ' + im.vw + ' px), no sideways scroll');
    check(!/0580|GCSE|MADE-UP|Source/.test(im.txt), 'the question shows no source / paper');
    await shot(sp, 'T92_03_student_question_image_phone');
    await sp.click('#q-card .fig img'); await sp.waitForSelector('#figz.on #figz-img');
    check(/^data:image\/png/.test(await sp.$eval('#figz-img', i => i.src)), 'tap the image → the zoom view opens with it');
    await shot(sp, 'T92_04_student_image_zoom_phone');
    await sp.click('#figz-x');

    console.log('3. Practice with teacher: start form "4 · Questions" + "Tick the path"; Present = the image + pen; Control = the paper');
    await tp.evaluate(() => { T.tab = 'with'; openTeacher(true); }); await tp.waitForSelector(`[data-wform="${ST}"]`);
    await tp.click(`[data-wform="${ST}"]`); await tp.waitForSelector('#w-panel');
    const f0 = await tp.evaluate(() => ({ fl: [...document.querySelectorAll('[data-wfl]')].map(x => x.textContent + (x.classList.contains('on') ? '*' : '')), path: (document.querySelector('[data-wpath]') || {}).textContent }));
    check(f0.fl.join('|') === 'Every question|GCSE 0580 · Extended + notes questions only*' && /Tick the path \(4\)/.test(f0.path), '"4 · Questions": GCSE 0580 · Extended only (on); "Tick the path (4)"');
    await tp.click('[data-wpath]');
    const tk = await tp.$$eval('input[data-wsub]:checked', xs => xs.map(x => x.getAttribute('data-wsub')).sort());
    check(tk.join(',') === 'TRIG.RT.ANGLE,TRIG.RT.LABEL,TRIG.RT.SIDE_DEN,TRIG.RT.SIDE_NUM', 'Tick the path → the 4 path sub-skills ticked');
    await tp.evaluate(() => document.getElementById('w-panel').scrollIntoView({ block: 'end' })); await shot(tp, 'T92_05_teacher_start_form_ipad');
    await tp.evaluate(() => { [...document.querySelectorAll('input[data-wsub]')].forEach(x => { x.checked = x.getAttribute('data-wsub') === 'TRIG.RT.LABEL'; }); });
    await tp.click('#w-start'); await tp.waitForSelector('.okline');
    const ts = gas().table('Teacher_Sessions').find(x => x.student_code === ST && x.status === 'open');
    check(ts && ts.filter === '0580:Extended|notes', 'Start → Teacher_Sessions.filter = 0580:Extended|notes');
    await sp.evaluate(() => goHome()); await sp.waitForSelector('[data-start="teacher"]'); await sp.click('[data-start="teacher"]');
    await sp.waitForFunction(() => S.cur && S.cur.q && S.cur.q.qid === 'FX-P01' && document.querySelector('#q-card .fig img'));
    check(true, 'the student\'s session question = FX-P01 (the only 0580 item of TRIG.RT.LABEL)');
    await tp.click('.okline [data-wpresent]'); await tp.waitForSelector('#scr-tp.on #tp-card .fig img');
    await tp.waitForFunction(() => { const i = document.querySelector('#tp-card .fig img'); return i.complete && i.naturalWidth === 640; });
    await tp.evaluate(() => document.querySelector('[data-host="tp-work"] [data-tool="pen"]').click()); await tp.waitForSelector('#pen-bar:not([hidden])');
    const ib = await tp.evaluate(() => { const r = document.querySelector('#tp-card .fig img').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await tp.mouse.move(ib.x + 20, ib.y + ib.h / 2); await tp.mouse.down(); for (let i = 1; i <= 10; i++) await tp.mouse.move(ib.x + 20 + i * ib.w / 12, ib.y + ib.h / 2 + (i % 2) * 12); await tp.mouse.up(); await tp.waitForTimeout(150);
    const pen = await tp.evaluate(() => PEN.strokes.length);
    check(pen === 1, 'Present: the pen draws over the image (1 stroke)');
    const presTxt = await tp.evaluate(() => document.getElementById('scr-tp').innerText);
    check(!/0580|MADE-UP|Extended|Core/.test(presTxt), 'Present (shared screen): no exam / paper text');
    await shot(tp, 'T92_06_present_image_pen_ipad');
    const snap = await tp.evaluate(async () => { const url = await snapshot(document.getElementById('tp-work')); const im = new Image(); im.src = url; await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data; let dark = 0, grey = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] < 40 && d[i + 1] < 40 && d[i + 2] < 40) dark++; if (d[i] === 200 && d[i + 1] === 200 && d[i + 2] === 200) grey++; } return { dark, grey }; });
    check(snap.grey > 200, 'Snapshot of Present keeps the cropped image (' + snap.grey + ' px of its grey box)');
    const { page: cp } = await E.newPage();
    await login(cp, E.url, TEACHER); await cp.waitForSelector('#t-refresh');
    await cp.evaluate(c => openControl(c), ST); await cp.waitForSelector('#tc-state .clines');
    const cl = await cp.textContent('#tc-state');
    check(/0580 · Core · MADE-UP p1 Q1/.test(cl), 'Control (teacher only) shows "0580 · Core · MADE-UP p1 Q1"');
    await shot(cp, 'T92_07_control_paper_ref');
    srv('tsClose', TEACHER, ts.session_id);

    console.log('4. Assignments: "0580 only"');
    await tp.evaluate(() => document.getElementById('snap').classList.add('hidden'));
    await tp.click('#tp-back'); await tp.evaluate(() => { T.tab = 'hw'; openTeacher(true); }); await tp.waitForSelector('#hw-new'); await tp.click('#hw-newfix'); await tp.waitForSelector('#hwb');
    await tp.selectOption('#hwb-to', 'st:FX-T03'); await tp.waitForSelector('#hwb-exam');
    const cnt = () => tp.evaluate(() => { const r = document.querySelector('.hwsub[data-sub="TRIG.RT.LABEL"]'); return r ? r.querySelector('.cnts').textContent.replace(/\s+/g, ' ') : 'gone'; });
    const c0 = await cnt();
    await tp.check('#hwb-exam'); await tp.waitForFunction(() => document.querySelector('#hwb-notes') && !document.querySelector('#hw-builder .spinner'));
    await tp.check('#hwb-notes'); await tp.waitForFunction(() => document.querySelector('#hwb-notes') && document.querySelector('#hwb-notes').checked && !document.querySelector('#hw-builder .spinner'));
    const c1 = await cnt(), off = await tp.evaluate(() => document.querySelector('.hwsub[data-sub="TRIG.RT.RATIO"]').classList.contains('off'));
    check(/^E 3/.test(c0) && /^E 1/.test(c1) && off, '"0580 only" → LABEL "' + c0.trim() + '" → "' + c1.trim() + '"; a sub-skill without 0580 items is greyed');
    await tp.evaluate(() => { document.querySelector('.hwsub[data-sub="TRIG.RT.SIDE_NUM"] [data-hwtick]').click(); const r = document.querySelector('.hwsub[data-sub="TRIG.RT.SIDE_NUM"]'); r.querySelectorAll('[data-d]').forEach(x => { x.checked = true; }); r.closest('details.bt-t').open = true; r.closest('details.bt-k').open = true; });
    await tp.click('#hwb-pick'); await tp.waitForSelector('#hwb-picked .cand');
    const ps = await tp.$$eval('#hwb-picked .cand .cq b', xs => xs.map(x => x.textContent));
    check(ps.length && ps.every(q => /^FX-P/.test(q)), 'Pick questions → 0580 items only (' + ps.join(', ') + ')');
    await shot(tp, 'T92_08_assignment_0580_only_ipad');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ') : ''));
  } catch (e) { console.error(e); check(false, 'exception: ' + e.message); }
  await E.close(); process.exit(summary() ? 1 : 0);
})();
