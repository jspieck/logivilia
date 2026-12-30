# Eingelocht!

Turn-based minigolf for the browser: fifty small wooden courses on a garden table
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
    npm run balance -- 40 - moor # only this one

    npm run build && npm start   # built version with rooms, http://localhost:8101 (PORT)

`?debug` in the address exposes `window.__golf`. For two players on one computer
use two addresses, for example `localhost` and `[::1]` (one browser remembers one
seat per room).

## Rules

- Pull anywhere on the picture, like a slingshot (or in the direction of the
  stroke: menu), and let go. The dots show only the first bit of the way and stop
  at the first wall. Keyboard: arrow keys, Shift for fine steps, Enter.
- Order: in turn (one stroke each), one after the other (each holes out first), or
  everyone at once (see below).
  A different player begins on every course.
- The course can be turned: round arrows, Q and E, right mouse button, or twisting two
  fingers. Every course starts in its usual view (`view` in its data).
- Water or over the edge: one penalty stroke, and back to where the ball lay.
- Every course has a stroke limit; whoever reaches it gets one stroke more written down.
- Knocking other balls is an option (on by default). A ball may be knocked into
  the hole, which counts for its owner. A ball knocked into the water comes back
  without a penalty.
- Lowest total wins; equal totals share the win.
- Rooms always have a time limit per stroke (30, 60 or 90 seconds). When it is up,
  the computer strikes. The scorecard goes on by itself after 25 seconds.

### Everyone at once ("Alle zugleich")

- Each plays their own ball whenever it lies still. All go on to the next course together.
- When the first person is done, the others have 25 seconds (15, 25, 40 or 60).
  Computer players do not start this clock. A ball still rolling at the end may go in.
- Who does not make it gets the worst score of those who did, plus 2 (1, 2, 3 or 5),
  but never less than the strokes already used.
- Balls may knock each other or not, also while both are rolling.

## The courses

Five sets of ten. A round is a set, its first or last five, a mix of all, or one course.

"Least" is the fewest strokes the solver found, "casual" the expected strokes of a
patient player with a free choice of angle and power. The averages are from 40
rounds of the computer. Par is the rounded middle between leicht and mittel.

**Gartentisch**

| | Course | Idea | Par | Least | Casual | leicht | mittel | stark |
|---|---|---|---|---|---|---|---|---|
| 1 | Frühstücksbrett | round the corner, best off the bank | 2 | 1 | 1.30 | 2.33 | 1.68 | 1.10 |
| 2 | Im Sandkasten | round the sand, or over it by the ramp | 2 | 1 | 1.42 | 2.27 | 1.68 | 1.10 |
| 3 | Am Ententeich | short narrow footbridge or the dry shore | 3 | 2 | 2.05 | 3.73 | 2.40 | 1.63 |
| 4 | Alte Mühle | between the sails, or over the hill | 3 | 1 | 1.52 | 3.38 | 2.08 | 1.57 |
| 5 | Flipperkasten | boost, round the top, through the mushrooms | 3 | 1 | 1.53 | 3.30 | 2.65 | 2.10 |
| 6 | Eisdiele | ice, and a flap that only opens inwards | 2 | 1 | 1.43 | 2.63 | 2.02 | 1.35 |
| 7 | Froschsprung | two hops over the pond, or on foot around it | 3 | 1 | 1.71 | 3.38 | 2.08 | 1.33 |
| 8 | Hexenkreisel | two teleporters lead across, a turntable interferes | 3 | 2 | 2.10 | 3.38 | 2.23 | 2.00 |
| 9 | Spielzeugfabrik | first the button, then the gate, mind the engine | 3 | 2 | 2.56 | 4.25 | 2.58 | 2.13 |
| 10 | Der große Looping | through the ring at speed, or quietly through the mill | 4 | 2 | 2.50 | 4.45 | 3.08 | 2.48 |

**Picknick**

| | Course | Idea | Par | Least | Casual | leicht | mittel | stark |
|---|---|---|---|---|---|---|---|---|
| 11 | Maulwurfshügel | Fünf Hügel, und keiner lässt dich geradeaus rollen. | 2 | 1 | 1.42 | 2.04 | 1.42 | 1.00 |
| 12 | Kellertreppe | Drei Stufen hinunter. Zurück geht es nicht. | 3 | 2 | 2.05 | 2.96 | 1.96 | 1.63 |
| 13 | Apfelkorb | Das Loch liegt mitten im Korb, die Kegel stehen im Weg. | 3 | 1 | 1.50 | 3.00 | 2.08 | 1.63 |
| 14 | Über den Deich | Hinauf auf den Deich, und drüben nicht zu schnell hinunter. | 3 | 1 | 1.65 | 3.54 | 2.08 | 1.25 |
| 15 | Bachlauf | Oben ein schmaler Balken, unten eine breite Brücke. | 3 | 1 | 1.57 | 3.67 | 2.13 | 1.25 |
| 16 | Schneckenhaus | Außen herum ins Haus, oder durch die Hintertür. | 3 | 2 | 2.11 | 3.25 | 2.67 | 2.17 |
| 17 | Zwei Mühlen | Oben dreht es sich schnell, unten gemächlich. Such dir eine aus. | 3 | 1 | 1.56 | 3.79 | 2.21 | 1.63 |
| 18 | Picknickdecke | Dreimal um die Kurve, oder quer durch den Sand. | 3 | 2 | 2.24 | 3.83 | 2.33 | 2.17 |
| 19 | Zaungäste | Slalom zwischen vier Balken. | 3 | 2 | 2.47 | 3.79 | 2.92 | 2.25 |
| 20 | Seerosenteich | Im Zickzack über den Steg, oder mit der Feder ans andere Ufer. | 3 | 2 | 2.31 | 4.58 | 2.17 | 2.08 |

