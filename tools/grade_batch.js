// Grade every item of a PRIVATE batch file with the app's own Grade.gs (no question data in the repo; prints counts only).
//   node tools/grade_batch.js /path/to/TRIG3.json
// Per item: the key is right; key + its unit ("65 miles", "65miles", "65 MILES") is right; a fraction key is right as its
// decimal when that decimal ends (3/4 = 0.75) and wrong as a rounded decimal when it does not (2/3 ≠ 0.667); every listed
// wrong answer is wrong; MCQ: the key letter right, every other letter wrong. Also the Corbett PS-H03 checks of #28.
const fs = require('fs');
const { makeGas } = require('../tests/server');
const G = makeGas().ctx, file = process.argv[2];
const d = JSON.parse(fs.readFileSync(file, 'utf8')), qs = d.questions || d;
let n = 0, bad = 0; const cnt = {}, fails = [];
const ok = (cond, what, q) => { n++; cnt[what] = (cnt[what] || 0) + 1; if (!cond) { bad++; fails.push(q.qid + ' · ' + what); } };
qs.forEach(q => {
  const spec = G.answerSpec_(q);
  if (q.type === 'mcq') {
    ok(G.msbGrade_(spec, q.key), 'mcq key right', q);
    (q.choices || []).map(c => c.label).filter(l => l !== q.key).forEach(l => ok(!G.msbGrade_(spec, l), 'mcq other letter wrong', q));
    return;
  }
  ok(G.msbGrade_(spec, q.key), 'num key right', q);
  const u = (q.answer && q.answer.unit) || '';
  if (u) { [' ' + u, u, ' ' + u.toUpperCase()].forEach(x => ok(G.msbGrade_(spec, q.key + x), 'key + unit right', q)); }
  const f = /^(-?\d+)\/(\d+)$/.exec(q.key);
  if (f) {
    const v = Number(f[1]) / Number(f[2]), s = String(v);
    if (s.length <= 12) ok(G.msbGrade_(spec, s), 'fraction as its decimal right', q);
    else { ok(!G.msbGrade_(spec, v.toFixed(3)), 'fraction rounded (3 dp) wrong', q); ok(!G.msbGrade_(spec, v.toPrecision(3)), 'fraction rounded (3 sf) wrong', q); }
    ok(G.msbGrade_(spec, (Number(f[1]) * 2) + '/' + (Number(f[2]) * 2)), 'equal fraction right', q);
  }
  (q.wrong_answers || []).forEach(w => { if (!G.msbGrade_(spec, q.key) || String(w.value) === String(q.key)) return; ok(!G.msbGrade_(spec, w.value), 'listed wrong answer wrong', q); });
});
const ps = qs.find(q => /PS-H03$/.test(q.qid));
if (ps) { const sp = G.answerSpec_(ps); [['65 miles', true], ['65', true], ['65.0 miles', true], ['65miles', true], ['65 Miles', true], ['65 mi', true], ['85 miles', false], ['65 apples', false]].forEach(([a, w]) => ok(G.msbGrade_(sp, a) === w, 'PS-H03 "' + a + '" ' + (w ? 'right' : 'wrong'), ps)); }
Object.keys(cnt).forEach(k => console.log('  ' + k + ': ' + cnt[k]));
console.log(`grade_batch ${d.batch || ''}: ${n - bad}/${n} passed` + (fails.length ? '\n  FAIL ' + fails.slice(0, 20).join('\n  FAIL ') : ''));
process.exit(bad ? 1 : 0);
