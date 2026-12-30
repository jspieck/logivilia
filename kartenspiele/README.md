# Kartenspiele

3D card table for the browser. Spades and Hearts can be played alone against
simple computer players or in a private room with people on other computers,
with four or three at the table. Spades with four is played in two teams.

A project of its own inside the Logivilia folder: own dependencies, own build,
no imports from or into Logivilia. The folder can be moved out as it is.

## Run it

    npm install
    npm run dev              # http://localhost:8095, rooms included
    npm test

    npm run build && npm start   # built version with rooms, http://localhost:8096 (PORT)

    npm run build:logivilia  # into ../frontend/dist/kartenspiele

The second one puts the game on the Logivilia site at
`/kartenspiele/index.html` (the full address; the site answers
`/kartenspiele/` with its own page). Logivilia's own `npm run build` runs it
last, because the frontend's build empties `frontend/dist`.

The rooms there are answered by Logivilia's server: `backend/createApp.js`
loads `server/rooms.js`. This folder has to be deployed with the site; without
it the site still runs, only without rooms.

`?debug` in the address exposes `window.__table`.

## Structure

- `src/main.js`, `src/games/registry.js`: start page; loads a game on demand.
- `src/games/shared/`: what all games have in common. `engine.js` (the course of
  a round, turns, wrong cards, who may see what; no screen code), `local.js`
  (the engine in the page, for playing alone), `table.js` (shows the events,
  asks the player), `panels.js` (setup, passing, results), `tricks.js`.
- `src/games/spades/`, `src/games/hearts/`: only what is special about the game.
  `rules.js` (rules and scoring), `bots.js`, `engine.js` (extends the shared
  engine), `index.js` (extends the shared table), `panels.js`.
- `src/table3d/`: the shared table. `stage.js` (renderer, levels), `layout.js`
  (camera and card positions, wide and tall), `cards.js` + `cardFaces.js`
  (cards), `room.js` (room, rendered once and shown as a backdrop),
  `tableModel.js`, `effects.js` (only loaded on "Hoch"), `quality.js`.
  `rest.js` lets a card settle on the ones below it (`node --test src/table3d/rest.test.js`).
- `src/ui/`: name plates, score, settings, history ("Verlauf"), room dialog.
- `src/net/`: the page's connection to a room.
- `server/`: `rooms.js` (private rooms, no dependencies, fits Node, Vite and
  Express), `index.js` (small server of its own).

## Rooms

- A room belongs to one game (`GAMES` in `server/rooms.js`) and keeps it. A code
  entered at another game's table leads to the right one. A new game needs an
  entry there, and `describe` and `teams` in its table's `rules`.
- Whoever opens a room is its host: sets the rules, may swap seats, starts and
  ends games. Others enter with the six-character code or the link. Free seats
  are played by the computer; people who come later take one over.
- The game runs on the server. Nobody is sent cards they may not see.
- The server sends with Server-Sent Events, the page answers with small POSTs,
  so no WebSockets are needed.
- Whoever is gone for 20 seconds is played by the computer until they are back.
  A reload leads back to the same seat.
- Rooms are only in memory: restarting the server ends running games, and it
  has to be a single process. A room is deleted after 30 idle minutes.

## Graphics levels

| | Niedrig | Mittel | Hoch |
|---|---|---|---|
| Shadows of the lamp | no, painted patches | 1 light, soft | 3 lights, softer with distance |
| Ambient occlusion, glow | no | no | yes |
| Reflections | no | yes | yes, plus varnish |
| Fire flickers | no | yes | yes |
| Resolution limit | 1.25x | 1.5x | 2x |
| Drawn while nothing moves | no | about 24/s | about 24/s |

"Automatisch" guesses from the graphics chip and goes down a level when a
moving scene stays below about 37 pictures a second.

## Spades rules

Decided by the owner:

- Four players always play 2 against 2, partners opposite. Three players: all
  against all, 17 cards each, no passing and no Suicide (both need a partner).
