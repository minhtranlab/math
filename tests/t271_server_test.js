// #271 (APP_PENDING, approved 24/12) small app items that come with the reviewed package:
//  1. form "decimal": an item that asks "write as a decimal" (answer.form decimal, or a stem "as a decimal" / "in decimal form" with
//     a decimal key) takes 70.8 and refuses the mixed number 70 8/10 as "right value, not the form" (no try used) — page = server.
//     plain_number no longer takes a mixed number either ("1 3/16"); "1,500", "1 500" and a unit after the number still pass.
//  2. teacher-only concept notes (research/258/concept_pdf_map.csv → Settings concept_pdfs): the teacher's sub-skill panel gets a
//     link to the page of the private Drive PDF; the student's "Learn on Khan" never does; a bad id is ignored.
//  3. Skills.gs / Presets.gs from maps 258 (11 new sub-skills) and presets 1.9: course paths carry the new sub-skills with a unit.
// Made-up items and ids only.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { makeGas } = require('./server');
let P = 0, F = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const SRC = path.join(__dirname, '..', 'src');
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
const st = g => g.ok ? 'right' : g.form ? 'form' + (g.fm ? ':' + g.fm : '') : 'wrong';
function t(q, ans, want) {
  const spec = srv.answerSpec_(q), a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
  check(a === want && b === want, q.qid + ' ' + JSON.stringify(ans) + ' → ' + want + (a === want && b === want ? '' : ' (server ' + a + ', page ' + b + ')'));
}
const num = (qid, key, stem, form) => ({ qid, type: 'num', key, stem_html: '<p>' + stem + '</p>', answer: Object.assign({ type: 'num', round: 'exact', unit: '' }, form ? { form } : {}) });

console.log('[1. form decimal]');
const d1 = num('FX-D1', '70.8', 'Write 7 tens and 8 tenths as a decimal number.');
check(srv.answerSpec_(d1).pf === 'decimal', 'a stem "as a decimal number" with a decimal key → form decimal');
[['70.8', 'right'], ['70.80', 'right'], ['70 8/10', 'form:decimal'], ['70⅘', 'form:decimal'], ['708/10', 'form:decimal'], ['70', 'wrong'], ['70,8', 'form:decimal_comma']].forEach(([a, w]) => t(d1, a, w));
const d2 = num('FX-D2', '12.096', 'Convert to decimal form: twelve and ninety six thousandths.');
[['12.096', 'right'], ['12 96/1000', 'form:decimal'], ['12 12/125', 'form:decimal']].forEach(([a, w]) => t(d2, a, w));
const d3 = num('FX-D3', '1.1875', 'Write \\(1\\frac{3}{16}\\) as a decimal.', 'plain_number');
[['1.1875', 'right'], ['1 3/16', 'form:decimal'], ['19/16', 'form:decimal']].forEach(([a, w]) => t(d3, a, w));
const d4 = num('FX-D4', '0.6', 'Write the fraction as a decimal.', 'decimal');
[['0.6', 'right'], ['.6', 'right'], ['3/5', 'form:decimal'], ['0.6 kg', 'form:no_unit']].forEach(([a, w]) => t(d4, a, w));
const n1 = num('FX-N1', '300', 'Write 3×10² as an ordinary number.', 'plain_number');
[['300', 'right'], ['300 cm', 'form:no_unit'], ['3×10^2', 'form:plain_number'], ['299 1/1', 'form:plain_number']].forEach(([a, w]) => t(n1, a, w));
const n2 = num('FX-N2', '1500', 'How many tickets were sold?');
check(!srv.answerSpec_(n2).pf, 'no "decimal" words in the stem → no form check');
[['1500', 'right'], ['1,500', 'right'], ['1 500', 'right']].forEach(([a, w]) => t(n2, a, w));
const n3 = num('FX-N3', '3 1/2', 'Write the answer as a mixed number.');
check(!srv.answerSpec_(n3).pf, 'a mixed-number key (not a decimal) keeps no decimal form');
t(n3, '3 1/2', 'right');
const n4 = num('FX-N4', '2.5', 'Give the length of the rod (as a decimal is fine).');
check(srv.answerSpec_(n4).pf === 'decimal', '"as a decimal" anywhere in the stem with a decimal key → decimal (the item asks for it)');

const w1 = { qid: 'FX-W1', type: 'num', key: '5 faces, 9 edges', stem_html: '<p>Give the number of faces then the number of edges, separated by commas.</p>',
  answer: { type: 'list', round: 'exact', unit: '', ordered: true, items: [{ latex: '5', value: 5 }, { latex: '9', value: 9 }] } };
