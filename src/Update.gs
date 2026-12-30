/**
 * MSB — Sheet update after a new version (SAT Math Lib / Test Zone pattern). Runs once per deploy (stamp = APP_VERSION +
 * APP_BUILD, the commit id the Action writes into Code.gs). Each step is safe to repeat:
 *   tabs → settings → texts → time norms → skills (seed from the skill map, re-runnable) → library → check → cache
 * #296 it runs in PARTS: Google stops a call after 6 minutes and the library grows. A call works for about 2½ minutes, keeps
 * its place (script property msb_update_at) and answers "part …"; tools/after_deploy.sh calls again until "done".
 * Then Settings row `code_version` = the stamp. Who starts it: (1) the GitHub Action opens <web app>?update=1;
 * (2) fallback: run updateAfterNewVersion in the Apps Script editor (also the one-time authorization).
 */
var UPDATE_SETTING = 'code_version';
var UPDATE_PREFIX = 'MSB update: ';

function stamp_() { return APP_VERSION + ' · ' + APP_BUILD; }

/** #97 the answer names the build FIRST ("MSB update: done · build f0cdafb · v0.22.1 (…)") so the Action can check, within its
 *  first 400 characters, that this answer came from the version it just deployed (an old one may still answer for a while). */
function runUpdateIfNeeded_() {
  var tail = ' · build ' + APP_BUILD + ' · ' + APP_VERSION;
  var lock = scriptLock_(20000, true);
  if (!lock) return UPDATE_PREFIX + 'busy (another update is running)' + tail;
  try {
    if (String(currentStamp_().value) === stamp_()) return UPDATE_PREFIX + 'already up to date' + tail;
    return UPDATE_PREFIX + doUpdate_().status + tail;
  } finally { lock.releaseLock(); }
}

/** Editor (owner): always runs. Also the function Minh runs once to give the app its permissions. */
function updateAfterNewVersion() {
  requireEditor_();
  var lock = scriptLock_(30000);
  try { var r = doUpdate_(); console.log(r.line + (r.part ? '\n→ NOT FINISHED: run updateAfterNewVersion again.' : '')); } finally { lock.releaseLock(); }
}
/** Editor: seed / re-seed the Skills tab from Skills.gs only (after a new skill map). */
function reseedSkills() { requireEditor_(); _forceFresh = true; console.log(syncSkills_()); }

function currentStamp_() {
  try { return dataFind_(TAB.SETTINGS, function (r) { return String(r.key).trim() === UPDATE_SETTING; }) || { _row: 0, value: '' }; }
  catch (e) { return { _row: 0, value: '' }; }
}

var UPDATE_PLACE_ = 'msb_update_at', UPDATE_PART_MS_ = 150000, UPDATE_STEP_MIN_MS_ = 20000;
function updatePlace_() { try { var p = JSON.parse(PropertiesService.getScriptProperties().getProperty(UPDATE_PLACE_) || 'null'); return p && p.stamp === stamp_() && p.done ? p : { stamp: stamp_(), done: {}, parts: 0 }; } catch (e) { return { stamp: stamp_(), done: {}, parts: 0 }; } }
function updatePlaceSet_(p) { try { var pr = PropertiesService.getScriptProperties(); if (p) pr.setProperty(UPDATE_PLACE_, JSON.stringify(p)); else pr.deleteProperty(UPDATE_PLACE_); } catch (e) { console.warn('update place not kept: ' + e); } }

/** A step returns a text, or { left: n, msg } when it is not finished (left > 0 → this part ends, the next call goes on with it).
 *  A step that is done is not repeated by the next part of the same version. */
function doUpdate_() {
  var t0 = Date.now(), timeLeft = function () { return UPDATE_PART_MS_ - (Date.now() - t0); };
  var steps = [['tabs', ensureTabs_], ['settings', ensureSettingsRows_], ['texts', syncSheetTexts_], ['time norms', ensureTimeNorms_], ['skills', syncSkills_],
               ['images', function () { return syncImages_(Math.max(UPDATE_STEP_MIN_MS_, timeLeft())); }],
               ['library', function () { return syncLibrary_({ parts: true, ms: Math.max(UPDATE_STEP_MIN_MS_, timeLeft() - 30000) }); }],
               ['examples', syncExamples_], ['paths', pathsExpand_], ['paths299', pathAdd299_], ['units', pathUnitsFill_], ['scores', rebuildStatuses_], ['check', checkSheet_], ['cache', flushTabCache_], ['index', qIndexWarm_], ['warm', function () { libIndex_(true); return 'library index: ' + Object.keys(libIndex_()).length + ' files'; }]];   // #51 warm after a deploy
  var place = updatePlace_(), notes = [], failed = 0, log = [], stop = '', ran = 0;
  place.parts = (place.parts || 0) + 1;
  _forceFresh = true; freshReads_();
  steps.forEach(function (s) {
    if (stop || place.done[s[0]]) return;
    if (ran++ && timeLeft() <= 0) { stop = 'next: ' + s[0]; return; }   // every call does at least one step
    var t1 = Date.now();
    try {
      var r = s[1](), msg = String((r && typeof r === 'object' ? r.msg : r) || '');
      log.push('[' + s[0] + ' ' + (Date.now() - t1) + ' ms] ' + msg); notes.push(msg);
      if (r && r.left > 0) { stop = s[0] + ': ' + r.left + ' left'; return; }
      place.done[s[0]] = 1;
    } catch (err) { failed++; notes.push(s[0] + ' FAILED'); log.push('[' + s[0] + '] FAILED: ' + (err && err.stack || err)); }
  });
  _forceFresh = false;
  if (stop) flushTabCache_();                                                 // the rows written so far are what the pages read until the next part
  console.log('UPDATE ' + stamp_() + ' part ' + place.parts + '\n' + log.join('\n'));
  var line = nowIso_() + ' · ' + notes.filter(String).join(' · ');
  updatePlaceSet_(stop && !failed ? place : null);
  if (failed) return { status: 'FAILED (' + failed + ' step(s), see Apps Script Executions log)', line: line, log: log };
  if (stop) return { status: 'part ' + place.parts + ' (' + stop + ')', part: true, line: line, log: log };
  writeStamp_(line + (place.parts > 1 ? ' · in ' + place.parts + ' parts' : ''));
  return { status: 'done', line: line, log: log };
}

function writeStamp_(line) {
  var cur = currentStamp_();
  var fields = { key: UPDATE_SETTING, value: txt_(stamp_()), meaning: 'Code version the Sheet was last updated for. Last run: ' + line.slice(0, 1500) };
  if (cur._row) dataUpdate_(TAB.SETTINGS, cur._row, fields); else dataAppend_(TAB.SETTINGS, [fields]);
}
