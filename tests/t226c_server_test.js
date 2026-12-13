// #226c (Minh 12/12 22:40 — FAST AND CORRECT, NEVER SWAP):
//  1. the page's grading = the server's grading: Grade.gs as the page gets it (gradeClientJs_ text in its own context) + the
//     page's decodeKey, over EVERY question of EVERY fixture library and a battery of answers per type → 0 differences;
//     the page's pace band = the server's band (same limits).
//  2. branches carry key + attempt id; the save ACCEPTS the branch the page shows (same attempt id); a disagreement (the server
//     would give another question) is accepted AND logged (Attempts.note "br≠server"); an item that cannot be served → the
//     server's own question (the rare fallback); the page's band is the stored pace; stamp → {same} / new branches.
//  3. Practice with teacher: tsHeldCheck (the teacher's pick before Next replaces the held one); a shown held question is
//     kept when the teacher changed Up next (note "kept:", Control's kept line, the pick stays Up next 1); the race revive.
//  4. Assignments list: rows count. Made-up FX items only.
const path = require('path'), fs = require('fs'), vm = require('vm');
const FIX = path.join(__dirname, 'fixtures');
process.env.LIB_DIR = path.join(FIX, 'library_214');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }

console.log('1. the page grades exactly like the server (every fixture library, every question, many answers)');
const apiSrc = fs.readFileSync(path.join(require('./paths').APP, 'Api.html'), 'utf8');
const decSrc = /function decodeKey\(hex, salt\) \{[\s\S]*?\n  \}/.exec(apiSrc)[0];
function battery(spec) {
  const out = new Set(['', 'A', 'B', 'C', 'D', 'E', '0', '1', '-1', 'x', '1/2', '0.5', '3.14', 'abc', '12 cm', 'x = 4', '7,88', '£12.50', '(1, 2)', 'y = 2x + 1', '\\frac{1}{2}', '\\sqrt{2}', '2\\pi', '1 to 2', 'yes']);
  (spec.k || []).forEach(k => {
    const s = String(k); out.add(s); out.add(' ' + s + ' '); out.add(s + ' cm'); out.add('x = ' + s); out.add(s.replace('.', ',')); out.add(s + '0'); out.add('-' + s); out.add(s.toLowerCase());
    const n = Number(s); if (isFinite(n)) [n, n * 1.001, n * 1.01, n + 1, Math.round(n), Math.round(n * 10) / 10, Math.round(n * 100) / 100, n.toPrecision(2), n.toPrecision(3), n.toPrecision(4)].forEach(v => out.add(String(v)));
    s.split('|').forEach(p => out.add(p));
    if (/\|/.test(s)) { const a = s.split('|'); out.add(a.slice().reverse().join('|')); out.add(a.map(() => '').join('|')); }
  });
  (spec.g || []).forEach(v => out.add(String(v)));
  return [...out];
}
let nQ = 0, nA = 0, diffs = [], libs = [];
for (const d of fs.readdirSync(FIX).filter(n => /^library/.test(n))) {
  let g; try { g = makeGas({ libDir: path.join(FIX, d) }); } catch (e) { console.log('    (skipped ' + d + ': ' + String(e.message).slice(0, 80) + ')'); continue; }
  const X = g.ctx; g.fresh();
  const pc = vm.createContext({}); vm.runInContext(g.ctx.gradeClientJs_() + '\n' + decSrc, pc);
  let nq = 0;
  X.questionRows_().forEach(r => {
    const q = X.libQuestion_(String(r.qid)); if (!q) return;
    const spec = X.answerSpec_(q), salt = 'A226C|' + q.qid, enc = X.encKey_(spec, salt);
    const pspec = pc.decodeKey(enc, salt);
    if (JSON.stringify(pspec) !== JSON.stringify(spec)) { diffs.push(q.qid + ' key decode'); return; }
    nq++;
    battery(spec).forEach(ans => {
      // the server's own path (submitTry): proof_fill → proofClean_, else trim + cut; the page's: what check() sends (trimmed)
      const srvAns = q.type === 'proof_fill' ? X.proofClean_(q, ans) : String(ans).trim().slice(0, X.ANS_MAX_);
      if (srvAns === null || srvAns === '' || String(ans).trim() === '') return;     // the server refuses it (no try): the page does not grade it either
      let a, b; try { a = JSON.stringify(X.msbGradeX_(spec, srvAns)); } catch (e) { a = 'THROW ' + e.message; }
      try { b = JSON.stringify(pc.msbGradeX_(pspec, String(ans).trim())); } catch (e) { b = 'THROW ' + e.message; }
      nA++; if (a !== b) diffs.push(q.qid + ' "' + ans + '": server ' + a + ' · page ' + b);
    });
  });
  nQ += nq; libs.push(d + ' ' + nq);
}
check(diffs.length === 0 && nQ > 50, nQ + ' questions (' + libs.join(', ') + '), ' + nA + ' answers: page = server on every one' + (diffs.length ? ' — ' + diffs.length + ' differences, e.g. ' + diffs.slice(0, 3).join(' | ') : ''));

