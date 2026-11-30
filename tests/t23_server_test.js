// #23 server (Apps Script mock + made-up examples tests/fixtures/library/examples/FXEX.json): Drive examples/ folder,
// student view (steps, answer, common mistake; no book source), teacher view (NO steps, NO answer; book source),
// retired hidden, unsafe figure dropped, n_ex on Home / practice / My skills / Assign path / Live, none in assignments.
const { createGas } = require('./gas');
const { initialTabs, LIB, LIB_ID, TEACHER } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
const g = createGas(require('./paths').APP, initialTabs(), { libDir: LIB, libId: LIB_ID });
g.ctx.console = { log() {}, warn() {}, error: console.error, info() {} };
const up = g.admin('doUpdate');
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
const err = f => { try { f(); return ''; } catch (e) { return e.message; } };
check(/examples: 3 in 2 sub-skills/.test(up.line), 'update: "examples: 3 in 2 sub-skills" (retired one not counted)');
const s = call('exampleList', 'FX-T03', 'TRIG.RT.LABEL'), e0 = s.examples[0], e1 = s.examples[1];
check(s.examples.length === 2 && e0.level === 'Basic' && e1.level === 'Harder' && /Label/.test(s.name), 'student: 2 examples, Basic first then Harder');
check(e0.steps.length === 3 && e0.steps[0].title === 'Look from the angle' && /OPP = BC/.test(e0.answer_html) && /next to the angle/.test(e0.mistake_html), 'student view: steps (title + working), answer (parts a/b), common mistake');
check(/^data:image\/svg\+xml;charset=utf-8,/.test(e0.figures[0].src) && e0.figures[0].alt === 'made-up triangle', 'figure from figures[] → an SVG image (data URI) with its label');
check(!/FX-BOOK|Made-up Book|"source"/.test(JSON.stringify(s)), 'students never get the book source');
check(call('exampleList', 'FX-T03', 'TRIG.RT.ANGLE').examples[0].figures.length === 0, 'an SVG with script / on… handlers is dropped');
check(call('exampleList', 'FX-T03', 'TRIG.RT.SIDE_NUM').examples.length === 0, 'status "retired" is hidden');
const t = call('teacherExamples', TEACHER, 'TRIG.RT.LABEL'), t0 = t.examples[0];
check(t.examples.length === 2 && t0.stem_html === e0.stem_html && t0.figures.length === 1, 'teacher: the SAME examples (question + figure)');
check(!/"steps"|answer_html|mistake_html|OPP = BC|Look from the angle/.test(JSON.stringify(t)), 'teacher view: NO steps, NO answer, NO mistake line');
check(t0.source === 'Made-up Book, p.12, Example 3' && t.examples[1].source === '', 'teacher only: the book source line ("Made-up Book, p.12, Example 3"); MSB-written = none');
check(/^LOGIN|SESSION/.test(err(() => call('teacherExamples', 'FX-T03', 'TRIG.RT.LABEL'))) && /^LOGIN|SESSION/.test(err(() => call('exampleList', 'NOPE-1', 'TRIG.RT.LABEL'))), 'students cannot open the teacher view; unknown codes refused');
const h = call('homeData', 'FX-T03'), row = (h.path || h.home && h.home.path || []).find ? (h.path || []).find(p => p.id === 'TRIG.RT.LABEL') : null;
check(row && row.n_ex === 2 && (h.path || []).find(p => p.id === 'TRIG.RT.SIDE_NUM').n_ex === 0, 'Home rows: n_ex (Example button) — 2 for LABEL, 0 for SIDE_NUM');
const q = call('nextQuestion', 'FX-T03', { subskill: 'TRIG.RT.LABEL' });
check(q.n_ex === 2 && q.sub_id === 'TRIG.RT.LABEL', 'practice question: n_ex + sub_id (Example box, "See example")');
const ms = call('mySkills', 'FX-T03'), msSub = [].concat(...ms.skills.map(k => k.subs)).find(u => u.id === 'TRIG.RT.LABEL');
check(msSub && msSub.n_ex === 2, 'My skills rows: n_ex');
const tree = call('teacherPathData', TEACHER, true).tree;
const tsub = [].concat(...[].concat(...tree.map(x => x.skills)).map(k => k.subs)).find(u => u.id === 'TRIG.RT.LABEL');
check(tsub && tsub.n_ex === 2, 'Assign path tree: n_ex (teacher Example button)');
call('tsStart', TEACHER, 'FX-T01', ['TRIG.RT.LABEL'], 'E', '', '');
const sess = g.table('Teacher_Sessions').slice(-1)[0].session_id; call('nextQuestion', 'FX-T01', { teacher: sess });
const live = call('tsLive', TEACHER, 'FX-T01');
check(live.current.n_ex === 2 && live.current.sub_id === 'TRIG.RT.LABEL', 'Live: n_ex + sub_id (Example button on Live)');
const aid = call('hwPublish', TEACHER, { title: 'HW', target: 'st:FX-T03', qids: ['FX-001', 'FX-005'] }).assignment_id;
check(!/n_ex|sub_id|example/i.test(JSON.stringify(call('hwStart', 'FX-T03', aid, 'd'))), 'assignments: no example data (no "See example" in homework)');
console.log(`\nt23_server_test: ${P} passed, ${F} failed`);
process.exit(F ? 1 : 0);
