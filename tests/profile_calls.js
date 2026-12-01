// #35 speed: per browser call — which tabs are read from the SHEET (slow on the live app), cache round trips, Drive reads, writes.
const { makeGas, TEACHER } = require('./server');
const g = makeGas();
const ctx = g.ctx, orig = ctx.readTableSheet_; let tabs = [];
ctx.readTableSheet_ = function (n) { tabs.push(n); return orig.apply(this, arguments); };
const origSheet = ctx.sheet_; let opens = 0;
function run(label, fn, ...a) {
  const keep = new Map(g.cache); g.fresh(); for (const [k, v] of keep) g.cache.set(k, v); tabs = []; const c0 = g.cstats.gets + g.cstats.puts, d0 = g.dstats.reads; const ev = g.record();
  const r = g.call(fn, a); g.stopRecord();
  console.log(label.padEnd(34), 'sheet reads:', String(tabs.length).padStart(2), '[' + tabs.join(',') + ']', '· cache ops', g.cstats.gets + g.cstats.puts - c0, '· drive', g.dstats.reads - d0, '· writes', ev.filter(e => e.t === 'write').length);
  return r;
}
const fast = { sec: 12, answer_sec: 8 };
run('warm', 'login', 'FX-T03', 'dev0', true);
run('login (student)', 'login', 'FX-T03', 'dev1', true);
let q = run('nextQuestion (practice)', 'nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
run('nextQuestion again (open)', 'nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
run('submitTry wrong', 'submitTry', 'FX-T03', q.attempt_id, 'A', fast, false);
run('submitTry right (finish)', 'submitTry', 'FX-T03', q.attempt_id, 'B', fast, true);
q = run('nextQuestion (Next)', 'nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL', from: q.attempt_id });
run('homeData', 'homeData', 'FX-T03');
const H = run('tsStart', 'tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '');
const sid = H.students.find(s => s.code === 'FX-T01').open.session_id;
q = run('nextQuestion (teacher)', 'nextQuestion', 'FX-T01', { teacher: sid });
run('tsLive present', 'tsLive', TEACHER, 'FX-T01', 'present');
run('tsLive control', 'tsLive', TEACHER, 'FX-T01', 'control');
run('tsHome', 'tsHome', TEACHER, true);
run('teacherHome', 'teacherHome', TEACHER, true);
