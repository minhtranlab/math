// #111 server: images arrive as ONE zip in the library's images/ folder — the update unpacks it (new files, a changed file
// replaced with the old one kept in images/_old, same bytes skipped, the zip moved to images/_done); a list of equations and
// "in terms of π" through submitTry (messages, the try not used); 12 maps v1.0 + presets v1.2. Made-up library_111.
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { makeGas } = require('./server');
let F = 0, P = 0;
function check(c, m) { if (c) { P++; console.log('  ✓ ' + m); } else { F++; console.log('  ✗ FAIL: ' + m); } }
function zip(entries) {   // a stored zip (no compression) — enough for the test
  const loc = [], cen = []; let off = 0;
  for (const [name, data] of entries) {
    const n = Buffer.from(name), crc = zlib.crc32(data) >>> 0, h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, n, data); cen.push(c, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, e]);
}
const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'lib111-'));
fs.cpSync(path.join(__dirname, 'fixtures', 'library_102'), lib, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'fixtures', 'library_111', 'questions', 'FX111.json'), path.join(lib, 'questions', 'FX111.json'));
const IMG = path.join(lib, 'images'), old = fs.readFileSync(path.join(IMG, 'x0580', 'fx102_cf.png'));
const png2 = Buffer.from(old); png2[old.length - 20] ^= 0xff;   // other bytes, same name
const g = makeGas({ libDir: lib });
const call = (fn, ...a) => { g.fresh(); return g.call(fn, a); };
fs.writeFileSync(path.join(IMG, 'FX_images_111.zip'), zip([['x0580/fx111_new.png', old], ['x0580/fx102_cf.png', png2], ['x0581/sub/fx111_deep.png', old], ['notes.txt', Buffer.from('skip me')], ['__MACOSX/x0580/._a.png', Buffer.from('x')]]));
fs.writeFileSync(path.join(IMG, 'FX_same_111.zip'), zip([['x0580/fx111_new.png', old]]));

console.log('1. the update unpacks the image zip');
g.fresh(); const msg = g.ctx.syncLibrary_();
const has = p => fs.existsSync(path.join(IMG, p));
check(/images: 2 new, 1 replaced \(old ones in images\/_old\), 1 same/.test(msg), '"' + msg.replace(/^.*images:/, 'images:') + '"');
check(has('x0580/fx111_new.png') && has('x0581/sub/fx111_deep.png') && !has('notes.txt') && !has('x0580/notes.txt') && !has('__MACOSX'), 'new files in images/x0580 and images/x0581/sub (folders made); a .txt and __MACOSX skipped');
check(fs.readFileSync(path.join(IMG, 'x0580', 'fx102_cf.png')).equals(png2) && fs.readdirSync(path.join(IMG, '_old')).some(f => /^fx102_cf_\d{8}-\d{4}\.png$/.test(f)), 'the changed file replaced; the old one kept in images/_old (fx102_cf_<date>.png)');
check(!has('FX_images_111.zip') && !has('FX_same_111.zip') && fs.readdirSync(path.join(IMG, '_done')).length === 2, 'both zips moved to images/_done');
g.fresh(); const idx = g.ctx.libImageIndex_(true);
check(idx['x0580/fx111_new.png'] && idx['x0581/sub/fx111_deep.png'] && !Object.keys(idx).some(k => /^_old|^_done/.test(k)), 'the image index sees the new files, not _old / _done');
check(/data:image\/png;base64,/.test(g.ctx.clientQuestion_(g.ctx.libQuestion_('FX-Q03')).figures[0].src), 'FX-Q03 still shows its (new) figure');
g.fresh(); const msg2 = g.ctx.syncLibrary_();
check(!/images:/.test(msg2), 'next update: no zip, nothing to say');

