// #228b (BRAIN §5 #208) Placement skips a skill only when the question it ASKS (its representative sub-skill) directly needs a
// skill placed "Not learned yet". Simulation on the app's own code (Placement.gs plSkills_ + plState_, the built Skills.gs):
// for every course preset with units (G9 Extended, SSIS G9 GSP, G10 Further, AP Precalculus), every unit, a student who
// "knows the first half" of the unit (skills in the order of asking: right first try at any level; the rest: wrong) →
// wrong skips (a known skill placed "Not learned yet" by a skip) and questions per unit, old rule (any sub-skill) vs new rule.
// LIB_DIR = the library (live E/M/H counts decide the representative); CI: fixture library (few items → few representatives).
const path = require('path');
const { makeGas, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = makeGas(), X = g.ctx; g.fresh();
if (process.env.LIB_DIR && !/fixtures/.test(process.env.LIB_DIR)) X.batchLive_ = () => new Proxy({}, { get: () => true });   // the full library: every batch counts as live (as on the Sheet)
const courses = (X.PRESETS_.courses || []).filter(c => c.units && Object.keys(c.units.subs || {}).length);
const ST = 'FX-T01';
function sim(spec, knows) {
  const rows = []; let t = 1, guard = 0;
  for (;;) {
    const st = X.plState_(spec, rows, null); if (st.done || ++guard > 200) return { st, n: rows.length };
    const k = st.next.skill;
    rows.push({ status: 'done', finished_at: new Date(1e12 + (t++) * 1000).toISOString(), _row: t, result: knows[k] ? 'right_1' : 'wrong_2', pace: 'normal', hint_used: '', qid: 'Q' + t, subskill: st.next.sub, difficulty: st.next.level });
  }
}
let totOld = 0, totNew = 0, wrongOld = 0, wrongNew = 0, nUnits = 0;
const lines = [];
courses.forEach(co => {
  g.fresh(); g.call('teacherSetPath', [TEACHER, ST, Object.keys(co.units.subs), true, '']);   // the student's path = the course (the live counts follow the path)
  const by = {};
  Object.keys(co.units.subs).forEach(u => { const x = co.units.subs[u]; (by[x[0]] = by[x[0]] || []).push({ id: u, o: Number(x[1]) || 9999 }); });
  Object.keys(by).sort((a, b) => Number(a) - Number(b)).forEach(un => {
    const subs = by[un].sort((a, b) => a.o - b.o).map(x => x.id);
    g.fresh(); const ks = X.plSkills_(ST, subs).filter(k => !X.plIsMix_(k.skill));
    if (!ks.some(k => k.rep)) return;
    const asked = ks.filter(k => k.rep), half = Math.ceil(asked.length / 2), knows = {};
    asked.slice(0, half).forEach(k => { knows[k.skill] = 1; });
    const specNew = { skills: ks.map(k => ({ skill: k.skill, rep: k.rep, low: k.low, subs: k.subs, prereq: k.prereq, skip_pre: k.skip_pre })) };
    const specOld = { skills: ks.map(k => ({ skill: k.skill, rep: k.rep, low: k.low, subs: k.subs, prereq: k.prereq })) };
    const a = sim(specOld, knows), b = sim(specNew, knows);
    const ws = r => r.st.skills.filter(o => knows[o.skill] && o.skipped && !o.no_items).length;
    nUnits++; totOld += a.n; totNew += b.n; wrongOld += ws(a); wrongNew += ws(b);
    lines.push(co.label + ' · unit ' + un + ' (' + (co.units.names[un] || '') + '): ' + asked.length + ' skills · questions ' + a.n + ' → ' + b.n + ' · wrong skips ' + ws(a) + ' → ' + ws(b));
  });
});
lines.forEach(l => console.log('    ' + l));
console.log('  units ' + nUnits + ' · questions ' + totOld + ' → ' + totNew + ' · wrong skips ' + wrongOld + ' → ' + wrongNew);
check(nUnits > 0, nUnits + ' course units simulated');
check(wrongNew === 0, '"knows the first half": 0 wrong skips with the new rule (old rule: ' + wrongOld + ')');
check(totNew - totOld <= nUnits, 'questions per unit: +' + ((totNew - totOld) / Math.max(1, nUnits)).toFixed(2) + ' on average (target +0–1)');
console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0);
