# Logivilia – Handover

_Last updated: 2026-11-28 (user area redesign, see §4 "User area" and [USER_AREA_PLAN.md](USER_AREA_PLAN.md))_

Logivilia is a German-language puzzle site with three puzzle types, user accounts, ratings, comments and leaderboards. This document is what a new developer needs to run, understand and safely change the project. For the prioritised list of what to improve next, see [IMPROVEMENT_AUDIT.md](IMPROVEMENT_AUDIT.md).

---

## 1. Action required before anything else

| What | Why | Who |
|---|---|---|
| **Change the mailbox password for `passwortreset@logivilia.com`** | It was hardcoded in `AuthenticationController.js` and is in the GitHub history (`github.com/jspieck/logivilia`). Removing it from the code does not undo the leak. | Owner (mail hosting) |
| ~~Set `SMTP_PASSWORD` and `JWT_SECRET` in production~~ | Done 2026-11-14 (netcup Plesk → Node.js → Umgebungsvariablen). | – |
| ~~Commit and deploy the security fixes~~ | Done 2026-11-14 (`37f881e`, live on logivilia.de). | – |
| Confirm password-reset e-mails arrive | The server logs `E-mail "..." accepted by <host>` or `E-mail could not be sent: ...` for every attempt (log file `logs/app.log`, readable via `GET /api/admin/logs`, see [OPERATIONS.md](OPERATIONS.md)). | Owner |
| If the live DB was ever seeded: change the seed Admin's password | The old seed file contained known plain-text passwords (still in git history). | Owner |
| **Back up the live DB before deploying the 2026-11-14 version** | On its first start the server applies the new migrations: it adds the generic puzzle tables, copies puzzles, ratings, solves and comment links into them, and adds the e-mail verification columns (existing accounts count as verified). See §7. | Owner |
| **Back up the live DB before deploying the user-area version (2026-11-28)** | On its first start the server applies migrations `20261128-01` to `-03`: settings columns and the `UserSessions` table, the `UserAchievements` table with a backfill of every user's tiers (can take a moment on a big DB), `UserFollows`, `UserReports` and `Puzzles.publishedAt`. Logins from before stay valid until they expire (tokens without a session id). | Owner |
| After that deploy: check the weekly follow mail | The web process sends the digest from Monday 08:00 (Berlin) through an in-memory queue (~20 mails/min). Check `logs/app.log` on the first Monday. | Owner |
| Check the Node.js version in Plesk | `vue-i18n` 11 (security update) declares Node ≥ 22 for the build; CI uses 22. If Plesk runs 20, switch it to 22 or newer. | Owner |

**Hosting:** netcup webhosting with Plesk. Node.js app: Anwendungsstamm `/logivilia.de/httpdocs`, Startdatei `app.js`, Dokumentenstamm `/logivilia.de/httpdocs/frontend/dist`. Deploy: push → Plesk Git "Pull updates" → NPM install (if dependencies changed) → run script `build` (if `frontend/`, `kartenspiele/`, `fussball/` or `minigolf/` changed; it also installs and builds these games) → App neu starten.

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 2. Repository layout

The active project is **`F:\Logivilia\logivilia`** (git, remote `github.com/jspieck/logivilia`, branch `main`).

