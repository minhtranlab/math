// #220 "next question fast": the compact question index (cache chunks + Drive copy, never stale after a Questions write),
// the next question / an answer without reading the whole Questions tab, the library no longer warmed whole into the cache
// (only the served sub-skill), the whole-answer cache size cap, and the homework "To" list with hidden (test) students
// behind "Show test students". Made-up FX1 + FX215 only.
process.env.LIB_DIR = require('path').join(__dirname, 'fixtures', 'library_215');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
// a new Apps Script execution that keeps CacheService and the version tokens (no flush): only the per-execution memos go
const newExec = () => { ['_settings', '_qrows', '_batchLive', '_skillIdx', '_libIdx', '_progEv'].forEach(k => { if (k in X) X[k] = null; }); X._batch = {}; X._lqMemo = {}; X._qrowIdxOf = null; X._qrowIdx = null; X._heads = {}; X._grid = {}; X._dirtyTabs = {}; X._inLock = false; X._tables = {}; X._epoch = null; };
const exec = (fn, ...a) => { newExec(); return g.call(fn, a); };
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const sheetOf = n => g.sheets[Object.keys(g.sheets).find(k => g.sheets[k].name === n)];
const qKeys = () => [...g.cache.keys()].filter(k => /^msb_q_/.test(k));
const fast = { total: 8, answer: 8, n: 1 };

console.log('1. the compact index: built once, then from the cache');
call('homeData', 'FX-T03');
newExec(); X.questionRows_();
check(X._qidxSrc === 'sheet' || X._qidxSrc === 'cache', 'first read: ' + X._qidxSrc);
newExec(); g.call('homeData', ['FX-T03']); newExec(); const rows = X.questionRows_();
check(X._qidxSrc === 'cache', 'next execution: the question rows come from the index in the cache (' + X._qidxSrc + ')');
const sheetRows = X.readTableSheet_('Questions').rows;
const same = sheetRows.length === rows.length && sheetRows.every((r, i) => X.QIDX_COLS_.every(c => String(r[c] === undefined ? '' : r[c]) === String(rows[i][c] === undefined ? '' : rows[i][c])) && r._row === rows[i]._row);
check(same, 'the index = the Questions tab on every engine column (' + rows.length + ' rows, ' + X.QIDX_COLS_.length + ' columns)');
const packed = [...g.cache.keys()].filter(k => /^msbqx_/.test(k));
check(packed.length >= 1 && packed.every(k => g.cache.get(k).length <= 100000), 'kept in ' + packed.length + ' cache key(s), each under the 100 KB limit');
const full = JSON.stringify(sheetRows).length, small = X.qIndexPack_(X.qIndexBuild_(sheetRows)).length;
check(small < full / 3, 'packed index ' + small + ' chars vs ' + full + ' for the whole rows as JSON');

console.log('2. never older than the tab');
const qs = sheetOf('Questions'), h = qs.rows[0], iq = h.indexOf('qid'), idf = h.indexOf('difficulty');
const ri = qs.rows.findIndex((r, i) => i > 0 && r[iq] === rows[0].qid), oldD = qs.rows[ri][idf];
qs.rows[ri][idf] = oldD === 'H' ? 'M' : 'H'; X.tabChanged_('Questions');   // a hand edit in the Sheet (onEdit)
newExec(); const r2 = X.questionRows_().find(r => r.qid === rows[0].qid);
check(r2.difficulty === qs.rows[ri][idf] && X._qidxSrc === 'sheet', 'after a hand edit the next call reads the Sheet (' + X._qidxSrc + ') and sees the new difficulty ' + r2.difficulty);
newExec(); X.questionRows_();
check(X._qidxSrc === 'cache', '… and the call after it has the new index in the cache again');
qs.rows[ri][idf] = oldD; X.tabChanged_('Questions');

console.log('3. the cache dropped it → the Drive copy (not the Sheet)');
newExec(); X.questionRows_();   // index for the current token (cache + Drive)
[...g.cache.keys()].filter(k => /^msbqx_/.test(k)).forEach(k => g.cache.delete(k));
newExec(); const rd = X.questionRows_();
check(X._qidxSrc === 'drive' && rd.length === sheetRows.length, 'from the Drive copy (' + X._qidxSrc + ', ' + rd.length + ' rows)');
newExec(); X.questionRows_();
check(X._qidxSrc === 'cache', '… and put back in the cache');

