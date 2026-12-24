// #275 open APP_PENDING items (Minh approved 24/12). Made-up items only (fixture library_275 + inline specs).
//  1. (44) 0580 exact decimal keys: the key correctly rounded to the student's own precision, ≥ 3 s.f., is right (51.84 → 51.8).
//  2. (45) a long calculated key (≥ 4 decimals) with round 'exact': the stem's rounding rule if it says one, else 3 s.f. or better.
//  3. (51) round 'int' / 'Nd.p.': the right value not yet rounded is "right value — now round it" (no try used); page = server.
//  4. (71) items sharing one data table (same table text, or params.table_id) are one family: never two of them in one set.
//  5. (#253 review 9) a Drive image the page already holds is not read or sent again ({src: '', fk}); the page fills it back.
const fs = require('fs'), path = require('path'), vm = require('vm');
process.env.LIB_DIR = path.join(__dirname, 'fixtures', 'library_275');
const { makeGas, TEACHER } = require('./server');
let P = 0, F = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const SRC = path.join(__dirname, '..', 'src');
const srv = {}; vm.createContext(srv); vm.runInContext(fs.readFileSync(path.join(SRC, 'Grade.gs'), 'utf8'), srv);
const cli = {}; vm.createContext(cli); vm.runInContext(srv.gradeClientJs_(), cli);
const st = g => g.ok ? 'R' : g.form ? 'F' + (g.fm ? ':' + g.fm : '') : 'W';
function t(q, ans, want) {
  const spec = srv.answerSpec_(q), a = st(srv.msbGradeX_(spec, ans)), b = st(cli.msbGradeX_(JSON.parse(JSON.stringify(spec)), ans));
  check(a === want && b === want, q.qid + ' ' + JSON.stringify(ans) + ' → ' + want + (a === want && b === want ? '' : ' (server ' + a + ', page ' + b + ')'));
}
const num = (qid, key, stem, round, extra) => Object.assign({ qid, type: 'num', key, stem_html: '<p>' + stem + '</p>', answer: { round, unit: '' } }, extra || {});

console.log('1. 0580 exact keys (APP_PENDING 44)');
const e1 = num('X0580-FX-01', '51.84', 'Find the area of the made-up shape.', 'exact', { exam: '0580', answer: { round: 'exact', unit: 'cm²' } });
check(srv.answerSpec_(e1).c3 === 1, 'a 0580 item with an exact key of 4 s.f. → 3 s.f. also right');
[['51.84', 'R'], ['51.8', 'R'], ['51.84 cm²', 'R'], ['52', 'W'], ['51.80', 'W'], ['51.9', 'W'], ['51.7', 'W']].forEach(([a, w]) => t(e1, a, w));
const e2 = num('X0580-FX-02', '1250', 'Find the made-up total.', 'exact', { exam: '0580' });
check(!srv.answerSpec_(e2).c3, 'an integer key keeps "exact" (1250 is not rounded to 1250 → 1250 only)');
t(e2, '1250', 'R'); t(e2, '1300', 'W');
const e3 = num('FX-NOT0580', '51.84', 'Find the area.', 'exact');
check(!srv.answerSpec_(e3).c3, 'not 0580 and a short key: exact as before');
t(e3, '51.8', 'W');

console.log('2. long calculated keys (APP_PENDING 45)');
const l1 = num('FX-L1', '0.968503', 'Find the made-up probability.', 'exact');
check(srv.answerSpec_(l1).c3 === 1, 'a key with ≥ 4 decimals and no rule in the stem → 3 s.f. or better');
[['0.968503', 'R'], ['0.969', 'R'], ['0.9685', 'R'], ['0.97', 'W'], ['0.968', 'W']].forEach(([a, w]) => t(l1, a, w));
const l2 = num('FX-L2', '0.9685', 'Find P, correct to 4 decimal places.', 'exact');
check(srv.answerSpec_(l2).r === '4dp', 'the stem says "4 decimal places" → the rule 4dp');
[['0.9685', 'R'], ['0.969', 'W']].forEach(([a, w]) => t(l2, a, w));
const l3 = num('FX-L3', '12.34567', 'Give your answer to 2 s.f.', 'exact');
check(srv.answerSpec_(l3).r === '2sf', '"2 s.f." in the stem → 2sf');
t(l3, '12', 'R');
const l4 = num('FX-L4', '-2.9375', 'Work out the made-up value.', 'exact');
[['-2.9375', 'R'], ['-2.94', 'R'], ['-2.93', 'W']].forEach(([a, w]) => t(l4, a, w));

console.log('3. a rounding answer must be rounded (APP_PENDING 51)');
const r1 = num('FX-R1', '3.5', 'Give your answer to 1 d.p.', '1dp');
[['3.5', 'R'], ['3.50', 'R'], ['3.4567', 'F:round_1dp'], ['3.46', 'F:round_1dp'], ['7/2', 'R'], ['3.4', 'W'], ['3,5', 'F:decimal_comma']].forEach(([a, w]) => t(r1, a, w));
const r2 = num('FX-R2', '201', 'Round 200.5 to the nearest whole number.', 'int');
[['201', 'R'], ['201.0', 'R'], ['200.5', 'F:round_int'], ['200', 'W']].forEach(([a, w]) => t(r2, a, w));
const r3 = num('FX-R3', '12.35', 'Give your answer to 2 d.p.', '2dp', { accepted: ['12.345'] });
t(r3, '12.345', 'R');   // an accepted answer typed exactly stays right
t(r3, '12.3456', 'F:round_2dp');
const r4 = num('FX-R4', '8.00', 'Give your answer to 3 s.f.', '3sf');
t(r4, '8', 'R');        // s.f. rules unchanged (#257: right + "3 s.f. = 8.00")
t(r4, '8.0012', 'R');
check(/now round it to 1 d\.p\./.test(srv.msbFormText_('round_1dp')) && /nearest whole number/.test(srv.msbFormText_('round_int')), 'the words: "Right value — now round it to 1 d.p." / "… to the nearest whole number."');