console.log('2. a list of equations / "in terms of π" through submitTry');
const ST = 'FX-T03', open = sub => call('nextQuestion', ST, { subskill: sub });
let x = open('DIFF.CALC.TANGENT');
check(x.q.qid === 'FX-R01' && x.q.atype === 'eqlist', 'FX-R01: answer box eqlist');
let r = call('submitTry', ST, x.attempt_id, 'y=10x-40, 27y=270x+292', 5, 'No', null);
check(r.form_retry === true && r.msg === 'Right line — now write it as y = mx + c.' && r.try_no === 0, 'one line not in y = mx + c → "Right line — now write it as y = mx + c.", try not used');
r = call('submitTry', ST, x.attempt_id, 'y = 10x + 292/27, y = 10x − 40', 5, 'No', null);
check(r.correct === true, 'both lines, other order → ✓');
x = open('GEO2.VOL.ROUND'); const piQ = x.q.qid;
r = call('submitTry', ST, x.attempt_id, piQ === 'FX-R02' ? '64.27' : '220.5', 5, 'No', null);
check(r.form_retry === true && r.msg === 'Give your answer in terms of π.' && r.try_no === 0, piQ + ': a decimal → "Give your answer in terms of π.", try not used');
r = call('submitTry', ST, x.attempt_id, piQ === 'FX-R02' ? '25+12.5π' : '70.2π', 5, 'No', null);
check(r.correct === true, piQ + ': the π answer → ✓');

console.log('3. maps v1.0 + presets v1.2');
const M = g.ctx.SKILLMAP_, Pr = g.ctx.PRESETS_;
check(['ALG', 'SQP', 'VEC', 'PROB', 'FUN', 'DIFF', 'GEO2'].every(t => new RegExp(t + ' v1\\.[0-9]').test(M.version)) && !/0580|\(/.test([...new Set(M.rows.map(r => r.topic_name))].join()), 'the 7 new maps are v1.0; no "0580" in topic names');
check(/^1\.(7\.[1-9]|8|9)/.test(Pr.version) && Pr.grades.find(x => x.grade === 9).subs.length === 158 && Pr.grades.find(x => x.grade === 10).subs.length >= 150, 'presets v1.7.1+ (#164): Grade 9 → 158 sub-skills (v1.9, #271), Grade 10 ≥ 150');
fs.rmSync(lib, { recursive: true, force: true });

console.log('4. Drive read-only for the app: images are served straight from the zip');
const lib2 = fs.mkdtempSync(path.join(os.tmpdir(), 'lib111z-'));
fs.cpSync(path.join(__dirname, 'fixtures', 'library_102'), lib2, { recursive: true });
const cf = fs.readFileSync(path.join(lib2, 'images', 'x0580', 'fx102_cf.png'));
fs.renameSync(path.join(lib2, 'images', 'x0580', 'fx102_cf.png'), path.join(lib2, 'fx102_cf.moved'));   // only in the zip now
fs.writeFileSync(path.join(lib2, 'images', 'FX_imgs_z.zip'), zip([['x0580/fx102_cf.png', cf], ['x0580/fx_other.png', cf]]));
const g2 = makeGas({ libDir: lib2, driveReadOnly: true });
g2.fresh(); const m4 = g2.ctx.syncLibrary_();
check(/images: served from the zip\(s\) in images\//.test(m4) && fs.existsSync(path.join(lib2, 'images', 'FX_imgs_z.zip')), 'the update does not fail; "' + m4.replace(/^.*images:/, 'images:') + '"; the zip stays');
g2.fresh(); const f4 = g2.ctx.clientQuestion_(g2.ctx.libQuestion_('FX-Q03')).figures[0];
check(f4 && f4.src === 'data:image/png;base64,' + cf.toString('base64') && f4.width === '300px', 'FX-Q03: its figure comes out of the zip (same bytes, width 300px)');
g2.fresh(); const ix = g2.ctx.libImageIndex_(true);
check(/^Z:/.test(ix['x0580/fx102_cf.png']) && /^Z:/.test(ix['x0580/fx_other.png']), 'the image index lists the zip\'s files');
fs.writeFileSync(path.join(lib2, 'images', 'x0580', 'fx102_cf.png'), cf); g2.fresh();
check(!/^Z:/.test(g2.ctx.libImageIndex_(true)['x0580/fx102_cf.png']), 'a real file of the same name wins over the zip');
fs.rmSync(lib2, { recursive: true, force: true });
console.log(P + ' passed, ' + F + ' failed'); process.exit(F ? 1 : 0);
