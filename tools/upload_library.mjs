#!/usr/bin/env node
// Upload (or replace) library batches in the private Drive folder "MSB - Library".
//   node tools/upload_library.mjs "<project folder>/data/library" HM1 [HM2 …]   [--dry]   [--examples EX1 EX2 …]
// Layout on Drive (spec v1.1 §6.1):  questions/<BATCH>.json  ·  figures/<BATCH>/<qid>_f<n>.png  ·  #92 images/<sub>/<name>.png (crops)
// Each figure in the uploaded JSON gets its Drive file id (drive_id); a file this tool uploaded before is replaced in place
// (same id). The local files are never changed. Uses the clasp login in ~/.clasprc.json (scope drive.file: it only sees
// files and folders it created itself). NEVER put library files in the repo: they hold questions + answer keys.
// Afterwards the Sheet picks the batch up at the next deploy, or in the Apps Script editor: run syncLibrary.
import fs from 'fs'; import os from 'os'; import path from 'path';

const LIBRARY_FOLDER = '1c9Mz7_tKbQ5-qZOSu2nxNR8TnAhi0-P3'; // My Drive › 📚 Academics › Math Skill Bank › MSB - Library
const args = process.argv.slice(2), dry = args.includes('--dry'), jsonOnly = args.includes('--json-only');   // #215 --json-only: the batch file only (its images are already on Drive)
const zipAt = args.indexOf('--zip'), zips = zipAt >= 0 ? args.slice(zipAt + 1).filter(a => !a.startsWith('--')) : [];   // #215 --zip a.zip …: into images/ (the update unpacks it)
const cut = Math.min(...[zipAt, args.indexOf('--examples')].filter(i => i >= 0), args.length);
const [lib, ...batches] = args.slice(0, cut).filter(a => !a.startsWith('--'));
if (!lib || (!batches.length && !zips.length && !args.includes('--examples'))) { console.error('usage: node tools/upload_library.mjs <data/library> BATCH [BATCH …] [--dry]'); process.exit(2); }

