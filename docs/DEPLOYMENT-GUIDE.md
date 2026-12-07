# ARY Quiz Bank — Deployment Guide (zero cost)

## What changed in this upgrade
1. **MCQ options A–E** — every question has options A–D (required) + E (optional). Old 4-option quizzes work unchanged.
   Bulk import: `Question | A | B | C | D | Correct | Explanation` (4 options) or
   `Question | A | B | C | D | E | Correct | Explanation` (5 options).
2. **Premium UI** — new `theme-premium.css` (loaded after `style.css`): navy sidebar, royal-blue banners, white cards, 3D metallic gold headings.
   To revert the look, delete the one `<link ... theme-premium.css>` line in `index.html`.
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
