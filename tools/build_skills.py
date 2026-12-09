#!/usr/bin/env python3
"""Skill map JSON(s) (project folder skillmap/<topic>.json) -> src/Skills.gs (GENERATED, public: IDs + names + prerequisites only).

    python3 tools/build_skills.py "<project folder>/skillmap/trigonometry.json" [more.json ...] [--out <file>]

Only these fields go into the repo: topic, skill, sub-skill IDs and short names, suggested prerequisites, and the skill map's
mistake tags (key + one-line description, per sub-skill the list of keys — #8 teacher mistake select), and the public
Khan Academy links (#16 "Learn on Khan": s = what students see, t = teacher-only links). Never examples,
sources, question counts or anything from private files. The Sheet's Skills tab is re-seeded from Skills.gs on every deploy
(Library.gs syncSkills_, safe to re-run: Minh's active/note kept; a sub-skill that left the map stays as active = No).
"""
import json, sys, os, re

TOPIC_NAMES = {'PYTH': 'Pythagoras', 'TRIG': 'Trigonometry', 'GEO': 'Geometry · Angles & polygons', 'STAT': 'Statistics', 'NUM': 'Number', 'QUAD': 'Quadratics'}   # #58: short display names (Minh 02/12)
ID = re.compile(r'^[A-Z0-9]+(\.[A-Z0-9_]+){1,3}$')   # #57: 3-part (TRIG.RT.LABEL) and 4-part (GEO.ANG.PAR.ANGLES) IDs


KHAN = re.compile(r'^https://www\.khanacademy\.org/[A-Za-z0-9/_:.%-]+$')


def khan_link(x, kind):
    if not isinstance(x, dict) or not KHAN.match(str(x.get('url', ''))):
        return None
    return {'kind': kind, 'title': str(x.get('title') or kind)[:120], 'url': x['url'], 'course': str(x.get('course') or '')[:80]}


def khan_of(k):
    """Students: ONE video + ONE exercise (good fit only); only an article when both are missing; none → no button (BRAIN §5 #34, #37, #41)."""
    if not isinstance(k, dict):
        return None
    s = [l for l in (khan_link(k.get('video'), 'video'), khan_link(k.get('exercise'), 'exercise')) if l]
    if not s:
        a = khan_link(k.get('article'), 'article')
        s = [a] if a else []
    t = []
    for x in k.get('teacher_only') or []:
        l = khan_link(x, str(x.get('kind') or 'link')[:12])
        if l:
            l['fit'] = str(x.get('fit') or '')[:12]
            l['note'] = str(x.get('note') or '')[:120]
            t.append(l)
    return {'s': s, 't': t} if (s or t) else None


def clean_name(n):
    # #102: map names may carry a working note in brackets, e.g. "Algebra (0580-first: one skill per notes pack)".
    # Students never see exam / paper names, so drop a trailing "( … )" that mentions 0580 / notes / pack.
    return re.sub(r'\s*\((?=[^)]*(?:0580|notes|pack|IGCSE|GCSE|Cambridge))[^)]*\)\s*$', '', str(n)).strip()


def main(paths):
    rows, versions, tags, reasons = [], [], {}, {}
    out_path = None
    if '--out' in paths:
        i = paths.index('--out'); out_path = paths[i + 1]; paths = paths[:i] + paths[i + 2:]
    for p in paths:
        d = json.load(open(p, encoding='utf-8'))
        topic_main = d['topic']
        TOPIC_NAMES.setdefault(topic_main, clean_name(d.get('short_name') or d.get('name', topic_main)))   # #92 new maps (0580 syllabus): a short topic name
        ver = str(d.get('status', '')).split(' ')[0] or d.get('schema', '')
        versions.append(f"{topic_main} {ver} ({d.get('date', '')})")
        for rb in d.get('reason_bank') or []:                            # #57 proof_fill: reason ids → the school's wording (public text)
            if re.match(r'^R_[A-Z0-9_]+$', str(rb.get('id', ''))):
                reasons[rb['id']] = str(rb.get('text') or '')[:160]
        for s in d['skills']:
            if str(s.get('status', '')).startswith('proposed'): continue   # #123b only approved content goes into the app
            TOPIC_NAMES.setdefault(s['topic'], clean_name(s.get('topic_name') or d.get('short_name') or d.get('name', s['topic'])))   # #57: a new topic's name from its map · #92 per-skill topic_name
            for u in s['subskills']:
                if str(u.get('status', '')).startswith('proposed'): continue   # #123b
                for x in (s['id'], u['id']):
                    if not ID.match(x):
                        sys.exit(f'bad ID {x}')
                rows.append({'topic': s['topic'], 'topic_name': TOPIC_NAMES.get(s['topic'], s['topic']), 'skill': s['id'], 'skill_name': s['name'],
                             'subskill': u['id'], 'subskill_name': u['name'], 'prereq': [x for x in u.get('prereq', []) if ID.match(x)],
                             'mistakes': [m for m in (u.get('mistakes') or []) if re.match(r'^[a-z0-9_]+$', m)], 'khan': khan_of(u.get('khan'))})
                if isinstance(u.get('rank'), (int, float)):            # #47/#48: easy → hard order for smart picking
                    rows[-1]['rank'] = u['rank']
                calc = u.get('calculator') or s.get('calculator') or d.get('calculator')   # #92 per sub-skill, else the skill's / the map's default
                if calc in ('none', 'basic', 'stats', 'scientific'):    # #61: stats → the Calculator (Desmos) button stands out
                    rows[-1]['calc'] = calc
                pk = u.get('packs') or s.get('packs')                   # #98 Minh's 0580 notes packs ["24"] (teacher information)
                if pk:
                    rows[-1]['packs'] = [('0' + str(int(str(x).strip()[-2:])))[-2:] for x in pk if str(x).strip()[-2:].isdigit()]
                for vr in u.get('variants') or []:                      # #182 radian variant (#148): its own name, shown on radian items
                    if isinstance(vr, dict) and vr.get('variant') == 'radian' and vr.get('name') and not str(vr.get('status', '')).startswith('proposed'):
                        rows[-1]['rad_name'] = str(vr['name'])
                if u.get('components'):                                 # #51 Mixed sub-skills: the sub-skills used (reports)
                    rows[-1]['components'] = [x for x in u['components'] if ID.match(x)]
                # `unlock` is ignored: no lock on Mixed sub-skills (Minh 02/12 11:11, BRAIN §5 #80)
        for k, v in (d.get('mistake_types') or {}).items():
            if re.match(r'^[a-z0-9_]+$', k):
                tags[k] = str(v)[:120]
    ids = [r['subskill'] for r in rows]
    if len(ids) != len(set(ids)):
        sys.exit('duplicate sub-skill IDs')
    out = {'version': '; '.join(versions), 'rows': rows, 'mistakes': tags, 'reasons': reasons}
    dst = out_path or os.path.join(os.path.dirname(__file__), '..', 'src', 'Skills.gs')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('// GENERATED by tools/build_skills.py from the project skill map(s) — do not edit by hand. IDs + names + prerequisites + mistake tags only.\n')
        f.write('var SKILLMAP_ = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'Skills.gs: {len(rows)} sub-skills in {len(set(r["skill"] for r in rows))} skills · {out["version"]}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
