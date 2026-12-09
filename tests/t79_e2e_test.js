// #79 browser (made-up FX1, the real skill map + presets): the teacher's Path section on a student profile (iPad + phone):
// grade buttons → topic → skill → sub-skill revealed step by step, ticks with "x of y", "Other topics", "?" samples, On / Off,
// Save; the student's Home shows only the path + "Continue your practice"; My skills "My path" / "All maths". Shots T79_*.
const { setup, login, check, summary, shot } = require('./h');
const { TEACHER } = require('./server');
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, srv = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const ST = 'FX-T01';
    console.log('1. teacher, iPad: profile → Path (folded) → Grade 6 → topics, step by step');
    const tp = (await E.newPage()).page; await tp.setViewportSize({ width: 1180, height: 820 });
    await login(tp, E.url, TEACHER); await tp.waitForSelector('#t-refresh');
    await tp.evaluate(c => openProfile(c), ST); await tp.waitForSelector('.pfhead');
    const secs = await tp.$$eval('details.pfsec summary .h2', xs => xs.map(x => x.childNodes[0].textContent.trim()));
    check(secs[0] === 'Path' && !(await tp.$eval('details.pfsec[data-pf="path"]', d => d.open)), 'Path is the first section, folded: "' + (await tp.textContent('#pa-sum')) + '"');
    await tp.click('details.pfsec[data-pf="path"] > summary'); await tp.waitForSelector('#pa-tree');
    const g0 = await tp.$$eval('.pagrades .pagr[data-pagrade]', xs => xs.map(x => x.textContent));
    const c0 = await tp.evaluate(() => { const rows = [...document.querySelectorAll('.pathed > .parow .palab')].map(x => x.textContent); return { rows, cs: [...document.querySelectorAll('#pa-corow .pacr')].map(x => x.textContent) }; });
    check(c0.cs.join(',') === 'G10 Further,AP Precalculus,SSIS G9 GSP,G9 Extended' && c0.rows.indexOf('Course') >= 0 && c0.rows.indexOf('Course') === c0.rows.indexOf('Suggestion') - 1, '#136 Course row right above the Grade buttons: ' + c0.cs.join(' · '));
    await tp.click('[data-pacourse="c1"]'); await tp.waitForTimeout(150);
    const c1 = await tp.evaluate(() => ({ n: document.querySelectorAll('#pa-tree input[data-pasub]:checked').length, on: document.querySelector('[data-pacourse="c1"]').classList.contains('on'), msg: document.getElementById('pa-msg').textContent }));
    check(c1.n === 157 && c1.on && /Not saved/.test(c1.msg), '#136 tap "G10 Further" → its 157 sub-skills ticked, "Not saved yet" (' + c1.n + ')');
    await shot(tp, 'T136_course_g10_further_ipad');
    await tp.click('[data-paclear]'); await tp.waitForTimeout(100);
    check(g0.join(',') === 'Grade 6,Grade 7,Grade 8,Grade 9,Grade 10,Grade 11,Grade 12', 'grade buttons Grade 6 … Grade 12');
    const t0 = await tp.evaluate(() => ({ tops: document.querySelectorAll('#pa-tree .patop').length, open: document.querySelectorAll('#pa-tree details[open]').length, oth: !!document.querySelector('#pa-tree .paoth') }));
    check(t0.tops >= 5 && t0.open === 0 && !t0.oth, 'nothing ticked yet: ' + t0.tops + ' topics, all closed, no "Other topics"');
    await tp.click('[data-pagrade="6"]'); await tp.waitForTimeout(150);
    const t1 = await tp.evaluate(() => { const main = [], oth = []; let after = false; document.querySelectorAll('#pa-tree > *').forEach(n => { if (n.classList.contains('paoth')) after = true; else if (n.matches('details.patop')) (after ? oth : main).push(n.querySelector('.pa-nm').textContent + ' ' + n.querySelector(':scope > summary .tt-cnt').textContent); });
      return { main, oth, open: document.querySelectorAll('#pa-tree details[open]').length, n: document.querySelectorAll('#pa-tree input[data-pasub]:checked').length, msg: document.getElementById('pa-msg').textContent }; });
    check(t1.n === 41 && t1.open === 0, 'Grade 6 → 41 sub-skills ticked (presets v1.6), the tree still closed');
    check(t1.main.length >= 6 && t1.main.every(x => / of \d+ ticked/.test(x)) && t1.oth.length >= 2, 'its 6 topics first (' + t1.main.join(' · ') + '), then "Other topics" (' + t1.oth.length + ', unticked)');
    check(/Not saved/.test(t1.msg), '"Not saved yet"');
    await shot(tp, 'T79_01_teacher_path_grade6_ipad');
    // open a topic, then a skill
    await tp.click('#pa-tree details.patop:first-of-type > summary .pa-nm');
    const sk = await tp.evaluate(() => ({ skills: document.querySelectorAll('#pa-tree details.patop[open] > details.pask').length, subsVisible: [...document.querySelectorAll('#pa-tree .pasub')].filter(x => x.checkVisibility()).length }));
    check(sk.skills >= 2 && sk.subsVisible === 0, 'tap a topic → its skills (' + sk.skills + '), sub-skills still hidden');
    await tp.click('#pa-tree details.patop[open] > details.pask:first-of-type > summary .pa-nm');
    const sv = await tp.evaluate(() => [...document.querySelectorAll('#pa-tree .pasub')].filter(x => x.checkVisibility()).length);
    check(sv >= 1, 'tap a skill → its sub-skills (' + sv + '), one per line');
    // tick a whole skill under Other topics: TRIG → TRIG.RT
    await tp.evaluate(() => { const t = [...document.querySelectorAll('#pa-tree details.patop')].find(d => /^Trigonometry/.test(d.querySelector('.pa-nm').textContent)); t.open = true; t.querySelector('details.pask').open = true; });
    await tp.evaluate(() => { const t = [...document.querySelectorAll('#pa-tree details.patop')].find(d => /^Trigonometry/.test(d.querySelector('.pa-nm').textContent)); t.querySelector('details.pask > summary input.tt-all').click(); });
    const rt = await tp.evaluate(() => { const t = [...document.querySelectorAll('#pa-tree details.patop')].find(d => /^Trigonometry/.test(d.querySelector('.pa-nm').textContent)), k = t.querySelector('details.pask');
      return { all: [...k.querySelectorAll('input.tt-sub')].every(x => x.checked), n: k.querySelectorAll('input.tt-sub').length, cnt: k.querySelector(':scope > summary .tt-cnt').textContent, tcnt: t.querySelector(':scope > summary .tt-cnt').textContent, part: t.querySelector(':scope > summary .tt-all').indeterminate }; });
    check(rt.all && /^(\d+) of \1 ticked$/.test(rt.cnt) && rt.part && / of /.test(rt.tcnt), 'tick a skill line → all ' + rt.n + ' sub-skills ("' + rt.cnt + '"); the topic shows a part tick "' + rt.tcnt + '"');
    await shot(tp, 'T79_02_teacher_path_tree_open_ipad');
    // "?" on the skill line → samples
    await tp.evaluate(() => { const t = [...document.querySelectorAll('#pa-tree details.patop')].find(d => /^Trigonometry/.test(d.querySelector('.pa-nm').textContent)); t.querySelector('details.pask > summary .paq').click(); });
    await tp.waitForSelector('#pv-modal:not(.hidden) .pvgrid');
    const pv = await tp.evaluate(() => ({ cols: document.querySelectorAll('#pv-body .pvcol').length, items: document.querySelectorAll('#pv-body .pvq').length, subn: document.querySelectorAll('#pv-body .pvsubn').length, title: document.getElementById('pv-title').textContent }));
    check(pv.cols === 3 && pv.items >= 2 && pv.subn === pv.items, '"?" on a skill → samples E / M / H (' + pv.items + '), each names its sub-skill — "' + pv.title + '"');
    await shot(tp, 'T79_03_teacher_question_mark_samples_ipad');
    await tp.click('#pv-x');
    const still = await tp.evaluate(() => document.querySelectorAll('#pa-tree input[data-pasub]:checked').length);
    check(still > 17, 'close → the ticks are still there (' + still + ')');
    // Off + Save, then On + Save
    await tp.click('[data-paon="0"]'); await tp.click('#pa-save'); await tp.click('#pa-yes'); await tp.waitForFunction(() => /Saved/.test(document.getElementById('pa-msg').textContent));
    const stRow = () => gas().table('Students').find(s => s.student_code === ST);
    check(stRow().path_on === 'No' && gas().table('Paths').filter(r => r.student_code === ST && r.active === 'Yes').length >= 5, 'Off + Save → Students.path_on = No, the ticks saved in Paths');
    await tp.click('[data-paon="1"]'); await tp.click('#pa-save'); await tp.click('#pa-yes'); await tp.waitForFunction(() => /Path on/.test(document.getElementById('pa-msg').textContent));
    check(stRow().path_on === 'Yes', 'On + Save → path_on = Yes · "' + (await tp.textContent('#pa-msg')) + '"');
    const nPath = srv('teacherSetPath', TEACHER, ST, srv('studentProfile', TEACHER, ST).path.subs, true).path.length;

    console.log('2. teacher, phone: the same editor fits');
    const tq = (await E.newPage('phone')).page;
    await login(tq, E.url, TEACHER); await tq.waitForSelector('#t-refresh');
    await tq.evaluate(c => openProfile(c), ST); await tq.waitForSelector('.pfhead');
    await tq.click('details.pfsec[data-pf="path"] > summary'); await tq.waitForSelector('#pa-tree');
    await tq.evaluate(() => { const t = document.querySelector('#pa-tree details.patop'); t.open = true; t.querySelector('details.pask').open = true; });
    const ov = await tq.evaluate(() => ({ w: document.documentElement.scrollWidth, vw: innerWidth, q: [...document.querySelectorAll('#pa-tree .paq')].filter(x => x.checkVisibility()).every(x => x.getBoundingClientRect().right <= innerWidth + 1) }));
    check(ov.w <= ov.vw + 1 && ov.q, 'phone: no sideways scroll; every "?" on screen');
    await tq.evaluate(() => document.querySelector('.pathed').scrollIntoView()); await shot(tq, 'T79_04_teacher_path_phone');

    console.log('3. student Home: only the path; Continue your practice');
    const sp = (await E.newPage('phone')).page;
    await login(sp, E.url, ST); await sp.waitForSelector('#scr-home.on');
    const hm = await sp.evaluate(() => ({ h2: [...document.querySelectorAll('#home-list .hhead .h2')].map(x => x.textContent).join(), tops: [...document.querySelectorAll('#home-list .ptopic > summary .pt-n')].map(x => x.textContent), cont: (document.querySelector('[data-hcont]') || {}).getAttribute ? document.querySelector('#home-list .hcont').innerText : '' }));
    const homeData = srv('homeData', ST), want = homeData.tree.map(t => t.name);
    check(hm.h2 === 'Your path' && hm.tops.join('|') === want.join('|') && hm.tops.length >= 3, 'Home: "Your path" with the path\'s topics only (' + hm.tops.join(' · ') + ')');
    check(/Continue your practice/.test(hm.cont) && /Next on your path/.test(hm.cont), 'Continue box: "' + hm.cont.replace(/\n/g, ' ') + '"');
    await shot(sp, 'T79_05_student_home_path_phone');
    await sp.click('[data-hcont]'); await sp.waitForSelector('#scr-q.on #q-card .stem', { timeout: 15000 });
    const sub = await sp.evaluate(() => S.cur && S.cur.sub_id);
    check(sub === homeData.cont.id, 'Start → a question of ' + sub);

    console.log('4. My skills: "My path" (default) + "All maths"');
    await sp.evaluate(() => openSkills()); await sp.waitForSelector('.mstabs');
    const m1 = await sp.evaluate(() => ({ on: document.querySelector('.mstabs .on').textContent, rows: document.querySelectorAll('#ms-list .row.ms').length, h3: document.querySelector('#ms-list .smap h3') ? document.querySelector('#ms-list .smap h3').textContent : '' }));
    check(m1.on === 'My path' && m1.rows === nPath && /My path/.test(m1.h3), '"My path" first: ' + m1.rows + ' rows = the path');
    await shot(sp, 'T79_06_student_myskills_path_phone');
    await sp.click('[data-mstab="all"]');
    const m2 = await sp.evaluate(() => ({ sum: document.querySelector('.mssum').innerText, tops: document.querySelectorAll('.msall .mstop').length, ns: document.querySelectorAll('.msall .row.ms.ns').length, prac: document.querySelectorAll('.msall [data-start="sub"]').length, emh: /\b(E|M|H)\b·|Easy|Medium|Hard/.test(document.querySelector('#ms-list').innerText) }));
    check(/Strongest/.test(m2.sum) && /Weakest/.test(m2.sum) && /Not started/.test(m2.sum) && m2.tops >= 1, '"All maths": summary (strongest / weakest / not started) + ' + m2.tops + ' topic(s)');
    check(m2.ns >= 1 && m2.prac >= 1 && !m2.emh, 'not started rows are grey (' + m2.ns + '), Practise on any topic, no E/M/H words');
    await sp.evaluate(() => document.querySelector('.msall .mstop').open = true);
    await shot(sp, 'T79_07_student_myskills_all_phone');
    const ip = (await E.newPage()).page; await ip.setViewportSize({ width: 1180, height: 820 });
    await login(ip, E.url, ST); await ip.waitForSelector('#scr-home.on'); await shot(ip, 'T79_08_student_home_path_ipad');
    await ip.evaluate(() => openSkills()); await ip.waitForSelector('.mstabs'); await ip.click('[data-mstab="all"]'); await ip.evaluate(() => document.querySelector('.msall .mstop').open = true);
    await shot(ip, 'T79_09_student_myskills_all_ipad');

    console.log('5. path Off → Home shows every topic (as before), Continue = last practised');
    srv('teacherSetPath', TEACHER, ST, srv('studentProfile', TEACHER, ST).path.subs, false);
    await sp.evaluate(() => goHome()); await sp.waitForFunction(() => { const x = document.querySelector('#scr-home.on #home-list .hhead .h2'); return x && /Practice/.test(x.textContent); });
    const off = await sp.evaluate(() => ({ cont: document.querySelector('#home-list .hcont') ? document.querySelector('#home-list .hcont').innerText : '' }));
    check(/Continue your practice/.test(off.cont), 'Off: "Practice" (every topic) + "' + off.cont.replace(/\n/g, ' ') + '"');
    check(E.errors.length === 0, 'no page errors (' + E.errors.slice(0, 2).join(' | ') + ')');
  } catch (e) { console.error(e); check(false, 'exception ' + e.message); }
  finally { await E.close(); }
  process.exit(summary() ? 1 : 0);
})();
