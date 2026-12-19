# Logivilia – Improvement Audit

_First audit: 2026-11-08 · Cleaned up: 2026-11-21, 2026-12-05 · Scope: `logivilia/` (Express + Sequelize backend, Vue 3 + Vite frontend)_

Part A lists what is still open from earlier rounds. Part B ranks the next big improvements. Part C is a short log of what is done, and Part D keeps earlier ideas under consideration; full notes are in the git history of this file and in [USER_AREA_PLAN.md](USER_AREA_PLAN.md). For running and deploying, see [HANDOVER.md](HANDOVER.md).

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
| A7 | Server-side difficulty | Compute difficulty on save from the solver and run it once over all puzzles (the editors only suggest one). Part of D8. |
| A8 | Dependency upkeep | Node ≥ 22 on Plesk for `vue-i18n` 11; Sequelize 7 once stable, then drop the `uuid` override. |
| A9 | Logical "Raster leeren" | Make it a full restart including the time. |
| A10 | "Sie" leftovers | The e-mail banner and other site-wide texts still say "Sie"; the user area says "du". |

---

## Part B – The next 10 big improvements

_New list from 2026-12-13. The earlier ideas are in Part D (under consideration)._

Ranked by how much they add and what the existing code makes cheap. **For:** 🧩 players · 🛠 admin and growth. **Effort:** S / M / L / XL.

### For players

#### B1. 🧩 "Lösungsweg": the solution explained step by step — M
After a solve, or after "Aufgeben" (which marks the game `assisted`), a "Lösungsweg ansehen" button plays the puzzle back as a chain of deductions. The board shows one step at a time, highlights the clues it uses and says in one sentence why ("Zeile 4: 8 von 10, die mittleren sechs Felder sind sicher schwarz"). Arrow keys or swipe step forward and back. The steps come from the solvers, so it works for every puzzle in the catalogue, user-made ones included. Optional: replay your own moves (stored with the autosave as a compact move list) and see where you guessed.
- **Why cool:** puzzles keep teaching after the last tutorial lesson, and players who gave up learn the trick instead of leaving annoyed.
- **Builds on:** `shared/puzzles/*Solver.js`, `POST /puzzles/:id/assist`, the tutorials' `highlight` board contract, autosave in `PuzzleProgress`.
- **Check first:** the nonogram and linelog solvers must report steps in human terms (line logic, contradiction), not as search; for logicals `nextDeduction` already does.

#### B2. 🧩 Skill rating per type and "Für dich" — M
Every player gets a hidden rating per type (Glicko-style), updated on each solve from the puzzle's difficulty, the time against the median and whether help was used. Puzzles get a rating back from the people who solve them. The start page shows "Für dich": three unplayed puzzles just above your level. The list gets a sort "Passt zu mir". Profiles show the level as a word ("Fortgeschritten bei Nonogrammen"), never as a number.
- **Why cool:** players stop jumping between too easy and frustrating, and the catalogue feels curated without admin work.
- **Builds on:** `PuzzleSolves` (time, `assisted`), the difficulty rating (more reliable once A7 is done), list filters in the URL (`listQuery.mjs`), the home endpoint.

#### B3. 🧩 Accessible for everyone — M
- Colour-blind-safe palettes with shapes as well as colour (linelog colours get symbols), and a high-contrast theme next to dark mode.
- Full keyboard play on every board, with a visible cursor and a shortcut overlay (`?`).
- Screen-reader support: logicals as a real table with row and column headers and spoken changes ("Bruno – Dienstag: ausgeschlossen"); nonograms read the clues of the current row and column.
- Settings for larger cells and touch targets, and for text size; reduced motion respected everywhere.
- An axe check in the Playwright e2e run, so it stays that way.
- **Why cool:** older players and people with colour vision deficiency are a large part of the puzzle audience, and today some of them cannot play at all.
- **Builds on:** `settings/theme.js` and the settings page, the existing `keydown` handling in the boards, Playwright e2e.

#### B4. 🧩 Events, starting with an Adventskalender — M
A small event framework: an event has a date range, a set of puzzles that open one per day, its own page with a picture that fills in door by door, and a dated badge kept forever ("Advent 2027"). Missed days can be caught up until the event ends. First events: a short New Year event to test it, then Ostern, a summer event and the Adventskalender 2027 (24 nonograms whose pictures together make one scene).
- **Why cool:** fixed dates give people a reason to come back daily and to tell others; a dated badge makes the year count.
- **Builds on:** the daily puzzle (`utils/dailyPuzzle.js`), achievements, the fill-in map from story mode.

