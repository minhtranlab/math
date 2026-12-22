// #239 add-on: an item that declares its unit (params.unit, e.g. "dB") accepts the answer with that unit after it — any case,
// with or without a space, MathQuill's "\ " / "\text{dB}" — on the server (submitTry) and in the page's grader (the same shared
// function). Only that unit: "20 dBm" stays wrong; an item without params.unit is unchanged. Made-up items only.
const { makeGas } = require('./server');
let P = 0, F = 0; const check = (c, m) => { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } };
const C = makeGas().ctx;
const dB = { qid: 'FX-U1', type: 'num', key: '20', answer: { type: 'num', round: 'exact', unit: 'dB' }, params: { unit: 'dB' } };
const s = C.answerSpec_(dB);
check(s.pu === 'dB', 'answerSpec_: params.unit → spec.pu');
['20', '20 dB', '20dB', '20 DB', '20db', ' 20  dB ', '20\\ dB', '20\\text{dB}', '20\\text{ dB }'].forEach(a => check(C.msbGrade_(s, a) === true, JSON.stringify(a) + ' → right'));
['21 dB', '20 dBm', 'dB', '20 dB dB', '2 0 dB'].forEach(a => check(C.msbGrade_(s, a) === false, JSON.stringify(a) + ' → wrong'));
check(C.msbGradeX_(s, '20 dB').ok === true, 'msbGradeX_ (the server\'s path) too');
const ex = C.answerSpec_({ type: 'num', key: '3/5', answer: { type: 'exact', form: 'fraction', latex: '\\frac{3}{5}' }, params: { unit: 'kg' } });
check(C.msbGradeX_(ex, '\\frac{3}{5}\\ kg').ok === true && C.msbGradeX_(ex, '\\frac{3}{5}').ok === true, 'an "exact" item with params.unit: "3/5 kg" right');
const plain = C.answerSpec_({ type: 'num', key: '20', answer: { type: 'num', round: 'exact', unit: 'dB' } });
check(plain.pu === 'dB' && C.msbGrade_(plain, '20 dB') === true && C.msbGrade_(plain, '20') === true && C.msbGrade_(plain, '20 dBm') === false, '#257 (§5 #259) answer.unit is shown after the box too: "20 dB" right, "20" right, "20 dBm" wrong');
check(C.gradeClientJs_().indexOf('function msbUnitStrip_') >= 0, 'the page gets msbUnitStrip_ (page grade = server grade)');
const mcq = C.answerSpec_({ type: 'mcq', key: 'B', params: { unit: 'dB' } });
check(!mcq.pu && C.msbGrade_(mcq, 'B'), 'an MCQ never gets a unit');
console.log('\n' + P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
