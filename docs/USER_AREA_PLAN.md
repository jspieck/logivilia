# User area redesign – build plan

_Created 2026-11-28. Design drafts (all pages refined, German copy):
https://claude.ai/artifact/B9ehcPHMHy2hAFKwtJJ4Cq — read the matching artboard
(`project/<Name>.dc.html`) before building a page._

This file is the hand-over between work sessions. Each phase is meant to run in
its own fresh session: read this file, read the artboard(s) of the phase, build,
test, then tick the phase off here and note anything that changed.

## Decisions already made

| Topic | Decision |
|---|---|
| Structure | One user area with tabs: Übersicht, Statistiken, Erfolge, Meine Rätsel (+ detail per puzzle), Einstellungen; plus the public profile for visitors |
| Look | Navy `#262664`, purple `#7957d5`, amber `#f2b544`, Source Sans; type colours Logikrätsel = navy, Nonogramm = purple, Linelog = amber |
| Language | German first; every string through vue-i18n in `de.json` **and** `en.json` |
| Gamification | Keep XP, levels, streaks; achievements as 14 badges × Bronze/Silber/Gold (42 tiers) with rarity per tier |
| Overview | Weiterspielen first (big card + 2 small), then 4 number tiles, then Letzte Aktivitäten + sidebar (Nächster Erfolg, Fortschritt im Katalog, Für dich empfohlen). No activity calendar |
| Statistics | Filters (range, type), summary tiles, Gelöst pro Woche, Persönliche Rekorde (with average of all players), Bestenliste, Schwierigkeitsgrade, Wann du rätselst, table of all solves (search, sort, paging). No "how you compare", no calendar |
| My puzzles | Keep the table, sent-back banner, feedback, ratings; new detail page per published puzzle |
| Settings | Side menu, one section at a time: Profil, Konto & Sicherheit (incl. devices), Privatsphäre, Rätsel-Einstellungen, Benachrichtigungen, Meine Daten |
| Avatars | Pick from animals only (no uploads) |
| Public profile | Created puzzles first; "Du vs. X" for logged-in visitors; recent comments; Folgen; Melden |

## Current code (starting point)

- `frontend/src/components/User.vue` – the whole profile today (header, counts, embedded `MyPuzzles`, edit form, export, delete). Route `/user/:id`.
- `frontend/src/components/MyPuzzles.vue` – drafts and own puzzles; also at `/my-puzzles`.
- `backend/controllers/UserController.js` – `show`, `update`, `exportData`, `destroy`, `solved`.
- Data that already exists: `PuzzleSolve` (createdAt = first solve, `bestSeconds`), `PuzzleProgress` (saved games, `state` JSON), `PuzzleRating`, `Comment`, `CommentUpvote`, `Puzzle` (status, reviewNote, width/height/difficulty), rankings (`RankingController`).
- Auth: stateless JWT (1 week), `backend/passport.js`. No server-side sessions.
- Tests: `npm test` (node --test, backend), `npm run test:e2e` (Playwright), `npm run typecheck`, `npm run lint`, i18n check `frontend/src/i18n/check.ts`.
- Migrations: `backend/migrations/YYYYMMDD-NN-name.js`, run by `backend/migrator.js` on start.

## Phases

Order matters: each phase builds on the one before. Status: ☐ open · ◐ in progress · ☑ done.

