# ARY Quiz Bank — Deployment Guide (zero cost)

## What changed in this upgrade
1. **MCQ options A–E** — every question has options A–D (required) + E (optional). Old 4-option quizzes work unchanged.
   Bulk import: `Question | A | B | C | D | Correct | Explanation` (4 options) or
   `Question | A | B | C | D | E | Correct | Explanation` (5 options).
2. **Navy + white UI** — `theme-premium.css` (loaded after `style.css`): palette Navy #102B55, Primary #1D4ED8, Background #F5F8FC, Text #172B4D, Secondary #64748B, Border #E2E8F0. Navy sidebar, white cards, normal-colour headings. (An earlier dark variant is not used any more.)
   To go back to the old look, delete the one `<link ... theme-premium.css>` line in `index.html`.
2b. **Charts from real data** — new `charts.js` (no libraries, no cost). Student dashboard: average gauge, score trend, subject-wise bars, answer breakdown, weak subjects. Admin dashboard: class average, attempts per day, score trend, score distribution, student status, most attempted quizzes, subject averages, top students. Data comes from your existing `results`, `students` and `quizzes` records. Charts need the Subject field on results (set when a quiz has a subject); otherwise they group under 'General'.
3. **Password security** — passwords are no longer stored as plain text. New/changed passwords are saved as PBKDF2-SHA256 hash + salt.
   Existing users are migrated automatically on their NEXT successful login (nobody has to reset anything). Hashes are never sent to the admin screens.
4. **Hosting hardening** — `vercel.json` (security headers), `.vercelignore` (stops publishing `Code.gs`, docs, backup tools).
5. Old duplicate files moved to `_archive/` (nothing deleted). Git tag `pre-upgrade-backup` marks the exact pre-upgrade state.

## Deploy (GitHub -> Vercel, free)
1. Unzip. Copy all files into your existing GitHub repo `ARY-Quize-Database` (same root as `index.html`). Keep your `firebase-init.js`.
2. `git add -A && git commit -m "Premium UI, A–E options, password hashing" && git push origin main`
3. Vercel redeploys automatically. No environment variables needed for this release.
4. Test in this order (use a private window):
   - Student login with an OLD account (this migrates its password) -> then log out and log in again.
   - Admin login, open Students list.
   - Create a quiz with a 5-option question, publish, attempt it as a student, check result review shows A–E.
   - Open an old quiz and confirm it still works.
5. After ~all users have logged in once, in Firebase console search `/students` and `/admins` for any record that still has a `Password` field = users who have not logged in yet.

## Rollback
- Instant: Vercel dashboard -> Deployments -> previous deployment -> "Promote to Production".
- Data: import your downloaded Firebase JSON (Realtime Database -> ⋮ -> Import JSON). Careful: this replaces current data.
- Code: `git checkout pre-upgrade-backup`.

## Honest security status (rules left unchanged as requested)
- Because Firebase rules are still open and all logic runs in the browser, anyone can still read/write the database directly. Hashing removes plain-text passwords, but hashes and quiz answers remain readable. Real protection needs a server layer + locked rules (next stage: Vercel `/api` functions with the free firebase-admin SDK, then rules `".read": false`).
- Your rules showed an expiry of 26 Sept 2026. Check the Rules tab: if that is what is live, the date has passed.
- Scoring still runs in the browser (answers are not sent in the quiz payload, but are readable in the DB).
- Password-reset by email still uses your existing Apps Script relay (unchanged).

## Not done in this release (by your instruction or pending)
Email automation, weekly Top 10, semester approval flow, question-bank/consistency features, server-side API, rules lockdown.

## v3 additions — Semesters, Consistency, Question Bank, Leaderboards (all zero-cost, no email)
New files: `firebase-features.js` (logic), `features.js` (screens). New menu items: **My Growth** (student) and **Semesters & Consistency** (admin).

**Semester management**
- Student: My Growth -> Semester -> "Request Next Semester". Admin: Semesters & Consistency -> Semester requests -> Approve/Reject (optional note).
- On approval the student's `Semester` is updated, an in-app notification is sent, and the student sees the celebration screen (confetti, sparkles, applause, deep voice announcement, Mute + Continue buttons) the next time they open their dashboard. Old quizzes/results are untouched.
- Admin can also assign a semester directly ("Assign semester" tab). **Tag your quizzes with a Semester** (existing quiz field) so consistency can match quizzes to students. Untagged quizzes count for everyone.
- Voice/applause use the browser's built-in speech and Web Audio (free). The exact voice depends on the device; some browsers need one tap on the screen before sound plays.

**Monthly consistency** = quizzes attempted / eligible quizzes x 100, per month (not days/streaks). A quiz is eligible for a month when it was *created* in that month, is *Published* (draft/archived excluded), matches the student's semester, and is not expired. An expired quiz is excluded unless the student attempted it. Admin sets the minimum % and sees every student's monthly figure.