[['5, 9', 'right'], ['5 faces, 9 edges', 'right'], ['5 Faces ,9 edges', 'right'], ['9, 5', 'wrong'], ['5 faces, 8 edges', 'wrong']].forEach(([a, w]) => t(w1, a, w));   // APP_PENDING #253-B: the key with words typed as shown

console.log('[2. teacher-only concept notes]');
const G = makeGas(), C = G.ctx, TEACHER = 'TEACH-FX-9', code = 'FX-T03';
const call = (fn, ...a) => { G.fresh(); C._settings = null; return G.call(fn, a); };
call('login', code, 'd', true);   // the update has run (Settings defaults)
G.fresh(); C._settings = null;
let sr = C.dataRows_('Settings').find(r => r.key === 'concept_pdfs');
check(!!sr && String(sr.value) === '', 'the update adds Settings concept_pdfs (empty)');
const ID = 'FxFakeDriveId_0123456789abcdef';
C.dataUpdate_('Settings', sr._row, { value: JSON.stringify({ 'PYTH.THM.SIDE': [[ID, 7, 'C0 Made-up notes'], [ID + 'S', 2, 'C0 student booklet']], 'PYTH.THM.CONVERSE': ['bad id!', 3, 'x'] }) }); G.fresh(); C._settings = null;
const pv = call('teacherPreview', TEACHER, 'PYTH.THM.SIDE');
const nl = (pv.khan || []).filter(l => l.kind === 'notes');
check(nl.length === 2 && /C0 student booklet · p\. 2/.test(nl[1].title) && nl[0].url === 'https://drive.google.com/file/d/' + ID + '/view#page=7' && /C0 Made-up notes · p\. 7/.test(nl[0].title), 'teacher panel: 📘 notes link to page 7 of the private PDF');
const pv2 = call('teacherPreview', TEACHER, 'PYTH.THM.CONVERSE');
check(!(pv2.khan || []).some(l => l.kind === 'notes'), 'a bad Drive id is ignored (no link)');
let sawNotes = false, nQ = 0;
for (let i = 0; i < 6; i++) {
  const q = call('nextQuestion', code, { device: 'a', sub: 'PYTH.THM.SIDE' });
  if (!q.ok) break; nQ++;
  if ((q.khan || []).some(l => l.kind === 'notes') || JSON.stringify(q).indexOf(ID) >= 0) sawNotes = true;
  call('submitTry', code, q.attempt_id, '9.99', { sec: 20, answer_sec: 20 }, false, null);
  call('submitTry', code, q.attempt_id, '9.98', { sec: 20, answer_sec: 20 }, false, null);
}
check(nQ > 0 && !sawNotes, 'the student never gets the notes link or the Drive id (' + nQ + ' questions)');
const html = fs.readFileSync(path.join(SRC, 'Client.html'), 'utf8');
check(/notes: '📘'/.test(html) && /Links \+ notes/.test(html), 'page: 📘 icon and "Links + notes" on teacher screens');

console.log('[3. maps 258 + presets 1.9]');
const ids = new Set(C.SKILLMAP_.rows.map(r => r.subskill));
const NEW = ['ALG.EXPR.HCF', 'ALG.INEQ.LP', 'FUN.PRAC.LINREL', 'GEO2.MEAS.ALGEBRA', 'GEO2.MEAS.SCALE', 'NUM.FRAC.DOPS', 'NUM.TYPE.DIR', 'NUM.TYPE.WHOLE', 'PROB.COMB.OR', 'PROB.COMB.TWOWAY', 'PROB.MIX.ALL'];
check(NEW.every(i => ids.has(i)) && ids.size === 400, 'Skills.gs: the 11 new sub-skills are in, 400 in all');
check(!ids.has('PROB.COMB.FTREE'), 'probability v2: FTREE gone');
check(C.PRESETS_.version === '1.9.1', 'Presets 1.9.1 (#299)');
const course = l => C.PRESETS_.courses.find(c => c.label === l);
const su = course('SSIS G9 GSP'), g9 = course('G9 Extended'), ap = course('AP Precalculus');
check(su && ['GEO2.SIM.TESTS', 'GEO2.SIM.VOL', 'PROB.COMB.OR', 'PROB.MIX.ALL'].every(i => su.subs.indexOf(i) >= 0 && su.units.subs[i]), 'SSIS G9 GSP: + GEO2.SIM.* and Probability v2, each with a unit');
check(g9 && ['PROB.COMB.TWOWAY', 'PROB.COMB.OR', 'PROB.MIX.ALL'].every(i => g9.subs.indexOf(i) >= 0 && g9.units.subs[i]), 'G9 Extended: + Probability v2, each with a unit');
check(ap && ap.subs.indexOf('DIFF.CALC.TANGENT') < 0 && ap.subs.indexOf('DIFF.CALC.STAT') < 0, 'AP Precalculus: − DIFF.CALC.*');
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