### ☑ Phase 0 – Skeleton (frontend only)
- Child routes under `/user/:id`: `''` (Übersicht), `statistik`, `erfolge`, `raetsel`, `raetsel/:puzzleId`, `einstellungen/:section?`. Keep `/my-puzzles` as a redirect. Owner-only tabs redirect visitors to the public profile.
- `components/user/UserLayout.vue` with `ProfileHeader.vue` (site nav stays in App.vue) and the tab bar; visitor mode = no tabs, follow/report bar (buttons disabled until Phase 5).
- Shared styles for cards, pills, switches in one SCSS partial; type colours in one JS map.
- Move the existing pieces (counts, MyPuzzles, edit form, export/delete) into the new tabs so nothing is lost.
- Done when: all tabs reachable, old features still work, lint + typecheck + tests pass.
- **Done 2026-11-28.** Notes for the next phases:
  - Files: `components/user/` – `UserLayout.vue` (loads the user, `provide`s it; tabs read it with `useUserArea()` from `userArea.js`), `ProfileHeader.vue`, `UserTabs.vue`, `VisitorBar.vue`, `UserHome.vue` ('' route: Übersicht for the owner, public profile for visitors), `StatsTab.vue`, `AchievementsTab.vue`, `CreatorTab.vue` (the old `MyPuzzles.vue`, moved with `git mv`), `PuzzleDetailTab.vue`, `SettingsTab.vue` + `settings/ProfileSettings.vue`, `settings/DataSettings.vue`, helpers `TypeCounts.vue`, `ComingSoon.vue`. `User.vue` is deleted (nothing left over for Phase 6).
  - Route names: `UserProfile`, `UserStats`, `UserAchievements`, `UserPuzzles`, `UserPuzzleDetail`, `UserSettings`. Owner-only tabs have `meta.ownerOnly`; a global `router.beforeEach` sends others to `UserProfile` (global, not `beforeEnter`, so it also runs when only `:id` changes). `/my-puzzles` → own `raetsel` tab, or `/login` when logged out. The navbar link "Meine Rätsel" points at the tab.
  - Settings section slugs (German, in `SETTINGS_SECTIONS`): `profil`, `konto`, `privatsphaere`, `raetsel`, `benachrichtigungen`, `daten`; `/einstellungen` and unknown slugs go to `profil`. Profil (city, gender, birth year, Über mich) and Meine Daten (export, delete account) work; the other four show a "kommt bald" card.
  - Owner's "Öffentliches Profil ansehen" = `/user/:id?ansicht=oeffentlich`; it already shows a small "So sehen andere dein Profil" bar with a way back (Phase 5 can restyle it).
  - Header: `ProfileHeader` takes `level`, `xp` (`{ current, next }`), `streak`, `bestRank` props, all `null` for now and then hidden; only the "gelöst" tile shows. Subtitle shows the role until titles exist (Phase 4). City, gender, age and "Mitglied seit" are pills (gender/age were public on the old profile too – Phase 3 privacy flags should cover them).
  - Visitor bar shows "N eigene Rätsel"; Folgen/Melden are disabled buttons. Followers and "Lösungen dieser Rätsel" are left out until Phase 5.
  - Published puzzles in Meine Rätsel have a "Statistik" button to the detail route (name, type, link to the puzzle + placeholder).
  - Shared styles: `styles/_user-area.scss` (variables + global `ua-` classes: `ua-page`, `ua-container`, `ua-card`, `ua-pill`, `ua-btn`, `ua-field`, `ua-switch`), loaded unscoped by `UserLayout.vue`. Avoid Bulma class names in the user area (`.tile`, `.level`, `.menu-label` collide). Type colours: `puzzles/typeColors.js` (`TYPE_COLORS`, `PUZZLE_TYPES`, `typeColor()`).
  - Font: `'Source Sans 3', 'Source Sans Pro'` stack, no Google Fonts link (privacy); the site's own Source Sans Pro is used.
  - i18n: new block `userArea.*` in `de.json`/`en.json`; the moved pieces still use `user.*` and `creator.*` (`creator.loginNeeded` removed, unused now).
  - `e2e/account.spec.js` now opens `/user/:id/einstellungen/daten`. lint, typecheck, `npm test` (236) and `npm run test:e2e` (10) pass.