```
logivilia/
├── app.js                 # Single Express server: /api routes + frontend (static in prod, proxy in dev)
├── package.json           # Root scripts (install-all, build, dev, start, deploy, seed)
├── .env.example           # All environment variables, documented
├── backend/
│   ├── routes.js          # Every API route and its middleware
│   ├── config/config.js   # Env-based config (DB, JWT, mail)
│   ├── controllers/       # Request handlers
│   │   ├── PuzzleController.js   # Puzzles, checks, solves and ratings for every type
│   │   ├── ProfileController.js  # Public profile, compare, follow, report (user area)
│   │   ├── UserAreaController.js # Dashboard, statistics, solve list (user area)
│   │   ├── CreatorController.js  # Meine Rätsel and per-puzzle statistics
│   │   └── AccountController.js  # Password, e-mail change, devices (sessions)
│   ├── models/            # Sequelize models (loaded automatically by models/index.js)
│   ├── puzzles.js         # Loads the shared puzzle-type plugins (dynamic import)
│   ├── policies/          # Middleware: isAuthenticated, Joi validation, rateLimit
│   ├── utils/
│   │   ├── userView.js        # Which user fields may be sent (own vs. public)
│   │   ├── userPrivacy.js     # canSee(viewer, owner, section): the one place for privacy rules
│   │   ├── userSettings.js    # Settings defaults + PATCH validation (options in shared/userSettings.json)
│   │   ├── achievements.js    # Awarding tiers, XP/level, rarity (rules in shared/achievements.js)
│   │   ├── sessions.js        # Server-side sessions behind the JWT (devices list)
│   │   ├── userStats.js, creatorStats.js        # Pure calculations for the user area
│   │   └── commentMails.js, followMails.js, mailQueue.js  # Notification mails
│   │   ├── puzzleView.js      # Puzzle as sent to players (plugin computeClues, no solution)
│   │   └── legacyPuzzles.js   # Old per-type rows -> generic tables (seed + migration)
│   ├── migrator.js        # Runs migrations/ (Umzug); `npm run migrate`, `migrate:status`
│   ├── migrations/        # The only source of the schema (no sequelize.sync())
│   ├── scripts/           # migrateToPuzzles.js (dry run), dropLegacy.js, fixNonogramSizes.js
│   └── seed/              # JSON seed data + seed script (drops all tables, migrates, fills)
├── e2e/                   # Playwright smoke tests + their server (in-memory DB)
├── docker-compose.yml     # Local MySQL 8.4 for development
├── shared/                # Used by backend and frontend
│   ├── errorCodes.json    # API error codes
│   ├── achievements.js    # The 16 achievements, thresholds, XP and level curve
│   ├── userSettings.json  # Avatars, colours, titles, privacy/preference/notification defaults
│   ├── index.d.ts         # Types, incl. the PuzzleTypePlugin interface
│   └── puzzles/           # One plugin per puzzle type: data fields, checks, clues, validation
└── frontend/              # Vue 3 + Vite + Pinia, Oruga UI (Bulma CSS), vue-i18n
    └── src/
        ├── components/    # Pages and widgets (*Overview.vue, LogicalCreate.vue, ...)
        │   └── user/      # The user area: UserLayout + one component per tab, settings/
        ├── settings/      # Theme (dark mode), account settings, avatars
        ├── styles/        # app.css, dark.scss (tokens), _user-area.scss (ua- classes)
        ├── puzzles/       # PuzzlePage.vue, type registry, one board per type, engine/ (input, zoom, undo)
        ├── services/      # One axios wrapper per API resource
        ├── store/store.js # Pinia store (token + user), persisted in sessionStorage
        └── router/index.js
```

Folders **outside** the repo in `F:\Logivilia` (`logivilia-backend/`, `logivilia-frontend/`, `logiviliaBackend/`, the installers, `logivilia.sqlite`, `PasswordDatabase.txt`) are old copies or downloads. They are not used by the current app. Archive or delete them once you have checked that nothing in them is needed.

---

## 3. Running locally

**Requirements:** Node.js 22 or newer, plus MySQL (production runs MySQL; `docker compose up -d` starts a local MySQL 8.4 whose credentials match `.env.example`). Postgres and SQLite drivers were removed; SQLite remains only as a dev dependency for the tests.

```bash
npm install
```

```bash
cp .env.example .env
```

Fill in `.env`. The minimum is the DB settings and `JWT_SECRET`. Start MySQL and create the schema (the server also does this on start):

```bash
docker compose up -d
```

```bash
npm run migrate
```

Optionally seed the database. **Warning: this drops every table**, then rebuilds the schema from the migrations. It prints random passwords for the seed users; set `SEED_PASSWORD` to choose one instead:

```bash
npm run seed
```

Run the backend tests (in-memory SQLite, no database or mail server needed):

```bash
npm test
```

Run the browser smoke tests (Playwright, Chromium; one per puzzle type, the account pages and the user area: `settings`, `achievements`, `profile`, `userArea` specs). They need a build and, once, the browser. If port 4173 is taken, set `E2E_PORT` (e.g. `E2E_PORT=4177`); `node e2e/server.js --with-seed` starts the same server with demo data for trying the UI by hand (users `e2e@example.com` and Admin `admin@example.com`, password `e2e-pass1`):

