# Logivilia – Improvement Audit

_First audit: 2026-11-08 · Cleaned up: 2026-11-21, 2026-12-05 · Scope: `logivilia/` (Express + Sequelize backend, Vue 3 + Vite frontend)_

Part A lists what is still open from earlier rounds. Part B ranks the next big improvements. Part C is a short log of what is done; full notes are in the git history of this file and in [USER_AREA_PLAN.md](USER_AREA_PLAN.md). For running and deploying, see [HANDOVER.md](HANDOVER.md).

---

## Part A – Still open

### Needs the owner (production)

| # | Item | What is left |
|---|---|---|
| A1 | Leaked SMTP password | It is in git history. Change the mailbox password, then set `SMTP_PASSWORD` in Plesk. |
| A2 | `do_not_check_in` committed | It was tracked until 2026-11-21 and is on `origin/main`. If it holds a secret, change that secret. |
| A3 | Nonogram cells outside their size | Run `npm run fix:nonograms -w backend -- --apply` on the live DB (the seed is fixed). |
| A4 | Old per-type tables | After the new version has run for a while: back up, `npm run drop:legacy -w backend`, then with `-- --apply`. |
| A5 | Not yet seen working | The MySQL CI job, real verification / reset / digest e-mails in production. |
| A6 | Backups and uptime | Schedule the Plesk Backup-Manager, add an uptime monitor on `GET /api/health`. |

### Small leftovers

| # | Item | What is left |
|---|---|---|
| A7 | Server-side difficulty | Compute difficulty on save from the solver and run it once over all puzzles (the editors only suggest one). Part of B8. |
| A8 | Dependency upkeep | Node ≥ 22 on Plesk for `vue-i18n` 11; Sequelize 7 once stable, then drop the `uuid` override. |
| A9 | Logical "Raster leeren" | Make it a full restart including the time. |
| A10 | "Sie" leftovers | The e-mail banner and other site-wide texts still say "Sie"; the user area says "du". |

---

## Part B – The next 10 big improvements

Ranked by how much they add and what the existing code makes cheap. **For:** 🧩 players · 🛠 admin. **Effort:** S / M / L / XL.

### For players

#### B1. 🧩 Interactive tutorials and a "Rätselpfad" for newcomers — ✅ paths done 2026-12-05
`/lernen` → `/lernen/:type` → `/lernen/:type/:n`: 10 lessons per type (nonogram 3×3 → 15×15, linelog heart → 10×10 house, logical 3×3 → 4 categories with a contradiction step); 1–4 guided, 5–7 partly, 8–10 alone with "Tipp". Progress is on the account (guests: in the browser, uploaded at login), and finished paths earn the "Absolvent" badge (Bronze/Silber/Gold = 1/2/3 paths, Gold unlocks the title "Lernprofi"). See Part C.
Today a new player lands on an empty grid and the rules are text. Build a short tutorial per type (5×5 nonogram, tiny linelog, 3×3 logical) where the board itself teaches: it highlights a clue, waits for the right move, then explains why. The step texts come straight from the existing `assist` engine (`nextDeduction`, nonogram "Tipp"), so every tutorial step is a real deduction, not hand-written. After the tutorial, a curated path of ~10 puzzles per type with rising difficulty, each unlocking the next, with a badge at the end ("Absolvent").
- **Why cool:** turns visitors into players. The hint engine already does the hard part.
- **Builds on:** `POST /puzzles/:id/assist`, achievements (`shared/achievements.js`), curated lists (new `Collections` table, also used by B3).

#### B1b. 🧩 Story mode — L (owner idea 2026-12-05, not started)
A story told through puzzles: chapters of puzzles played in a fixed order, each solve unlocks the next puzzle and the next piece of story (text, an illustration, a map of Logivilia that fills in). Unlocks along the way: new chapters, avatars, header colours, titles and the next puzzle type. Mixes all three types; later chapters use the techniques taught in the tutorials (B1), so the tutorial paths are its first chapter. Progress per account (guests in localStorage, uploaded on login like drafts).
- **Why cool:** gives the site a heart and a reason to play in order, not only browse.
- **Builds on:** B1 paths and their unlock logic, achievements and titles, `shared/userSettings.json` avatars/colours.