**Jahrmarkt**

| | Course | Idea | Par | Least | Casual | leicht | mittel | stark |
|---|---|---|---|---|---|---|---|---|
| 21 | Feuerwerk | Schub geben und hoffen: Hier stehen überall Pilze. | 2 | 1 | 1.45 | 2.33 | 1.67 | 1.21 |
| 22 | Kegelbahn | Zehn Kegel stehen vor dem Loch, und umfallen tut keiner. | 2 | 1 | 1.44 | 2.42 | 1.88 | 1.25 |
| 23 | Autoscooter | Zwei Loks kreuzen den Weg, und die Pilze schubsen mit. | 2 | 1 | 1.39 | 2.83 | 1.88 | 1.42 |
| 24 | Riesenrad | Links herum oder rechts herum, die Scheiben drehen gegeneinander. | 3 | 2 | 2.05 | 3.25 | 2.00 | 1.92 |
| 25 | Schießbude | Drei Schlitze, und davor fährt die Lok hin und her. | 3 | 1 | 1.54 | 3.38 | 2.13 | 1.79 |
| 26 | Karussell | Quer über die große Scheibe. Sie nimmt dich ein Stück mit. | 3 | 2 | 2.08 | 3.63 | 2.13 | 2.00 |
| 27 | Losbude | Drei Spiralen, drei Lose. Nur eine ist der Hauptgewinn. | 4 | 2 | 2.16 | 4.63 | 2.63 | 2.08 |
| 28 | Achterbahn | Zwei Ringe, zweimal Anlauf, einmal Augen zu. | 4 | 3 | 3.05 | 4.33 | 3.17 | 3.00 |
| 29 | Geisterbahn | Das Band zieht dich hinein, die Klappe fällt zu, die Mühle wartet. | 4 | 2 | 2.69 | 4.54 | 3.29 | 2.92 |
| 30 | Hau den Lukas | Fein dosieren: Oben liegt das Loch, dahinter das Wasser. | 4 | 2 | 2.18 | 5.13 | 2.88 | 1.58 |

**Zauberwald**

| | Course | Idea | Par | Least | Casual | leicht | mittel | stark |
|---|---|---|---|---|---|---|---|---|
| 31 | Koboldkeller | Das Loch liegt gleich unter der Kante. Komm von hinten. | 2 | 1 | 1.25 | 2.00 | 1.46 | 1.08 |
| 32 | Hexentanz | Drei Scheiben, jede dreht anders. Lass dich herumreichen. | 2 | 1 | 1.17 | 2.08 | 1.71 | 1.08 |
| 33 | Magnetfelsen | Geradeaus steht ein Balken. Die Magnete ziehen dich herum. | 3 | 2 | 2.09 | 2.96 | 2.04 | 1.58 |
| 34 | Eispalast | Spiegelglatt bis vor das Loch. Der Teppich in der Mitte bremst. | 3 | 1 | 1.25 | 3.54 | 2.00 | 1.17 |
| 35 | Spiegelsaal | Drei schräge Balken. Einer davon zeigt zum Loch. | 3 | 1 | 1.70 | 3.79 | 2.42 | 2.00 |
| 36 | Grashüpfer | Von Insel zu Insel. Dazwischen liegt nur der Tisch. | 4 | 1 | 1.96 | 4.54 | 2.50 | 1.54 |
| 37 | Irrgarten | Das Loch ist nah, der Weg ist es nicht. | 4 | 2 | 2.30 | 4.21 | 2.83 | 2.21 |
| 38 | Im Moor | Sand oder Wasser, dazwischen ein paar feste Schritte. | 4 | 2 | 2.50 | 4.63 | 2.58 | 2.08 |
| 39 | Zwei Welten | Unten weiter, was oben endet. Zwei Spiralen verbinden die Welten. | 4 | 2 | 2.29 | 4.33 | 3.04 | 2.29 |
| 40 | Schlüsselloch | Zwei Knöpfe, zwei Tore, immer schön der Reihe nach. | 5 | 2 | 3.15 | 6.21 | 4.13 | 3.54 |

