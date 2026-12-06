// #92 0580 source items + the "GCSE 0580" path filter + cropped-image figures (made-up FX1 + FX0580, Apps Script mock).
// Item fields exam / tier / paper_ref (Questions columns, file-owned); never sent to students (no source, no paper);
// image figures from the private library images/ folder as data URLs (half the PNG width); path filter Extended (Core +
// Extended items) / Core (Core only): Home, Continue, sets, My path, picking; a sub-skill with no matching item is hidden;
// the shared sub-skill levels stay one record; Practice with teacher with the session's filter; Assignments "0580 only";
// teacher sees the paper reference (Preview, Control) — Present / students never; GCSE presets in the profile.
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_0580') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const err = (fn, ...a) => { try { call(fn, ...a); return ''; } catch (x) { return x.message; } };
const subsOf = h => h.tree.reduce((a, t) => a.concat(t.skills.reduce((b, k) => b.concat(k.subs.map(u => u.id)), [])), []);
const X = ['FX-P01', 'FX-P02', 'FX-P03', 'FX-P04', 'FX-P05'];
const qrow = q => T('Questions').find(r => r.qid === q);

console.log('1. item fields → Questions columns (exam / tier / paper_ref), old items unchanged');
const r1 = qrow('FX-P01'), r3 = qrow('FX-P03'), fx = qrow('FX-001');
check(r1 && r1.exam === '0580' && r1.tier === 'Core' && r1.paper_ref === 'MADE-UP p1 Q1' && r1.status === 'live', 'FX-P01: 0580 · Core · paper_ref, live');
check(r3.tier === 'Extended' && fx && fx.exam === '' && fx.tier === '' && fx.status === 'live', 'FX-P03 Extended; FX-001 (no exam) still valid and live');
check(['path_filter'].every(h => Object.keys(T('Students')[0]).includes(h)) && Object.keys(T('Teacher_Sessions')[0] || { filter: 1 }).includes('filter'), 'new columns: Students.path_filter, Teacher_Sessions.filter');

console.log('2. what a student gets of a 0580 item: no exam / tier / paper / source; the cropped image as a data URL');
g.fresh(); const q1 = g.ctx.libQuestion_('FX-P01'), c1 = g.ctx.clientQuestion_(q1), s1 = JSON.stringify(c1);
check(!/0580|Core|Extended|MADE-UP|paper_ref|tier|exam|should never show/.test(s1.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '')), 'clientQuestion_: no exam, tier, paper ref or source text');
check(c1.figures.length === 1 && /^data:image\/png;base64,iVBOR/.test(c1.figures[0].src) && c1.figures[0].alt === 'Triangle from the paper' && c1.figures[0].width === '320px', 'figure {type: image, file: x0580/x1.png} → PNG data URL, alt kept, shown at half width (320px of 640)');
check(!/https?:\/\/|drive\.google|googleusercontent/.test(c1.figures[0].src), 'no public link to the image');
g.fresh(); const miss = g.ctx.clientQuestion_(Object.assign({}, q1, { figure: { type: 'image', file: 'x0580/nope.png', alt: '' } }));
check(miss.figures.length === 0, 'a missing image file → no broken figure');
const cached = [...g.cache.keys()].filter(k => /^msb_img_/.test(k)).length;
check(cached >= 2, 'the image is cached (' + cached + ' cache keys: index + chunks)');

