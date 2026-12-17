#!/usr/bin/env python3
"""#219b made-up fixture batch FXG (public repo: every qid starts with FX, nothing from any book or real bank).
python3 tests/make_fixtures_219b.py → tests/fixtures/library_219b/questions/FXG.json (+ FX1 copied for the rest of the app)."""
import json, os, shutil
here = os.path.dirname(os.path.abspath(__file__))
subs = ['TRIG.RT.LABEL', 'TRIG.RT.RATIO', 'TRIG.RT.SIDE_NUM', 'TRIG.RT.SIDE_DEN', 'TRIG.RT.ANGLE', 'TRIG.RT.CALC', 'TRIG.BR.READ', 'TRIG.CS.ARC', 'TRIG.MIX.RT']
qs, k = [], 0
def item(qid, sub, diff, lv, group=None):
    t = {"topic": "TRIG", "skill": '.'.join(sub.split('.')[:2]), "subskill": sub, "difficulty": diff, "level": lv}
    if sub.startswith('TRIG.MIX'): t["components"] = ["TRIG.RT.SIDE_NUM"]
    q = {"qid": qid, "batch": "FXG", "source": {"set": "FXG", "note": "made-up fixture"}, "type": "mcq",
         "stem_html": "<p>Made-up " + sub + " " + diff + str(lv) + ": pick A.</p>", "figures": [],
         "choices": [{"label": "A", "html": "yes", "mistake_type": ""}, {"label": "B", "html": "no", "mistake_type": ""}],
         "key": "A", "accepted": [], "answer": {"round": "", "unit": ""}, "wrong_answers": [], "tags": t,
         "params": None, "seed": None, "hint_html": "<p>Made-up hint.</p>", "hint_status": "reviewed", "solution_html": "",
         "status": "keep", "version": "A", "version_of": None, "code": qid.replace('-', '')}
    if group: q["group"] = group
    return q
for sub in subs:
    for d in 'EMH':
        for lv in (1, 2, 3):
            for r in (1, 2):
                k += 1; qs.append(item('FX-G%03d' % k, sub, d, lv))
for o in (1, 2, 3):                                                   # one multi-part problem (3 parts) in TRIG.RT.CALC
    k += 1; qs.append(item('FX-G%03d' % k, 'TRIG.RT.CALC', 'M', 2, {"id": "FXGG-1", "order": o, "of": 3, "part": "(%s)" % 'abc'[o - 1]}))
out = os.path.join(here, 'fixtures', 'library_219b', 'questions')
os.makedirs(out, exist_ok=True)
json.dump({"batch": "FXG", "title": "Made-up fixtures #219b", "source_type": "fixture", "schema": "msb.q/0.1", "live_default": "Yes", "questions": qs},
          open(os.path.join(out, 'FXG.json'), 'w'), indent=1)
shutil.copy(os.path.join(here, 'fixtures', 'library', 'questions', 'FX1.json'), os.path.join(out, 'FX1.json'))
print(len(qs), 'items')