**Personal Question Bank** (unlocked when the student meets the admin's target this month or last month; admin can also switch "Open to all"): wrong/skipped questions are collected automatically from results, can be retried (answered correctly = mastered and removed), weak-topic practice (lowest-scoring subjects), monthly improvement test, improvement chart.

**Leaderboards**: Leaderboard page now has By quiz / This week (Mon-Sun) / This month / My semester / Overall, ranked by average %, then total marks, then number of quizzes. Students can hide their name from others.

New database nodes (additive only): `semesterRequests`, `settings/consistency`, `personalBank/{studentId}`, plus optional fields `Semester` and `HideName` on students.

### Test checklist after deploying
1. Student -> My Growth -> request next semester. Admin -> approve. Student opens Dashboard -> celebration appears.
2. Admin -> Monthly consistency: lower the % or tick "Open to all" -> student Question Bank unlocks.
3. Take a quiz and answer some wrongly -> Question Bank shows them -> retry one correctly.
4. Leaderboard tabs show weekly/monthly ranks.

### Still NOT built
Emails (by your choice), server-side scoring + rules lockdown, Question of the Day, maintenance mode, certificate/QR upgrades, backup/restore screen, activity logs, tab-switch warnings.


## v4 — Navy/white redesign, logo management, full analytics
- **Logo** (Admin -> Branding): upload (instant site-wide preview), replace, **Remove logo**, and Save. The saved logo (stored in `branding/settings`, resized to 400px) now appears in the public header, both sidebars and login/registration headers. Removing it restores the built-in mark. The site name from Branding is also used in the sidebars.
- **Analytics** (`charts.js`, no libraries): Admin dashboard has Period (7/30/90 days/All) + Daily/Weekly/Monthly + Subject filters and shows total/active students, attempts, average marks, completion rate, engagement, daily/weekly/monthly activity, weekly and monthly performance trends, activity heatmap, correct vs incorrect, score distribution, subject comparison, most attempted quizzes, difficult questions, weekly/monthly leaderboard stats and monthly consistency. Student dashboard has the same filters with score trend, weekly/monthly performance, accuracy donut, subject comparison + radial progress, weak areas and a personal activity heatmap. All charts have hover/tap tooltips, legends and responsive sizing; every number comes from your `results`, `students` and `quizzes` records (nothing is dummy data).
- Notes: *completion rate* = (student, quiz) pairs attempted / (approved students x published quizzes). *Difficult questions* need at least 2 answers per question. Admin analytics download all results once per dashboard load, which is fine for a class-sized dataset.

### Technology note (honest)
This project is plain HTML/CSS/JavaScript on Firebase — it is not Next.js/React, so shadcn charts / Recharts / Tremor cannot be dropped in without rebuilding the whole site as a React app. The same chart types, styling and interactions were built natively instead. Existing features (auth, quizzes, semester approval, leaderboards, consistency, Personal Question Bank, email notifications and all database records) were not touched.


## v5 — Complete Semester Management (one system, no duplicates)
**Single source of truth:** a student's enrolled semester is the number in `Class` ("BSN - Semester 4"); the `Semester` field is always written together with it (falls back to it if Class has no number). Quizzes already carry `Semester` ("3"). Nothing was duplicated: the v3 semester feature was merged into this one.

**Automatic upgrade:** Student -> *Semester* page -> "Request Semester N+1" (the server always requests exactly the NEXT semester). Admin -> Semesters & Consistency -> Approve. On approval the server updates Class + Semester, writes an upgrade log (`semesterLog/{studentId}`), sends a notification, and the student sees the celebration. The sidebar, chip, quiz list, dashboard, results, leaderboards and Question Bank all switch to the new semester automatically. Approving an outdated request is refused.

**Semester switcher** (student *Semester* page): `Current Semester (Semester 4)` + previous semesters. Default is always Current (resets on every login/reload). Selecting a previous semester shows a read-only banner and filters the whole student site (dashboard + charts, Available Quizzes, Results/History, Leaderboard, Consistency, Question Bank). It never changes enrolment.

**Rules enforced in the backend code (not just the UI):**
- Students may only view semesters 1..current; anything else is refused.
- Previous-semester quizzes are listed (including expired ones) but flagged read-only; starting or submitting one is refused; Question Bank practice cannot be saved while viewing a previous semester.
- Each new result stores `Semester`; questions are tagged with their quiz's semester automatically whenever a quiz is created or edited. Old results are resolved from their quiz, then from the upgrade log.
- Students can no longer change their own Class (and therefore semester) through Profile; only admin/approval can.
- Nothing is ever deleted or overwritten; switching views changes no data (tested).

**One-time step after deploying (Admin):** Semesters & Consistency -> *Assign semester* tab -> **Tag existing questions & results**. Also: (1) make sure every quiz has its Semester set (quiz form / quiz settings) — untagged quizzes are treated as belonging to the student's CURRENT semester; (2) students whose Class has no "Semester N" need a semester assigned in the same tab.

**Tests** (in `tests/`, not deployed): `semester-flow.test.js` (Semester 3 -> request -> approve -> Semester 4, current vs previous, read-only, authorization, no data change), `consistency-regression.test.js`, `semester-ui.test.py` (full browser flow incl. celebration and dropdown). Run the .js tests with `node`.

### Honest security note
These checks live in the app's backend modules, which still run in the browser while Firebase rules are open (as you asked). A technically skilled person could still read the database directly. True enforcement needs the server layer + locked rules (the plan we discussed).
