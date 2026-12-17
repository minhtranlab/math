/**
 * MSB — #215 speed (Minh 10/12, Tony's lesson: "every click waits"). The heavy read-only browser calls keep their names
 * here and run their real work (…0_) behind the whole-answer cache of Data.gs (resultCached_): a screen whose data has not
 * changed since it was last made comes back from CacheService without reading the snapshots or replaying the scores.
 * Refresh (fresh = true) always computes. Writes are never cached. The browser keeps its own last copy too (Api.html, SWR).
 */
function rcT_(name, code, fresh, args, inner) {
  if (fresh) return inner();
  cachedReads_(); requireTeacher_(code);
  return resultCached_(name, args, inner);
}
function teacherHome(code, fresh, part) { return rcT_('teacherHome', code, fresh, [part || ''], function () { return teacherHome0_(code, fresh, part); }); }
function teacherPathData(code, fresh) { return rcT_('teacherPathData', code, fresh, [], function () { return teacherPathData0_(code, fresh); }); }
function teacherGrid(code, fresh) { return rcT_('teacherGrid', code, fresh, [], function () { return teacherGrid0_(code, fresh); }); }
function studentProfile(code, student, fresh) { return rcT_('studentProfile', code, fresh, [normCode_(student), goalToday_()], function () { return studentProfile0_(code, student, fresh); }); }
function studentSummary(code, student, opts) { return rcT_('studentSummary', code, false, [normCode_(student), opts || {}], function () { return studentSummary0_(code, student, opts); }); }
function tsHome(code, fresh) { return rcT_('tsHome', code, fresh, [], function () { return tsHome0_(code, fresh); }); }
function hwList(code, fresh) { return rcT_('hwList', code, fresh, [goalToday_()], function () { return hwList0_(code, fresh); }); }
function asksInbox(code, fresh, showDone) { return rcT_('asksInbox', code, fresh, [!!showDone], function () { return asksInbox0_(code, fresh, showDone); }); }
function goOver(code, target, scope, fresh) { return rcT_('goOver', code, fresh, [target || '', scope || ''], function () { return goOver0_(code, target, scope, fresh); }); }
/** Student screens: the sign-in check runs every time (a locked or changed code is never served from the cache). */
function homeData(code) { cachedReads_(); requireStudent_(code); return resultCached_('homeData', [normCode_(code), goalToday_()], function () { return homeData0_(code); }); }   // #219b + the goal day: a new period = a new answer
function mySkills(code) { cachedReads_(); requireStudent_(code); return resultCached_('mySkills', [normCode_(code)], function () { return mySkills0_(code); }); }