- Modes, chosen before the game: **Ace High** (normal) and **Suicide** (exactly
  one partner of each team bids nil; no blind nil).
- Nil and blind nil can be switched off in Ace High; both are on by default.
  Nil is worth 100 (default) or 50, a blind nil twice as much.
- After a nil, partners exchange 0 to 4 cards (default 1).
- Tricks of a failed nil: help the partner's bid or not, become bags or not (four choices).
- Boston (every trick of a round) is not a bid; it wins the game at once (option, on by default).
- Whoever holds the lowest club leads it to the first trick (option, on by default).
  No spades on the first trick (option, on by default).
- Reneging can be switched on: any card can be played, also when leading and on
  the first trick, and there is no history. Reported by "Melden" or by the name.
  Whoever is caught loses the round to the other side: minus the points bid,
  and minus 100 for a nil (200 for a blind one).
- Bids of 10 or more count double, plus and minus (option, on by default).
- Spades can be led once broken (default), from the second trick on, or anytime. Holding only spades, you may always lead them.
- Bags: 10 cost 100 (default), 7 cost 70, 5 cost 50, 3 cost 30.
- A missed bid costs 10 per trick bid (default) or per trick missing.
- Mercy rule: none (default), a lead of 550, or one side at -200 or -500 ends the game.
- The last trick can be looked at by clicking the cards on the table: in Suicide
  always, otherwise unless reneging is on.
- Rooms have a chat while a game runs. It is emptied when the game ends.

Extra options, added as suggestions (all off by default): bags without a penalty,
blind nil only when 100 points behind, a team bid of at least 4 or 5 (Ace High),
20 points for taking exactly what was bid.

Assumed from common Spades rules, to be confirmed (values in `SCORE`, `rules.js`):

- 10 points per trick bid, 1 point per overtrick (bag).
- For doubling, the bids of both partners are added up.
- Both partners pass the same number of cards, at the same time, unseen.
- The game ends at any number of points from 1 to 9999 (default 500; 200, 300 and 500 as shortcuts), or after 4, 8 or 12 rounds; ties are played on.

- Without the lowest-club rule the player to the dealer's left leads; the first dealer is random.
- Three players: the 2 of clubs stays out.
- Reneging means breaking any rule about which card may be played. Caught: that side loses all it bid, the others get all
  they bid, no bags. One accusation per round, a wrong one costs nothing else.
  Computer opponents renege now and then, your partner never does. They notice
  yours only from the cards on the table.

## Hearts rules

From pagat.com/reverse/hearts.html; the values are in `rules.js`. The defaults
are the common ones, not yet confirmed by the owner.

- Everyone alone. With three players the 2 of diamonds stays out, 17 cards each.
- Passing 0 to 4 cards (default 3) to the left, right, across, then a round
  without (can be switched off). Three players: left, right, none.
- The 2 of clubs leads the first trick. No hearts and no queen of spades on it
  if one has anything else (an option allows them).
- Hearts can be led once one was thrown, or if one holds nothing else. Option:
  the queen of spades opens them too (off).
- Hearts 1 point each, queen of spades 13. Option: jack of diamonds minus 10 (off).
- All 26 points ("Durchmarsch"): the others get 26 (default), or the own total
  goes down by 26, or the player chooses. The jack counts separately.
- Ends at any number of points from 1 to 9999 (default 100), or after 4, 8 or 12 rounds. The
  lowest total wins; a tie for first place is played on.
- Reneging can be switched on, as in Spades. Whoever is caught gets all 26 points
  of the round, the others none. The first-trick rule and the rules for leading
  are always enforced.

Tests: `npm test`

## Licences

Everything visible (cards, table, room, textures) is drawn or modelled by the
code here; there are no image or model files. The code falls under the
repository's licence (AGPL-3.0-only). Third-party packages:

- three: MIT
- n8ao (ambient occlusion): CC0-1.0; postprocessing (its dependency): Zlib
- Fonts Marcellus, Jost, Zilla Slab: SIL Open Font License 1.1
- vite (build only): MIT