#### B2. 🧩 Share card after a solve ("Wordle moment") — S–M
After a solve: a "Teilen" button that creates a picture card (puzzle thumbnail as an empty grid, time, ★ difficulty, streak, "ohne Tipps ✓") and uses `navigator.share` on phones / copies a link on desktop. Every puzzle link gets proper Open Graph tags with a server-rendered preview image (`GET /og/puzzle/:id.png`, drawn from `PuzzleThumb` data, never the solution), so links in WhatsApp/Signal/Mastodon look good. A "Kannst du mich schlagen?" link opens the puzzle with the sender's time as the target to beat.
- **Why cool:** free growth: every solve is an invitation.
- **Builds on:** `PuzzleThumb.vue`, best times, the daily puzzle.

#### B3. 🧩 Weekly tournament with server-timed runs — L
A "Wochenturnier": every Monday 5 new puzzles (one per type plus two hard ones), one attempt each, with a live leaderboard until Sunday night and a podium with gold/silver/bronze trophies on the public profile. Times are **measured by the server** (signed start token on open, check on solve, small tolerance for latency, pause not allowed), which also fixes today's weakness that browser times can be faked (see Part C, best-time boards). Season ranking over 4 weeks, with a "Saisonsieger" title.
- **Why cool:** a reason to come back every week and the first leaderboard that can be trusted.
- **Builds on:** `utils/bestTimes.js`, follow digest scheduler (`followMails.js` `start()`), achievements, titles.

#### B4. 🧩 Live duel: race a friend on the same puzzle — L
"Duell starten" on a puzzle or profile creates a room link; both players see the same puzzle, a countdown, and the opponent's progress bar in real time (percent only, never their grid), plus a finish screen with both times and a rematch button. Real-time via Server-Sent Events plus small POSTs (works behind Plesk/Passenger, where WebSockets may not); rooms live in memory with a 30-minute TTL. Duel wins count for a new badge and the "Du vs." card on profiles.
- **Why cool:** the most social thing a puzzle site can do, and nothing comparable exists for logicals.
- **Builds on:** `progressPercent(state)` per plugin, `CompareCard.vue`, follows.
- **Check first:** SSE through netcup's proxy (buffering must be off for the route).

#### B5. 🧩 Endless mode: generated puzzles on demand — L
"Unendlich spielen": choose type, size and difficulty, get a fresh puzzle that is guaranteed unique. Nonograms and linelogs: generate a random/motif picture, check with the solver, adjust until unique and the measured difficulty fits. Logicals later (much harder). Generated puzzles are stored only when someone solves them, so the catalogue does not fill with junk; good ones can be promoted to the catalogue by an Admin.
- **Why cool:** the catalogue never runs out; fast players always have something new.
- **Builds on:** the solvers, `utils/solvableCheck.js` worker pool, `scripts/imageToPuzzle.mjs`, the editors' difficulty estimate.

#### B6. 🧩 Push reminders and streak protection — M
Web Push for the PWA (opt-in in Settings › Benachrichtigungen): "Das Tagesrätsel ist da", "Deine Serie von 12 Tagen endet heute um Mitternacht", "MiraK hat ein neues Rätsel veröffentlicht", "Dein Duell wartet". One "Serienschutz" earned per 7-day streak (max 2 stored) saves a missed day automatically. VAPID keys in Plesk env, subscriptions in a `PushSubscriptions` table, sending through the existing mail-queue pattern.
- **Why cool:** streaks only work if people are reminded; the freeze makes them fair instead of stressful.
- **Builds on:** service worker (`registerServiceWorker.js`), streak logic, notification settings.

### For the admin

#### B7. 🛠 Admin cockpit with real analytics — M
One `/admin` start page instead of separate pages: active players today/week, new accounts, solves per day per type, the review queue and open reports as counters, error rate from `logs/app.log`, and the last backup date. Per puzzle: **opened → started → solved funnel** (from `PuzzleProgress` vs `PuzzleSolves`), give-up rate, hint use and median time. A list "Problem-Rätsel" shows puzzles many players start but few finish. All from our own tables, no external tracker, so no new cookie banner text.
- **Why cool:** you finally see what players do and which puzzles frustrate them.
- **Builds on:** `AdminController`, `/admin/logs`, `assisted` flag on solves.

#### B8. 🛠 Automatic difficulty calibration — M
Compute a solver difficulty for every puzzle on save (A7), then calibrate it with real data: once a puzzle has ~20 solves, compare its median time and hint rate with others of the same type and size, and suggest "eigentlich ★★★★" in the cockpit (one click to accept, or turn on auto-adjust). Difficulty badges and the per-difficulty achievements become fairer at the same time.
- **Why cool:** star ratings players can trust, without you guessing.
- **Builds on:** B7 numbers, solver results, migration pattern for the backfill.

