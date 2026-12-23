/**
 * Math Gym — #239 timing of "next question" (Minh 17/12: "sometimes the app takes forever to load the next question,
 * especially in Practice with teacher"). The page tells how long Next took and which way the question came:
 *   held   = it came with the save (shown at once) · peek = shown at once from the peek while the save was still on its way
 *   save   = Next waited for the save that brings it · server = Next asked the server (a cold pick)
 * Rows go to Perf_Log (timing only, no answers, no names, last 5 000 rows — Data.gs perfLog_), and the last one of a student in
 * a Practice with teacher shows on the teacher's Control ("Next took 7.8 s (waited for the save)").
 */
var PERF_PATHS_ = { held: 1, peek: 1, save: 1, server: 1 };
/** Browser call (student page, fire and forget): {fn: 'next', ms, path, scope, session}. No lock, cache only. */
function perfNote(code, d) {
  d = d || {};
  var st = requireStudent_(code), c = normCode_(st.student_code), ms = Math.max(0, Math.min(600000, Math.round(Number(d.ms) || 0)));
  if (d.fn === 'swap') { perfLog_({ role: 'page', fn: 'swap', ms: 0, lock_ms: 0, path: String(d.path || '').replace(/[^\w .:-]/g, ' ').slice(0, 30), session: String(d.session || '').slice(0, 40) }); return { ok: true }; }   // #265 (#253 review 17) a question replaced on screen (should never happen): counted in Perf_Log
  if (d.fn === 'unhandled') { perfLog_({ role: 'page', fn: 'unhandled', ms: 0, lock_ms: 0, path: String(d.note || '').replace(/[^\w .:,'()\/-]/g, ' ').slice(0, 80), session: '' }); return { ok: true }; }   // #257 (#253 review 20) a silent page error
  var path = PERF_PATHS_[String(d.path)] ? String(d.path) : 'other', scope = /^(teacher|hw|practice set|practice|review)$/.test(String(d.scope)) ? String(d.scope) : 'practice';
  perfLog_({ role: 'page', fn: 'next', ms: ms, lock_ms: 0, path: scope + ' · ' + path, session: String(d.session || '').slice(0, 40) });
  if (scope === 'teacher') try { CacheService.getScriptCache().put('msb_nx_' + c, JSON.stringify({ ms: ms, path: path, at: nowIso_().slice(11, 16) }), 3600); } catch (e) {}
  return { ok: true };
}
/** For Control (tsLive): the student's last Next in this practice, or null. */
function perfNextOf_(code) {
  try { var v = CacheService.getScriptCache().get('msb_nx_' + normCode_(code)); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
