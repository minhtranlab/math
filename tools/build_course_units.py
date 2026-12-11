#!/usr/bin/env python3
"""#225 the units of every course preset → src/Presets.gs ("courses"[i].units = {names: {"0": "Number sense"}, subs: {"NUM.ACC.DP": ["0", 1]}},
the same shape as Students.path_units, so a course picked in Path → Course gives Assign placement its units).
Sources (the project skillmap folder, never copied into the repo — only IDs, unit numbers and unit names go in):
  G9 Extended    paths/tony_path.csv + paths/tony_path_add163.csv  (columns unit, order; names from paths/tony_lines.csv)
  SSIS G9 GSP    paths/su_path.csv                                  (unit, order; names from paths/su_lines.csv)
  G10 Further    kin_g10_further_crosswalk.csv                      (unit, unit_name; every sub-skill ID in the row)
  AP Precalculus ap_precalc_rosie_crosswalk.csv                     (unit, unit_name; every sub-skill ID in the row)
Order of a sub-skill inside its unit: the file's order column when it has one, else the course's own order (presets.json).
A course sub-skill with no unit in its file is listed (never guessed) and left out of the units (placement skips it).
Usage: python3 tools/build_course_units.py <project skillmap folder>   (after tools/build_presets.py)"""
import csv, json, re, sys, os
D = sys.argv[1]
js = open('src/Presets.gs').read()
head, body = js.split('var PRESETS_ = ', 1)
P = json.loads(body.rstrip().rstrip(';'))
ids = set(re.findall(r'"subskill":"([^"]+)"', open('src/Skills.gs').read()))
idre = re.compile(r'\b[A-Z0-9]+(?:\.[A-Z0-9_]+){2,3}\b')

def rows(f): return list(csv.DictReader(open(os.path.join(D, f), encoding='utf-8-sig')))
def names_from(f, k_unit='unit', k_name='unit_name'):
    n = {}
    for r in rows(f):
        u = str(r.get(k_unit, '')).strip()
        if u != '' and u not in n and r.get(k_name, '').strip(): n[u] = r[k_name].strip()
    return n
def from_path(files, lines):
    subs, unit_of = {}, {}
    for f in files:
        for r in rows(f):
            i, u, o = r['sub_skill_id'].strip(), str(r.get('unit', '')).strip(), r.get('order', '').strip()
            if not i: continue
            if u == '': continue
            subs[i] = [u, float(o) if o else 9999]
    return names_from(lines), subs
def from_crosswalk(f):
    names, subs, multi = {}, {}, {}
    for r in rows(f):
        u = str(r.get('unit', '')).strip()
        if u == '': continue
        if r.get('unit_name', '').strip(): names.setdefault(u, r['unit_name'].strip())
        found = set()
        for k, v in r.items():
            if k in ('unit', 'unit_name'): continue
            for m in idre.findall(v or ''):
                if m in ids: found.add(m)
        for m in found:
            if m in subs and subs[m][0] != u: multi.setdefault(m, set([subs[m][0]])).add(u); continue
            subs.setdefault(m, [u, 9999])
    return names, subs, multi

SRC = {
  'G9 Extended': lambda: from_path(['paths/tony_path.csv', 'paths/tony_path_add163.csv'], 'paths/tony_lines.csv') + ({},),
  'SSIS G9 GSP': lambda: from_path(['paths/su_path.csv'], 'paths/su_lines.csv') + ({},),
  'G10 Further': lambda: from_crosswalk('kin_g10_further_crosswalk.csv'),
  'AP Precalculus': lambda: from_crosswalk('ap_precalc_rosie_crosswalk.csv'),
}
report = []
for c in P['courses']:
    if c['label'] not in SRC: report.append('%s: no unit file (left without units)' % c['label']); continue
    names, subs, multi = SRC[c['label']]()
    out, missing, extra = {}, [], []
    for n, i in enumerate(c['subs']):
        if i not in subs: missing.append(i); continue
        u, o = subs[i]
        out[i] = [u, int(o) if o != 9999 else n + 1]
    extra = sorted(set(subs) - set(c['subs']))
    used = sorted(set(v[0] for v in out.values()), key=lambda x: (float(x), x))
    c['units'] = {'names': {u: names.get(u, '') for u in used}, 'subs': out}
    report.append('%s: %d sub-skills, %d with a unit, units %s%s%s%s' % (c['label'], len(c['subs']), len(out),
        ' · '.join('%s %s (%d)' % (u, names.get(u, '?'), sum(1 for v in out.values() if v[0] == u)) for u in used),
        ('\n   NO UNIT: ' + ' '.join(missing)) if missing else '',
        ('\n   in the file but not in the course (ignored): ' + ' '.join(extra)) if extra else '',
        ('\n   in more than one unit (first kept): ' + ' '.join('%s %s' % (k, '/'.join(sorted(v))) for k, v in sorted(multi.items()) if k in out)) if multi else ''))
open('src/Presets.gs', 'w').write(head + 'var PRESETS_ = ' + json.dumps(P, separators=(',', ':'), ensure_ascii=False) + ';\n')
print('\n'.join(report))