### ☑ Phase 1 – Übersicht + Statistiken (existing data only)
- `GET /users/me/dashboard`: saved games (from PuzzleProgress, with puzzle name/type/size, updatedAt, percent – needs a `progressPercent(state)` per puzzle plugin in `shared/puzzles`), KPIs, streak (from solve dates, Europe/Berlin day boundaries), activity feed (solves, ratings, comments, rank changes if cheap, solves of own puzzles), catalogue progress per type, 4 recommendations (unsolved, published, matching the difficulty the user solves fastest).
- `GET /users/:id/stats?range=30d|90d|1y|all&type=`: weekly solves per type, summary, records per category (best + own average + everyone's average from `bestSeconds`), difficulty mix, weekday histogram, ranks per type.
- `GET /users/:id/solves?q=&sort=date|time|name&type=&page=`: paged solve list.
- Respect privacy later (Phase 3 adds the flags; design endpoints so the check is one place).
- Not yet: "Zeit beim Rätseln" and "Beim ersten Versuch" (need new tracking – leave tiles out or add tracking columns to PuzzleSolve in this phase: `totalSeconds`, `wrongChecks`).
- Tests for streak and records calculations.
- **Done 2026-11-28.** Notes for the next phases:
  - Decision: "Zeit beim Rätseln" and "Beim ersten Versuch" are **left out** (the owner chose this; no tracking columns). The Statistiken summary has four tiles: Gelöst, Ø Lösungszeit, Schnellste Lösung, Längste Serie. Adding them later means a migration (`PuzzleSolve.totalSeconds`, `wrongChecks`) and the boards sending both with the solve.
  - Backend: `controllers/UserAreaController.js` (three endpoints, routes in `routes.js` before `/users/:userId`), pure calculations in `utils/userStats.js` (German days via Intl, `streakFromDays`, `recordCategory`/`computeRecords`, `solveBuckets`, `timeHistograms`, `favouriteSlot`, `rankOf`), tests in `test/userStats.test.js` (26). New error code `USER_STATS_FAILED`.
  - **Privacy in one place:** `utils/userPrivacy.js` `canSee(viewer, owner, section)` with sections `dashboard` (owner only), `stats`, `solves` (owner and Admins for now). Phase 3 adds the flags there; Phase 5 can open stats to visitors there. All three endpoints need a login.
  - `progressPercent(state)` is in each plugin (`shared/puzzles/*.js`, typed in `shared/index.d.ts`): nonogram = decided cells, linelog = cells covered by paths, logical = filled table cells or marked grid cells, whichever is further.
  - Streak: a day counts in Europe/Berlin; the current streak stays alive until a whole day passes without a solve (yesterday counts while today is open). Days come from `PuzzleSolve.createdAt` (first solve only – re-solving does not extend a streak).
  - Records: categories Nonogramm ≤10 / ≤15 / >15 (larger side), Logikrätsel ★–★★ / ★★★–★★★★ / ★★★★★, Linelog together. "Aufgestellt" is `PuzzleSolve.updatedAt` (only changes on a new best). Everyone's average = SQL SUM/COUNT of `bestSeconds` grouped by puzzle shape. Records are all-time (the range filter does not apply); the type filter does.
  - Ranks: same order as the Bestenliste (solves, then lower id), per type, all-time. No rank movement (▲/▼) – needs stored history; also no "rank changes" in the feed.
  - Dashboard: `UserLayout` loads it for the owner and `provide`s `dashboard` (+ `reloadDashboard`); `ProfileHeader` now gets `streak` and `bestRank` (hidden in the public preview). Feed = solves, ratings, comments, "dein Rätsel wurde diese Woche N-mal gelöst"; Phase 4 adds achievements there. Recommendations: difficulty with the lowest mean of own time / puzzle average (≥ 2 timed solves), else most-solved difficulty; unsolved, not own, not saved; most solved first, types mixed. "Nächster Erfolg" left out until Phase 4.
  - Frontend: `components/user/OwnerOverview.vue` (owner branch of `UserHome.vue`), `StatsTab.vue`, helpers in `format.js`. SCSS variables moved to `styles/_user-area-vars.scss` so scoped styles can `@use '../../styles/user-area-vars' as ua;` without duplicating the global `ua-` classes. Bulma's `.tile` class bit again (summary tiles are `.sum-tile`).
  - "Ganzen Verlauf ansehen" links to `statistik#verlauf`. "Neu beginnen" deletes the saved game (local + `DELETE /puzzles/:id/progress`) and opens the puzzle.
  - i18n: `userArea.typePlural`, `userArea.overview.*`, `userArea.stats.*` (de + en). lint, typecheck, `npm test` (262) and `npm run test:e2e` (10) pass; checked in the browser with the e2e seed server (de + en).

### ☑ Phase 2 – Meine Rätsel + Rätsel-Statistik
- Extend `GET /my/puzzles` with solves, 8-week trend, avg time, rating, comment count, unanswered comment count.
- `GET /my/puzzles/:id/stats` (owner or Admin): KPIs, weekly solves (16 w), started vs solved (started = solves + open PuzzleProgress rows), give-up point (percent of open saves), time histogram, rating breakdown, comments, top 5 fastest.
- Open decision: "Geöffnet" count needs a new view counter (table or column, throttled per user/IP). "Gefühlte Schwierigkeit" needs a new question after solving. Both can be skipped in the first version.
- **Done 2026-11-28.** Notes for the next phases:
  - Decision: "Geöffnet" and "Gefühlte Schwierigkeit" are **left out** (the owner chose this; no migration). The funnel is "Vom Anfangen zum Lösen" with two steps (Angefangen, Gelöst); no felt-difficulty line under the ratings. Adding them later: a view counter table + a question after solving.
  - Backend: new `controllers/CreatorController.js` (`mine`, `feedback`, `puzzleStats`; `PuzzleController.mine` removed), pure calculations in `utils/creatorStats.js` (`weeklyCounts`, `unansweredComments`, `giveUpPoint`, `timeHistogram`, `ratingBreakdown`, `median`), tests in `test/creatorStats.test.js` (14).
  - Endpoints: `GET /my/puzzles` is still an array; each row has `stats: { solves, solvesThisWeek, trend[8], averageSeconds, rating: { average, count, counts[5] }, comments, unanswered }`. New `GET /my/feedback` (4 newest comments of others on own published puzzles + totals). `GET /my/puzzles/:puzzleId/stats` for the author or an Admin (403 otherwise).
  - **Everything counts other players only**: the author's own solves, saves, ratings and comments are left out (an Admin sees the same numbers as the author).
  - "Unbeantwortet" = a comment by someone else that is top-level or answers one of the author's comments, with no direct reply by the author. Talk between other players does not count.
  - Started = solves + open saves; saves of players who solved it anyway (replays) are not open. Give-up point = fullest 10 % bin of the open saves' `progressPercent`. Lösungsquote = solved / started. Only logged-in players count (guests have no saves or solves).
  - Time histogram: equal bins of a round width (10 s … 2 h) so ~90 % of the times fit into ≤ 8 bins, last bin open; the fullest bin is highlighted. The note compares the puzzle's average with other published puzzles in the same record category (Phase 1 categories).
  - The detail page shows the nonogram's solution picture (author/Admin only endpoint); other types have no picture.
  - Frontend: `CreatorTab.vue` (KPIs, one banner per sent-back puzzle, one table for puzzles and drafts with status filter + sort, Neueste Rückmeldungen, Erhaltene Bewertungen), `PuzzleDetailTab.vue`, shared `RatingBreakdown.vue` and `CommentItem.vue`; `format.js` gained `initials`, `isoWeek`, `integer`. "Antworten" links to `/puzzle/:id#comment-area`. Published puzzles stay locked for authors; Admins get an extra "Bearbeiten" link. The design's "22 % schneller" hint on the overview was left out.
  - i18n: `userArea.creator.*`, `userArea.puzzleStats.*`; unused `creator.*` keys (old list) and `userArea.puzzles.{details,back,statsTitle,statsSoon}` removed.
  - `e2e/server.js --with-seed` now adds creator demo data (e2euser owns 3 published, 1 pending, 1 sent-back nonogram; 8 demo players solve, save, rate, comment). Plain `node e2e/server.js` (Playwright) is unchanged.
  - lint, typecheck, `npm test` (276) and `npm run test:e2e` (10) pass; checked in the browser with the e2e seed server (de + en, desktop + 375 px).

### ☐ Phase 3 – Einstellungen
- Migration: User columns `avatar` (string key), `headerColor`, `titleKey`, `favoriteType`, `privacy` JSON, `preferences` JSON, `notifications` JSON (defaults decided once, documented here).
- Validate `PATCH /users/:id` (whitelist, enum checks, bio ≤ 500).
- Change password (current + new), change e-mail (re-verification mail, reuse verify flow).
- Devices: needs server-side sessions – new `UserSession` table (id, userId, userAgent label, city?, lastSeenAt), JWT carries `sid`, passport checks it is not revoked, endpoints list/revoke one/revoke all. Mind the 1-week token lifetime.
- Preferences used by the boards (timer, highlight mistakes, hide solved) and overview filters; language synced to `setLocale`.
- Dark mode: real effort across all pages – decide whether it is in scope or a later project.
- Avatar art: 5 new animals (Fuchs, Eule, Frosch, Igel, Pinguin) in the style of `assets/bear.svg` / `cat.svg` / `chicken.svg`.
- Data export: include the new columns.

### ☐ Phase 4 – Erfolge, XP, Level
- `shared/achievements.js`: the 14 definitions with three thresholds and XP each (copy from the Erfolge artboard); XP→level formula.
- `UserAchievement` table (userId, key, tier, reachedAt). Award in one service called after solve, publish (review), rating, upvote; plus a backfill script/migration for existing users.
- Rarity: share of users with ≥ tier (cache, recompute periodically or on read with a short cache).
- Vitrine: `pinnedAchievements` (max 3) on User; titles unlocked by Gold tiers feed `titleKey`.
- Fill the header (level, XP bar), Overview "Nächster Erfolg", Erfolge tab, activity feed entries.

### ☐ Phase 5 – Öffentliches Profil
- `GET /users/:id` returns only what the privacy flags allow; created puzzles with thumbnails, recent solves, recent comments, Vitrine, ranks.
- `GET /users/:id/compare` (logged-in): per-type solves, a best time, longest streak, Gold tiers, shared solves and who was faster.
- Follow: `UserFollow` table, follow/unfollow, follower count; e-mail followers on publish (respect notification settings, batch to avoid mail floods – SMTP is the netcup mailbox).
- Report: `UserReport` table + list in the Admin review area with "mark handled".
- Owner sees the "So sehen andere dein Profil" banner via "Öffentliches Profil ansehen".

### ☐ Phase 6 – Polish
- Mobile pass on every tab, empty states (new user with 0 solves, no saved games, no own puzzles), loading states.
- e2e: visit each tab as owner and visitor; change a setting; pin an achievement.
- Remove leftovers of the old `User.vue`; update `docs/HANDOVER.md`.

## Open questions (ask the owner when the phase starts)
1. Dark mode now or later? (Phase 3)
2. Track "Geöffnet" and "Gefühlte Schwierigkeit"? (Phase 2)
3. XP amounts and level curve – take the draft numbers as a start? (Phase 4)
4. Who draws the 5 new avatars? (Phase 3)
