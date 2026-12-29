// #296 the Sheet update in parts: only new / changed library files are read; a call that runs out of time answers "part …" and the
// next one goes on from there; the end result is the same as one long update; a retired item (status excluded in its file) is not
// served, says why, keeps its old answers, and comes back when its file brings it back; an item that moves to another file stays live.
const fs = require('fs'), os = require('os'), path = require('path');
const { makeGas } = require('./server');
let F = 0, P = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'lib296-')), Q = path.join(lib, 'questions');
fs.cpSync(path.join(__dirname, 'fixtures', 'library'), lib, { recursive: true });
const base = JSON.parse(fs.readFileSync(path.join(Q, fs.readdirSync(Q).filter(f => /\.json$/.test(f))[0]), 'utf8')), tpl = base.questions[0];
let clock = Date.now() / 1000 - 5000;
const put = (name, qs) => { const f = path.join(Q, name + '.json'); fs.writeFileSync(f, JSON.stringify({ batch: name, title: name, live_default: 'Yes', questions: qs })); clock += 10; fs.utimesSync(f, clock, clock); };
const item = (id, x) => Object.assign(JSON.parse(JSON.stringify(tpl)), { qid: id, code: id, status: 'keep', hint_status: 'reviewed' }, x || {});
for (let i = 1; i <= 6; i++) put('Z296_' + i, [item('Z' + i + 'a'), item('Z' + i + 'b')]);
const g = makeGas({ libDir: lib }), C = g.ctx;
const upd = (part, min) => { g.fresh(); C.UPDATE_PART_MS_ = part; C.UPDATE_STEP_MIN_MS_ = min; const r = C.runUpdateIfNeeded_(); return r; };
const rows = () => { g.fresh(); const o = {}; C.dataRows_(C.TAB.QUESTIONS).forEach(r => { o[C.clean_(r.qid)] = r; }); return o; };
const batches = () => { g.fresh(); const o = {}; C.dataRows_(C.TAB.BATCHES).forEach(r => { o[C.clean_(r.batch)] = r; }); return o; };
const st = (R, q) => R[q] ? C.clean_(R[q].status) : '(none)';
const line = () => { g.fresh(); return String(C.currentStamp_().meaning || ''); };

console.log('1. a second version reads only what changed');
check(Object.values(batches()).every(b => /\|\d+\|/.test(C.clean_(b.synced))), 'every batch row has its stamp (Batches.synced)');
C.APP_BUILD = 'aaaaaa1'; let r = upd(150000, 20000);
check(/^MSB update: done · build aaaaaa1/.test(r) && /batch file\(s\), 0 read, questions added: 0, rows refreshed: 0/.test(line()), 'nothing changed → 0 files read: ' + (/library: [^·]*/.exec(line()) || [''])[0]);
put('Z296_2', [item('Z2a'), item('Z2b', { unit: 'x' }), item('Z2c')]); C.APP_BUILD = 'aaaaaa2'; r = upd(150000, 20000);
check(/, 1 read, questions added: 1,/.test(line()) && st(rows(), 'Z2c') === 'live', 'one file changed → 1 read, its new question live');

console.log('2. out of time → parts, same end');
for (let i = 7; i <= 12; i++) put('Z296_' + i, [item('Z' + i + 'a')]);
C.APP_BUILD = 'aaaaaa3'; const seen = []; let n = 0;
do { r = upd(-1, -1); seen.push(r); n++; } while (/^MSB update: part /.test(r) && n < 60);
check(/^MSB update: part \d+ \(\w+.*\) · build aaaaaa3 · v/.test(seen[0]) && seen[0].slice(0, 400).includes('build aaaaaa3'), 'a part says so: "' + seen[0] + '"');
check(seen.some(x => /library: 5 left/.test(x)) && seen.some(x => /library: 1 left/.test(x)), 'library one file at a time: 5 left … 1 left');
check(/^MSB update: done · build aaaaaa3/.test(r) && /in \d+ parts/.test(line()), n + ' calls → "' + r + '", and the settings row says in how many parts');
let R = rows(); check([7, 8, 9, 10, 11, 12].every(i => st(R, 'Z' + i + 'a') === 'live'), 'all 6 new files are live'); 
check(Object.keys(R).length === C.dataRows_(C.TAB.QUESTIONS).length, 'no question twice');
const g2 = makeGas({ libDir: lib }), one = {}; g2.ctx.dataRows_(g2.ctx.TAB.QUESTIONS).forEach(x => { one[C.clean_(x.qid)] = [x.batch, x.status, x.key, x.family].map(C.clean_).join('|'); });
check(Object.keys(one).length === Object.keys(R).length && Object.keys(one).every(q => [R[q].batch, R[q].status, R[q].key, R[q].family].map(C.clean_).join('|') === one[q]), 'same rows as one long update on an empty Sheet');
check(/already up to date/.test(upd(150000, 20000)), 'then "already up to date"');

console.log('3. a retired question');
const a1 = Object.keys(R).length;
put('Z296_1', [item('Z1a'), item('Z1b', { status: 'excluded', status_note: 'retired #296: same as Z1a' })]); C.APP_BUILD = 'aaaaaa4'; upd(150000, 20000); R = rows();
check(st(R, 'Z1b') === 'excluded' && C.clean_(R.Z1b.note) === 'retired #296: same as Z1a' && Object.keys(R).length === a1, 'its row stays, status excluded, the note says why');
g.fresh(); check(!C.livePool_().some(x => C.clean_(x.qid) === 'Z1b') && C.livePool_().some(x => C.clean_(x.qid) === 'Z1a'), 'not served; the kept one is');
put('Z296_1', [item('Z1a'), item('Z1b')]); C.APP_BUILD = 'aaaaaa5'; upd(150000, 20000);
check(st(rows(), 'Z1b') === 'live', 'the file takes it back → live again');

console.log('4. a question moves to another file, the two files read in different parts');
put('Z296_3', [item('Z3a')]); put('Z296_9', [item('Z9a'), item('Z3b')]); C.APP_BUILD = 'aaaaaa6'; n = 0; const mid = [];
do { r = upd(-1, -1); mid.push(st(rows(), 'Z3b')); n++; } while (/part /.test(r) && n < 60);
R = rows(); check(mid.includes('excluded') && st(R, 'Z3b') === 'live' && C.clean_(R.Z3b.batch) === 'Z296_9', 'left out after the first part, live again in its new file at the end');

console.log('5. what Minh switched off stays off');
g.fresh(); C.dataUpdate_(C.TAB.QUESTIONS, rows().Z4a._row, { status: 'excluded', note: 'Minh: too long' }); put('Z296_4', [item('Z4a', { unit: 'cm' }), item('Z4b')]); C.APP_BUILD = 'aaaaaa7'; upd(150000, 20000);
check(st(rows(), 'Z4a') === 'excluded', 'an item excluded by hand is not brought back by its file');
g.fresh(); const bl = batches().Z296_5; C.dataUpdate_(C.TAB.BATCHES, bl._row, { live: 'No' }); put('Z296_5', [item('Z5a')]); C.APP_BUILD = 'aaaaaa8'; upd(150000, 20000);
check(C.clean_(batches().Z296_5.live) === 'No' && Number(batches().Z296_5.n_items) === 1, 'Batches.live typed by hand stays; the counts follow the file');
fs.rmSync(lib, { recursive: true, force: true });
console.log('\nt296 server: ' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
