// #102 (BRAIN §5 #127) server: pack buttons limit the ITEMS to the ticked packs (path filter "0580:Extended|p:46,47"), the GCSE
// buttons keep every 0580 item, an Extended-only sub-skill (no E item) starts at M, the y = mx + c message, the new skill maps
// (230 sub-skills; no exam name in a topic name), figures whose "width" is the crop's pixel size. Made-up library_102:
// FX-Q01/02 HISTFD pack 47 (H, M) · FX-Q03/04 CUMFREQ pack 46 (H; range + figure, interval) · FX-Q05 GROUP E (no exam) ·
// FX-Q06 GROUP H pack 46 · FX-Q07 VEC.COL.WRITE column vector pack 40 · FX-Q08 ALG.FRAC single_fraction pack 13 · FX-Q09 GROUP M pack 44.
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_102') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n), ST = 'FX-T01';
const STAT = ['STAT.CEN.GROUP', 'STAT.GRA.HISTFD', 'STAT.GRA.CUMFREQ'];

console.log('1. skill maps: 12 maps, 230 sub-skills, topic names without the working note');
const M = g.ctx.SKILLMAP_, tn = [...new Set(M.rows.map(r => r.topic_name))];
check(M.rows.length >= 230 && ['ALG', 'SQP', 'FUN', 'DIFF', 'VEC', 'GEO2', 'PROB'].every(t => M.rows.some(r => r.topic === t)), '230 sub-skills; ALG SQP FUN DIFF VEC GEO2 PROB seeded (GEO2 keeps its code, DIFF its own topic)');
check(tn.every(n => !/0580|notes pack|\(/.test(n)), 'topic names: ' + tn.join(' · '));
const h0 = call('homeData', 'FX-T02'.replace('2', '1'));
const topics = h0.tree.map(t => t.id);
check(!topics.includes('SQP') && !topics.includes('PROB') && !topics.includes('DIFF') && topics.includes('VEC') && topics.includes('ALG'), 'Home (no path): only topics with live items (' + topics.join(', ') + ')');

console.log('2. pack filter key');
const pf = k => g.ctx.poolFilter_(k);
check(pf('0580:Extended|p:47,46').key === '0580:Extended|p:46,47' && pf('0580:Extended|p:46,47').packs.join() === '46,47' && pf('0580:Extended|p:46,47').label === '0580 · 46, 47', '"0580:Extended|p:47,46" → key "…|p:46,47", label "0580 · 46, 47"');
check(pf('0580:Extended|p:46|notes').key === '0580:Extended|notes|p:46' && pf('0580:Core|p:46').label === '0580 · 46 · Core' && pf('0580:Extended|p:99,x').key === '0580:Extended' && pf('0580:Extended').packs.length === 0, 'order free · Core label · unknown packs dropped · no packs = every 0580 item');

console.log('3. profile → Path: pack buttons → only the items of the ticked packs (3f-1)');
const pr = call('studentProfile', TEACHER, ST);
check(pr.path.packs.map(p => p.id).join(',') === '13,40,44,46,47' && pr.path.packs_on.length === 0, 'pack buttons ' + pr.path.packs.map(p => p.id + ' · ' + p.title).join(' | ') + '; none on yet');
let r = call('teacherSetPath', TEACHER, ST, STAT, true, '0580:Extended|p:46,47');
check(r.filter === '0580:Extended' && r.packs.join(',') === '46,47' && T('Students').find(s => s.student_code === ST).path_filter === '0580:Extended|p:46,47', 'saved: path_filter "0580:Extended|p:46,47"; the answer gives packs 46, 47');
check(call('studentProfile', TEACHER, ST).path.packs_on.join(',') === '46,47', 'the profile shows packs 46 + 47 on');
let h = call('homeData', ST);
const n = id => (h.path.find(p => p.id === id) || {}).n_live;
check(n('STAT.CEN.GROUP') === 1 && n('STAT.GRA.HISTFD') === 2 && n('STAT.GRA.CUMFREQ') === 2, 'Home path counts = pack 46/47 items only (GROUP 1: not FX-Q05 no exam, not FX-Q09 pack 44)');
const seen = new Set();
for (let i = 0; i < 14; i++) { const x = call('nextQuestion', ST, {}); if (!x.ok) break; seen.add(x.q.qid); call('submitTry', ST, x.attempt_id, '0', 5, 'No', null); call('submitTry', ST, x.attempt_id, '0', 5, 'No', null); }
check(seen.size && [...seen].every(q => /FX-Q0[12346]/.test(q)), 'Continue: ' + [...seen].join(', ') + ' (pack 46/47 items only)');
const bySub = {}; STAT.forEach(u => { bySub[u] = new Set(); for (let i = 0; i < 6; i++) { const x = call('nextQuestion', ST, { subskill: u }); if (!x.ok) break; bySub[u].add(x.q.qid); call('submitTry', ST, x.attempt_id, '0', 5, 'No', null); call('submitTry', ST, x.attempt_id, '0', 5, 'No', null); } });
check(STAT.map(u => [...bySub[u]].sort().join('+')).join(' · ') === 'FX-Q06 · FX-Q01+FX-Q02 · FX-Q03+FX-Q04', 'tap a sub-skill: ' + STAT.map(u => u.split('.').pop() + ' ' + [...bySub[u]].sort().join('+')).join(' · '));
const ps = call('psStart', ST, ['STAT.CEN.GROUP'], 5, 'test'), psq = [];
let cur = ps.first; for (let i = 0; i < 5 && cur && cur.q; i++) { psq.push(cur.q.qid); call('submitTry', ST, cur.attempt_id, '0', 5, 'No', null); call('submitTry', ST, cur.attempt_id, '0', 5, 'No', null); cur = call('nextQuestion', ST, { pset: ps.pset_id }); }
check(psq.length && psq.every(q => q === 'FX-Q06'), 'a Home set on GROUP: only FX-Q06 (' + psq.join(', ') + ')');
const ms = call('mySkills', ST);
check(ms.path.skills.reduce((a, k) => a.concat(k.subs), []).every(u => STAT.includes(u.id)), 'My path: the 3 STAT sub-skills');
r = call('teacherSetPath', TEACHER, ST, STAT, true, '0580:Extended|p:46');
h = call('homeData', ST);
check(!h.path.some(p => p.id === 'STAT.GRA.HISTFD') && n('STAT.GRA.CUMFREQ') === 2, 'only pack 46 ticked: HISTFD (pack 47 only) hidden, CUMFREQ 2');

console.log('4. GCSE 0580 button (no pack) = every 0580 item of the sub-skill, as before');
call('teacherSetPath', TEACHER, ST, STAT, true, '0580:Extended');
h = call('homeData', ST);
check(n('STAT.CEN.GROUP') === 2 && n('STAT.GRA.HISTFD') === 2, 'GROUP 2 (FX-Q06 + FX-Q09 pack 44), HISTFD 2');
call('teacherSetPath', TEACHER, ST, STAT, true, '');
h = call('homeData', ST);
check(n('STAT.CEN.GROUP') === 3, 'Every question: GROUP 3 (FX-Q05 too)');

console.log('5. Practice with teacher: the session takes the student\'s pack filter');
call('teacherSetPath', TEACHER, ST, STAT, true, '0580:Extended|p:47');
const th = call('tsHome', TEACHER), me = th.students.find(s => s.code === ST);
check(me.filter && me.filter.id === '0580:Extended|p:47' && me.filter.label === '0580 · 47', 'tsHome: filter "0580 · 47" for the start form');
const ts = call('tsStart', TEACHER, ST, STAT, 'E', '', '', 'revise', me.filter.id);
const tq = new Set(); for (let i = 0; i < 6; i++) { const x = call('nextQuestion', ST, {}); if (!x.ok) break; tq.add(x.q.qid); call('submitTry', ST, x.attempt_id, '0', 5, 'No', null); call('submitTry', ST, x.attempt_id, '0', 5, 'No', null); }
check(ts.ok !== false && [...tq].every(q => q === 'FX-Q01' || q === 'FX-Q02') && tq.size >= 1, 'session questions: ' + [...tq].join(', '));
call('tsClose', TEACHER, (call('tsHome', TEACHER).students.find(s => s.code === ST).open || {}).session_id);
call('teacherSetPath', TEACHER, ST, [], true, '');

console.log('6. an Extended-only sub-skill (no E item): #192 Q1 starts at the floor of its lowest level that has items');
const lv = (c, u) => g.ctx.progressOf_(c, u);
check(lv('FX-T03', 'STAT.GRA.HISTFD').position === 0 && lv('FX-T03', 'STAT.GRA.HISTFD').status === 'not started' && lv('FX-T03', 'STAT.GRA.CUMFREQ').level === 'H' && g.ctx.lowLevels_()['STAT.GRA.CUMFREQ'] === 'H' && g.ctx.noEasySubs_()['VEC.COL.WRITE'] === 1, '#192 Q1 no E items: not started = 0, served at the lowest level that has items (CUMFREQ: H)');
check(lv('FX-T03', 'STAT.CEN.GROUP').level === 'E' && lv('FX-T03', 'TRIG.RT.LABEL').level === 'E', 'GROUP (has an E item, even outside the filter) and an empty sub-skill start at E');
check(g.ctx.isMixedSub_('TRIG.MIX.RT') && (g.ctx.noEasySubs_()['TRIG.MIX.RT'] || 0) === 0, 'a Mixed sub-skill is not in the no-E list');
const x1 = call('nextQuestion', 'FX-T03', { subskill: 'STAT.GRA.CUMFREQ' });
check(x1.ok && /FX-Q0[34]/.test(x1.q.qid), 'picking at H in CUMFREQ (only H items) (' + x1.q.qid + ')');
call('submitTry', 'FX-T03', x1.attempt_id, x1.q.qid === 'FX-Q03' ? '25' : '1.5<h\\le 1.6', 5, 'No', null);
const p1 = lv('FX-T03', 'STAT.GRA.CUMFREQ');
check(p1.level === 'H' && p1.reach === 'H' && p1.position === 8, '#192 Q1 CUMFREQ starts at the H floor (6); a FAST right on the first try at H → 8 (no question wasted)');

console.log('7. answers through submitTry: column vector, single fraction, class interval');
const tryQ = (sub, a1) => { const x = call('nextQuestion', 'FX-T03', { subskill: sub }); return { x, r: call('submitTry', 'FX-T03', x.attempt_id, a1, 5, 'No', null) }; };
let t = tryQ('VEC.COL.WRITE', '(3, -3)');
check(t.x.q.atype === 'colvec' && t.r.correct === true, 'FX-Q07: atype colvec; "(3, -3)" (the two boxes) ✓');
t = tryQ('ALG.FRAC.ADDALG', '\\frac{2}{x-1}+\\frac{3}{x+1}');
check(t.r.form_retry === true && t.r.msg === 'Right value — now write it in simplest form.' && t.r.try_no === 0, 'FX-Q08: the sum left as two fractions → "Right value — now write it in simplest form.", try not used');
t.r = call('submitTry', 'FX-T03', t.x.attempt_id, '\\frac{5x-1}{x^2-1}', 5, 'No', null);
check(t.r.correct === true, 'then (5x − 1)/(x² − 1) ✓');
t = tryQ('STAT.GRA.CUMFREQ', '1.5 < h ≤ 1.6');
check(t.r.correct === (t.x.q.qid === 'FX-Q04') , 'class interval "1.5 < h ≤ 1.6" (' + t.x.q.qid + '): ' + t.r.correct);

console.log('8. figures: a bare-number width (the crop\'s pixels) → half the PNG width in px; no source shown');
const cq = g.ctx.clientQuestion_(g.ctx.libQuestion_('FX-Q03'));
check(cq.figures.length === 1 && /^data:image\/png;base64,/.test(cq.figures[0].src) && cq.figures[0].width === '300px', 'FX-Q03: PNG data URL, width 300px (600 px ÷ 2), not "600"');
check(!JSON.stringify(cq).includes('MADE-UP') && !JSON.stringify(cq).includes('should never show') && cq.source_display === '', 'no paper ref / source in the student payload');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