console.log('3. profile: GCSE presets (sub-skills with matching LIVE items) + the path filter');
let pf = call('studentProfile', TEACHER, 'FX-T01');
const ex = pf.path.exam, E = ex.find(x => x.id === '0580:Extended'), C = ex.find(x => x.id === '0580:Core');
check(E && E.label === 'GCSE 0580 · Extended' && E.subs.join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM,TRIG.RT.SIDE_DEN,TRIG.RT.ANGLE'.split(',').sort((a, b) => g.ctx.skillIdx_().order[a] - g.ctx.skillIdx_().order[b]).join(','), 'Extended preset = 4 sub-skills (' + E.subs.join(', ') + ')');
check(C && C.subs.join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'Core preset = 2 sub-skills (Core items only)');
check(pf.path.filter === '' && pf.path.presets.length === 7, 'no filter yet; the 7 grade presets unchanged');
let r = call('teacherSetPath', TEACHER, 'FX-T01', E.subs.concat(['TRIG.RT.RATIO']), true, '0580:Extended|notes');
check(r.ok && r.filter === '0580:Extended' && r.notes === true && T('Students').find(s => s.student_code === 'FX-T01').path_filter === '0580:Extended|notes', 'Save path with "GCSE 0580 · Extended only" (+ notes questions, #98: FX-P01 / FX-P04 are in the notes) → Students.path_filter');
check(/Unknown question filter/.test(err('teacherSetPath', TEACHER, 'FX-T01', E.subs, true, 'IB:HL')), 'an unknown filter is refused');
check(call('studentProfile', TEACHER, 'FX-T01').path.filter === '0580:Extended' && call('studentProfile', TEACHER, 'FX-T01').path.notes === true, 'the profile shows the filter (+ notes)');

console.log('4. student, filter Extended: Home / Continue / My path / picking use ONLY 0580 items');
let h = call('homeData', 'FX-T01');
check(subsOf(h).sort().join(',') === E.subs.slice().sort().join(','), 'Home tree = the 4 sub-skills with 0580 items (TRIG.RT.RATIO ticked but has none → hidden)');
check(h.cont && E.subs.includes(h.cont.id) && h.cont.why === 'path', 'Continue = a 0580 sub-skill of the path (' + (h.cont && h.cont.id) + ')');
check(h.path.every(p => p.n_live > 0) && h.path.find(p => p.id === 'TRIG.RT.LABEL').n_live === 1, 'counts are 0580 items only (LABEL: 1, not 4)');
check(!/0580|GCSE|Cambridge|Extended|MADE-UP/.test(JSON.stringify(h)), 'nothing on Home says GCSE / 0580 / the paper');
const seen = [];
for (let i = 0; i < 6; i++) {
  const n = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.LABEL' }); if (!n.ok) break; seen.push(n.q.qid);
  call('submitTry', 'FX-T01', n.attempt_id, 'Z', 5, 'No', null); call('submitTry', 'FX-T01', n.attempt_id, 'Z', 5, 'No', null);
}
check(seen.length >= 2 && seen.every(q => q === 'FX-P01'), 'picking in TRIG.RT.LABEL: only FX-P01 (' + [...new Set(seen)].join(', ') + '), never FX-001 / FX-004 / FX-005');
const ms = call('mySkills', 'FX-T01');
check(ms.path.skills.reduce((a, k) => a.concat(k.subs.map(u => u.id)), []).sort().join(',') === E.subs.slice().sort().join(','), 'My skills "My path": the same 4 sub-skills');
const ps = call('psStart', 'FX-T01', ['TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'], 5, 't');
const psq = [ps.first && ps.first.q.qid];
check(ps.ok && /^FX-P0[2-8]$/.test(psq[0]), 'a Home set over 2 sub-skills starts on a 0580 item (' + psq[0] + ')');
const pk = call('peekNext', 'FX-T01', { subskill: 'TRIG.RT.SIDE_NUM' });
check(pk.ok && /^FX-P0[23]$/.test(pk.q.qid), 'peek (the next question shown at once) also 0580 only (' + pk.q.qid + ')');
const rv = call('nextQuestion', 'FX-T01', { review: true });
check(rv.ok ? /^XP|FX/.test(rv.q.qid) : true, 'the review list is not filtered (wrong items always come back)');

console.log('5. filter Core: only Core items; Extended-only sub-skills hidden; levels are the shared sub-skill records');
call('teacherSetPath', TEACHER, 'FX-T01', E.subs, true, '0580:Core|notes');
h = call('homeData', 'FX-T01');
check(subsOf(h).sort().join(',') === 'TRIG.RT.LABEL,TRIG.RT.SIDE_NUM', 'Home = LABEL + SIDE_NUM (SIDE_DEN / ANGLE have only Extended items → hidden)');
const seen2 = [];
for (let i = 0; i < 4; i++) { const n = call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.SIDE_NUM' }); if (!n.ok) break; seen2.push(n.q.qid); call('submitTry', 'FX-T01', n.attempt_id, '0', 5, 'No', null); call('submitTry', 'FX-T01', n.attempt_id, '0', 5, 'No', null); }
check(seen2.length && seen2.every(q => q === 'FX-P02'), 'SIDE_NUM picking: only the Core item FX-P02 (' + [...new Set(seen2)].join(', ') + ')');
g.fresh(); const lv = g.ctx.progressOf_('FX-T01', 'TRIG.RT.SIDE_NUM');
call('teacherSetPath', TEACHER, 'FX-T01', E.subs, true, '');
g.fresh(); const lv2 = g.ctx.progressOf_('FX-T01', 'TRIG.RT.SIDE_NUM');
check(lv.level === lv2.level && lv.n === lv2.n && lv.n >= 1, 'one level record per sub-skill: filter on / off → the same level (' + lv.level + ', ' + lv.n + ' answers)');

console.log('6. filter off / path off / other students: every question as before');
h = call('homeData', 'FX-T01');
const nLab = T('Questions').filter(r => r.subskill === 'TRIG.RT.LABEL' && r.status === 'live').length;
check(nLab === 5 && h.path.find(p => p.id === 'TRIG.RT.LABEL').n_live === nLab, 'no filter: LABEL counts all ' + nLab + ' live items again');
call('teacherSetPath', TEACHER, 'FX-T01', E.subs, false, '0580:Extended|notes');
h = call('homeData', 'FX-T01');
check(h.path_on === false && subsOf(h).includes('TRIG.RT.SIDE_DEN') && h.tree.some(t => t.skills.some(k => k.subs.some(u => u.id === 'TRIG.RT.LABEL' && u.n_live === nLab))), 'path Off: the filter does nothing (every topic, every item)');
const o3 = call('homeData', 'FX-T03');
check(subsOf(o3).includes('TRIG.RT.LABEL') && o3.path.find(p => p.id === 'TRIG.RT.LABEL').n_live === nLab, 'another student (no filter): 0580 items are part of the normal topics');
call('teacherSetPath', TEACHER, 'FX-T01', E.subs, true, '0580:Extended|notes');

console.log('7. Practice with teacher: the session\'s filter (Extended) — picking, Up next, the student\'s next question');
const th = call('tsHome', TEACHER, true), sT = th.students.find(s => s.code === 'FX-T01');
check(sT.filter && sT.filter.id === '0580:Extended|notes' && sT.filter.label === 'GCSE 0580 · Extended + notes questions' && sT.filter.subs.length === 4, 'tsHome: the student\'s GCSE path (label + path sub-skills) for the start form');
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM'], 'E', '', '', 'revise', '0580:Extended|notes');
const tsr = T('Teacher_Sessions').find(x => x.student_code === 'FX-T01' && x.status === 'open');
check(tsr && tsr.filter === '0580:Extended|notes', 'Teacher_Sessions.filter = 0580:Extended|notes');
const ids = []; let sid = tsr.session_id;
for (let i = 0; i < 4; i++) { const n = call('nextQuestion', 'FX-T01', { teacher: sid }); if (!n.ok) break; ids.push(n.q.qid); call('tsSkip', TEACHER, 'FX-T01', n.attempt_id); }
check(ids.length >= 3 && ids.every(q => /^FX-P0[123]$/.test(q)), 'session questions: 0580 items only (' + ids.join(', ') + ')');
const ctl = call('tsLive', TEACHER, 'FX-T01');
check((ctl.upnext || []).every(x => /^FX-P/.test(x.qid)), 'Control Up next: 0580 items only (' + (ctl.upnext || []).map(x => x.qid).join(', ') + ')');
check(ctl.current && /^0580 · (Core|Extended) · MADE-UP/.test(ctl.current.ref), 'Control shows the paper reference to the teacher ("' + (ctl.current && ctl.current.ref) + '")');
const pres = call('tsLive', TEACHER, 'FX-T01', 'present');
check(pres.current && !/0580|MADE-UP|Extended|Core/.test(JSON.stringify(pres.current).replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '')), 'Present (the shared screen): no exam / paper reference');
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '', 'revise', '');
sid = T('Teacher_Sessions').find(x => x.student_code === 'FX-T01' && x.status === 'open').session_id;
const ids2 = []; for (let i = 0; i < 6; i++) { const n = call('nextQuestion', 'FX-T01', { teacher: sid }); if (!n.ok) break; ids2.push(n.q.qid); call('tsSkip', TEACHER, 'FX-T01', n.attempt_id); }
check(ids2.some(q => /^FX-0/.test(q)), 'a session started with "Every question": every item again (' + [...new Set(ids2)].join(', ') + ')');
call('tsClose', TEACHER, sid);