#### B5. 🧩 Series by creators — M
Creators bundle their puzzles into a series ("Miras Tierwelt, 8 Rätsel"): ordered, with a cover made from the puzzles' thumbnails, a short text, and a finish badge for players. In the catalogue a series is one card with progress ("5/8"). Followers get "Neue Folge" in their digest. Admins can make official series too ("Für Einsteiger", themes).
- **Why cool:** creators get something to build towards, and players a reason to play more than one puzzle from someone they like.
- **Builds on:** "Meine Rätsel", the review queue (a series goes live when all its puzzles are published), the follow digest (`followMails.js`), `PuzzleThumb.vue`.

#### B6. 🧩 Print view and puzzle booklets — S–M ✅ (2026-12-13, see Part C; the Admin-made weekly booklet is still open)
"Drucken" on every puzzle: a clean A4 page with the empty grid and clues, title, author, difficulty and a QR code back to the puzzle online, without the site around it. Plus a weekly "Rätselheft" made by an Admin: 8–12 puzzles as one PDF, built on the server, with the solutions on the last pages.
- **Why cool:** many puzzle fans, teachers and older players still want paper, and the QR code brings them back online.
- **Builds on:** `computeClues`, `PuzzleThumb` drawing, print CSS; a PDF library on the server for the booklet.

#### B7. 🧩 Groups and classrooms — L
Anyone can start a group (school class, puzzle club, family) with an invite code. A group has a page with its own leaderboard, a "Gruppenrätsel der Woche" picked by the owner, and a feed of solves. Teacher mode: the owner assigns puzzles or tutorial paths with a due date and sees who solved what. Pupils can join with only a nickname and the class code: no e-mail, no public profile, no comments.
- **Why cool:** logic puzzles are used in schools and maths clubs; one teacher brings 25 players, and a club gives everyone a weekly reason to return.
- **Builds on:** follows, `CompareCard.vue`, tutorial paths and `TutorialProgresses`, best-time boards.
- **Check first:** data protection for children (consent, deletion at the end of the school year); write the `/datenschutz` part before building.

#### B8. 🧩 A fourth puzzle type — L
Add one new type through the plugin system, to widen the offer and to prove the plugin contract. Candidates that fit the grid engine and have clean solvers: Star Battle, Nurikabe, Hashi (each would get a German name). One type includes plugin, board, editor with test play, solver and uniqueness check, 10 tutorial lessons, about 30 seed puzzles, achievements and de/en texts. Afterwards, a checklist in HANDOVER of everything a new type needs.
- **Why cool:** variety keeps regulars, and each new type is a fresh reason to visit and to share.
- **Builds on:** the `shared/puzzles/<type>.js` plugin contract, `frontend/src/puzzles/engine/` (pointer input, zoom, undo), the solver worker pool, the tutorial format.
- **Check first:** ask players which type they want (news mail, a comment thread).

### For growth and the admin

