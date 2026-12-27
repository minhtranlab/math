// #277 (#273 note) an accepted alternative typed as listed is right even when the item asks for a form the alternative is not
// in (3/2 accepted for the key 1.5 of "Give your answer as a decimal."); other fractions of the same value still get the form
// retry; page = server. Made-up items only.
const fs = require('fs'), path = require('path'), vm = require('vm');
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
const q1 = { qid: 'FX-A1', type: 'num', key: '1.5', accepted: ['3/2'], stem_html: '<p>Find the made-up scale factor. Give your answer as a decimal.</p>', answer: { type: 'num', round: 'exact', unit: '' } };
[['1.5', 'R'], ['3/2', 'R'], [' 3 / 2 ', 'R'], ['6/4', 'F:decimal'], ['1 1/2', 'F:decimal'], ['1.6', 'W']].forEach(([a, w]) => t(q1, a, w));
const q2 = { qid: 'FX-A2', type: 'num', key: '3.375', accepted: ['27/8'], stem_html: '<p>Find n as a decimal.</p>', answer: { type: 'num', round: 'exact', unit: '' } };
[['3.375', 'R'], ['27/8', 'R'], ['54/16', 'F:decimal'], ['3 3/8', 'F:decimal']].forEach(([a, w]) => t(q2, a, w));
const q3 = { qid: 'FX-A3', type: 'num', key: '3.5', accepted: ['3.46'], stem_html: '<p>Give your answer to 1 d.p.</p>', answer: { type: 'num', round: '1dp', unit: '' } };
[['3.46', 'R'], ['3.4567', 'F:round_1dp']].forEach(([a, w]) => t(q3, a, w));
check(/PROB v1\.3\.[12]/.test(fs.readFileSync(path.join(SRC, 'Skills.gs'), 'utf8')), 'Skills.gs: probability 1.3.1 (#276 E lines)');
console.log(`\n${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