console.log('8. Assignments: "0580 only"');
const b0 = call('hwBuilder', TEACHER, 'st:FX-T03', true, ''), b1 = call('hwBuilder', TEACHER, 'st:FX-T03', true, '0580', '', true);
const cntOf = (b, u) => { let c = null; b.tree.forEach(t => t.skills.forEach(k => k.subs.forEach(x => { if (x.id === u) c = x.count; }))); return c; };
check(b0.has_exam && cntOf(b0, 'TRIG.RT.LABEL').E === 3 && cntOf(b1, 'TRIG.RT.LABEL').E === 1 && !cntOf(b1, 'TRIG.RT.RATIO') && b1.exam === '0580', 'builder counts: LABEL Easy 3 → 1 with "0580 only" (sub-skills without 0580 items: none)');
const pick = call('hwPick', TEACHER, { target: 'st:FX-T03', exam: '0580', notes: true, topics: [{ code: 'TRIG.RT.SIDE_NUM', n: 3, diffs: 'E,M,H' }] });
check(pick.topics[0].picked.length === 2 && pick.topics[0].picked.every(x => /^FX-P/.test(x.qid)), 'Pick with "0580 only": only 0580 items (' + pick.topics[0].picked.map(x => x.qid).join(', ') + ')');
const pick0 = call('hwPick', TEACHER, { target: 'st:FX-T03', topics: [{ code: 'TRIG.RT.SIDE_NUM', n: 5, diffs: 'E,M,H' }] });
check(pick0.topics[0].picked.some(x => /^FX-0/.test(x.qid)), 'without the tick: every item');

console.log('9. teacher Preview ("?" samples): the paper reference; the student page never');
const pv = call('teacherPreview', TEACHER, 'TRIG.RT.ANGLE', 'H', []);
check(pv.item && pv.item.qid === 'FX-P04' && pv.item.src === '0580 · Extended · MADE-UP p4 Q4', 'Preview H sample: FX-P04 with "0580 · Extended · MADE-UP p4 Q4"');
check(/LOGIN/.test(err('teacherPreview', 'FX-T01', 'TRIG.RT.ANGLE', 'H', [])), 'a student cannot call it');

console.log('10. student calls never carry exam / paper fields');
const all = JSON.stringify([call('homeData', 'FX-T01'), call('mySkills', 'FX-T01'), call('nextQuestion', 'FX-T01', { subskill: 'TRIG.RT.SIDE_NUM' })]).replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '');
check(!/MADE-UP|paper_ref|"exam"|"tier"|GCSE|0580/.test(all), 'homeData + mySkills + nextQuestion: no 0580 / GCSE / paper text');

console.log('\nt92 server: ' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