```bash
npm run build
```

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and on pull requests: lint, typecheck, the backend tests on SQLite and again on a MySQL 8.4 service, the build plus the browser tests, and `npm audit --omit=dev --audit-level=high`. There is no update bot: dependency updates are done by hand with Claude Code (`npm outdated`, `npm audit`, `npm update`, then the checks above).

Start the backend (port 3000), which proxies everything outside `/api` to the Vite dev server on port 8081:

```bash
npm run dev
```

Start the frontend dev server in a second terminal:

```bash
cd frontend && npx vite --port 8081
```

Then open `http://localhost:3000`.

**Production** (`npm run deploy`): installs everything, builds the frontend into `frontend/dist`, and `app.js` serves it statically when `NODE_ENV=production`. The build moves `index.html` out of `dist` into `frontend/dist-shell/index.html`: on Plesk the web server answers files in the document root itself, so with `dist/index.html` there `/` never reached Express. Every page request now goes to `backend/seo`, which sends that shell with real content for search engines on the public pages (see *Search engines* below).

### Environment variables

All variables are documented in [`.env.example`](../.env.example). The important ones:

| Variable | Notes |
|---|---|
| `NODE_ENV` | `production` serves `frontend/dist` and enforces `JWT_SECRET` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL, in development and production |
| `DB_MIGRATE_ON_START` | Default `true`: the server applies pending migrations when it starts. `false`: it refuses to start while any are pending (run `npm run migrate`). |
| `JWT_SECRET` | Required in production. In dev a random one is used if missing (logins are lost on restart). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Password-reset mail |
| `APP_URL` | Used in reset links, default `https://logivilia.com` |
| `SITE_URL` | Domain for canonical URLs, hreflang and `sitemap.xml`, e.g. `https://logivilia.de`. Without it they use the host of each request. |
| `ALLOWED_ORIGINS` | Comma-separated. Leave empty when the frontend is served by the same server (normal case). |

`.env` files are git-ignored; never commit them.

---

## 4. How the system works

### Puzzle types

| Type | Internal name | `data` | Checked how |
|---|---|---|---|
| Nonogram (picture logic, multi-colour) | `nonogram` | `width`, `height`, `numColor`, `colors`, `solution` (2D, 0 = empty, k = colour k) | Every row and column must match the clues of the solution |
| Linelog (number paths, Link-a-Pix style) | `linelog` | same, plus `information` (the numbers shown) | Coloured grid must equal `solution` |
| Blocklog (rectangles by area, Block-a-Pix style) | `blocklog` | `width`, `height`, `numColor`, `colors`, `information` (one number per rectangle = its area), `solution` | Coloured grid must equal `solution`; must be unique by layout (`blocklogSolver.js`) |
| Logical (logic grid / zebra puzzle) | `logical` | `description`, `question`, `clues`, `attributes`, `solution` (table, first column = row label), `image` | Table must equal `solution` |

