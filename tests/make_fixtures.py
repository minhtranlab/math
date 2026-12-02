#!/usr/bin/env python3
"""Made-up fixture batch FX1 for the tests (public repo: every qid starts with FX, nothing from any book or real bank).
python3 tests/make_fixtures.py → tests/fixtures/library/questions/FX1.json"""
import json, os, shutil

def item(qid, typ, sub, diff, stem, key, rnd='', unit='', choices=None, wrong=None, hint='<p>Made-up hint.</p>', hint_status='reviewed'):
    skill = '.'.join(sub.split('.')[:2])
    return {"qid": qid, "batch": "FX1", "source": {"set": "FX1", "note": "made-up fixture"}, "type": typ, "stem_html": stem, "figures": [],
            "choices": choices or [], "key": key, "accepted": [], "answer": {"round": rnd, "unit": unit}, "wrong_answers": wrong or [],
            "tags": {"topic": sub.split('.')[0], "skill": skill, "subskill": sub, "difficulty": diff, "level": 1},
            "params": None, "seed": None, "hint_html": hint, "hint_status": hint_status, "solution_html": "", "status": "keep",
            "version": "A", "version_of": None, "code": qid.replace('-', '')}

qs = [
    item("FX-001", "mcq", "TRIG.RT.LABEL", "E", "<p>Made-up: right angle at \\(Z\\). Which side is opposite angle \\(X\\)?</p>", "B",
         choices=[{"label": "A", "html": "\\(XZ\\)", "mistake_type": "opp_adj_swapped"}, {"label": "B", "html": "\\(YZ\\)", "mistake_type": ""},
                  {"label": "C", "html": "\\(XY\\)", "mistake_type": "hyp_misidentified"}]),
    item("FX-002", "num", "TRIG.RT.SIDE_NUM", "E", "<p>Made-up: hypotenuse 10 cm, angle 30°. Find the opposite side to 3 s.f.</p>", "5.00", "3sf", "cm",
         wrong=[{"value": "8.66", "mistake_type": "wrong_ratio"}]),
    item("FX-003", "num", "TRIG.RT.ANGLE", "M", "<p>Made-up: opposite 3 cm, adjacent 4 cm. Find the angle to 1 d.p.</p>", "36.9", "1dp", "°",
         wrong=[{"value": "53.1", "mistake_type": "ratio_upside_down"}]),
    item("FX-005", "mcq", "TRIG.RT.LABEL", "M", "<p>Made-up M: which side is adjacent to angle \\(X\\)?</p>", "A",
         choices=[{"label": "A", "html": "\\(XZ\\)", "mistake_type": ""}, {"label": "B", "html": "\\(YZ\\)", "mistake_type": "opp_adj_swapped"}]),
    item("FX-006", "mcq", "TRIG.RT.LABEL", "H", "<p>Made-up H: which side is the hypotenuse?</p>", "C",
         choices=[{"label": "A", "html": "\\(XZ\\)", "mistake_type": ""}, {"label": "B", "html": "\\(YZ\\)", "mistake_type": ""}, {"label": "C", "html": "\\(XY\\)", "mistake_type": ""}]),
    item("FX-007", "mcq", "TRIG.RT.LABEL", "E", "<p>Made-up E2: right angle at \\(C\\). Opposite angle \\(B\\)?</p>", "A",
         choices=[{"label": "A", "html": "\\(AC\\)", "mistake_type": ""}, {"label": "B", "html": "\\(BC\\)", "mistake_type": "opp_adj_swapped"}]),
    item("FX-004", "num", "TRIG.RT.SIDE_DEN", "E", "<p>Made-up draft item (hint not reviewed).</p>", "7", "exact", "cm", hint_status="draft"),
]
out = os.path.join(os.path.dirname(__file__), 'fixtures', 'library', 'questions', 'FX1.json')
json.dump({"batch": "FX1", "title": "Made-up fixtures", "source_type": "fixture", "schema": "msb.q/0.1", "live_default": "Yes", "questions": qs},
          open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('FX1.json:', len(qs), 'items')

# #51 Mixed fixture (made-up): tests/fixtures/library_mix = FX1 + FX6 (TRIG.MIX.RT multi-part groups, one TRIG.MIX.NR item)
def mix(qid, typ, sub, diff, stem, key, comps, g, rnd='', unit='', choices=None):
    it = item(qid, typ, sub, diff, stem, key, rnd, unit, choices)
    it['batch'] = 'FX6'; it['tags']['components'] = comps; it['group'] = g
    return it
G = lambda gid, k, n: {"id": gid, "order": k, "of": n, "part": "(%s)" % "abc"[k - 1]}
mq = [
    mix("FX-601", "num", "TRIG.MIX.RT", "M", "<p>Made-up mixed: a ramp 5 m long rises 3 m.</p><p><b>Part 1 of 3</b></p><p>Find the run.</p>", "4", ["PYTH.THM.SIDE"], G("FXG-1", 1, 3), "exact", "m"),
    mix("FX-602", "num", "TRIG.MIX.RT", "M", "<p>Made-up mixed: a ramp 5 m long rises 3 m.</p><p><b>Part 2 of 3</b></p><p>Find the angle to 1 d.p.</p>", "36.9", ["TRIG.RT.ANGLE"], G("FXG-1", 2, 3), "1dp", "°"),
    mix("FX-603", "mcq", "TRIG.MIX.RT", "M", "<p>Made-up mixed: a ramp 5 m long rises 3 m.</p><p><b>Part 3 of 3</b></p><p>Which side is the hypotenuse?</p>", "A", ["TRIG.RT.LABEL"], G("FXG-1", 3, 3),
        choices=[{"label": "A", "html": "the ramp", "mistake_type": ""}, {"label": "B", "html": "the rise", "mistake_type": ""}]),
    mix("FX-604", "num", "TRIG.MIX.RT", "H", "<p>Made-up mixed H: a kite string 20 m at 40°.</p><p><b>Part 1 of 2</b></p><p>Find the height to 3 s.f.</p>", "12.9", ["TRIG.RT.SIDE_NUM"], G("FXG-2", 1, 2), "3sf", "m"),
    mix("FX-605", "num", "TRIG.MIX.RT", "H", "<p>Made-up mixed H: a kite string 20 m at 40°.</p><p><b>Part 2 of 2</b></p><p>Find the ground distance to 3 s.f.</p>", "15.3", ["TRIG.RT.SIDE_NUM"], G("FXG-2", 2, 2), "3sf", "m"),
    mix("FX-606", "num", "TRIG.MIX.RT", "M", "<p>Made-up mixed single: a 13 m ladder, foot 5 m out. Height?</p>", "12", ["PYTH.THM.SIDE"], {"id": "FXG-3", "order": 1, "of": 1, "part": ""}, "exact", "m"),
    mix("FX-607", "num", "TRIG.MIX.NR", "M", "<p>Made-up mixed NR: sides 5 and 7, angle 60° between. Area to 3 s.f.?</p>", "15.2", ["TRIG.NR.AREA"], {"id": "FXG-4", "order": 1, "of": 1, "part": ""}, "3sf", "cm²"),
]
mdir = os.path.join(os.path.dirname(__file__), 'fixtures', 'library_mix', 'questions'); os.makedirs(mdir, exist_ok=True)
os.makedirs(os.path.join(os.path.dirname(__file__), 'fixtures', 'library_mix', 'examples'), exist_ok=True)
json.dump({"batch": "FX1", "title": "Made-up fixtures", "source_type": "fixture", "schema": "msb.q/0.1", "live_default": "Yes", "questions": qs}, open(os.path.join(mdir, 'FX1.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({"batch": "FX6", "title": "Made-up mixed fixtures (#51)", "source_type": "fixture", "schema": "msb.q/0.1", "live_default": "Yes", "questions": mq}, open(os.path.join(mdir, 'FX6.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('FX6.json:', len(mq), 'items (library_mix)')

# #57 proof_fill + a second topic (made-up): tests/fixtures/library_geo = FX1 + FX8 (GEO.ANG — 4-part IDs)
def geo(qid, typ, sub, diff, stem, key, **kw):
    it = item(qid, typ, sub, diff, stem, key, **{k: v for k, v in kw.items() if k in ('rnd', 'unit', 'choices')})
    it['batch'] = 'FX8'; it['tags'].update({"topic": "GEO", "skill": '.'.join(sub.split('.')[:3])})
    if 'proof' in kw: it['proof'] = kw['proof']
    return it
P1 = {"given": ["AB = AC", "AD bisects angle BAC"], "prove": "BD = CD",
      "statements": ["AB = AC", "∠BAD = ∠CAD", "AD = AD", None, "BD = CD"], "reasons": ["R_GIVEN", None, "R_COMMON_SIDE", "R_SAS", None],
      "blanks": [{"row": 2, "col": "reason", "key": "R_DEF_BISECTOR"}, {"row": 4, "col": "statement", "key": "S1"}, {"row": 5, "col": "reason", "key": "R_CPCTC"}],
      "options": {"reason": ["R_DEF_BISECTOR", "R_CPCTC", "R_VERT", "R_ISOS", "R_DEF_MIDPOINT", "R_ALT"],
                  "statement": [{"id": "S1", "text": "△ABD ≅ △ACD"}, {"id": "S2", "text": "△ABD ≅ △DCA"}, {"id": "S3", "text": "△ABD ≅ △ACB"}]}}
P2 = {"given": ["M is the midpoint of PQ", "∠PMR = ∠QMR = 90°"], "prove": "△PMR ≅ △QMR",
      "statements": ["PM = QM", "∠PMR = ∠QMR", "MR = MR", "△PMR ≅ △QMR"], "reasons": [None, "R_GIVEN", None, None],
      "blanks": [{"row": 1, "col": "reason", "key": "R_DEF_MIDPOINT"}, {"row": 3, "col": "reason", "key": "R_COMMON_SIDE"}, {"row": 4, "col": "reason", "key": "R_SAS"}],
      "options": {"reason": ["R_DEF_MIDPOINT", "R_COMMON_SIDE", "R_SAS", "R_SSS", "R_ASA", "R_GIVEN", "R_VERT"], "statement": []}}
# GEO1 style (#55 files): reasons and options as {id, text}; the item's own words win over the reason bank
P4 = {"given": ["KL = KN", "ML = MN"], "prove": "△KLM ≅ △KNM",
      "statements": ["KL = KN", "ML = MN", "KM = KM", "△KLM ≅ △KNM"],
      "reasons": [{"id": "R_GIVEN", "text": "Given"}, {"id": "R_GIVEN", "text": "Given"}, None, {"id": "R_SSS", "text": "SSS"}],
      "blanks": [{"row": 3, "col": "reason", "key": "R_COMMON_SIDE"}],
      "options": {"reason": [{"id": "R_COMMON_SIDE", "text": "Shared side (made-up wording)"}, {"id": "R_SAS", "text": "SAS"}, {"id": "R_VERT", "text": "Vertical angles are equal"}, {"id": "R_ISOS", "text": "Base angles of an isosceles triangle are equal"}], "statement": []}}
gq = [
    geo("FX-804", "proof_fill", "GEO.ANG.CONG.HIDDEN", "M", "<p>Made-up kite KLMN with KL = KN and ML = MN. Prove △KLM ≅ △KNM. Choose the missing reason.</p>", "R_COMMON_SIDE", proof=P4),
    geo("FX-801", "proof_fill", "GEO.ANG.PROOF.CPCTC", "M", "<p>Made-up proof: AB = AC and AD bisects angle BAC, with D on BC. Prove BD = CD.</p>", "R_DEF_BISECTOR|S1|R_CPCTC", proof=P1),
    geo("FX-802", "proof_fill", "GEO.ANG.PROOF.CONG", "E", "<p>Made-up proof: M is the midpoint of PQ and MR ⟂ PQ. Prove the triangles congruent.</p>", "R_DEF_MIDPOINT|R_COMMON_SIDE|R_SAS", proof=P2),
    geo("FX-803", "num", "GEO.ANG.PAR.ANGLES", "E", "<p>Made-up: two parallel lines, a corresponding angle is 65°. Find x.</p>", "65", rnd="exact", unit="°"),
]
gdir = os.path.join(os.path.dirname(__file__), 'fixtures', 'library_geo', 'questions'); os.makedirs(gdir, exist_ok=True)
os.makedirs(os.path.join(os.path.dirname(__file__), 'fixtures', 'library_geo', 'examples'), exist_ok=True)
json.dump({"batch": "FX1", "title": "Made-up fixtures", "source_type": "fixture", "schema": "msb.q/0.1", "live_default": "Yes", "questions": qs}, open(os.path.join(gdir, 'FX1.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({"batch": "FX8", "title": "Made-up geometry + proof_fill fixtures (#57)", "source_type": "fixture", "schema": "msb.q/0.1", "live_default": "Yes", "questions": gq}, open(os.path.join(gdir, 'FX8.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('FX8.json:', len(gq), 'items (library_geo)')

# #61 answer type "range" + skill map `calculator` (made-up): tests/fixtures/library_stat = FX1 + FX9 (STAT, 3-part IDs)
def stat(qid, sub, diff, stem, key, **kw):
    it = item(qid, 'num', sub, diff, stem, key, **{k: v for k, v in kw.items() if k in ('rnd', 'unit')})
    it['batch'] = 'FX9'; it['tags'].update({"topic": "STAT", "skill": '.'.join(sub.split('.')[:2])})
    if 'answer' in kw: it['answer'].update(kw['answer'])
    return it
sq = [
    stat("FX-901", "STAT.GRA.CUMFREQ", "M", "<p>Made-up cumulative frequency curve. Read the median time.</p>", "24", unit='min', answer={"type": "range", "range": [23, 25]}),
    stat("FX-902", "STAT.GRA.CUMFREQ", "E", "<p>Made-up curve. Read the lower quartile.</p>", [41, 43], answer={"type": "range"}),
    stat("FX-903", "STAT.SPR.SD", "M", "<p>Made-up list 2, 4, 4, 4, 5, 5, 7, 9. Find the population standard deviation σx.</p>", "2", rnd='2sf'),
    stat("FX-904", "STAT.CEN.LIST", "E", "<p>Made-up list 3, 5, 7. Find the mean.</p>", "5"),
    # #63: "%" stripped like "°"; lists unordered unless answer.ordered = true
    stat("FX-905", "STAT.SPR.IQR", "M", "<p>Made-up list. Write Q1 and Q3 in order (Q1 first).</p>", "4, 9", answer={"type": "list", "ordered": True}),
    stat("FX-906", "STAT.SPR.IQR", "M", "<p>Made-up list. Write the two modes.</p>", "4, 9", answer={"type": "list"}),
    stat("FX-907", "STAT.SPR.IQR", "E", "<p>Made-up survey. What percentage said yes?</p>", "40", unit='%'),
]
sdir = os.path.join(os.path.dirname(__file__), 'fixtures', 'library_stat', 'questions'); os.makedirs(sdir, exist_ok=True)
os.makedirs(os.path.join(os.path.dirname(__file__), 'fixtures', 'library_stat', 'examples'), exist_ok=True)
json.dump({"batch": "FX9", "title": "Made-up statistics (#61 tests)", "source_type": "made_up", "schema": "msb.q/0.1", "live_default": "Yes", "questions": sq}, open(os.path.join(sdir, 'FX9.json'), 'w'), indent=1, ensure_ascii=False)
shutil.copy(os.path.join(gdir, 'FX1.json'), os.path.join(sdir, 'FX1.json'))
shutil.copy(os.path.join(gdir, '..', 'examples', 'FXEX.json'), os.path.join(sdir, '..', 'examples', 'FXEX.json'))
print('FX9.json:', len(sq), 'items (library_stat)')