console.log('4. one data table = one family in a set (APP_PENDING 71)');
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
call('login', 'FX-T01', 'd', true);
const fam = id => (g.table('Questions').filter(r => r.qid === id)[0] || {}).family || '';
check(fam('FX-27501') && fam('FX-27501') === fam('FX-27502') && fam('FX-27501') === fam('FX-27503'), 'three items with the same table → one family (' + fam('FX-27501') + ')');
check(fam('FX-27504') === fam('FX-27501'), 'the same table text with other tags / case → the same family');
check(fam('FX-27505') && fam('FX-27505') === fam('FX-27506') && fam('FX-27505') !== fam('FX-27501'), 'another table → another family');
check(fam('FX-27507') === 'T:TB1' && fam('FX-27508') === 'T:TB1', 'params.table_id → T:<id>');
check(!fam('FX-27509') && !fam('FX-27510'), 'no table → no family (as before)');
const fast = { total: 8, answer: 8, n: 1 };
const ps = call('psStart', 'FX-T01', ['TRIG.RT.CALC'], 5, '');
const got = []; let qq = ps.first;
for (let i = 0; i < 5 && qq && qq.ok; i++) { got.push(qq.q.qid); call('submitTry', 'FX-T01', qq.attempt_id, key(qq.q.qid), fast, true); qq = call('nextQuestion', 'FX-T01', { pset: ps.pset_id }); }
const fs2 = got.map(fam).filter(String);
check(got.length === 5 && new Set(fs2).size === fs2.length, 'a practice set of 5: never two items of one table (' + got.join(' ') + ')');
const pk = call('hwPick', TEACHER, { target: 'st:FX-T03', topics: [{ code: 'TRIG.RT.CALC', n: 6, diffs: 'E' }] });
const fs3 = pk.topics[0].picked.map(x => fam(x.qid)).filter(String);
check(pk.topics[0].picked.length === 6 && new Set(fs3).size === fs3.length, 'a fixed homework of 6: never two items of one table (' + pk.topics[0].picked.map(x => x.qid).join(' ') + ')');

console.log('5. an image the page holds is not sent again (#253 review 9)');
g.fresh();
X.figHave_({}); const q0 = X.clientQuestion_(X.libQuestion_('FX-27512'));
const f0 = q0.figures[0] || {};
check(/^data:image\/png;base64,/.test(f0.src || '') && /^f[0-9a-z]+$/.test(f0.fk || ''), 'first time: the image + its short name (' + f0.fk + ')');
X.figHave_({ fh: [f0.fk, 'f bad', '<x>'] }); const q1 = X.clientQuestion_(X.libQuestion_('FX-27512'));
check(q1.figures.length === 1 && q1.figures[0].src === '' && q1.figures[0].fk === f0.fk, 'the page said it holds it: {src: "", fk} (not read, not sent)');
X.requireTeacher_(TEACHER); const q2 = X.clientQuestion_(X.libQuestion_('FX-27512'));
check(q2.figures[0].src === f0.src, 'a teacher call always gets the image');
X.figHave_({});
const r = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL', device: 'fx', fh: [f0.fk] });
check(r && r.ok && JSON.stringify(r).indexOf('base64') < 0 || (r && r.q && r.q.qid !== 'FX-27512'), 'nextQuestion with fh: no image bytes in the reply');
// the page side (Api.html): the store fills an image back and sends the names it holds
const api = fs.readFileSync(path.join(SRC, 'Api.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const sent = []; const pg = { window: {}, setTimeout, Promise };
pg.google = { script: { run: (function mk() { let ok = null; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler() { return o; } };
  ['nextQuestion', 'peekNext', 'nextBranches', 'homeData'].forEach(fn => { o[fn] = function () { sent.push([fn, [...arguments]]); const res = fn === 'homeData' ? { ok: true } : { ok: true, q: { figures: [{ src: sent.length === 1 ? 'data:image/png;base64,AAA' : '', fk: 'fabc', width: '300px' }] } }; setTimeout(() => ok(res), 0); }; });
  return o; })() } };
vm.createContext(pg); vm.runInContext(api + ';this.API = API;', pg);
(async () => {
  const a1 = await pg.API.nextQuestion('C', { device: 'x' });
  const a2 = await pg.API.peekNext('C', { device: 'x' });
  check(a1.q.figures[0].src === 'data:image/png;base64,AAA', 'page: the first reply keeps its image');
  check(!(sent[0][1][1].fh) && JSON.stringify(sent[1][1][1].fh) === '["fabc"]', 'page: the next call says which images it holds (fh)');
  check(a2.q.figures[0].src === 'data:image/png;base64,AAA' && a2.q.figures[0].width === '300px', 'page: {src: "", fk} is filled back from the store');
  console.log(`\n${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})();