#### B10. 🛠 Embeddable puzzle widget — M
An "Einbetten" button for Admins and creators gives an `<iframe>` snippet: one playable puzzle, or a "Rätsel des Tages" that changes every day, for blogs, school websites, club pages and local newspapers. The widget is a slim build of the board without the site around it; guests play without an account, and after the solve it shows the time and "Mehr Rätsel auf Logivilia". Admins see embeds per site and can block a site.
- **Why cool:** every embed is a lasting advert on someone else's site, and partners get free content.
- **Builds on:** the boards' `puzzle` / `submit` interface, guest play, the daily puzzle, CSP (`frame-ancestors` opened only for the embed route).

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
| Tutorials "Lernen" (old B1) | 2026-12-05 | Puzzles in `backend/tutorials/<type>.json`, synced on start by `utils/tutorials.js` as status `tutorial` (open to all, never listed, solves not recorded), `GET /tutorials/:type`, migration `20261205-01`. Lessons in `frontend/src/tutorials/<type>.js` (format and board contract in `index.js`); the boards draw `highlight` and `report` their state only inside a lesson. Finished lessons in `TutorialProgresses` (migration `20261206-01`, `POST /tutorials/:key/solve` checks the answer first, `GET|POST /users/me/tutorials`); guests keep them in localStorage until they log in. Badge `graduate` ("Absolvent", group `learn` in `utils/achievements.js`), in export, deletion and `/datenschutz`. The step reached stays in localStorage; on phones the step box stays at the bottom. Tests `tutorials`, `tutorialNonogram`, `tutorialLinelog`, `tutorialLogical` check uniqueness and that each lesson's technique is enough. |
| Print view and Rätselhefte (B6) | 2026-12-13 | "Drucken" on every puzzle (`/puzzle/:id/drucken`, Ctrl+P on the puzzle page goes there): A4 sheet with clues, rules, difficulty and a QR code (`qrcode-generator`), drawn as SVG by `frontend/src/print/Print{Nonogram,Linelog,Logical}.vue`. Rätselhefte (`/raetselhefte`): sets defined by rules in `backend/booklets/booklets.json`, filled from published puzzles in ID order without repeats (`utils/booklets.js`, `GET /booklets`, `GET /booklets/:slug` with solutions); cover with contents, one page per puzzle, solutions at the back; the PDF comes from the browser's "Save as PDF". Global print CSS in `styles/print.scss` (no site chrome, light colours, light theme while printing). Test `booklets`. |
| Leaderboards | 2026-12-05 | Best-time boards per puzzle (all time / today) and the daily leaderboard on the start page. Times are still measured in the browser (see D3). |
| Search engines (old B9) | 2026-12-13 | `backend/seo/`: server-rendered start page, type pages (rules, best puzzles), published puzzles (clues as text, never the solution) and creator profiles in the app shell; canonical, `hreflang` via `?lang=en`, Open Graph, schema.org JSON-LD; `sitemap.xml`, `robots.txt`, 301 for old `/<type>Solve/:id` links. The build moves `index.html` to `frontend/dist-shell/`, because Plesk served `dist/index.html` without Express. |
| Tooling | 2026-11-14 – 11-21 | npm workspaces, shared TS types, lint, typecheck, backend tests on SQLite and MySQL, Playwright e2e, Dependabot. |

---

## Part D – Under consideration

The big improvements from the 2026-12-05 list, moved here on 2026-12-13. Kept for reference; not planned. Numbers changed from B to D.

#### D1. 🧩 Story mode — L (owner idea 2026-12-05, in progress: `frontend/src/story/`, `backend/story/`, migration `20261207-01`)
A story told through puzzles: chapters of puzzles played in a fixed order, each solve unlocks the next puzzle and the next piece of story (text, an illustration, a map of Logivilia that fills in). Unlocks along the way: new chapters, avatars, header colours, titles and the next puzzle type. Mixes all three types; later chapters use the techniques taught in the tutorials (Part C), so the tutorial paths are its first chapter. Progress per account (guests in localStorage, uploaded on login like drafts).
- **Why cool:** gives the site a heart and a reason to play in order, not only browse.
- **Builds on:** the tutorial paths (Part C) and their unlock logic, achievements and titles, `shared/userSettings.json` avatars/colours.

#### D2. 🧩 Share card after a solve ("Wordle moment") — S–M
After a solve: a "Teilen" button that creates a picture card (puzzle thumbnail as an empty grid, time, ★ difficulty, streak, "ohne Tipps ✓") and uses `navigator.share` on phones / copies a link on desktop. Every puzzle link gets proper Open Graph tags with a server-rendered preview image (`GET /og/puzzle/:id.png`, drawn from `PuzzleThumb` data, never the solution), so links in WhatsApp/Signal/Mastodon look good. A "Kannst du mich schlagen?" link opens the puzzle with the sender's time as the target to beat.
- **Why cool:** free growth: every solve is an invitation.
- **Builds on:** `PuzzleThumb.vue`, best times, the daily puzzle.

#### D3. 🧩 Weekly tournament with server-timed runs — L
A "Wochenturnier": every Monday 5 new puzzles (one per type plus two hard ones), one attempt each, with a live leaderboard until Sunday night and a podium with gold/silver/bronze trophies on the public profile. Times are **measured by the server** (signed start token on open, check on solve, small tolerance for latency, pause not allowed), which also fixes today's weakness that browser times can be faked (see Part C, best-time boards). Season ranking over 4 weeks, with a "Saisonsieger" title.
- **Why cool:** a reason to come back every week and the first leaderboard that can be trusted.
- **Builds on:** `utils/bestTimes.js`, follow digest scheduler (`followMails.js` `start()`), achievements, titles.

#### D4. 🧩 Live duel: race a friend on the same puzzle — L
"Duell starten" on a puzzle or profile creates a room link; both players see the same puzzle, a countdown, and the opponent's progress bar in real time (percent only, never their grid), plus a finish screen with both times and a rematch button. Real-time via Server-Sent Events plus small POSTs (works behind Plesk/Passenger, where WebSockets may not); rooms live in memory with a 30-minute TTL. Duel wins count for a new badge and the "Du vs." card on profiles.
- **Why cool:** the most social thing a puzzle site can do, and nothing comparable exists for logicals.
- **Builds on:** `progressPercent(state)` per plugin, `CompareCard.vue`, follows.
- **Check first:** SSE through netcup's proxy (buffering must be off for the route).

