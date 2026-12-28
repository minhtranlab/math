/**
 * MSB — texts written into the Sheet on every deploy: README (one line per tab), Dictionary (tab · column · meaning),
 * Settings meanings. English (the app is English; chats with Minh are Vietnamese).
 */

var SETTING_MEANINGS_ = {
  app_name: 'Name shown in the app.',
  teacher_code: 'Teacher sign-in code (type it here; never in any file). At least 4 characters.',
  max_tries: 'Tries per question. After the last wrong try the answer is shown and the question goes to the review list.',
  right_fast_credit: '(old step rule, not used since v0.32.0 #189) Step credit: right on the 1st try and in time (time ≤ slow_above_sec of Time_Norms).',
  right_slow_credit: '(old step rule, not used since v0.32.0 #189) Step credit: right on the 1st try but slow.',
  right_try2_credit: '(old step rule, not used since v0.32.0 #189) Step credit: right on the 2nd try (0 = stay).',
  wrong_credit: '(old step rule, not used since v0.32.0 #189) Step credit: wrong twice (0 = stay; never moves down).',
  steps_to_move_up: '(old step rule, not used since v0.32.0 #189) Steps needed at a level (E or M) to move up one level.',
  steps_to_solid: '(old step rule, not used since v0.32.0 #189) Steps needed at H for the sub-skill to be "Solid".',
  start_level: '(old step rule, not used since v0.32.0 #189) Level a new sub-skill starts at (E / M / H).',
  hint_counts: 'No = a hint never changes the step (every hint is still logged in Hints).',
  fallback_target_sec: 'Target seconds when Time_Norms has no row for a question.',
  slow_ratio: '(old step rule, not used since v0.32.0 #189) With fallback_target_sec: slow = above target × this.',
  round_length: 'Default rounding for lengths in template questions (the question always states it).',
  round_angle: 'Default rounding for angles in template questions.',
  review_after: 'When a question goes to the review list.',
  away_min_sec: 'Leaving the window shorter than this is not logged.',
  away_flag_sec: 'Leaving the window at least this long is shown to the teacher (students are never told).',
  lucky_guess_sec: 'Result report: an MCQ right on the first try faster than this (s) is listed as "Could be a lucky guess" (the score is unchanged).',
  leave_flag_sec: 'Assignments: a leave of the window at least this long counts in the teacher\'s "Left" line (shorter ones are grey). Students are never told.',
  ms_window_days: 'My skills: first-try % counts the answers of the last n days.',
  class_max_tries: 'Practice with teacher: tries before the answer is shown.',
  desmos_api_key: 'Desmos calculator API key (empty = the Desmos demo key). Type it here only.',
  mcq_shuffle: 'on = every student gets the choices of a multiple-choice question in an own order (always the same for that student and question; choices tied to letters on a figure stay). off = the order of the question file.',
  mcq_max_tries: 'Assignments: multiple-choice tries in total (the first try + fixes). Typed answers: unlimited fixes.',
  ask_note_max: 'Ask teacher: longest note (characters).',
  autosave_sec: 'Assignments: the open set is saved at least this often (and after every answer).',
  mistake_types: 'Teacher mistake types for tagging wrong answers, separated by ";" (dropdown order). The sub-skill\'s own tags from the skill map are listed too.',
  time_fast_ratio: '#189 FAST = right on the 1st try with time ≤ the question\'s norm (Time_Norms target_sec) × this.',
  time_normal_ratio: '#189 NORMAL = time ≤ norm × this; SLOW = slower.',
  pts_steady_fast: '#189 points (0–9 score) for a FAST right first try — Practice, homework, sets, Practice with teacher in Steady.',
  pts_steady_normal: '#189 points for a NORMAL right first try (Steady).',
  pts_steady_slow: '#189 points for a SLOW right first try (Steady).',
  pts_stretch_fast: '#189 points for a FAST right first try in a Practice with teacher in Stretch.',
  pts_stretch_normal: '#189 points for a NORMAL right first try (Stretch).',
  pts_stretch_slow: '#189 points for a SLOW right first try (Stretch).',
  pts_wrong: '#189 points taken for a wrong answer (wrong on every try) at or below the level served. Above it: 0.',
  max_loss_per_day: '#189 a sub-skill loses at most this many points per calendar day (all modes together).',
  group_max_points: '#189 a multi-part question gives at most this many points in total.',
  accuracy_last_n: '#189 accuracy check: the last n answers at the level served.',
  accuracy_ratio: '#189 the score may cross into the next level only if at least this share of those answers were right on the 1st try (e.g. 2/3).',
  accuracy_min_steady: '#189 fewest answers at a level before crossing (Steady).',
  accuracy_min_stretch: '#189 fewest answers at a level before crossing (Stretch).',
  help_wrongs_per_day: '#189 this many wrongs on one sub-skill in one day → "needs help" on Control and the student profile (cleared by the next right first try).',
  goal_cap_mult: '#219b Daily goal: a set is at most this many × the goal (questions owed above it are counted as missed for the teacher).',
  goal_start_hour: '#219b Daily goal: the hour (Asia/Saigon) a new period starts — 0 = midnight.',
  code_version: 'Code version the Sheet was last updated for.'
};

