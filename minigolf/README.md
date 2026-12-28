# Eingelocht!

Turn-based minigolf for the browser: ten small wooden courses on a garden table
in summer, played by fox, badger, hare and frog. One to four people, alone
against the computer or in a private room.

A project of its own inside the Logivilia folder: own dependencies, own build,
no imports from or into Logivilia, `kartenspiele` or `fussball`.

## Run it

    npm install
    npm run dev                  # http://localhost:8100, rooms included
    npm test
    npm run solve                # proves the courses, writes src/courses/guides.js
    npm run solve -- muehle      # only this one
    npm run balance -- 40        # computer players on every course

    npm run build && npm start   # built version with rooms, http://localhost:8101 (PORT)

`?debug` in the address exposes `window.__golf`. For two players on one computer
use two addresses, for example `localhost` and `[::1]` (one browser remembers one
seat per room).

## Rules

- Pull anywhere on the picture, like a slingshot (or in the direction of the
  stroke: menu), and let go. The dots show only the first bit of the way and stop
  at the first wall. Keyboard: arrow keys, Shift for fine steps, Enter.
- Order: in turn (one stroke each) or one after the other (each holes out first).
  A different player begins on every course.
- Water or over the edge: one penalty stroke, and back to where the ball lay.
- Every course has a stroke limit; whoever reaches it gets one stroke more written down.
- Knocking other balls is an option (on by default). A ball may be knocked into
  the hole, which counts for its owner. A ball knocked into the water comes back
  without a penalty.
- Lowest total wins; equal totals share the win.
- Rooms always have a time limit per stroke (30, 60 or 90 seconds). When it is up,
  the computer strikes. The scorecard goes on by itself after 25 seconds.

## The courses

"Least" is the fewest strokes the solver found, "casual" the expected strokes of a
patient player with a free choice of angle and power. The averages are from 40
rounds of the computer. Par is the rounded middle between leicht and mittel.

| | Course | Idea | Par | Least | Casual | leicht | mittel | stark |
|---|---|---|---|---|---|---|---|---|
| 1 | Frühstücksbrett | round the corner, best off the bank | 2 | 1 | 1.30 | 2.33 | 1.68 | 1.10 |
| 2 | Im Sandkasten | round the sand, or over it by the ramp | 2 | 1 | 1.42 | 2.27 | 1.68 | 1.10 |
| 3 | Am Ententeich | short narrow footbridge or the dry shore | 3 | 2 | 2.05 | 3.73 | 2.40 | 1.63 |
| 4 | Alte Mühle | between the sails, or over the hill | 3 | 1 | 1.52 | 3.38 | 2.08 | 1.57 |
| 5 | Flipperkasten | boost, round the top, through the mushrooms | 3 | 1 | 1.53 | 3.30 | 2.65 | 2.10 |
| 6 | Eisdiele | ice, and a flap that only opens inwards | 2 | 1 | 1.43 | 2.63 | 2.02 | 1.35 |
| 7 | Froschsprung | two jumps over the pond, or on foot along the edge | 4 | 1 | 1.61 | 4.47 | 3.17 | 1.27 |
| 8 | Hexenkreisel | two teleporters lead across, a turntable interferes | 3 | 2 | 2.10 | 3.38 | 2.23 | 2.00 |
| 9 | Spielzeugfabrik | first the button, then the gate, mind the engine | 3 | 1 | 1.54 | 3.92 | 2.45 | 1.98 |
| 10 | Der große Looping | through the ring at speed, or quietly through the mill | 4 | 2 | 2.50 | 4.45 | 3.08 | 2.48 |

Total par 29; leicht 33.9, mittel 23.4, stark 16.6. The solver found no resting
place without a way to the hole and no stroke that never ends. It tries 60
angles, several powers and several moments from every resting place it reaches,
merged to a grid, so this is a thorough search and not a mathematical proof.
How people fare has not been measured.

## Course format

`src/courses/courses.js` is pure data and survives `JSON.stringify`. Version: `format: 1`.
Lengths are in squares, x to the right, y down, angles in degrees (0 right, 90 down).

| Field | Meaning |
|---|---|
| `id`, `name`, `idea` | key (a-z, 0-9, -), title, one sentence |
| `felt` | `moos`, `tanne`, `blau`, `rost`, `pflaume` |
| `map` | rows of equal length: `#` felt, `s` sand, `i` ice, `w` water, `.` nothing (4-24 by 3-14) |
| `tee`, `hole` | `[x, y]` |
| `land` | `{type:'level', area:[x,y,w,h], z}`, `{type:'ramp', area, angle, z, to}` (rises towards angle: 0, 90, 180, 270), `{type:'hill', at, r, h}` (h may be negative) |
| `parts` | see below |
| `decor` | `{kind, at, angle?, scale?}` beside the course, only for show |
| `par`, `limit` | strokes |

