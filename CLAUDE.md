# Notes for Claude

## Puzzle content: mosaics

A **mosaic** is a nonogram (or linelog) with `data.tiles = { width, height }`:
the picture is cut into tiles, row by row from the top left, and every tile is
a puzzle of its own (own clues, unique on its own). Code: `shared/puzzles/tiles.js`
(limits: tiles 2–50 cells a side, 2–100 tiles per puzzle). Nonograms allow up
to 8 fill colours.

Nonogram data: `{ width, height, numColor, colors, solution, tiles?, tileBackgrounds? }`.
`colors` lists the fill colours, then the **background colour last**.
In `solution`, 0 is background and k is `colors[k - 1]`.

**Background per tile** (`tileBackgrounds`, nonogram mosaics only): one stored
value per tile, saying which colour counts as empty in that tile (0 = the
puzzle's background). Each tile is played in its own encoding: that value and 0
swap places (`swapValue` / `swapBackground` in `tiles.js`). The puzzle's
background colour then becomes a fill colour for that tile.
- `solution` always stays in the puzzle's encoding.
- `computeClues` adds `background` and `colors` (the tile's palette) to every
  `tileClues` entry whose background is not 0.
- `MosaicBoard.vue` keeps tile grids in the tile's encoding and converts the
  submitted picture back to the puzzle's.
- The editor picks each tile's most common colour (`commonBackgrounds`); the
  creator can override single tiles in the mosaic card.

### Rules for good mosaics
- Every tile must be unique: `nonogram.checkData(data)` and
  `nonogram.checkSolvable(data)` must both return null (the server runs the same check).
- Every tile needs a fair share of empty cells. A tile with none is solved by
  its clues alone (each line's blocks add up to the full width), which makes it
  boring. For pictures with large areas (sky, meadow, sand), use
  `tileBackgrounds`, then count the empty cells tile by tile.
- A tile that is almost all empty (a few birds) is a quick warm-up. Keep
  those rare.
- Repeated small shapes in one tile (birds, stars, pennants as single cells or
  identical shapes, diagonal stair-step lines) make tiles ambiguous. Vary their
  size or colour, and draw diagonal strings 4-connected.

### Adding puzzles so they reach the live site
The site (Plesk) is never re-seeded: `npm run seed` wipes every table.
New content goes in two places:
1. A seed file in `backend/seed/` (e.g. `mosaics.json`, in the flat seed shape:
   `name, difficulty, date` plus the data fields), loaded by `backend/seed/index.js`
   for fresh databases.
2. A dated migration in `backend/migrations/` that adds the same rows to
   existing databases with `addSeedPuzzles` from `migrations/addSeedNonograms.js`.
   See `20261219-02-blocklogs.js` and `20261220-01-demo-mosaics.js`.
   The server applies pending migrations when it starts, so a deploy is enough.

**Puzzles made by Claude (or any AI) are never published directly.** Insert
them with `status: 'pending'` and `aiGenerated: true` (column from migration
`20261220-00`), in the migration's `extraColumns` and in the seed, and leave
`publishedAt` empty. They then wait in the Admin review queue ("Freigabe",
`/admin/review`), marked "KI-Entwurf", with a button into the editor. The Admin
tests them, adjusts them if needed and approves them; approving sets
`publishedAt` and sends no review mail. `20261220-01-demo-mosaics.js` is the example.

When you add such a migration, also add its `NAMES` to the list in
`backend/test/migrateToPuzzles.test.js`, which counts the puzzles that migrations add.

### The demo mosaics
`backend/seed/mosaics.json` holds five 100×100 mosaics with 20×20 tiles
(Märchenschloss, Zirkusabend, Im Zoo, Ballonfahrt, Ritt in den Sonnenuntergang),
each tile with its own background, waiting for an Admin's approval, tested in `backend/test/seedMosaics.test.js`
(every tile is unique and has at least 80 empty cells). They are drawn in code, not
generated from images. The generator is outside this repository, in
`F:\Logivilia\mosaic-demos\`: `scenes.mjs` draws them, and `build.mjs` makes
every tile unique with the project's solver and writes `gallery.html` plus one
JSON per puzzle. Copy the results into `seed/mosaics.json` by hand. For
images, use `backend/scripts/imageToPuzzle.mjs` instead.

### The joined mosaics
`backend/seed/joinedMosaics.json` holds four old nonograms that were published in
numbered parts (Mag Karotten, Frosch, Känguru der Eiche, Flamingo), put back
together with one part per tile; added by migration `20261230-01`, pending but not
`aiGenerated` (the pictures are the site's own). The single parts stay online.
Approving any mosaic marks it as solved for users who solved all its tiles as
single nonograms (`backend/utils/mosaicSolves.js`, matched by picture, no best
time). Tested in `backend/test/joinedMosaics.test.js`.

### The linelog mosaics
`backend/seed/linelogMosaics.json` holds five 100×100 linelog mosaics with 20×20
tiles (Spaziergang im All, Grosser Preis, Altstadt bei Nacht, Disconacht, Am
Korallenriff), added to existing databases by migration `20261220-03`, also
pending AI drafts, tested in `backend/test/seedLinelogMosaics.test.js`. Linelogs
have no background per tile: large calm areas (sky, space) are the background,
and the generator (`generate` in `linelogEditor.js`, per tile) makes every tile
unique by construction. Keep lone 1s rare: thin diagonals and patterns that break
a colour into single cells give a tile full of 1s. Generator:
`mosaic-demos/linelog-scenes.mjs` draws them, `build-linelog.mjs` makes the
paths, runs the server checks and writes `gallery-linelog.html`.

Ten more in `backend/seed/linelogMosaics2.json` have 25x25 tiles (migration
`20261230-04`, test `seedLinelogMosaics2.test.js`). `mosaic-demos/linelog-scenes-2.mjs`
draws them, `build-linelog-2.mjs` makes the paths in worker threads and writes the seed file.

### The blocklog drafts
`backend/seed/blocklogDrafts.json` holds 20 blocklogs (16x24 to 30x22), added to
existing databases by migration `20261227-01`, also pending AI drafts, tested in
`backend/test/seedBlocklogDrafts.test.js`. `mosaic-demos/blocklog-scenes.mjs`
draws them into `seed/blocklogDraftMotifs.json`;
`node scripts/makeBlocklogs.mjs --drafts` (backend folder) makes the numbers.
A second 20 (14x26 to 30x18) work the same way: `blocklogDrafts2.json`,
`blocklog-scenes-2.mjs`, `--drafts2`, migration `20261227-02`, same test file.

### Picture style
Approved drafts mostly show one big, clear subject in flat colours with a few
shades. Rejected drafts had black stick-figure silhouettes, scattered
dots (stars, sparkles), dithering and coarse blocks. Four drafts were redrawn for this
(Ritt in den Sonnenuntergang, Altstadt bei Nacht, Disconacht, Erste Reihe);
migration `20261230-03` replaces unpublished old versions, tested in
`backend/test/reworkedPictures.test.js`.

### The linelog drafts
`backend/seed/linelogDrafts.json` holds 40 linelogs (10x10 to 40x40), added to
existing databases by migration `20261230-02`, also pending AI drafts, tested in
`backend/test/seedLinelogDrafts.test.js`. `mosaic-demos/linelog-draft-scenes.mjs`
draws them into `seed/linelogDraftMotifs.json`; `node scripts/makeLinelogs.mjs`
(backend folder) makes the numbers. If it prints TIME RAN OUT, raise
`--seconds` (many short paths and 1s are left); names after the options redo only those.
Another 100 (12 to 45 cells a side) work the same way: `linelogDrafts2.json`,
`linelog-draft-scenes-2.mjs` (pictures in `-2a` to `-2d`), `--drafts2`, migration
`20270101-01`, tested in `backend/test/seedLinelogDrafts2.test.js`.

### The 3D nonograms
Type `nonogram3d`: a box of cubes (2-10 a side) with a model inside. Rules,
data shape and checks: `shared/puzzles/nonogram3d.js`; solver
`nonogram3dSolver.js`; geometry `nonogram3dView.js`; board
`frontend/src/puzzles/nonogram3d/` (2D canvas, no 3D library); editor
`Nonogram3dEditor.vue` there, its logic (layers, choosing clues, fixes) in
`shared/puzzles/nonogram3dEditor.js`. There is no print view (`printable: false`
in `frontend/src/puzzles/index.js`). `node scripts/makeNonogram3d.mjs` (backend
folder) draws the models in code and writes `backend/seed/nonogram3dDrafts.json`:
12 pending AI drafts, added to existing databases by migration `20261227-03`,
tested in `backend/test/nonogram3d.test.js`.

To try mosaics in the browser without MySQL, build the frontend, then run
`node e2e/server.js --with-seed`. It runs the real API on an in-memory database
with the seed puzzles, including the mosaics (the last IDs, in the review
queue). The Admin there is `admin@example.com` / `e2e-pass1`.

## Working rules
- Never commit or push without asking first.