const rcFile = process.env.CLASPRC || path.join(os.homedir(), '.clasprc.json');
const rc = JSON.parse(fs.readFileSync(rcFile, 'utf8'));
const tok = (rc.tokens && (rc.tokens.default || Object.values(rc.tokens)[0])) || rc.token || rc;
let access = null;
async function token() {
  if (access) return access;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: tok.client_id || rc.oauth2ClientSettings?.clientId, client_secret: tok.client_secret || rc.oauth2ClientSettings?.clientSecret,
                                refresh_token: tok.refresh_token, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!j.access_token) throw new Error('Google login refused: ' + JSON.stringify(j));
  return (access = j.access_token);
}
async function api(url, opts = {}) {
  let r, t;
  for (let i = 0; ; i++) {                                         // #236 Drive's per-minute query quota: wait and try again (≤ 6 times)
    r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + await token(), ...(opts.headers || {}) } });
    t = await r.text();
    if (!((r.status === 403 || r.status === 429) && /quota|rate/i.test(t)) || i >= 6) break;
    console.log('  Drive quota: waiting ' + (20 * (i + 1)) + ' s'); await new Promise(z => setTimeout(z, 20000 * (i + 1)));
  }
  if (!r.ok) throw new Error(r.status + ' ' + url.split('?')[0] + ': ' + t.slice(0, 300));
  return t ? JSON.parse(t) : {};
}
const q = s => encodeURIComponent(s);
async function find(name, parent, folder) {
  const mt = folder ? " and mimeType = 'application/vnd.google-apps.folder'" : " and mimeType != 'application/vnd.google-apps.folder'";
  const r = await api(`https://www.googleapis.com/drive/v3/files?q=${q(`name = '${name.replace(/'/g, "\\'")}' and '${parent}' in parents and trashed = false${mt}`)}&fields=files(id,name)&pageSize=10`);
  return (r.files || [])[0] || null;
}
async function folder(name, parent) {
  const f = await find(name, parent, true);
  if (f) return f.id;
  if (dry) return 'DRY-' + name;
  const r = await api('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, parents: [parent], mimeType: 'application/vnd.google-apps.folder' }) });
  return r.id;
}
async function put(name, parent, mime, body) {
  const old = await find(name, parent, false);
  if (dry) return old ? old.id : 'DRY';
  const b = 'sml' + Date.now();
  const meta = old ? { name } : { name, parents: [parent], mimeType: mime };
  const head = Buffer.from(`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`);
  const data = Buffer.concat([head, Buffer.isBuffer(body) ? body : Buffer.from(body), Buffer.from(`\r\n--${b}--`)]);
  const url = old ? `https://www.googleapis.com/upload/drive/v3/files/${old.id}?uploadType=multipart&fields=id` : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
  const r = await api(url, { method: old ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: data });
  return r.id;
}

const qFolder = await folder('questions', LIBRARY_FOLDER), fRoot = await folder('figures', LIBRARY_FOLDER);
for (const batch of batches) {
  const file = path.join(lib, 'questions', batch + '.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (data.batch !== batch) throw new Error(file + ' holds batch ' + data.batch);
  const fFolder = await folder(batch, fRoot);
  let nFig = 0, nImg = 0;
  for (const qq of data.questions || []) {
    const figs = (qq.figures || []).concat(qq.figure ? [].concat(qq.figure) : []);
    for (const f of figs) {
      if (jsonOnly) continue;
      if (f.type === 'image' && f.file) {                       // #92 a crop of the paper: <library>/images/<file> → Drive images/<file> (sub-folders kept)
        const rel = f.file.replace(/^images\//, ''), parts = rel.split('/');
        let parent = await folder('images', LIBRARY_FOLDER);
        for (const p of parts.slice(0, -1)) parent = await folder(p, parent);
        await put(parts[parts.length - 1], parent, /\.jpe?g$/i.test(rel) ? 'image/jpeg' : 'image/png', fs.readFileSync(path.join(lib, 'images', rel)));
        nImg++; continue;                                         // the item keeps "file"; the app finds it by name
      }
      if (!f.file || f.src) continue;
      const png = fs.readFileSync(path.join(lib, f.file));
      f.drive_id = await put(path.basename(f.file), fFolder, 'image/png', png);
      delete f.src;
      nFig++;
    }
  }
  data.uploaded_at = new Date().toISOString();
  const id = await put(batch + '.json', qFolder, 'application/json', JSON.stringify(data));
  console.log(`${dry ? '[dry] ' : ''}${batch}: ${data.questions.length} questions, ${nFig} figures, ${nImg} images → questions/${batch}.json (id ${id})`);
}
const exAt = args.indexOf('--examples'), exNames = exAt >= 0 ? args.slice(exAt + 1).filter(a => !a.startsWith('--')) : [];   // #236 worked examples → Drive examples/ (Examples.gs reads every folder named "examples")
for (const name of exNames) {
  const file = path.join(lib, 'examples', name + '.json'), d = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!/^msb\.ex\//.test(String(d.schema || ''))) throw new Error(file + ': schema is not msb.ex');
  const id = await put(name + '.json', await folder('examples', LIBRARY_FOLDER), 'application/json', JSON.stringify(d));
  console.log(`${dry ? '[dry] ' : ''}example file ${name}: ${(d.examples || []).length} examples → examples/${name}.json (id ${id})`);
}
for (const z of zips) {                                           // #215 an images zip → <library>/images/ (Library.gs libUnpackImages_ unpacks it at the update)
  const id = await put(path.basename(z), await folder('images', LIBRARY_FOLDER), 'application/zip', fs.readFileSync(z));
  console.log(`${dry ? '[dry] ' : ''}zip ${path.basename(z)} → images/ (id ${id})`);
}