var TAB_TEXT_ = [
  ['README', 'How to read this Sheet (written by the app on every deploy).'],
  ['Settings', 'Every number the app uses. Change the value column only.'],
  ['Students', 'One row per student. student_code = the code they sign in with. active = Yes / No.'],
  ['Classes', 'One row per class (optional for the pilot).'],
  ['Skills', 'The skill map: topic → skill → sub-skill (written from the skill map on each deploy). Set active = No to hide a sub-skill.'],
  ['Paths', 'One row per tick: student_code + target_type (skill / subskill) + target_id (an ID from Skills). This is what the student practises.'],
  ['Skill_Status', 'Per student × sub-skill summary (#189: position = the 0–9 score S, reached = the highest level R, level = the level served now, needs_help, history). Rebuilt after every answer from Attempts + Level_Overrides + Practice-with-teacher start levels.'],
  ['Level_Overrides', 'Teacher changes of a level (E / M / H / solid) for one student × sub-skill. The latest wins from its time on.'],
  ['Attempts', 'One row per question a student opened. result: right_1 / right_2 / wrong_2. step_credit = pilot progression.'],
  ['Tries', 'One row per try (answer, right or wrong, mistake type of the chosen wrong answer, seconds).'],
  ['Hints', 'One row per press of the Hint button.'],
  ['Review', 'Questions a student got wrong twice (status open) — explain them next lesson. cleared = right on the 1st try later.'],
  ['Questions', 'One row per question of the library (NO question text). A key typed here wins over the file. status live / hold / excluded.'],
  ['Batches', 'One row per question file on Drive. live = Yes switches the whole file on.'],
  ['Item_Overrides', 'Teacher changes to one question (difficulty or status) — the files are never edited by hand.'],
  ['Time_Norms', 'Seconds per difficulty and answer type (#189: target_sec = the norm; FAST ≤ norm, NORMAL ≤ norm × time_normal_ratio, SLOW above). qtype: mcq, num, proof_fill, mixed (Mixed sub-skills).'],
  ['Teacher_Sessions', 'One row per "Practice with teacher" the teacher assigned: the student, its sub-skills, start level, where to begin, the next question the teacher chose (Assign next), open / closed.'],
  ['Assignments', 'One row per assignment the teacher published (#8): title, to a student or a class, the frozen list of questions, from / due, status published / closed / deleted.'],
  ['Sets', 'One row per student × assignment: their copy of the question list, state while working (autosaved), First Try and Best Score after Submit.'],
  ['Responses', 'One row per question of a submitted set: first try (graded on Submit), fixes (best_correct, n_tries, locked), mistake type (auto from the wrong choice; teacher tag).'],
  ['Asks', 'One row per "Ask teacher" (assignment or practice question): note, open / resolved.'],
  ['Practice_Sets', 'One row per practice set a student started from Home (#46): the ticked sub-skills, 5 / 10 / 20 questions, open / done, right on the 1st try.'],
  ['Goals', 'One row per Daily goal (#219b): how many questions, how often (days), topics (Recommended / ticked skills), to a student or a class, from / to, status; versions = every change (each from the next period).'],
  ['Perf_Log', 'Timing only (#239), the last 5 000 rows: date, page or server (role), call (fn), ms, ms waited for the lock, which way the next question came (path), session. No answers, no names.'],
  ['Goal_Periods', 'One row per Daily goal × student × period (#219b): size (goal + owed, at most 3 × goal), owed in / out, answered, the set, done / partial / missed / paused / open.'],
  ['Dictionary', 'Every column of every tab and what it means.']
];