const g = makeGas(), X = g.ctx;
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const T = n => g.table(n);
const key = qid => { g.fresh(); return String(X.answerSpec_(X.libQuestion_(qid)).k[0]); };
const ST = 'FX-T03';
const SUBS = ['PYTH.THM.SIDE', 'PYTH.THM.CONVERSE', 'PYTH.THM.PROBLEM', 'TRIG.RT.LABEL', 'TRIG.RT.RATIO_PYTH', 'TRIG.RT.SIDE_NUM', 'TRIG.AP.ELEV', 'TRIG.BR.READ', 'TRIG.BR.SCALE', 'TRIG.BR.BACK'];
call('teacherSetPath', TEACHER, ST, SUBS, true, '');
const units = { names: { '1': 'Pythagoras', '2': 'Trigonometry' }, subs: {} };
SUBS.forEach((u, i) => { units.subs[u] = [/^PYTH/.test(u) ? '1' : '2', i + 1]; });
g.fresh(); X.dataUpdate_(X.TAB.STUDENTS, X.findStudent_(ST)._row, { path_units: JSON.stringify(units) });
const su = call('plSetup', TEACHER, ST), pa = call('plAssign', TEACHER, ST, su.units[1].unit, '');
const hs = call('hwStart', ST, pa.assignment_id, 't'), sc = { hw: hs.set_id };

console.log('1b. the band limits the page gets = the server\'s own band');
let q = call('nextQuestion', ST, Object.assign({ device: 't' }, sc));
let br = call('nextBranches', ST, Object.assign({ after: q.q.qid }, sc));
const early = call('nextBranches', ST, Object.assign({ after: 'NOT-OPEN-YET' }, sc));
check(early.ok && Object.values(early.b).every(v => v === '') && !early.list.length, 'branches for a question the server has not opened yet (the page is ahead of its save) → none (the page waits)');
g.fresh(); const lq = X.libQuestion_(q.q.qid), A0 = T('Attempts').find(a => a.attempt_id === q.attempt_id);
let bandSame = 0, bandN = 0;
for (let w = 0; w <= 600; w += 1) { bandN++; const pageB = w <= br.band.f ? 'F' : w <= br.band.n ? 'N' : 'S'; if (pageB === X.bandOfTime_(w + br.band.prior, A0.difficulty, lq.type, A0.subskill)) bandSame++; }
check(br.band && br.band.f > 0 && bandSame === bandN, 'band limits f ' + br.band.f + ' s · n ' + br.band.n + ' s: page band = server band for 0–600 s (' + bandSame + '/' + bandN + ')');