Seed data: 241 nonograms, 85 linelogs, 64 logicals, 10 blocklogs (`seed/blocklogs.json`, built from the pixel motifs in `seed/blocklogMotifs.json` by `node scripts/makeBlocklogs.mjs`; no editor or lessons yet), plus 39 big motif puzzles in `seed/motifPuzzles.json`: 14 nonograms (50x50 to 60x40) and 25 linelogs (20x20 to 30x30), drawn as SVG in `seed/motifs/` (list in `manifest.json`). `npm run generate:puzzles -w backend` rebuilds them with `scripts/imageToPuzzle.mjs`, the picture-to-puzzle step. It renders each image in headless Chromium, turns it into a grid (by palette or by the editor's colour clustering), makes it unique with the solvers and runs the save check; `--preview <file.html>` shows image, grid and result side by side. It also takes PNG/JPG, so open-licence images can be added to a manifest (note the licence there). `npm run seed` and `e2e/server.js --with-seed` load the motif puzzles after the others.

**One model for all types.** Every puzzle is a row of `Puzzles`: common columns (`type`, `name`, `difficulty`, `date`, `author`, `UserId`, `legacyId`) plus a `data` JSON with the fields above. `PuzzleRatings` (one per user and puzzle), `PuzzleSolves` (verified solves, one per user and puzzle) and `Comments.PuzzleId` refer to it. `legacyId` is the puzzle's ID in the old per-type table, so old links such as `/nonogramSolve/12` still redirect to `/puzzle/<id>`.

**Puzzle-type plugins.** What differs between types lives in one module per type, `shared/puzzles/<type>.js`, which backend and frontend both import:

| Member | Used for |
|---|---|
| `dataFields` | which request fields are stored in `data` |
| `checkData(data)` | rejecting incomplete or broken puzzles on create/edit (`400 PUZZLE_INVALID`) |
| `computeClues(data)` | what players get instead of the solution (e.g. nonogram `rowClues`/`columnClues`) |
| `validate(data, answer)` | whether an answer is correct (check and solve endpoints) |
| `solve`, `hint` | planned for the solver (audit B6/B8); declared in `shared/index.d.ts`, not implemented yet |

The frontend registry (`frontend/src/puzzles/index.js`) adds each type's board component. `PuzzlePage.vue` loads a puzzle, renders its board, and handles what every type shares (recording the solve, rating, "already solved", comments). Boards get the puzzle and a `submit(answer)` function and emit `solved`; the grid boards share pointer input (Pointer Events, so mouse and touch use one path), zoom and undo/redo from `frontend/src/puzzles/engine/`.

The backend is CommonJS and the plugins are ES modules, so `backend/puzzles.js` loads them with a dynamic `import()`; `createApp` holds `/api` requests until they are loaded (only right after start). Scripts and tests `await require('./puzzles').ready`.

### Grid encoding (important when touching solve code)

The **stored** encoding is `0 = empty, k = colour k`, drawn with `colors[k - 1]`; the last entry of `colors` is the background. The boards use a different **UI** encoding: colour index `k - 1`, plus a background index and, for nonograms, a "marked empty" dot index. Each board has an `answer()` helper that converts the UI grid back to the stored encoding before it is submitted. If you change how a board stores its grid, update that helper as well.

### Authentication

- `POST /api/login` and `/api/register` return `{ user, token }`.
- The token is a JWT containing `{ id, sid }` and is valid for 7 days. `sid` is a row in `UserSessions` (browser, system, last activity – the "Angemeldete Geräte" list); passport loads the user from the DB on every request and rejects tokens whose session was signed out or expired (`backend/passport.js`, `utils/sessions.js`). Tokens from before 2026-11-28 have no `sid` and stay valid until they expire, unless the user signs out everywhere. The app calls `GET /users/me` on start and logs out on 403.
- The frontend keeps the token in Pinia and persists it in `sessionStorage`. `services/Api.js` adds it as a `Bearer` header.
- Roles: `Mitglied` (default) and `Admin`. An Admin may edit any puzzle.
- User objects leave the server only through `utils/userView.js`: `ownUser` includes the e-mail and `emailVerified`, `publicUser` neither. Neither ever includes the password hash, reset or verification tokens.
- **E-mail verification:** registration mails a link (`/verify/<token>`, token stored as SHA-256). Until it is opened, the account can log in, solve and rate, but `policies/isVerified.js` refuses comments and publishing or editing puzzles (`403 EMAIL_NOT_VERIFIED`). The site shows a banner with "Link erneut senden". A password reset also verifies the address. Accounts from before 2026-11-14 were marked verified by the migration.
- **Own data (GDPR):** Einstellungen › Meine Daten (`/user/:id/einstellungen/daten`): download everything as JSON (`GET /users/:id/export`) and delete the account with the password (`DELETE /users/:id`). Deletion removes solves, ratings, comments (other users' replies to them are then hidden, as with a normal comment delete) and upvotes; published puzzles stay without `UserId`, and lose `author` if it was the username. `/datenschutz` describes what is stored.

### Solving flow

1. `/puzzle/:id` loads the puzzle **without its solution** (`GET /api/puzzles/:id`). `utils/puzzleView.js` sends the common columns plus the plugin's `computeClues(data)`.
2. The board decides when the player is done: nonograms when every line matches its clues (with the same shared `lineMatches` the server uses), linelogs when every number is connected by a path of the right length, logicals when the player clicks "Überprüfen" with every field filled.
3. Logged-in players who have not solved it yet then call `POST /api/puzzles/:id/solve` with `{ answer }`. The server checks it with the plugin's `validate` and adds a `PuzzleSolves` row. A wrong answer gets `400 SOLUTION_INCORRECT`.
4. Guests, and players who solved the puzzle before, call `POST /api/puzzles/:id/check` with the same body instead. It answers `{ solved: true | false }`, records nothing, needs no login, and is limited to 30 requests per minute per IP.
5. If the player used "Tipp" or "Prüfen" (any type), the board marks the game `assisted` (saved with it) and `PuzzlePage` sends no time: the solve counts, but neither the personal best nor the best-time boards change.

### API overview

All routes are in [`backend/routes.js`](../backend/routes.js), under the `/api` prefix.

| Area | Routes | Auth |
|---|---|---|
| Auth | `POST /register`, `/login`, `/forgot`, `/reset/:token` | none; rate-limited |
| Users | `GET /users/:id` (public profile; what it contains follows the privacy flags, `?view=public` gives the owner the visitor view), `PATCH /users/:id` (own profile and settings, validated), `GET /users/:id/solved?type=`, `GET /users/:id/export`, `DELETE /users/:id` | PATCH/export/delete: login, own user only |
| User area | `GET /users/me`, `/users/me/data`, `/users/me/dashboard`, `/users/me/following`, `/users/me/sessions` (+ `DELETE`), `POST /users/me/password`, `POST|DELETE /users/me/email`; `GET /users/:id/stats`, `/solves`, `/achievements`, `/compare`, `/followers`; `POST|DELETE /users/:id/follow`, `POST /users/:id/report`; `GET /my/puzzles`, `/my/feedback`, `/my/puzzles/:id/stats` | login; who sees what is decided in `utils/userPrivacy.js` |
| Tutorials ("Lernen") | `GET /tutorials/:type` (lessons with puzzle IDs), `POST /tutorials/:key/solve` (checks the answer; logged in, finishes the lesson and may award "Absolvent"), `GET|POST /users/me/tutorials` (own finished lessons; upload of a guest's lessons) | solve: none (login optional); `/users/me/tutorials`: login |
| Admin | `GET /admin/reports`, `POST /admin/reports/:id/handled` (plus the review routes) | Admin |
| Puzzles | `GET /puzzles?type=`, `GET /puzzles/:id`, `GET /puzzles/legacy/:type/:legacyId`, `POST /puzzles`, `PUT /puzzles/:id` | POST/PUT: login, PUT: owner or Admin |
| Answers | `POST /puzzles/:id/check` (anyone, rate-limited), `POST /puzzles/:id/solve` (login, verified) | see left |
| Player help | `POST /puzzles/:id/assist` (`{ kind: 'hint' \| 'check', state }`: "Tipp"/"Prüfen" for linelogs and logicals, worked out in the solver workers; nonograms do it in the browser) | none; 20/min per IP |
| Best times | `GET /puzzles/:id/times?period=all\|today` (top 10, the viewer's place, `daily` flag) | none (login adds `me`) |
| Ratings | `GET` / `PUT` / `DELETE /puzzles/:id/rating` | login; rating 1–5 |
| Comments | `GET /puzzles/:id/comments`, `POST /puzzles/:id/comments`, `DELETE /comments/:commentId` | POST/DELETE: login, delete own only |
| Upvotes | `GET /commentupvote`, `POST` / `DELETE /commentupvote/:commentId` | login |
| Rankings | `GET /rankings` (top 10 per type, counted in SQL from `PuzzleSolves`) | none |

Rate limits (in memory, per IP, 15-minute window): login 10, register / forgot / reset 5 each, profile reports 5. They reset when the server restarts and are not shared between multiple server instances.

### User area

Built in seven phases on 2026-11-28; every decision and detail is in [USER_AREA_PLAN.md](USER_AREA_PLAN.md) (one section per phase). In short:

- `/user/:id` with tabs Übersicht, Statistik (`statistik`), Erfolge (`erfolge`), Meine Rätsel (`raetsel`, detail `raetsel/:puzzleId`) and Einstellungen (`einstellungen/:section`). Visitors and guests get the public profile only; owner-only routes have `meta.ownerOnly` and a global `router.beforeEach` sends others to the profile. `/my-puzzles` redirects to the own Meine Rätsel tab.
- `components/user/UserLayout.vue` loads the shown user (and, for the owner, the dashboard and achievements) once and `provide`s them; tabs read them with `useUserArea()`. While a tab loads it shows `LoadingBlocks.vue` (grey placeholders after 200 ms).
- **Privacy** in one place: `utils/userPrivacy.js` `canSee(viewer, owner, section)`; flags and all other settings with their defaults in `shared/userSettings.json`.
- **Achievements:** rules in `shared/achievements.js`, awarding after solve, rating, review and upvote in `utils/achievements.js`; re-run the backfill with `node backend/scripts/backfillAchievements.js`.
- **Mails:** review, new comment (once a day per puzzle), reply, weekly follow digest; all respect the user's notification switches and language, and go out through `utils/mailQueue.js` (in memory – a restart drops what is still queued).
- **Dark mode:** `<html data-theme>`, set by `public/theme-init.js` before the first paint and by `settings/theme.js`. Colours are CSS tokens defined only in `styles/dark.scss`; component styles use them with the light colour as fallback (`var(--lv-heading, #262664)`), so light mode needs no tokens. Use the tokens in new styles.
- **Styling rules:** user-area classes start with `ua-` (shared ones in `styles/_user-area.scss`); avoid Bulma class names (`columns`, `tile`, `level`, `subtitle`, …), which Bulma styles globally. Native checkboxes and radios are drawn in `styles/app.css` (accent via `--check-accent`), because some browsers draw them black when the OS is dark.
- **Vue templates:** Vue drops the whitespace between two inline elements on separate lines (e.g. `<strong>1</strong>` + newline + `<span v-if>Follower</span>` renders "1Follower"). Put `{{ ' ' }}` between them or build the string in script.

---

## 5. Change log: security fixes of 2026-11-08 (uncommitted)

| Area | Change | Files |
|---|---|---|
| Secrets | SMTP settings and JWT secret come from env; no `'secret'` fallback; production refuses to start without a strong secret | `config/config.js`, `controllers/AuthenticationController.js` |
| Auth responses | No password hash or reset token in any response; JWT payload is `{ id }` only; no logging of user objects or passwords | `AuthenticationController.js`, `utils/userView.js` |
| Register | Field whitelist, returns `{ user, token }` (auto-login, as the frontend expected) | `AuthenticationController.js`, `policies/AuthenticationControllerPolicy.js` |
| Password reset | Tokens stored as SHA-256 hash and cleared after use; returns `{ user, token }` | `AuthenticationController.js` |
| Forgot password | Same response whether or not the e-mail exists | `AuthenticationController.js`, `frontend/.../Forgot.vue` |
| Password rule | One rule for register and reset: 8–32 chars, ≥ 1 letter, ≥ 1 digit | `AuthenticationControllerPolicy.js` |
| Puzzle CRUD | Login required; edit only by owner or Admin; field whitelist; 404 for unknown IDs; three controllers merged into one factory | `controllers/puzzleController.js`, `*Controller.js`, `routes.js` |
| Solves | Own user only (IDOR fix); server verifies the submitted grid | `controllers/UserController.js`, `utils/verifySolution.js`, the three `*Solve.vue`, `LogicalDisplay.vue`, `services/UserService.js` |
| Comments | Delete route has `:commentId`; upvote count fixed (was at most 1 per row, with duplicate rows); field whitelist and length limit | `CommentController.js`, `routes.js`, `services/CommentService.js` |
| Ratings | Delete routes have an ID; rating must be an integer from 1 to 5 | `*RatingController.js`, `routes.js` |
| Rankings | No crash on an empty user table | `RankingController.js` |
| Linelog | Removed `solved = solved.value`, which made one save path dead code | `LinelogSolve.vue` |
| Server | Rate limiting, `trust proxy`, 1 MB body limit, CORS restricted to `ALLOWED_ORIGINS`, `x-powered-by` off | `app.js`, `policies/rateLimit.js` |
| Repo | Root `.gitignore` (`.env`, `node_modules`, `*.sqlite`, `*.db`), `.env.example` | root |

**Verified:** 31 API smoke checks against a freshly seeded SQLite DB (auth, forged tokens, IDOR, puzzle ownership, solve verification for all three types, comments, upvotes, ratings, rate limiting). The grid conversion was round-tripped for all 181 nonograms and 85 linelogs, and the frontend production build succeeds.
**Not verified:** clicking through the solve pages in a browser, real e-mail sending, and the production database (MySQL vs. Postgres).

**Behaviour changes users will notice:** register and reset log the user in straight away, and the forgot-password confirmation is worded neutrally.

### Search engines (server-rendered pages)

`backend/seo/` (mounted in production after the static files) answers every page request with the built app shell (`frontend/dist-shell/index.html`). For public pages it fills in `<title>`, description, canonical URL, `hreflang` de/en/x-default, Open Graph, schema.org JSON-LD, and readable content inside `<div id="app">`, which Vue replaces when it mounts:

- `/` start page (WebSite), `/<type>-overview` rules, best and newest puzzles (CollectionPage), `/puzzle/:id` published puzzles only, with the clues as text from the plugin's `computeClues` (Game, with AggregateRating), `/user/:id` only for creators with a published puzzle (ProfilePage), plus titles for `/lernen…`, `/leaderboard`, `/impressum`, `/datenschutz`.
- Everything else (app screens, unpublished puzzles, unknown paths) gets the plain shell with `X-Robots-Tag: noindex`; unknown puzzle/user IDs answer 404. Old `/<type>Solve/:id` links get a 301.
- `/sitemap.xml` (both languages, `xhtml:link` alternates) and `/robots.txt` (app screens disallowed). Lists are cached 10 minutes (`seo/data.js`).
- English is the same URL with `?lang=en`; the app reads it too (`src/i18n/index.js`, not stored). Copy and rules texts are in `seo/texts.js`; type names, taglines and intros come from the i18n files.
- The service worker caches `/app-shell` (the plain shell) for offline start, not the pages themselves.
- If the shell is missing (build not run), pages answer 503. Tests: `backend/test/seo.test.js`.

---

## 6. Known issues and gotchas

- **Nonograms with stale cells:** 9 nonograms stored cells outside their declared `width × height` (left over from resizing in the editor). The seed file is fixed. The live database may still contain them; it makes no difference to players (the server ignores those cells when it computes clues and checks solves), but cropping keeps the data clean: `npm run fix:nonograms -w backend` (dry run), then with `-- --apply`. It needs the production DB settings in its environment.
- **`npm run seed` wipes the database.** In production it refuses unless `SEED_CONFIRM=wipe-all-data` is set. Seed users get random passwords, printed once.
- **Plesk's "Node.js-Befehle ausführen" tab does not get the Umgebungsvariablen:** commands run there see `NODE_ENV` unset and no DB settings. Don't judge the live configuration from that tab, and don't run `seed` or `fix:nonograms` there.
- **Old tables after the migration:** `Nonograms`, `Linelogs`, `Logicals`, the three `*Ratings` tables, the unused `UserSolved*` join tables, the `solved*`/`created*` columns on `Users` and `riddleType`/`riddleId` on `Comments` are no longer read. The migration leaves them in place (they are the way back to the previous version). Once the new version has run for a while, back up and run `npm run drop:legacy -w backend` (dry run), then with `-- --apply`.
- **Linelogs and logicals with two valid solutions** are rejected when a player finds the other one: their `validate` compares with the one stored solution. New and edited linelogs can no longer be saved that way (`checkSolvable` runs the linelog solver, `shared/puzzles/linelogSolver.js`); the two seed linelogs that were ambiguous ("Kasette" and "Leuchten", legacy IDs 13 and 18) have one path split in two by migration `20261115-04-unique-linelogs` (same picture, three numbers changed; it runs on the next server start). Logicals have no solver yet.
- **Schema changes go into a new migration** in `backend/migrations/` (file name starts with the date, e.g. `20261201-01-add-x.js`, exporting `up(queryInterface, Sequelize)` and `down`). Changing a model alone changes nothing in the database; `test/migrations.test.js` fails if a model column has no migration.
- **No Content-Security-Policy yet:** `helmet` sets the other security headers; CSP needs an allowlist for the icon/font CDNs and puzzle image hosts.
- **Editors:** `/nonogram-create` and `/linelog-create` (plus `/:id` to edit). The linelog editor paints a picture and turns it into numbers (`generate` in `shared/puzzles/linelogEditor.js`: starts with a 1 on every coloured cell and joins neighbouring paths while the puzzle stays unique). Uniqueness counts by picture, not by path layout. Very open pictures with long numbers (seed linelog 81) are too complex to check in time.
- **Logical puzzle images** are hotlinked from `logiklab.de`.
- **Browser tests are smoke tests:** they solve a tiny nonogram and linelog through the UI and check the logical page and account pages; they do not cover every board feature (undo, zoom, logical drag-and-drop).
- **The MySQL CI job has not been run yet** (no local MySQL when it was written); the same tests pass on SQLite. Check its first run on GitHub.

---

## 7. Database migrations and the move to the generic puzzle model

The schema comes only from `backend/migrations/`, run by Umzug (`backend/migrator.js`); applied migrations are recorded in the `SequelizeMeta` table. Nothing calls `sequelize.sync()` outside tests' legacy fixtures. The server applies pending migrations on start, because Plesk's "Node.js-Befehle" tab does not get the production environment (§6). With `DB_MIGRATE_ON_START=false` it refuses to start instead, and `npm run migrate` applies them.

| Migration | What it does |
|---|---|
| `20261114-01-baseline` | Creates every table that is missing; on a database built by the old `sync()` it adds `Puzzles`, `PuzzleRatings`, `PuzzleSolves`, `Comments.PuzzleId` and the indexes, including unique `(UserId, PuzzleId)` on solves and ratings. |
| `20261114-02-copy-legacy-puzzles` | Copies the old per-type tables into the generic ones (puzzles keep their old ID as `legacyId`; ratings one per user and puzzle, invalid ones skipped; solves from the `solved*` arrays; comment links), in one transaction. Does nothing on a database without old tables or when `Puzzles` already has rows. |
| `20261114-03-email-verification` | Adds `Users.emailVerified` (existing accounts set to verified) and `emailVerificationToken`; widens `resetPasswordExpires` to BIGINT. |
| … | Later migrations up to `20261122-03` (unique linelogs, review and drafts, logical fixes) – see the files. |
| `20261128-01-user-settings` | User settings columns (`avatar`, `headerColor`, `titleKey`, `favoriteType`, JSON `privacy`/`preferences`/`notifications`, `pendingEmail`, `passwordChangedAt`, `sessionsRevokedAt`), table `UserSessions`, `Puzzles.commentMailAt`. |
| `20261128-02-achievements` | Table `UserAchievements`, `Users.pinnedAchievements`, then a backfill of every user's tiers. |
| `20261128-03-follows-reports` | Tables `UserFollows` and `UserReports`, `Users.followDigestAt`, `Puzzles.publishedAt` (filled from `date`/`createdAt` for published puzzles). |
| `20261205-01-tutorials` | `Puzzles.tutorialKey`; the tutorial puzzles themselves come from `backend/tutorials/*.json`, synced on every start (`utils/tutorials.js`). |
| `20261206-01-tutorial-progress` | Table `TutorialProgresses` (finished lessons per user; counts for the "Absolvent" badge). |

**Deploying the 2026-11-14 version to the live database:**

1. Back up the database.
2. Optional preview of the copy, with the production DB settings in the environment: `npm run migrate:puzzles -w backend` (dry run; lists counts and puzzles whose data looks broken; they are copied anyway).
3. Deploy (pull, install, build, restart). The server logs `Applied 3 database migration(s): ...` on its first start.
4. Some weeks later: `npm run drop:legacy -w backend` (dry run), then `-- --apply`, to drop the old tables and columns.

Rolling back means restoring the backup and deploying the previous version; the old version cannot read the new tables, and solves, ratings and comments made after the migration are only in those.

`npm run seed` drops all tables and builds the schema through the same migrations. The tests reset their in-memory database the same way; `test/migrateToPuzzles.test.js` runs the migrations against an old-schema database and then `dropLegacy`.

## 8. Where to go next

See [IMPROVEMENT_AUDIT.md](IMPROVEMENT_AUDIT.md). Part A lists what is still open (production steps for the owner first), Part B the ranked next points, Part C what is done (with the old item numbers B1–B15 that code comments refer to), Part D earlier ideas under consideration.