var DICT_ = {
  Attempts: { attempt_id: 'ID of this question opening', kind: 'practice / sample / review', scope: 'what the student chose: path, sub:<ID>, review',
              result: 'right_1 = right on try 1 · right_2 = right on try 2 · wrong_2 = wrong twice (answer shown)', pace: 'fast / normal / slow (#189; older rows: in_time / slow) — try 1 right only',
              step_credit: '#189 points this answer added to the 0–9 score (older rows: the old step credit)', hint_used: 'Yes if the Hint button was pressed' },
  Responses: { try1_correct: '1 = right on the first try (Submit)', best_correct: '1 = right now (first try or a fix)', locked: '1 = no MCQ tries left',
               mistake_auto: 'tag of the wrong first answer (from the question file)', mistake_type: 'teacher tag (Settings mistake_types or a skill-map tag)',
               attempt_id: 'the Attempts row of the first try (path step credit, same rule as Practice)',
               left_n: 'times the student left the window on this question (≥ 2 s; silent, teacher only)', left_sec: 'seconds away in total on this question',
               left_max_sec: 'longest single leave (s)', left_warn: '1 = left ≥ leave_flag_sec, then answered right' },
  Sets: { state_json: 'answers + current question while working (autosave)', first_try: 'right on the first try', best_score: 'right after fixes',
          post_done: 'when the rest of Submit was saved (Tries, Attempts = step credit, Review, Skill_Status); empty = still to do',
          leave_log: 'silent log of leaving the window: [{q: question no (0 = Check Your Work), s: seconds, a: answer when leaving}] (teacher only)' },
  Asks: { kind: 'assignment / practice', status: 'open / resolved (Done ✓) / withdrawn', resolved_by: 'teacher (Done ✓) / tag (a mistake type was set)' },
  Tries: { try_no: '1 or 2', mistake_type: 'tag of the wrong choice / wrong value (from the question file)', client_said: 'what the browser showed (Yes/No); differs from correct only if something is wrong', answer_shown: 'multiple choice: the letter the student saw (answer = the letter in the question file); empty = answered before 28/12/2026' },
  Students: { path_on: '#79 No = the path is off (Home shows every topic); empty / Yes = on',
              path_filter: '#92 empty = every question · 0580:Extended = only 0580 items (Core + Extended) · 0580:Core = only 0580 Core items (Home, Continue, sets, My path, picking) · #98 …|notes = also the questions in his paper notes' },
  Skill_Status: { position: '#189 the score S 0–9 (bands E 0–3, M 3–6, H 6–9, Solid 9; 8.5 after a Solid = still Solid)', reached: '#189 the highest level reached (E / M / H / Solid); never goes down', level: 'the level served now (one lower while the score dips under the floor)', steps: 'points inside the band served', needs_help: '#189 Yes = 3+ wrongs in one day, no right first try since' },
  Teacher_Sessions: { mode: '#189 steady / stretch (older revise / master = steady) · #287 learn = Learn new (teacher\'s example, then the student)', n_per_point: '#287 Learn new: right first tries per sub-skill before the next one', learn: '#287 Learn new: whose turn, the sub-skill now, the ones done (written by the app)', levels: '#287 Level up: the level of a sub-skill in this practice (written by the app)', level: 'start level; #189 M or H = a floor for every ticked sub-skill', filter: '#92 like Students.path_filter: this practice uses only those items (empty = every question)' },
  Paths: { target_type: 'skill or subskill', target_id: 'an ID from Skills (e.g. TRIG.RT or TRIG.RT.SIDE_NUM)', active: 'No = removed from the path (row kept)' },
  Questions: { exam: '#92 0580 = a Cambridge 0580 past-paper item (private; never shown to students)', tier: 'Core / Extended', paper_ref: 'year series paper Q part (teacher only)', pack: '#98 Minh\'s notes pack(s) of a 0580 item (24 or 24,25)', in_notes: '#98 the item is in his paper notes (pack name) → left out of homework / path unless "Include notes questions"', type: 'mcq / num', round: 'rounding rule of a numeric answer: 3sf, 1dp, int, exact', hint_status: 'reviewed / draft (draft = never live)' }
};

function syncSheetTexts_() {
  var lines = [APP_NAME + ' — data Sheet (private). Version ' + APP_VERSION, '', 'Tabs:'].concat(TAB_TEXT_.map(function (t) { return t[0] + ' — ' + t[1]; }))
    .concat(['', 'Rules: one row = one record · never move or rename columns (new ones are added at the end) · no formulas in data tabs ·',
             'question text and answer keys live only in the private Drive folder "MSB - Library" · after editing with another tool open <app link>?flush=1']);
  dataWriteText_(TAB.README, lines);
  var rows = [];
  TABS_.forEach(function (t) {
    if (!t[1]) return;
    var d = DICT_[t[0]] || {};
    t[1].forEach(function (c) { rows.push({ tab: t[0], column: c, meaning: d[c] || '', example: '' }); });
  });
  dataRewrite_(TAB.DICTIONARY, function () { return false; }, rows);
  return 'texts: README ' + lines.length + ' lines, Dictionary ' + rows.length + ' rows';
}