console.log('4. next question + answer: the whole Questions tab is not read');
newExec(); call('homeData', 'FX-T03');
exec('homeData', 'FX-T03');
X.profStart_(); newExec(); g.call('nextQuestion', ['FX-T03', { subskill: 'TRIG.RT.LABEL' }]);
let sub = (X.profOut_() || {}).sub || {};
check(!sub['rd_sheet Questions'], 'nextQuestion: no "rd_sheet Questions" (' + Object.keys(sub).filter(k => /Questions/.test(k)).join(', ') + ')');
const q1 = exec('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
const k1 = key(q1.q.qid); newExec(); g.call('homeData', ['FX-T03']);
X.profStart_(); newExec(); const s1 = g.call('submitTry', ['FX-T03', q1.attempt_id, k1, fast, true]);
sub = (X.profOut_() || {}).sub || {};
check(s1.result === 'right_1' && !sub['rd_sheet Questions'], 'submitTry: right, no "rd_sheet Questions"');

console.log('5. the library in the cache: only the served sub-skill');
[...g.cache.keys()].filter(k => /^msb_q_|^msb_b_|^msb_warmb_/.test(k)).forEach(k => g.cache.delete(k));
const w = exec('warmUp');
check(qKeys().length === 0 && /question index/.test(w.msg), 'warmUp puts no question in the cache, only the index (' + w.msg + ')');
check(![...g.cache.keys()].some(k => /^msb_b_/.test(k)), 'no whole batch text in the cache');
const q2 = exec('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
newExec(); const subOf = q => (X.questionRow_(q) || {}).subskill;
const cachedQ = qKeys().map(k => k.replace(/^.*_(FX[-_A-Za-z0-9]+)$/, '$1').replace(/_/g, '-'));
const nLabel = X.questionRows_().filter(r => r.subskill === 'TRIG.RT.LABEL').length;
check(qKeys().length > 0 && qKeys().length <= nLabel, 'after one TRIG.RT.LABEL question: ' + qKeys().length + ' questions cached (TRIG.RT.LABEL has ' + nLabel + ' in the library, ' + X.questionRows_().length + ' in all)');
const q3 = exec('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
check(!!q3.q && subOf(q3.q.qid) === 'TRIG.RT.LABEL', 'the next one of the same sub-skill is served (' + q3.q.qid + ')');
void q2; void cachedQ;

console.log('6. the whole-answer cache keeps no big answers');
newExec(); X.cachedReads_();
const big = X.resultCached_('bigTest', [1], () => ({ ok: true, s: 'x'.repeat(500000) }));
check(big.s.length === 500000 && ![...g.cache.keys()].some(k => /^msbr_/.test(k) && g.cache.get(k).length > 40000 && g.cache.get(k).indexOf('xxxx') >= 0), 'a 500 000-char answer is returned but not cached');
const sm = X.resultCached_('smallTest', [1], () => ({ ok: true, s: 'y'.repeat(1000) }));
check(sm.s.length === 1000 && [...g.cache.keys()].some(k => /^msbr_/.test(k) && g.cache.get(k).indexOf('yyyy') >= 0), 'a small answer is cached as before');

console.log('7. the library sync builds the index');
newExec(); const msg = X.qIndexWarm_();
check(/question index: \d+ rows/.test(msg), msg);
newExec(); X.questionRows_();
check(X._qidxSrc === 'cache', 'the first call after the sync: from the cache');

console.log('8. the homework "To" list: test students behind "Show test students"');
const st = sheetOf('Students'), sh = st.rows[0], ih = sh.indexOf('hidden'), ic = sh.indexOf('student_code');
st.rows.forEach((r, i) => { if (i && r[ic] === 'FX-T01') r[ih] = 'Yes'; });
const hb = call('hwBuilder', TEACHER, '', false, '', '', false);
const t1 = hb.targets.students.find(s => s.id === 'st:FX-T01'), t3 = hb.targets.students.find(s => s.id === 'st:FX-T03');
check(t1 && t1.test === 1 && t3 && !t3.test, 'the hidden student comes marked test, a real one not');
const go = call('goOver', TEACHER, 'all', 'd30');
check(!go.targets.students.some(s => s.id === 'st:FX-T01'), 'Go over: the hidden student is not in its list (as before)');
st.rows.forEach((r, i) => { if (i && r[ic] === 'FX-T01') r[ih] = ''; });

console.log('9. tab snapshots: rows as arrays, gzip when big (round trip)');
newExec();
const hs = ['attempt_id', 'student_code', 'qid', 'at', 'n_tries', 'note', '', 'note'];
const bigRows = []; for (let i = 0; i < 3000; i++) bigRows.push({ _row: i + 2, attempt_id: 'A' + i, student_code: 'FX-T0' + (i % 3), qid: 'FX-' + (i % 50), at: new Date(Date.UTC(2026, 11, 1, 0, i)), n_tries: i % 3, note: i % 7 ? '' : 'tổng √2 “x”' });
const put = {}; const okPut = X.tabSnapPut_('Attempts', X.tableObj_('Attempts', hs, bigRows), 'V1@E1', put);
check(okPut && /"z":1/.test(put['msbh_Attempts']), 'a 3000-row tab: packed (gzip) — ' + Object.keys(put).length + ' cache key(s), ' + X._snapBytes.Attempts + ' chars');
put.msbv_Attempts = 'V1'; put.msbv__epoch = 'E1'; for (const k of Object.keys(put)) g.cache.set(k, put[k]);
X._pre = null; X._preRef = null;
const back = X.tabFromCache_('Attempts');
const eq = back && back.rows.length === 3000 && back.rows.every((r, i) => r._row === bigRows[i]._row && r.attempt_id === bigRows[i].attempt_id && r.note === bigRows[i].note && r.n_tries === bigRows[i].n_tries && Object.prototype.toString.call(r.at) === '[object Date]' && r.at.getTime() === bigRows[i].at.getTime());
check(eq, 'read back: every row, number, text (Vietnamese, √) and date the same');
check(back && JSON.stringify(back.headers) === JSON.stringify(hs) && back.idx.note === 5, 'headers kept (an empty and a repeated header too)');

console.log(`\nt220_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
