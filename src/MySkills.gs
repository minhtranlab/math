/**
 * MSB — My skills (idea copied from SAT Math Lib My skills v3, satmath@ee1484a MySkills.gs; per SUB-SKILL here).
 * The student always sees how good they are now: for every sub-skill of their path a 9-block ladder
 *   E E E · M M M · H H H  then Solid  — position = Progress.gs replay (3 × level + steps; ½ step = half block; Solid = 9)
 * + first-try % over the last `ms_window_days` (all kinds of practice, n answers) + this week's gain = position now − position
 * at the end of the day 7 days ago (same replay, cut there; shown only when > 0). Grouped by skill with "x of y solid".
 * Only this student's rows go into the payload (no keys, no codes, nobody else).
 */

function mySkills(code) {
  cachedReads_();
  var st = requireStudent_(code); hwPostIfPending_([st.student_code]);
  return mySkillsOf_(normCode_(st.student_code));
}

function mySkillsOf_(c) {
  var s = getSettings_(), now = Date.now(), win = (Number(s.ms_window_days) || 60) * 86400000;
  var weekAgo = new Date(fmtDate_(new Date(now - 7 * 86400000), 'yyyy-MM-dd') + 'T23:59:59+07:00').getTime();
  var att = dataFilter_(TAB.ATTEMPTS, function (a) { return normCode_(a.student_code) === c && clean_(a.status) === 'done'; });
  // #46 (BRAIN §5 #73): every practised sub-skill + the path ones ("From your teacher"), skill-map order, grouped by skill
  var idx = skillIdx_(), live = liveBySub_(), onPath = {}, want = {};
  pathSubskills_(c).forEach(function (u) { onPath[u] = 1; want[u] = 1; });
  att.forEach(function (a) { var u = clean_(a.subskill); if (u && idx.sub[u] && clean_(a.result) !== 'key_skip') want[u] = 1; });
  var subs = Object.keys(want).sort(function (a, b) { return (idx.order[a] || 999) - (idx.order[b] || 999); });
  var skills = [], byId = {};
  subs.forEach(function (u) {
    var k = idx.subOf[u], K = byId[k]; if (!K) { K = byId[k] = { id: k, name: skillName_(k), n: 0, solid: 0, subs: [] }; skills.push(K); }
    var p = progressOf_(c, u), recent = att.filter(function (a) { return clean_(a.subskill) === u && now - toMs_(a.finished_at) <= win; });
    var r1 = recent.filter(function (a) { return isYes_(a.try1_correct); }).length;
    var then = progressOf_(c, u, weekAgo), gain = Math.round((p.position - then.position) * 2) / 2;
    K.n++; if (p.solid) K.solid++;
    K.subs.push({ id: u, name: subskillName_(u), level: p.level, steps: p.steps, need: p.need, solid: p.solid, position: p.position, label: progressLabel_(p),
                  status: p.status, ft_n: recent.length, ft_pct: recent.length ? Math.round(100 * r1 / recent.length) : null,
                  gain: gain > 0 ? gain : 0, n_live: live[u] || 0, khan: khanStudent_(u), n_ex: nExamples_(u), from_teacher: !!onPath[u] });
  });
  var all = []; skills.forEach(function (k) { all = all.concat(k.subs); });
  var gains = all.reduce(function (t, x) { return t + x.gain; }, 0);
  return { ok: true, skills: skills, week_gain: gains, n_solid: all.filter(function (p) { return p.solid; }).length, n: all.length };
}
