// #164 server: radian variants — a student in radians gets only the radian items of a sub-skill that has them (else the
// degree ones), everyone else never gets a radian item; the page says "· radians"; a Flipped Math source line in full
// (no link); an item's own "stats" calculator counts; maps v1.7 / presets v1.7.1. Made-up library_164.
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_164') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const C = g.ctx, DEG = 'FX-T01', RAD = 'FX-T03';
g.fresh(); const st = C.findStudent_(RAD); C.dataUpdate_(C.TAB.STUDENTS, st._row, { angles: 'radians' });

console.log('1. maps + presets');
check(C.SKILLMAP_.rows.length === 370 && /TRIG v1\.7/.test(C.SKILLMAP_.version) && /^1\.7\.[1-9]/.test(C.PRESETS_.version), '370 sub-skills, TRIG v1.7, presets v1.7.x (' + C.PRESETS_.version + ')');
check(C.dataRows_(C.TAB.QUESTIONS).filter(r => r.variant === 'radian').length === 2, 'Questions.variant from the file (2 radian items)');

console.log('2. who gets what');
const seen = (code, sub) => { const s = new Set(); for (let i = 0; i < 12; i++) { const x = call('nextQuestion', code, { subskill: sub }); if (!x.ok) break; s.add(x.q.qid); call('submitTry', code, x.attempt_id, '1', 5, 'No', null); } return [...s].sort(); };
const d = seen(DEG, 'TRIG.UC.EXACT'), r = seen(RAD, 'TRIG.UC.EXACT');
check(d.length && d.every(q => /^FX-D/.test(q)), 'degree student, UC.EXACT: only degree items (' + d.join(', ') + ')');
check(r.length && r.every(q => /^FX-R/.test(q)), 'radian student, UC.EXACT: only radian items (' + r.join(', ') + ')');
check(seen(RAD, 'TRIG.UC.ANY').join() === 'FX-D3', 'radian student, UC.ANY (no radian items yet): the degree item');
const x = call('nextQuestion', RAD, { subskill: 'TRIG.UC.EXACT' });
check(x.q.variant === 'radian', 'the page gets variant "radian" (→ "· radians" by the sub-skill)');
g.fresh(); const n = C.withAng_(null, C.livePool_).filter(q => q.subskill === 'TRIG.UC.EXACT').length;
check(n === 4, 'no student (teacher counts / preview): all 4 items');
g.fresh(); const cand = C.tsCandidates(TEACHER, RAD, 'TRIG.UC.EXACT', '');
check(cand.items.length && cand.items.every(i => /^FX-R/.test(i.qid)), 'Practice with teacher candidates for the radian student: radian only');

console.log('3. Flipped Math source line + calculator');
g.fresh(); const fq = C.clientQuestion_(C.libQuestion_('FX-F1'));
check(/^Source: Flipped Math — AP Precalculus 3\.12A Equivalent Representations of Trig Functions/.test(fq.source_display) && !/http|flippedmath\.com/.test(JSON.stringify(fq)), 'source line in full, no link: "' + fq.source_display + '"');
check(fq.calc === 'stats' && C.calcMax_('basic', 'stats') === 'stats' && C.calcMax_('stats', '') === 'stats' && C.calcMax_('', 'basic') === 'basic', 'item "stats" → graphing calculator; never less than the sub-skill');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