#### B9. 🛠 Content calendar and featured puzzles — M
A calendar view to plan the daily puzzle (today it is picked by `utils/dailyPuzzle.js`), the tournament sets (B3) and featured puzzles on the start page weeks ahead; empty days fall back to the picker. Plus a simple announcement banner ("Neue Rätselart ab Montag!") with start/end date in de + en, and the option to send it to everyone who opted in to news mail or push.
- **Why cool:** you run the site like a magazine, not by hand each morning.
- **Builds on:** `dailyPuzzle.js`, the home endpoint, mail queue, B6 push.

#### B10. 🛠 Moderation toolkit with audit log and review assistant — M–L
- **Comment reports** (like profile reports today), a word filter that holds suspicious comments for review, and user actions: mute comments for N days, block publishing, lock the account, each with a reason the user sees.
- **Audit log** of every Admin action (review, edit of a published puzzle, report handled, mute) with who and when, readable in the cockpit.
- **Review assistant** in `/admin/review`: for each submission it shows the solver report (unique ✓, steps, computed difficulty), near-duplicates of existing puzzles (same picture / same clues), and for logicals an optional draft English translation and spelling check (Claude API, only when an `ANTHROPIC_API_KEY` is set; the admin always confirms).
- **Why cool:** as more creators join, you can keep quality high in minutes instead of hours.
- **Builds on:** `UserReports`, `puzzleStatus.js`, `logicalTranslation.js`, solvers.

---

## Part C – Done

| Area | Date | Summary |
|---|---|---|
| Security and bugs | 2026-11-08 – 11-21 | JWT from env, ownership checks, rate limits, no account enumeration, CORS allowlist, `helmet` with CSP, seed safety, `npm audit` clean; comment/rating/ranking bugs fixed. |
| One puzzle model + plugins | 2026-11-14 | `Puzzles` table for all types, shared plugins in `shared/puzzles/`, one puzzle page, no solutions in the browser, migrations only (Umzug), MySQL everywhere. |
| Solvers and editors | 2026-11-15 – 11-22 | Solvers for all three types in a worker pool, uniqueness checks, editors with image import and test play, difficulty suggestion. |
| Play experience | 2026-11-21 | Autosave and resume, timer and best times, pinch-zoom, PWA with offline play, filters/sort in the URL, "next puzzle" in the same list. |
| Hints and checking | 2026-11-15, 12-05 | "Tipp" and "Prüfen" for all three types via `POST /puzzles/:id/assist`; using help marks a game `assisted` (solve counts, time does not). |
| Creator workflow | 2026-11-22 | Server drafts, "Meine Rätsel", Admin review queue with mails, published puzzles locked for authors. |
| English version | 2026-11-21 | Full `en.json`, e-mails in de/en, 54 seed logicals translated. |
| Observability | 2026-11-22 | `logs/app.log`, `GET /api/admin/logs`, `GET /api/health`, `npm run backup` ([OPERATIONS.md](OPERATIONS.md)). |
| User area | 2026-11-28 | Overview, statistics, achievements (15 badges × 3 tiers, XP, levels, titles), settings with dark mode and devices, public profile with follow, compare and reports ([USER_AREA_PLAN.md](USER_AREA_PLAN.md)). |
| Tutorials "Lernen" (B1) | 2026-12-05 | Puzzles in `backend/tutorials/<type>.json`, synced on start by `utils/tutorials.js` as status `tutorial` (open to all, never listed, solves not recorded), `GET /tutorials/:type`, migration `20261205-01`. Lessons in `frontend/src/tutorials/<type>.js` (format and board contract in `index.js`); the boards draw `highlight` and `report` their state only inside a lesson. Finished lessons in `TutorialProgresses` (migration `20261206-01`, `POST /tutorials/:key/solve` checks the answer first, `GET|POST /users/me/tutorials`); guests keep them in localStorage until they log in. Badge `graduate` ("Absolvent", group `learn` in `utils/achievements.js`), in export, deletion and `/datenschutz`. The step reached stays in localStorage; on phones the step box stays at the bottom. Tests `tutorials`, `tutorialNonogram`, `tutorialLinelog`, `tutorialLogical` check uniqueness and that each lesson's technique is enough. |
| Leaderboards | 2026-12-05 | Best-time boards per puzzle (all time / today) and the daily leaderboard on the start page. Times are still measured in the browser (fixed by B3). |
| Tooling | 2026-11-14 – 11-21 | npm workspaces, shared TS types, lint, typecheck, backend tests on SQLite and MySQL, Playwright e2e, Dependabot. |
