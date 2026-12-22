// #230 batch F in the browser (made-up library_214):
//  A the student page = buttons · cards · open assignments · Recent sets · Answers log (folded) · Mistakes (folded) · Skills;
//    Path / Assign placement / What to go over / Edit open their OWN page (‹ back; browser Back works) · What to go over =
//    asked (top) + wrong (below), never another student. B Path page = the current path + Change path / Customize / Copy path /
//    Angles; no Suggestions, no Questions filter. C Assign placement = unit + Assign (no skill table). D the homework picker:
//    settings right under a ticked skill, level chips (multi), Fixed / Adaptive. E result PAGE: questions first, by sub-skill
//    folded, What to practice first + Assign, tap a wrong one → Go over (pen) with the type of mistake (SML's 7), ✓.
//  Shots T230_01–06.
const path = require('path');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_214');
const { setup, login, check, summary, shot, sleep } = require('./h');
const { TEACHER } = require('./server');
const ST = 'FX-T03';
(async () => {
  const E = await setup();
  try {
    const gas = () => E.st.gas, X = () => { gas().fresh(); return gas().ctx; }, call = (fn, ...a) => { gas().fresh(); return gas().call(fn, a); };
    const key = qid => String(X().answerSpec_(X().libQuestion_(qid)).k[0]);
    const wrongOf = qid => { const k = key(qid); return /^[A-D]$/.test(k) ? (k === 'A' ? 'B' : 'A') : '98765'; };
    const co = (X().PRESETS_.courses || []).find(c => c.units) || X().PRESETS_.courses[0];
    call('teacherSetPath', TEACHER, ST, co.subs, true, '', co.id);
    console.log('data: a set of 5 with two wrong, one asked');
    const sub = 'PYTH.THM.SIDE', ps = call('psStart', ST, [sub], 5, 'd');
    let q = ps.first && ps.first.ok ? ps.first : call('nextQuestion', ST, { pset: ps.pset_id, device: 'd' });
    for (let i = 0; i < 5 && q && q.ok; i++) {
      const ok = i % 2 === 0;
      call('submitTry', ST, q.attempt_id, ok ? key(q.q.qid) : wrongOf(q.q.qid), { sec: 30, n: 1 }, ok, { pset: ps.pset_id, device: 'd' });
      if (!ok) call('submitTry', ST, q.attempt_id, wrongOf(q.q.qid), { sec: 30, n: 2 }, false, { pset: ps.pset_id, device: 'd' });
      if (i === 1) call('askTeacher', ST, { attempt_id: q.attempt_id, qid: q.q.qid }, true, 'I do not get the hypotenuse');
      q = call('nextQuestion', ST, { pset: ps.pset_id, device: 'd', from: q.attempt_id });
    }
    const tp = (await E.newPage('ipad')).page;
    await login(tp, E.url, TEACHER); await tp.waitForSelector('.tcard3');
    await tp.click('[data-profile="' + ST + '"]'); await tp.waitForSelector('.pfhead');

    console.log('1. A the student page');
    const btns = await tp.$$eval('.pfbtns .btn', b => b.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    check(['Practice with teacher', 'Path', 'Assign homework', 'Assign placement', 'What to go over', 'Edit'].every((n, i) => btns[i] && btns[i].indexOf(n) === 0), 'buttons: ' + btns.join(' · '));
    const secs = await tp.$$eval('details.pfsec', d => d.map(x => x.getAttribute('data-pf')));
    check(secs.join(',') === 'log,mist', 'folded sections: Answers log · Mistakes only (no Path / Placement / What to go over / Edit): ' + secs.join(','));
    check(await tp.evaluate(() => { const r = document.querySelector('#pf-recent'), l = document.querySelector('details[data-pf="log"]'), k = document.querySelector('#pf-skills'); return r && l && k && (r.compareDocumentPosition(l) & 4) && (l.compareDocumentPosition(k) & 4); }), 'order: Recent sets → Answers log → Mistakes → Skills');
    await shot(tp, 'T230_01_student_page_ipad');

    console.log('2. B the Path page');
    await tp.click('[data-pfpage="path"]'); await tp.waitForSelector('.pp-name');
    check((await tp.textContent('.pp-name')).trim() === co.label, 'opens on the current path: "' + (await tp.textContent('.pp-name')).trim() + '"');
    const pb = await tp.$$eval('[data-ppmode]', b => b.map(x => x.textContent.trim()));
    check(pb.join(' · ') === 'Change path · Customize · Copy path · Angles', 'buttons: ' + pb.join(' · '));
    check(!(await tp.$('[data-pagrade]')) && !(await tp.$('#pa-flrow')) && !/Suggestions/.test(await tp.textContent('#t-main')), 'no "Suggestions Grade 6–12", no "Questions" filter');
    check((await tp.$$('.pp-unit')).length >= 1 && (await tp.$$('.pp-skill')).length >= 1, 'the path in detail: ' + (await tp.$$('.pp-unit')).length + ' units → skills → sub-skills');
    await shot(tp, 'T230_02a_path_page_current_ipad');
    await tp.click('[data-ppmode="cust"]'); await tp.waitForSelector('#pa-tree');
    await shot(tp, 'T230_02b_path_page_edit_customize_ipad');
    await tp.goBack(); await tp.waitForSelector('.pfbtns');
    check(!(await tp.$('.pp-name')), 'the browser Back → the student page');

    console.log('3. A4 What to go over');
    await tp.click('[data-pfpage="go"]'); await tp.waitForSelector('#pf-gobox .pfgo, #pf-gobox .empty', { timeout: 15000 });
    const gt = await tp.textContent('#pf-gobox');
    check(/Asked\s*1/.test(gt) && /Got wrong\s*1/.test(gt), 'Asked 1 (top) · Got wrong 1 (below)');
    check(await tp.evaluate(c => PF.d.student.code === c, ST), 'still this student');
    await tp.click('#pf-pback'); await tp.waitForSelector('.pfbtns');

    console.log('4. C Assign placement');
    await tp.click('[data-pfpage="pl"]'); await tp.waitForSelector('#pl-assign, #pl-box .empty', { timeout: 15000 });
    check(!(await tp.$('.plsk')) && !!(await tp.$('[data-plunit]')), 'units + Assign, no skill table ("Asked with / E·M·H items / Needs first")');
    await tp.click('#pf-pback'); await tp.waitForSelector('.pfbtns');

    console.log('5. D the homework picker (from Skills: a skill ticked)');
    await tp.waitForSelector('[data-pfks]');
    const sk = await tp.$eval('[data-pfks]', x => x.getAttribute('data-pfks'));
    await tp.check('[data-pfks="' + sk + '"]'); await tp.click('#pf-skassign'); await tp.waitForSelector('[data-haset]');
    check(await tp.evaluate(k => { const s = document.querySelector('[data-haset="k:' + k + '"]'); return !!s && !!s.closest('details.pask'); }, sk), 'the settings sit right under the ticked skill');
    await tp.click('[data-harl="k:' + sk + '|M"]');
    const chips = await tp.$$eval('[data-haset] .chipb.on', b => b.map(x => x.textContent));
    check(chips.length === 2, 'level chips: two chosen (' + chips.join(' + ') + ')');
    check(/then/.test(await tp.textContent('.hahow')), 'Fixed: "' + (await tp.textContent('.hahow')).trim() + '"');
    await tp.evaluate(() => document.querySelector('[data-haset]').scrollIntoView({ block: 'center' }));
    await shot(tp, 'T230_03_assign_fixed_ipad');
    await tp.click('[data-hahow="adaptive"]'); await sleep(200);
    check(/moves between/.test(await tp.textContent('.hahow')), 'Adaptive: "' + (await tp.textContent('.hahow')).trim() + '"');
    await tp.evaluate(() => document.querySelector('[data-haset]').scrollIntoView({ block: 'center' }));
    await shot(tp, 'T230_04_assign_adaptive_ipad');
    await tp.click('#ha-go'); await tp.waitForSelector('.okline', { timeout: 15000 });
    const AS = X().dataRows_('Assignments').filter(a => a.mode === 'adaptive').pop(), spec = JSON.parse(AS.spec);
    check(spec.how === 'adaptive' && spec.rows[0].levels.length === 2, 'saved: how = adaptive, levels ' + spec.rows[0].levels.join('+'));

    console.log('6. E the result page + Go over with the type of mistake');
    await tp.evaluate(c => openProfile(c, true), ST); await tp.waitForSelector('[data-pfview]');
    await tp.click('[data-pfview]'); await tp.waitForSelector('#pf-res .rgrid', { timeout: 15000 });
    check(await tp.evaluate(() => { const g = document.querySelector('#pf-res .rgrid'), f = document.querySelector('#pf-res details.res-fold'); return g && f && !f.open && (g.compareDocumentPosition(f) & 4); }), 'questions first, "Result by sub-skill" folded below');
    check(!/seconds = time/.test(await tp.textContent('#pf-res')) && !(await tp.$('#pf-res .res-legend .pbadge')), 'legend: no "seconds = …", no grey square');
    check((await tp.$$('#pf-res [data-pfassign]')).length >= 1, 'What to practice first → an Assign button (' + (await tp.$$('#pf-res [data-pfassign]')).length + ')');
    await shot(tp, 'T230_05_result_page_ipad');
    await tp.click('#pf-res .rcell.wrong'); await tp.waitForSelector('#trv [data-trvgo]', { timeout: 15000 }); await tp.click('#trv [data-trvgo]'); await tp.waitForSelector('#scr-go.on .gostud', { timeout: 15000 });   // #254 the review first, Go over is its button
    const opts = await tp.$$eval('.gostud .msel option', o => o.map(x => x.textContent));
    check(['Concept Gap', "Didn't Understand The Question", 'Misread A Detail', 'Careless Calculation', 'Wrong Input/Format', 'Others', 'Not A Mistake'].every(t => opts.includes(t)), 'Go over: the 7 types of mistake');
    check(/ \/ 2$/.test((await tp.textContent('#go-pos')).trim()), '‹ › through the set\'s wrong + asked only: ' + (await tp.textContent('#go-pos')).trim());
    await tp.selectOption('.gostud .msel', 'Concept Gap'); await sleep(400);
    await tp.evaluate(() => document.querySelector('.gostud').scrollIntoView({ block: 'center' })); await sleep(200);
    await shot(tp, 'T230_06_go_over_mistake_type_ipad');
    await tp.click('#go-back'); await tp.waitForSelector('#pf-res .rgrid', { timeout: 15000 });
    check(true, 'Back → the result page');
    const tagged = X().dataRows_('Attempts').filter(a => a.mistake_type_teacher === 'Concept Gap').length;
    check(tagged === 1, 'saved: 1 answer tagged Concept Gap');
    check(E.errors.length === 0, 'no page errors' + (E.errors.length ? ': ' + E.errors.join(' | ').slice(0, 300) : ''));
  } catch (e) { check(false, 'EXCEPTION ' + e.message); console.log(e.stack); }
  finally { await E.close(); process.exit(summary() ? 1 : 0); }
})();