**Meisterrunde**

| | Course | Idea | Par | Least | Casual | leicht | mittel | stark |
|---|---|---|---|---|---|---|---|---|
| 41 | Kanonenkugel | Durch den Ring, über die Feder und weit über den Tisch. | 3 | 2 | 2.17 | 3.29 | 2.08 | 2.04 |
| 42 | Mondfahrt | Sechs Krater, und das Loch liegt oben auf dem Hügel. | 3 | 1 | 1.57 | 3.96 | 2.04 | 1.71 |
| 43 | Wildwasser | Zwei Strömungen ziehen zum Wasserfall. Halte dagegen. | 3 | 2 | 2.34 | 3.92 | 2.58 | 2.08 |
| 44 | Kreuzung | In der Mitte dreht es sich, und an den Enden warten Spiralen. | 3 | 1 | 1.50 | 4.33 | 2.38 | 1.75 |
| 45 | Uhrwerk | Zwei Mühlen im falschen Takt, und dahinter dreht sich die Scheibe. | 3 | 2 | 2.11 | 4.13 | 2.75 | 1.79 |
| 46 | Hochsitz | Eine schmale Rampe führt hinauf. Wer zu fest schlägt, fällt drüben herunter. | 4 | 1 | 1.66 | 4.96 | 2.71 | 2.42 |
| 47 | Stellwerk | Der Knopf liegt ganz hinten. Danach geht es unten zurück, an zwei Loks vorbei. | 4 | 2 | 2.82 | 4.71 | 3.21 | 2.33 |
| 48 | Alpenpass | Hinauf zum Bergsee, um die Kurve und auf der anderen Seite ins Tal. | 4 | 2 | 2.41 | 5.75 | 2.71 | 2.17 |
| 49 | Dominobahn | Schub, Sprung, Kurve, Klappe, und am Ende noch zwei Pilze. | 5 | 2 | 2.33 | 5.92 | 3.54 | 2.71 |
| 50 | Das große Finale | Ring oder Mühle, dann Knopf, Scheibe, Sprung und Tor. | 5 | 2 | 3.30 | 6.08 | 3.88 | 3.04 |

Par and computer averages (leicht/mittel/stark) per set: Gartentisch 28 (33.1/22.4/16.8), Picknick 29 (34.4/22.0/17.1), Jahrmarkt 31 (36.5/23.7/19.2), Zauberwald 34 (38.3/24.7/18.6), Meisterrunde 37 (47.0/27.9/22.0).
Courses 7, 9 and 11 to 50 were measured with 24 rounds each. Within these sets the order is from easy to hard.

The solver found no resting place without a way to the hole and no stroke that
never ends. It tries 60 angles, several powers and several moments from every
resting place it reaches, merged to a grid, so this is a thorough search and not
a mathematical proof. How people fare has not been measured.

## Course format

`src/courses/set1.js` to `set5.js` are pure data (`courses.js` puts them in order) and survive `JSON.stringify`. Version: `format: 1`.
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
| `view` | optional: degrees by which the course is turned at the start on wide screens |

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

`set2.js` to `set5.js` are written by `node scripts/draw-courses.js`, which builds the floors
from rectangles and strews the toys; change the courses there, not in the files.

After changing a course: `npm run solve -- id`. A test fails while guide and
course do not match. After changing the physics, solve all courses.

## Structure

- `src/core/`: without screen or network. `course.js` (data to geometry), `sim.js`
  (ball), `track.js` (recording of a stroke), `match.js` (turns, scores),
  `race.js` (everyone at once),
  `bots.js`, `solve.js`, `check.js`, `options.js`.
- `src/scene/`: `garden.js` (drawn once, shown by `backdrop.js`), `course3d.js`,
  `parts3d.js`, `figures.js`, `stage.js` (camera, lights, movement), `quality.js`.
- `src/game.js`: shows a round and takes the strokes; `src/ui/`: sheets, words, styles;
  `src/net/`: `room.js` (connection), `local.js` (round in the page).
- `server/`: `store.js` (rooms on disk), `rooms.js` (fits Node, Vite and Express), `index.js` (small server of its own).

## Rooms

- Adapted from `../fussball/server/rooms.js`: server-sent events and small POSTs,
  no WebSockets, codes of six characters, one process.
- A room survives a restart of the server. It is also written to `minigolf/.rooms/`
  (or the folder in `MINIGOLF_ROOMS`), one small file per room, removed with the room.
  The files hold the room's tokens; they are not in git and not reachable from the web.
  The next process picks a room up as soon as somebody asks for it. If the folder
  cannot be written, the game works, but rooms end with a restart (one line in the log).
- Browsers repeat a stroke that did not get through for about 15 seconds; the server
  counts it once. An error in a round ends that round, not the server process.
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
