// #123 server: maps / presets v1.3 (topic RPM "Money and time", 249 sub-skills), the file's "accepted" values now count for
// exact items (MS decimals) and as expressions for num items (\sqrt{41}), a figure under 260 px at ½ size shows at 260 px,
// a teacher's "hold" in Item_Overrides keeps an item out. Made-up library_123.
const path = require('path');
const { makeGas } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas({ libDir: path.join(__dirname, 'fixtures', 'library_123') });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const ST = 'FX-T03';

console.log('1. maps + presets v1.3');
const M = g.ctx.SKILLMAP_, Pr = g.ctx.PRESETS_;
check(M.rows.length === 400 && M.rows.some(r => r.topic === 'RPM' && r.topic_name === 'Ratio, percentages, money and time' && r.subskill === 'RPM.TM.CLOCK') && /RPM v1\.2/.test(M.version), '400 sub-skills (#172b); topic RPM (RPM.TM.*), renamed "Ratio, percentages, money and time" in #129');
check(['ALG.IND.EQN', 'ALG.SIM.QUAD', 'GEO2.TERMS.SOLIDS', 'TRIG.CS.CIRCLE'].every(u => M.rows.some(r => r.subskill === u)) && M.rows.find(r => r.skill === 'ALG.IND').skill_name === 'Index equations', 'new sub-skills + renamed skills (ALG.IND = "Index equations")');
check(/^1\.[789]/.test(Pr.version) && Pr.grades.find(x => x.grade === 6).subs.length === 45 && Pr.grades.find(x => x.grade === 9).subs.length === 158, 'presets v1.9 (#271 maps 258): Grade 6 → 45, Grade 9 → 158');
const h = call('homeData', 'FX-T01');
check(h.tree.some(t => t.id === 'RPM'), 'Home: the RPM topic shows once it has a live item (FX-S04)');

console.log('2. "accepted" values');
const tryQ = (sub, ans) => { const x = call('nextQuestion', ST, { subskill: sub }); return { x, r: call('submitTry', ST, x.attempt_id, ans, 5, 'No', null) }; };
let t = tryQ('PROB.BASIC.SINGLE', '0.25');
check(t.x.q.qid === 'FX-S01' && t.r.correct === true, 'FX-S01 (exact 1/4, accepted "0.25"): 0.25 ✓');
t = tryQ('PROB.BASIC.SINGLE', '.25');
check(t.r.correct === true, '.25 ✓ (same number)');
t = tryQ('PROB.BASIC.SINGLE', '0.2');
check(t.r.correct === false, '0.2 ✗');
t = tryQ('VEC.COL.MAG', '√41');
check(t.x.q.qid === 'FX-S02' && t.r.correct === true, 'FX-S02 (num 6.40, accepted "\\sqrt{41}"): √41 ✓');
t = tryQ('VEC.COL.MAG', '6.4');
check(t.r.correct === true, '6.4 ✓ (the key, 3 s.f. rule as before)');
t = tryQ('VEC.COL.MAG', '√40');
check(t.r.correct === false, '√40 ✗');

console.log('3. figure at least 260 px');
const f = g.ctx.clientQuestion_(g.ctx.libQuestion_('FX-S03')).figures[0];
check(f && f.width === '260px' && /^data:image\/png;base64,/.test(f.src), '340-px crop → ½ = 170 px → shown at 260px (the page caps it at the screen width)');

console.log('4. Item_Overrides "hold" keeps an item out');
g.fresh(); g.ctx.dataAppend_(g.ctx.TAB.ITEM_OVERRIDES, [{ qid: 'FX-S04', status: 'hold', set_by: 'test', set_at: new Date(), note: 'made up' }]);
const x = call('nextQuestion', ST, { subskill: 'RPM.TM.CLOCK' });
check(!x.ok || x.q.qid !== 'FX-S04', 'FX-S04 on hold → not served (' + (x.ok ? x.q.qid : x.msg || 'no question') + ')');
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
