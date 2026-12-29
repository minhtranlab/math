// #116 tools/after_deploy.sh against a stub web app: ?update=1 answering from an OLD build (even "FAILED") → wait and call
// again (max 5 retries), done once the new build answers; 6 old answers → fail loudly; FAILED from the new build → fail.
const http = require('http'), { execFile } = require('child_process'), path = require('path');
let P = 0, F = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
function run(updates, cb) {
  let n = 0; const srv = http.createServer((q, r) => {
    const u = q.url; r.end(/build=1/.test(u) ? 'MSB build: abc1234' : /update=1/.test(u) ? (updates[Math.min(n++, updates.length - 1)]) : /flush=1/.test(u) ? 'Math Gym cache: flushed · build abc1234' : '?');
  }).listen(0, () => {
    execFile('bash', [path.join(__dirname, '..', 'tools', 'after_deploy.sh')], { env: Object.assign({}, process.env, { BASE_URL: 'http://127.0.0.1:' + srv.address().port + '/exec', WANT: 'abc1234', RETRY_SLEEP: '0' }), encoding: 'utf8', timeout: 60000 },
      (e, so, se) => { srv.close(); cb((so || '') + (se || ''), e ? e.code : 0, n); });
  });
}
const OLD = 'MSB update: FAILED (1 step(s), see Apps Script Executions log) · build 27550f0 · v0.25.0', NEW = 'MSB update: done · build abc1234 · v0.26.0';
run([OLD, OLD, NEW], (o1, c1, n1) => {
  check(c1 === 0 && n1 === 3 && /old build 27550f0 — again in 0 s, retry 1 of 5/.test(o1) && /flushed · build abc1234/.test(o1), 'old build twice (even FAILED) → called again → done on the new build, then flushed');
  run([OLD], (o2, c2, n2) => {
    check(c2 === 1 && n2 === 6 && /kept answering from the old build 27550f0/.test(o2), 'old build every time → 5 retries, then a loud error (exit 1)');
    run(['MSB update: FAILED (1 step(s), see Apps Script Executions log) · build abc1234 · v0.26.0'], (o3, c3) => {
      check(c3 === 1 && /Sheet update failed on build abc1234/.test(o3), 'FAILED from the new build → error at once');
      const part = i => 'MSB update: part ' + i + ' (library: ' + (200 - i) + ' left) · build abc1234 · v0.26.0';   // #296
      run([...Array(12)].map((_, i) => part(i + 1)).concat([NEW]), (o4, c4, n4) => {
      check(c4 === 0 && n4 === 13 && /part 12 \(library/.test(o4) && /flushed/.test(o4), '#296 12 parts → called again until done (more than the 8 tries), then flushed');
      console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
      });
    });
  });
});
