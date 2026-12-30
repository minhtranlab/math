#!/usr/bin/env bash
# Every suite (made-up fixtures only) = what the GitHub Action runs before deploying. Stops at the first failure.
set -euo pipefail
cd "$(dirname "$0")"
bash setup.sh
run() { echo "::group::$*"; env "$@"; echo "::endgroup::"; }
run node no_leak_test.js     # public repo holds no question data / keys / codes / secrets
run node structure_test.js   # one data layer + TAB constants, one api.js, light only, site noindex
run node grade_test.js       # numeric + MCQ rules, browser copy = server code
run node server_test.js      # update + skills seed (re-runnable), login, one question, 2 tries, re-grade, review, hints, step, path, teacher
run node progress_test.js    # #7 levels E→M→H→Solid (replay), picking by level, home next, assign path, grid, override, My skills, final-answer time + away log
run node teacher_session_test.js  # #9 v2 Practise with teacher: assign, scope + level, begin, 3 tries, Live on demand, typing cache, Assign next once, close
run node teacher_e2e_test.js      # #9 v2 browser: assign → top card → Live + Refresh (no auto) → Show answer, pen, More space, Snapshot, calculator, notes → Assign next
run node homework_test.js         # #8 assignments: builder pick (E/M/H spread, new first, fill, swap queue), publish, card, autosave + live copy, submit = First Try, step credit, Review, fix (MCQ 3 total, typed unlimited, lock), history, ask (set + practice), inbox, go over priority, tagging, class target, close / delete
run node homework_e2e_test.js     # #8 browser: build + swap + publish → set (navigation, autosave, reload, ask, Check Your Work, submit) → result → fix (instant) → history → open; teacher list, go over (Show answer, tag), asked inbox
run node khan_e2e_test.js        # #16 Learn on Khan (students: one video + one exercise or the article; teacher-only links on the teacher side), source line, Swap level tag
run node t19_server_test.js       # #19 homework leave log (silent, teacher Left line + ⚠, leave_flag_sec), teacher tags shown to students, grid Mistake (teacher), Asked times + Done ✓ + Show done, app_name Math Gym
run node t19_e2e_test.js          # #19 browser: pen bar (colours right, highlighters under ink, lasso Select / drag / Delete / Undo, More space), Notes math, highlight toolbar (student / teacher), leave log silent, tags on result / history / Open, Asked Done ✓, site manifest
run node t20_server_test.js       # #20 result report (sub-skill bars, tips + Khan, types incl. lucky guess, time + S/R, try badge 2/3) for assignments + practice summaries; My history practice days; teacher try counts
run node t20_e2e_test.js          # #20 browser: practice summary + assignment result report, hidden practice line → Practice, try badges in result / Live / Status grid / Go over
run node t23_server_test.js       # #23 examples: Drive examples/ folder, student view (steps, answer, mistake; no source), teacher view (no steps/answer; source), n_ex everywhere, none in assignments
run node t23_e2e_test.js          # #23 browser: Example screen step by step, Example box + See example panel, teacher view from Assign path + Live, logo + site icons
run node t35_speed_test.js        # #35 speed: Sheet reads per call, one getDataRange per tab, snapshots for small tabs (+ hand edit seen), Practice next question with the save (+ replaced if never started), none in Practise with teacher
run node t42_session_test.js       # #42 Up next (3, Change / Swap), until right / Show answer / Skip, first try only (right_later), Skip — key problem (Asked + own line), Present after Close = summary
run node t42_speed_test.js         # #42 speed 2: answer tabs from the snapshot the writer leaves after flush; snapshot === Sheet after 35 writing calls; open / Refresh = 0 Sheet reads; onEdit / ?flush
run node t36_grade_test.js        # #36 list / pi_expr / pi_list grading + cm³ h min s (made-up; the real TRIG4/5 cases run outside the repo)
run node t36_e2e_test.js          # #36 browser: list box, π box (MathQuill + π button, commas end a fraction), units, teacher sees the text, assignment, See example closes
run node t45_profile_test.js       # #45 Student profile: one read-only call (header, skills, go over, activity, log, mistakes), Edit, Change code keeps every row
run node t45_e2e_test.js          # #45 browser: "Su" is a link on every teacher page → profile; folds, filters, summaries, buttons, Change code; iPad + phone
run node t46_server_test.js       # #46 practice sets (tick + 5/10/20, mixed, result after n, Continue), Practice tree, My skills / history, ★ labels, sample-question preview, First question variety, code changed
run node t46_e2e_test.js          # #46 browser: SML look — Home (one highlighted box, tree, Start bar), test shell, Your Results, teacher preview panel, Present (full-screen ink, Example panel), code changed; iPad + phone
run node t47_server_test.js       # #47 smart picking (rank order, sweep + level jumps + retest one lower, rotation: weak often / strong rare / never 3 in a row; 10-sub-skill simulation), Up next 5 (lock / unlock / a specific question), lazy Overview, compact row, student review (key: practice + sessions only)
run node t47_e2e_test.js          # #47 browser: Overview folded, Assign simple, compact row, Control Up next 5 (phone), Desmos drag + corner resize remembered + phone sheet, student review + Back
run node t51_server_test.js       # #51 Mixed sub-skills (unlock core, open for the teacher / on the path), multi-part groups in order (practice, sets, assignments), reports by components, Master / Revise
run node t51_e2e_test.js          # #51 browser: locked Mixed row, Part k of n, assign Mixed + Master, Control Master + Next sub-skill, builder whole problems
run node t57_server_test.js       # #57 proof_fill (Given / Prove, drop-downs, every blank right, per-blank marks), 4-part IDs, two topics (trig + made-up geometry map)
run node t57_e2e_test.js          # #57 browser: Geometry in the Home tree, proof on phone (table scrolls) + iPad, red wrong blanks, answer, review, Present, assignment
run node t61_server_test.js       # #61 answer type "range" ([low, high] inclusive), skill map calculator (stats → Calculator button stands out)
run node t61_e2e_test.js          # #61 browser: Calculator stands out on a stats question (phone + iPad), range question graded in the page
run node t71_server_test.js       # #71 seamless Next (peekNext: content, no key, nothing written), teacher review of a question, grid / profile = worked sub-skills
run node t71_e2e_test.js          # #71 browser: icon pen bar + Redo, ink on the side margins + Snapshot, seamless Next, profile folded + tip → row, teacher review, centred R / S, builder folded + aligned
run node t68_test.js              # #68 5 skill maps (NUM / QUAD hidden), labels, eye panel Example + Khan, tick a whole topic / skill (builder, Practise with teacher, Home), tap-to-zoom figures
run node t42_e2e_test.js           # #42 browser: student (no Ask, try again), Control 375 Up next + Skip, Present Show answer → student, Close → Present summary; Go over fold / paper / Resolve + Undo / Gone over
run node t35_e2e_test.js          # #35 browser: Next after a Practice save makes no server call (also before "Saved" on a slow link), no box; an unanswered handed-out question is replaced from Home
run node t37_race_test.js        # #37 teacher Refresh read only (0 writes), Assign next + Check race, cell-level writes, lock → flush → release, stale Check / Next
run node t37_e2e_test.js         # #37 browser: Finger draws OFF by default (kept per device), race with slow saves (Next waits for the save), "This question has changed" box
run node t77_server_test.js       # #77 saves: Google storage errors retried in the call, a resent try saved once (try number), first-try rule, one cache write per save
run node t77_e2e_test.js          # #77 browser: one save at a time in order, lost reply / storage error → quiet "Saving …" → saved once, Check usable during the key wait, chart zoom
run node t73_grade_test.js        # #73 exact (surd / fraction / standard form / expression + factorised / expanded / completed square / single term / prime factors) + interval + exact roots (±): right · "simplest form" · wrong, server = page copy
run node t73_e2e_test.js          # #73 browser (phone): maths answer box + key row, "simplest form" (no try used, logged), right_1 after it, ∞ ∪ ( [ and ± keys, answers in maths, picture choices + zoom, no-calculator item
run node t85_server_test.js       # #85 Control Topics → Use these (tsSetSubs: teacher only, unknown dropped, Assign next outside the list dropped), assignment review "right value — not simplest form"
run node t85_e2e_test.js          # #85 browser: Present no ★ + the student's pick, Control two columns (iPad / laptop, full width), Topics ▸ vertical ticks, Show answer, phone order, highlighter one even stroke, ≤ ≥ review tag
run node t86_server_test.js       # #86 (SML #126) tsLiveNext = the student's next question (teacher only, read only, key + hint), Refresh with have → slim (no question / key / hint) or full (server wins), Q<n>, Present payload without key / level / code
run node t86_e2e_test.js          # #86 browser: Present Show answer at once (key in the background, the write behind the screen), prefetch → Refresh drawn from memory, Control the same, A− / A+ zoom (ink stays), one bar less
run node t79_server_test.js       # #79 Path v2: presets (IDs only), teacherSetPath On / Off, Home = path only (Continue by rank, skip Solid / 0-question) or every topic (Continue = last practised), My skills My path / All maths, "?" on topic / skill lines, the path never limits the teacher
run node t79_e2e_test.js          # #79 browser: profile Path section (grades → topic → skill → sub-skill, x of y, Other topics, ?, On / Off, Save) iPad + phone, student Home + Continue, My skills two tabs
run node t88_server_test.js       # #88 (SML v0.24.1 + v0.25.0) slow-right in sessions (right_slow, not counted), time on screen − away (time_rule 2), every open Ask in Go over, Checked ✓ (checkQuestion, Undo, newer answer), result cells A / ✓, Present Back (tsLiveAt read only, no key)
run node t88_e2e_test.js          # #88 browser: Present auto-refresh (Manual / 1 / 3 / 5 min), Back / Forward / Current (ink kept), pen in a CSS-zoomed box, Go over A + date + ✓ (row, student, top bar, Undo), student grid A, "Practice" spelling
run node t90_pen_test.js           # #90 (SML v0.25.2 #132, URGENT) iPad pen lag: one repaint per frame (rAF), cached base layer + live-area repaint, highlighter by its own box (still even), one rect read per event, canvas ≤ 16 M px; undo / redo / eraser / select / snapshot unchanged
run node t92_server_test.js        # #92 0580 source items: exam / tier / paper_ref (never to students), image figures from the private library, GCSE 0580 path filter (Extended / Core) on Home / Continue / sets / My path / picking / Practice with teacher, Assignments "0580 only", GCSE presets
run node t92_e2e_test.js           # #92 browser: profile GCSE preset + Questions filter, student Home + cropped image on a phone (zoom), start form Tick the path, Present image + pen + Snapshot, Control paper ref, builder 0580 only
run node t96_e2e_test.js           # #96 the pen bar never covers the stem (Present 100 / 110 / 90 %, student phone + iPad, resize; ink moves with the question) + teacher-only "notes" badge (Preview, Control; never Present / student)
run node t97_server_test.js        # #97 deploy check: ?build=1, the build first in ?update=1 / ?flush=1 (tools/after_deploy.sh waits for it)
run node t98_grade_test.js         # #98 answer types equation (equivalence, form y=mx+c) + coordinate (points, rounding, exact) — server + page copy
run node t98_server_test.js        # #98 notes packs (profile presets, builder by pack), Include notes questions (path + builder), equation / coordinate through submitTry, items without a hint
run node t98_e2e_test.js           # #98 browser: equation + coordinate keys on a phone, simplest-form message, Control Pack 24, Path 0580 packs + notes, Assignments by pack
run node t102_grade_test.js        # #102 single_fraction, column vector (display column), class intervals, "Right line — now write it as y = mx + c." — server + page copy
run node t102_server_test.js       # #102 pack buttons limit the items (path filter …|p:46,47), GCSE = every 0580 item, Extended-only sub-skill starts at M, 12 maps, figure width
run node t102_e2e_test.js          # #102 browser: Path pack buttons lit + saved, column vector boxes on a phone, single-fraction message, figure zoom
run node t111_grade_test.js        # #111 list of equations, π with a constant term, "Give your answer in terms of π.", \tfrac in equations, π + surd exact keys
run node t111_server_test.js       # #111 image zip unpacked by the update (new / replaced → images/_old / same) or served straight from the zip when Drive is read-only, eqlist + π messages via submitTry, maps v1.0 + presets v1.2
run node t111_e2e_test.js          # #111 browser: equation list + π decimal messages on a phone, figure full screen closes on one tap / Esc, teacher preview
run node t116_grade_test.js        # #116 prime factors compared exactly (huge keys like 5×199⁵⁷), small ones unchanged
run node t136_grader_test.js       # #136 + #136b grader: ln / log / log_b / e / abs / nth roots, domains, equivalent forms, x ≠ a intervals, ×10ⁿ, years · g/cm³, rational_expanded, column vectors
run node t208b_e2e_test.js         # #208b source line: only after the answer, only the source name (Practice, Present, homework); Control / Go over keep the whole line
run node t214_server_test.js        # #214 placement: ladder (every branch), skip, start at M, probe per skill, assign, the student alone (never scored), result + Apply (one level lower), Add student + Copy path
run node t214_e2e_test.js           # #214 browser: Add student → Copy path → Assign placement → the student alone (phone) → result table → Apply
run node t215_server_test.js        # #215 whole-answer cache, path only, hidden students' assignments, session length, Mixed spillover, hint with the question, second tag, params.family
run node t215_e2e_test.js           # #215 browser: prefetch + instant pages, path panel parts, picker path only + Length, Refresh, hint at once, k / N, summary by itself
run node t220_server_test.js        # #220 compact question index (cache + Drive, never stale), no whole-Questions read for next/answer, library cached per sub-skill, result-cache cap, test students marked
run node t220_e2e_test.js           # #220 browser: homework "To" hides test students; "Show test students" toggle
run node t221_server_test.js        # #221 Practice with teacher: next with the save (held = Up next 1 until opened; teacher change / Close / End now / length), paths = single sub-skills
run node t221_e2e_test.js           # #221 browser: Next = Check-ready at once; the teacher's change switches the screen with a line
run node t225_server_test.js        # #225 course presets carry units; Course → Save sets them; path = a course → filled once; no units → by topic
run node t225_e2e_test.js           # #225 browser: Course G9 Extended → Save → Placement Units 0–4; hand path → by topic
run node t226_server_test.js        # #226 Don't know · no-prereq start ≤ M · next prepared for each outcome (#226b) · homework rows · Close · Load more · G9 = radians
run node t226_e2e_test.js           # #226 browser: Don't know, no swap on a slow save, home names + Asked, student page, homework rows, Skills box, Close
run node t226c_server_test.js       # #226c page grading = server grading (all fixture libraries) · branches accepted / logged · held teacher question
run node t226c_e2e_test.js          # #226c browser: Next at once with the branch, never swapped; Practice with teacher; Assignments rows
run node t216_server_test.js        # #216 two cards (4 weeks · Focus now · level-ups), skill map data, session board order / parts / today, Mark
run node t216_e2e_test.js           # #216 browser: student page cards, teacher + student skill map (open in place), board ‹ look back · squares · Mark (shots T216_*)
run node t229_server_test.js        # #229 a shown question is never replaced by a second page (pre: handed out, same-qid save, #35 path only), one place at a time
run node t229_e2e_test.js           # #229 browser: two devices on one placement → the cover + Use here, typed answer kept, a covered Check saved (shots T229_*)
run node t228_grade_test.js         # #228 every key / accepted answer typed through the maths box (keypad keys) → page grade = server grade, graded right (fixture libraries; the full library by hand with LIB_DIR)
run node t228_e2e_test.js           # #228 browser: the keypad on touch (no phone keyboard), − a/b, √, interval keys, iPad, laptop typing as before (shots T228_*)
run node t228b_placement_sim_test.js # #228b placement skips only what the asked (representative) question needs: course units, "knows the first half" → 0 wrong skips
run node t230_server_test.js        # #230 homework rows Fixed / Adaptive ladder, Go over of one set, 7 mistake types, full time, path name
run node t233_server_test.js        # #233 a course may leave items out (exclude): never served on it
run node t233_e2e_test.js           # #233 Sign In while MathQuill loads / fails (our $ kept)
run node t217_server_test.js        # #217 worked examples at the moment of need: first meeting, after the 2nd wrong try, log
run node t217_e2e_test.js           # #217 the card before the question, the example like it, Practice with teacher
run node t219_server_test.js        # #219 helper-tool signals: per try / question, ⚠ for the teacher only
run node t219_e2e_test.js           # #219 the note "Try it yourself first" (simulated signals), the teacher's ⚠
run node t219b_server_test.js       # #219b Daily goal: periods, owed + cap, period end closes a half-done set, versions, pause / stop, picker (path only, ramp, spread)
run node t219b_e2e_test.js          # #219b Daily goal: teacher form (third choice), Home card + ring, owed next day, student page line + strip, Edit / Pause
run node t239_unit_test.js          # #239 add-on: an item's own unit (params.unit, e.g. dB) accepted after the answer
run node t239_server_test.js        # #239 Next during the save shows the peek (same question held), Perf_Log, tsState
run node t239_e2e_test.js           # #239 slow save: Next at once, teacher change after the peek, Control "Next took", Present End
run node t250_server_test.js        # #250 My skills by the path's units (+ Other skills)
run node t250_e2e_test.js           # #250 My skills units on a 360 px phone
run node t247_server_test.js        # #247 fraction rule (6/10 → right + simplify), calculator graphing, first meeting on the peek
run node t247_e2e_test.js           # #247 first-meeting card on the instant question; "Correct — simplify to 3/5"
run node t254_repeat_test.js         # #254-1 Practice with teacher never serves the question just answered again
run node t254_tex_test.js            # #254-2 the box text follows the picture (16/(3π)); page = server
run node t254_review_e2e_test.js     # #254-3 the teacher review of a set: answers, correct answer, time, ‹ ›
run node t257_grade_test.js       # #257 answer forms (single power, simplified surd, ordinary number / integer, simplest fraction, standard form, expanded / factorised), box labels, 1,500 + decimal comma, s.f. note, (−2)^(n−1), 3 1/4, ¼ — server = page copy
run node t257_server_test.js      # #257 one student's replay = the whole class's (save speed), a hand-deleted row with a cached snapshot (row guard), box labels on the page, never the key
run node t257_e2e_test.js         # #257 browser (phone): single power + surd form words (no try), f(x) = [box] euros, "1,5" → use a point, 8 → "3 s.f. = 8.00", page = server
run node t263_server_test.js      # #263 the save: writes only under the lock, the next pick with no lock / no write + a short lock for its row; another tab meanwhile → one open question; a pick that writes → the locked path; ONE attempt write; tries index; teacher session no repeat; Perf_Log held_ms
run node t263_e2e_test.js         # #263 browser: a late reply of an earlier open never paints over Home / a newer open (#253 review 6); Next at once after saves, page = server
run node t265_server_test.js      # #265 own practice branches: two copies side by side (with / without the branch) → the same next question, attempt rows and scores; nothing written by nextBranches; a stale branch kept, an unknown one refused; swap → Perf_Log
run node t265_e2e_test.js         # #265 browser, slow server: own practice (sub-skill, path) Next at once after Check, kept by the save, right / wrong / try 2 / hint, page = server, 2 tabs
run node t271_server_test.js      # #271 form "decimal" (70 8/10 → right value, not the form; page = server), plain_number refuses a mixed number, teacher-only concept PDF link (students never), maps 258 + presets 1.9 in Skills/Presets
run node t275_server_test.js      # #275 0580 exact keys accept 3 s.f., long keys use the stem rule / 3 s.f., an unrounded answer = "now round it" (page = server), one data table = one family in a set, an image the page holds is not sent again
run node t277_server_test.js      # #277 an accepted alternative typed as listed (3/2 for 1.5 "as a decimal") is right, other fractions keep the form retry; probability 1.3.1
run node t286_server_test.js       # #286 choices in a stable order per student (own letter saved + graded, seen letter shown), fixed order, before #286, Present / Go over; proof reasons
run node t286_e2e_test.js          # #286 browser: letters A, B, C from the top, page = server, Present shows the student's order
run node t296_server_test.js       # #296 the Sheet update in parts, retired items
run node t296_learn_test.js        # #296 Learn new: the switch is said in the cache before the lock, the save takes the same question
run node t296_learn_e2e_test.js    # #296 browser with a slow Google: other screens ≤ 5 s, a shown question never replaced
run node t298_grade_test.js        # #298 equal fractions / expressions, simplest-form nudge, ratio 1:2, proof reason names
run node t298_control_e2e_test.js  # #298 browser with a slow Google: Control as fast as Present
run node t299_grade_test.js        # #299 answer shapes: (5, 1), positive exponents, line forms, surd denominators, one inequality, simplified points / lists / π / bounds, 1:2 lists, \\% \\$
run node t306_grade_test.js        # #306 one grader everywhere (practice = homework Submit = fix = review note = page copy) + gaps 2a–2j: units, x= prefixes, plain numbers, collected exact, set-builder, interval forms, mixed ends, surd denominators
run node t299_server_test.js       # #299 linear inequalities on the G9 courses + once at the update on the students' paths
run node t287_server_test.js       # #287 Learn new: examples count nowhere, wrong = no drop, N right → next sub-skill, turn in the cache, Level up / Another type (every mode)
run node t287_e2e_test.js          # #287 browser: Assign form, Present + Control + the student's phone through 2 sub-skills
run node t230_e2e_test.js           # #230 browser: student page one job one page, Path page, placement page, picker, result page, Go over + type of mistake (shots T230_*)
run node t116_after_deploy_test.js # #116 after_deploy.sh: ?update=1 from an old build → wait + call again (max 5), then fail loudly
run node t123_server_test.js       # #123 maps / presets v1.3 (RPM), "accepted" for exact + expression accepted for num, figure min 260 px, hold override
run node t123_e2e_test.js          # #123 browser: small figure at 260 px on a phone, accepted decimal on the page
run node t182_server_test.js       # #182 variant name, teacherSetAngles, assignments in radians
run node t182_e2e_test.js          # #182 profile Angles switch, radian name on the page
run node t189_server_test.js       # #189 the 0–9 score (every rule line), Steady / Stretch, Master gone, needs help, sim4 port
run node t192_server_test.js       # #192 R = wrong first try + < ½ norm, group time for parts 2+, away counts in Practice with teacher
run node t172_server_test.js       # #172 no skill name on the student card, Close = finish this question / End now, Assign next any level + word problems, word filter
run node t172_e2e_test.js          # #172 browser: student card, Close waiting → report by itself, Assign next tree (shots T172_*)
run node t190_server_test.js       # #190 adaptive homework: start level = floor, Steady rotation, no repeats, no names / hint / key
run node t190_e2e_test.js          # #190 browser: New homework picker, student one question at a time, teacher before → after (shots T190_*)
run node t191_server_test.js       # #191 hidden test accounts, home cards, key numbers, recent sets, View result; #207b-1 Present no names
run node t191_e2e_test.js          # #191 browser: home cards, student page, View result icons, skills vs week / month, Present (shots T191_*)
run node t164_server_test.js       # #164 radian variants by student angles, FM source line, item calculator, maps v1.7
run node t158_e2e_test.js          # #158 Practice with teacher: topics closed, path ticked, Find, Start in view · #158b Save path confirm
run node t130_server_test.js       # #130 maps / presets v1.6 (COORD), retag moves past answers, accepted point sets, single_term no brackets
run node e2e_test.js         # browser: sign in → 3 sample questions → review → teacher Refresh; screenshots
echo "ALL SUITES PASSED"