#### D5. 🧩 Endless mode: generated puzzles on demand — L
"Unendlich spielen": choose type, size and difficulty, get a fresh puzzle that is guaranteed unique. Nonograms and linelogs: generate a random/motif picture, check with the solver, adjust until unique and the measured difficulty fits. Logicals later (much harder). Generated puzzles are stored only when someone solves them, so the catalogue does not fill with junk; good ones can be promoted to the catalogue by an Admin.
- **Why cool:** the catalogue never runs out; fast players always have something new.
- **Builds on:** the solvers, `utils/solvableCheck.js` worker pool, `scripts/imageToPuzzle.mjs`, the editors' difficulty estimate.

#### D6. 🧩 Push reminders and streak protection — M
Web Push for the PWA (opt-in in Settings › Benachrichtigungen): "Das Tagesrätsel ist da", "Deine Serie von 12 Tagen endet heute um Mitternacht", "MiraK hat ein neues Rätsel veröffentlicht", "Dein Duell wartet". One "Serienschutz" earned per 7-day streak (max 2 stored) saves a missed day automatically. VAPID keys in Plesk env, subscriptions in a `PushSubscriptions` table, sending through the existing mail-queue pattern.
- **Why cool:** streaks only work if people are reminded; the freeze makes them fair instead of stressful.
- **Builds on:** service worker (`registerServiceWorker.js`), streak logic, notification settings.

### For the admin

#### D7. 🛠 Admin cockpit with real analytics — M (per-puzzle funnel and give-up numbers already exist in the creator stats)
One `/admin` start page instead of separate pages: active players today/week, new accounts, solves per day per type, the review queue and open reports as counters, error rate from `logs/app.log`, and the last backup date. Per puzzle: **opened → started → solved funnel** (from `PuzzleProgress` vs `PuzzleSolves`), give-up rate, hint use and median time. A list "Problem-Rätsel" shows puzzles many players start but few finish. All from our own tables, no external tracker, so no new cookie banner text.
- **Why cool:** you finally see what players do and which puzzles frustrate them.
- **Builds on:** `AdminController`, `/admin/logs`, `assisted` flag on solves.

#### D8. 🛠 Automatic difficulty calibration — M
Compute a solver difficulty for every puzzle on save (A7), then calibrate it with real data: once a puzzle has ~20 solves, compare its median time and hint rate with others of the same type and size, and suggest "eigentlich ★★★★" in the cockpit (one click to accept, or turn on auto-adjust). Difficulty badges and the per-difficulty achievements become fairer at the same time.
- **Why cool:** star ratings players can trust, without you guessing.
- **Builds on:** D7 numbers, solver results, migration pattern for the backfill.

#### D9. 🛠 Content calendar and featured puzzles — M
A calendar view to plan the daily puzzle (today it is picked by `utils/dailyPuzzle.js`), the tournament sets (D3) and featured puzzles on the start page weeks ahead; empty days fall back to the picker. Plus a simple announcement banner ("Neue Rätselart ab Montag!") with start/end date in de + en, and the option to send it to everyone who opted in to news mail or push.
- **Why cool:** you run the site like a magazine, not by hand each morning.
- **Builds on:** `dailyPuzzle.js`, the home endpoint, mail queue, D6 push.

#### D10. 🛠 Moderation toolkit with audit log and review assistant — M–L (partly built: comment reports, word filter and audit log, migration `20261213-01`)
- **Comment reports** (like profile reports today), a word filter that holds suspicious comments for review, and user actions: mute comments for N days, block publishing, lock the account, each with a reason the user sees.
- **Audit log** of every Admin action (review, edit of a published puzzle, report handled, mute) with who and when, readable in the cockpit.
- **Review assistant** in `/admin/review`: for each submission it shows the solver report (unique ✓, steps, computed difficulty), near-duplicates of existing puzzles (same picture / same clues), and for logicals an optional draft English translation and spelling check (Claude API, only when an `ANTHROPIC_API_KEY` is set; the admin always confirms).
- **Why cool:** as more creators join, you can keep quality high in minutes instead of hours.
- **Builds on:** `UserReports`, `puzzleStatus.js`, `logicalTranslation.js`, solvers.