| Part | Data (defaults in `USUAL`, `src/core/course.js`) | On screen |
|---|---|---|
| `bank` / `corner` | `at` (the corner), `corner` nw/ne/se/sw, `size` | Bande, slanted / round |
| `wall`, `post` | `from`, `to` / `at`, `r` | beam, skittle |
| `bumper` | `at`, `r` | Pilz: kicks the ball away |
| `boost` | `at`, `size`, `angle` | Schub |
| `belt` | `at`, `size`, `angle`, `speed` | Förderband |
| `disc` | `at`, `r`, `speed` (turns per second, negative: the other way) | Drehscheibe |
| `jump` | `at`, `r`, `h` | Sprungfeder |
| `teleport` | `id` (exactly two alike), `at`, `r`, `turn` | Spirale |
| `magnet` | `at`, `r` (reach), `pull` | Magnet |
| `oneway` | `at`, `width`, `angle` (open direction) | Klappe |
| `switch`, `gate` | `id`, `at`, `r` / `width`, `angle` | Knopf, Tor (per ball) |
| `windmill` | `at`, `angle`, `width`, `gap`, `period` | Windmühle |
| `slider` | `from`, `to`, `period` | Lok |
| `loop` | `at`, `angle`, `r`, `shift` (sideways offset) | Looping |

`checkCourse(course)` (`src/core/check.js`) returns a list of problems in German and is
safe with any input. `solve(course)` (`src/core/solve.js`) finds out whether the
hole can be reached from everywhere; both run in the browser as well as in Node.
An editor or a generator therefore only has to produce this data, run both, and
take par from the result. Computer players also manage without a solved guide
(`roughGuide`), only less cleverly. Rooms take courses by id only, so own courses
in rooms would need a way to hand the data to the server.

After changing a course: `npm run solve -- id`. A test fails while guide and
course do not match. After changing the physics, solve all courses.

## Structure

- `src/core/`: without screen or network. `course.js` (data to geometry), `sim.js`
  (ball), `track.js` (recording of a stroke), `match.js` (turns, scores),
  `bots.js`, `solve.js`, `check.js`, `options.js`.
- `src/scene/`: `garden.js` (drawn once, shown by `backdrop.js`), `course3d.js`,
  `parts3d.js`, `figures.js`, `stage.js` (camera, lights, movement), `quality.js`.
- `src/game.js`: shows a round and takes the strokes; `src/ui/`: sheets, words, styles;
  `src/net/`: `room.js` (connection), `local.js` (round in the page).
- `server/`: `rooms.js` (fits Node, Vite and Express), `index.js` (small server of its own).

## Rooms

- Adapted from `../fussball/server/rooms.js`: server-sent events and small POSTs,
  no WebSockets, codes of six characters, everything in memory in one process.
- The server calculates each stroke once and sends the recording. Mill and engine
  are part of that: the browser sends the moment of the stroke, the server accepts
  it if it is at most 1.5 seconds off its own clock.
- Whoever is gone for 20 seconds is played by the computer until they are back; a
  reload leads back to the same seat. With nobody there the round stands still.
  Who joins later takes over a computer player or watches until the next round.
  An unused room is deleted after 30 minutes.

## On Logivilia

- `backend/createApp.js` answers the rooms under `/minigolf`, next to the other
  games. If the import fails, only the rooms are off; the site runs on.
- `build:minigolf` in the root `package.json` installs and builds this folder into
  `frontend/dist/minigolf`. It runs at the end of `build`, because the frontend's
  build empties `frontend/dist`.
- The game is at `/minigolf/index.html` (the full address). The page `/spiele`
  ("Extra-Spiele") links to it, with the picture `images/games/minigolf.jpg`.

This folder has to be deployed with the site.

## Graphics levels

| | Niedrig | Mittel | Hoch |
|---|---|---|---|
| Sun with shadows on the course | no, painted | 1 light | 3 lights, softer with distance |
| Ambient occlusion | no | no | yes |
| Resolution limit | 1.25x | 1.5x | 2x |

"Automatisch" guesses from the graphics chip and goes down a level when a moving
scene stays below about 37 pictures a second.

## Licences

Everything visible is modelled or painted by the code here; there are no image,
model or sound files. The code falls under the repository's licence
(AGPL-3.0-only). Third-party packages:

- three: MIT
- n8ao (ambient occlusion): CC0-1.0; postprocessing (its dependency): Zlib
- Fonts Oleo Script, Alfa Slab One, Cabin: SIL Open Font License 1.1
- vite (build only): MIT