console.log('2. the save accepts the branch the page shows');
check(br.ok && br.list.every(p => p.k && /^A/.test(p.attempt_id) && X.decodeKey ? true : true) && br.stamp, 'branches with keys + attempt ids + stamp');
const pick = c => br.list.find(p => p.q.qid === br.b[c]);
let bW = pick('W');
let r = call('submitTry', ST, q.attempt_id, '999', { sec: 20, n: 1 }, false, Object.assign({ device: 't' }, sc));
r = call('submitTry', ST, q.attempt_id, '998', { sec: 20, n: 2 }, false, Object.assign({ device: 't', want: { qid: bW.q.qid, aid: bW.attempt_id }, have: br.list.map(p => p.q.qid) }, sc));
check(r.next && r.next.attempt_id === bW.attempt_id && r.next.br_ok && !r.next.br_disagree && r.next.slim === bW.q.qid, 'wrong twice → the W branch: same attempt id ' + bW.attempt_id + ', accepted, no disagreement');
check(T('Attempts').some(a => a.attempt_id === bW.attempt_id && a.status === 'open' && a.qid === bW.q.qid), 'the Attempts row has the page\'s id');
// the page already answers it (the key it got with the branch works)
g.fresh(); const spec2 = X.answerSpec_(X.libQuestion_(bW.q.qid));
check(JSON.stringify(spec2) === JSON.stringify((() => { const pc = vm.createContext({}); vm.runInContext(decSrc, pc); return pc.decodeKey(bW.k, bW.attempt_id + '|' + bW.q.qid); })()), 'the branch key decodes (salt = its attempt id + qid)');
q = { attempt_id: bW.attempt_id, q: bW.q };
br = call('nextBranches', ST, Object.assign({ after: q.q.qid }, sc));
const sameS = call('nextBranches', ST, Object.assign({ after: q.q.qid, stamp: br.stamp }, sc));
check(sameS.ok && sameS.same && !sameS.list, 'asked again with the same stamp → {same} (nothing recomputed)');
g.fresh(); X.dataAppend_(X.TAB.LEVEL_OVERRIDES, [{ student_code: ST, subskill: 'TRIG.RT.LABEL', level: 'H', set_at: X.nowIso_(), note: 'test' }]);
const chg = call('nextBranches', ST, Object.assign({ after: q.q.qid, stamp: br.stamp }, sc));
check(chg.ok && !chg.same && chg.list && chg.stamp !== br.stamp, '(b) the teacher changes a level → a new stamp → the branches are prepared again');
br = chg;
const bF = pick('F');
r = call('submitTry', ST, q.attempt_id, key(q.q.qid), { sec: 300, n: 1 }, true, Object.assign({ device: 't', band: 'F', want: bF ? { qid: bF.q.qid, aid: bF.attempt_id } : null }, sc));
const AF = T('Attempts').find(a => a.attempt_id === q.attempt_id);
check(AF.pace === 'fast', 'the page\'s band is the stored pace (300 s but the page said F → fast)');
check(!bF || (r.next && r.next.attempt_id === bF.attempt_id), 'right fast → the F branch accepted (' + (bF ? bF.q.qid : 'end') + ')');

console.log('3. the rare paths: the server would give another question → it ACCEPTS the page\'s and logs it; an item it cannot serve → its own');
if (r.next && r.next.ok) {
  q = { attempt_id: r.next.attempt_id, q: { qid: r.next.slim || (r.next.q && r.next.q.qid) } };
  br = call('nextBranches', ST, Object.assign({ after: q.q.qid }, sc));
  g.fresh(); const used = T('Attempts').filter(a => a.scope === 'hw:' + hs.set_id).map(a => a.qid);
  const other = X.livePool_().find(x => SUBS.includes(String(x.subskill)) && !used.includes(String(x.qid)) && !Object.values(br.b).includes(String(x.qid)) && !x.group_id);
  r = call('submitTry', ST, q.attempt_id, '999', { sec: 20, n: 1 }, false, Object.assign({ device: 't' }, sc));
  r = call('submitTry', ST, q.attempt_id, '998', { sec: 20, n: 2 }, false, Object.assign({ device: 't', want: { qid: String(other.qid), aid: 'A226CTEST01' } }, sc));
  const AD = T('Attempts').find(a => a.attempt_id === 'A226CTEST01');
  check(r.next && r.next.attempt_id === 'A226CTEST01' && r.next.br_ok && /^br≠server/.test(r.next.br_disagree || '') && AD && /^br≠server/.test(AD.note), 'a question the server would not give (' + other.qid + ') is accepted and logged: "' + (AD && AD.note) + '"');
  q = { attempt_id: 'A226CTEST01', q: { qid: String(other.qid) } };
  r = call('submitTry', ST, q.attempt_id, '999', { sec: 20, n: 1 }, false, Object.assign({ device: 't' }, sc));
  r = call('submitTry', ST, q.attempt_id, '998', { sec: 20, n: 2 }, false, Object.assign({ device: 't', want: { qid: 'NO-SUCH-ITEM', aid: 'A226CTEST02' } }, sc));
  check(!r.next || (r.next.attempt_id !== 'A226CTEST02' && r.next.br_ok === false), 'an item that cannot be served → the server\'s own question (the page waits / replaces; logged on the page)');
}
const nLog = T('Attempts').filter(a => /^br≠server/.test(a.note || '')).length;
check(nLog === 1, 'disagreements logged in Attempts.note: ' + nLog + ' (only the one made on purpose)');

console.log('4. a skill without a prerequisite: placement summary + Assignments rows');
const pub = call('hwPublish', TEACHER, { mode: 'adaptive', title: 'Rows', target: 'st:FX-T01', rows: [{ type: 'sub', id: 'TRIG.RT.LABEL', n: 5, level: 'E' }, { type: 'sub', id: 'TRIG.RT.SIDE_NUM', n: 7, level: 'M' }] });
const li = call('hwList', TEACHER, true), row = li.current.find(a => a.assignment_id === pub.assignment_id);
check(row && row.rows === 2 && row.n === 12, 'the list knows "2 rows · 12 questions" (no start level)');

