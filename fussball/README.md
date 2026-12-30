# Aufgezogen!

Table football for the browser with four tin wind-up animals: fox and hare
against badger and frog. Everyone plans at the same time, then all run at once.
Alone against the computer or in a private room with one to four people.

A project of its own inside the Logivilia folder: own dependencies, own build,
no imports from or into Logivilia or the card games. The folder can be moved
out as it is. It grew out of the sketch in `F:\Logivilia\fussball-skizze`.

## Run it

    npm install
    npm run dev              # http://localhost:8098, rooms included
    npm test
    npm run balance -- 1000 normal   # computer against computer: games, level

    npm run build && npm start   # built version with rooms, http://localhost:8099 (PORT)

`?debug` in the address exposes `window.__spiel`.

## Rules

- Each figure gets a direction and a power, and may start up to two seconds later.
  Without a plan it stands still.
- The arrow is always straight and its length is the strength (`src/core/aim.js`):
  half the arrow, half the distance. A ring shows where the figure stops or first
  touches something, white dots the way of the ball if the others do nothing.
  A filled circle marks where the ball is when a figure with a later start sets
  off. The tip can be dragged again; sliders change the strength and the start.
- A kicked ball leaves halfway between where it was touched and the direction of
  the run (`GUIDE` in `sim.js`), so tiny differences matter less.
- Partners see each other's plans while planning, the other team only at the run.
- The ball bounces off the edge. A goal counts once half the ball is over the
  line, so it never rests where nobody can reach it. Corners are rounded for the
  same reason.
- First to 3 goals (1 or 5 as an option). Planning time 20 to 60 seconds or no
  limit; when it is up, everyone runs with the plans they have.
- New kick-off when the ball has not moved for 4 moves or after 10 moves without a goal.
- After 10 moves plus 10 per goal to win (3 goals: 40 moves) the lead decides;
  at a tie the next goal wins, and after 12 more moves it is a draw.
- Free figures are led by the computer. As an option, a person without a partner
  leads both. A computer partner shows its plan and adapts to yours until you
  are ready.

The animals (`KINDS` in `src/core/sim.js`): the fox runs furthest, the hare
shoots hardest, the badger is heavy, the frog hops over whoever stands in its
way (in the sketch it jumped at every start, also over the ball).

Balance, computer against itself, first to three goals (margin: 95 %):

| Computer | Games | Fuchs & Hase : Dachs & Frosch | Moves per game | Longest | Over 40 moves |
| --- | --- | --- | --- | --- | --- |
| leicht | 2400 | 49.2 : 50.8 % (±2.0) | 27.2 | 87 | 15.0 % |
| mittel (`normal`) | 2400 | 49.4 : 50.6 % (±2.0) | 24.3 | 96 | 9.9 % |
| stark | 600 | 54.3 : 45.7 % (±4.0) | 21.1 | 59 | 4.8 % |

Between two strong computers Fuchs & Hase have an edge. A move runs for 2.0 s
on average. These games have no move limit of 40, the real game does. Fewer than
about 1000 games are too noisy to tune with.

Strength of the levels: mittel beats leicht in 81 % of 100 games, stark beats
mittel in 78 % of 60. A beginner who only ever runs straight at the ball with full
power (with a computer partner) wins 65 % against leicht, 34 % against mittel
and 24 % against stark (400 games each) (`scripts/beginner.js`,
`scripts/levels.js`). How people fare has not been measured.

## Structure

- `src/core/`: rules without screen or network. `sim.js` (physics), `bots.js`
  (computer players), `track.js` (recording of a move), `match.js` (course of a
  game, who may see what), `options.js`.
- `src/scene/`: `attic.js` (the attic, rendered once and shown as a backdrop by
  `backdrop.js`), `suitcase.js`, `pitch.js`, `figures.js`, `stage.js` (camera,
  lights, movement), `quality.js` (graphics levels), `textures.js`.
- `src/game.js`: shows a game and takes the plans; `src/ui/`: sheets and styles;
  `src/net/`: `room.js` (connection to a room), `local.js` (game in the page).
- `server/`: `rooms.js` (rooms, no dependencies, fits Node, Vite and Express),
  `index.js` (small server of its own).

## Rooms

- Adapted from `../kartenspiele/server/rooms.js`: server-sent events and small
  POSTs, no WebSockets, codes of six characters, everything in memory in a single
  process. A copy rather than shared code, so the card games stay untouched.
- The server calculates every move once and sends the recording (about 4 to 10 kB).
  Browsers only play it, so everyone sees the same on any machine.
- Whoever is gone for 20 seconds is played by the computer until they are back;
  a reload leads back to the same seat. With nobody there the game stands still.
  An unused room is deleted after 30 minutes.

## On Logivilia

- `backend/createApp.js` answers the rooms under `/fussball`, next to the card
  games. If the import fails, only the rooms are off; the site runs on.
- `build:football` in the root `package.json` installs and builds this folder
  into `frontend/dist/fussball`. It runs at the end of `build`, because the
  frontend's build empties `frontend/dist`.
- The game is at `/fussball/index.html` (the full address). This folder has to
  be deployed with the site. The page
  `/spiele` ("Extra-Spiele" in the menu under "Mehr") links to it.

## Graphics levels

| | Niedrig | Mittel | Hoch |
|---|---|---|---|
| Sun with shadows | no, painted patches | 1 light | 3 lights, softer with distance |
| Ambient occlusion, glow | no | no | yes |
| Reflections | no | yes | yes, plus varnish |
| Dust in the light | no | yes | more |
| Resolution limit | 1.25x | 1.5x | 2x |

"Automatisch" guesses from the graphics chip and goes down a level when a
moving scene stays below about 37 pictures a second.

## Licences

Everything visible (attic, suitcase, figures, textures) is modelled or painted by
the code here; there are no image or model files. The code falls under the
repository's licence (AGPL-3.0-only). Third-party packages:

- three: MIT
- n8ao (ambient occlusion): CC0-1.0; postprocessing (its dependency): Zlib
- Fonts Oleo Script, Alfa Slab One, Cabin: SIL Open Font License 1.1
- vite (build only): MIT