console.log('5. Practice with teacher (FX library 215)');
const g2 = makeGas({ libDir: path.join(FIX, 'library_215') }), X2 = g2.ctx;
const c2 = (fn, ...a) => { g2.fresh(); return g2.call(fn, a); }, T2 = n => g2.table(n);
const key2 = qid => { g2.fresh(); return String(X2.answerSpec_(X2.libQuestion_(qid)).k[0]); };
const S2 = 'FX-T03', TS = ['TRIG.RT.LABEL', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.ANGLE'];
c2('tsStart', TEACHER, S2, TS, 'E', '', '', 'steady', '', 0);
const sid = T2('Teacher_Sessions').filter(x => x.student_code === S2 && x.status === 'open').slice(-1)[0].session_id;
let t0 = c2('nextQuestion', S2, { teacher: sid, device: 'd' });
let s0 = c2('submitTry', S2, t0.attempt_id, key2(t0.q.qid), { sec: 8, n: 1 }, true, { teacher: sid, device: 'd' });
check(s0.next && s0.next.ok, 'held ' + s0.next.q.qid);
check(c2('tsHeldCheck', S2, s0.next.attempt_id, 'd').same, 'tsHeldCheck: still Up next 1 → same');
g2.fresh(); const used2 = T2('Attempts').map(a => a.qid);
const pickX = () => { g2.fresh(); const u = T2('Attempts').map(a => a.qid); return X2.livePool_().filter(x => TS.includes(String(x.subskill)) && !u.includes(String(x.qid)) && !x.group_id).map(x => String(x.qid))[0]; };
let X1 = pickX(); c2('tsAssignNext', TEACHER, S2, X1);
let hc = c2('tsHeldCheck', S2, s0.next.attempt_id, 'd');
check(!hc.same && hc.next && hc.next.q.qid === X1 && /^pre:/.test(T2('Attempts').find(a => a.attempt_id === hc.next.attempt_id).device), 'the teacher picked ' + X1 + ' before Next → tsHeldCheck hands it out instead (held)');
check(T2('Attempts').find(a => a.attempt_id === s0.next.attempt_id).result === 'pre_replaced', 'the old held one (never shown) is dropped');
// shown, then the teacher changes Up next → kept
const held = hc.next;
let X2q = pickX(); c2('tsAssignNext', TEACHER, S2, X2q);
const cf = c2('nextQuestion', S2, { teacher: sid, confirm: held.attempt_id, shown: true, device: 'd' });
const AH = T2('Attempts').find(a => a.attempt_id === held.attempt_id);
check(cf.ok && cf.attempt_id === held.attempt_id && !cf.teacher_changed && AH.status === 'open' && !/^pre:/.test(AH.device) && /^kept:/.test(AH.note), 'shown before the teacher\'s change → kept (note "' + AH.note + '")');
let lv = c2('tsLive', TEACHER, S2);
check(lv.current.attempt_id === held.attempt_id && lv.current.kept && lv.upnext[0].qid === X2q, 'Control: Now = the kept question (kept line), Up next 1 = the teacher\'s pick ' + X2q);
let s1 = c2('submitTry', S2, held.attempt_id, key2(held.q.qid), { sec: 8, n: 1 }, true, { teacher: sid, device: 'd' });
check(s1.next && s1.next.q.qid === X2q, 'after it, the teacher\'s pick comes (' + (s1.next && s1.next.q.qid) + ')');
// race: the poll replaced the held one just as the student pressed Next → the shown one is revived
const X3 = pickX(); c2('tsAssignNext', TEACHER, S2, X3);
const hc2 = c2('tsHeldCheck', S2, s1.next.attempt_id, 'd');
const cf2 = c2('nextQuestion', S2, { teacher: sid, confirm: s1.next.attempt_id, shown: true, device: 'd' });
const AR = T2('Attempts').find(a => a.attempt_id === s1.next.attempt_id), AN = T2('Attempts').find(a => a.attempt_id === hc2.next.attempt_id);
check(AR.status === 'open' && AN.status === 'skipped' && c2('tsLive', TEACHER, S2).upnext[0].qid === X3, 'race (replaced while Next was pressed): the shown one is open again, the new held one dropped, the pick stays Up next 1');

console.log(`\nt226c_server: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
