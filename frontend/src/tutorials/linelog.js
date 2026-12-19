// Tutorial path for linelogs (format: ./index.js). Puzzles: backend/tutorials/linelog.json.
// No imports, so the backend tests can load this file too (backend/test/tutorialLinelog.test.js).
//
// Coordinates are [x, y]: x = column from the left, y = row from the top, both from 0.
//
// State reported by the board (LinelogBoard.vue, tutorial.report(state)) after
// every change of its paths and once when it is mounted:
//   {
//     width, height,
//     total,              // number of pairs to connect (numbers > 1, halved)
//     paths: [{
//       color,            // stored encoding: k = colour k of the puzzle (as in the solution)
//       length,           // the number the path started on
//       cells: [[x, y]],  // cells[0] is a number
//       complete          // true when it ends on its partner and is `length` long
//     }]
//   }
// The path being drawn (mouse still down) is not in the state.
//
// highlight (read by the board, all fields optional):
//   {
//     cells:   [[x, y]],  // numbers / cells to look at: outlined in the type colour
//     path:    [[x, y]],  // a route to draw: dashed line in the type colour
//     blocked: [[x, y]]   // cells no path can use: crossed out
//   }
//
// Guided steps use joined(...pairs) as `until`; the function carries the
// pairs (`until.pairs`) so the tests can check that each one is a forced move.

const same = (a, b) => a[0] === b[0] && a[1] === b[1]

/** Step done when a complete path joins each pair [a, b] (either way round). */
export const joined = (...pairs) => Object.assign(
  state => pairs.every(([a, b]) => state.paths.some(path => {
    if (!path.complete) return false
    const first = path.cells[0]
    const last = path.cells[path.cells.length - 1]
    return (same(first, a) && same(last, b)) || (same(first, b) && same(last, a))
  })),
  { pairs }
)

export default {
  type: 'linelog',
  title: { de: 'Linelogs lernen', en: 'Learn linelogs' },
  summary: {
    de: 'Verbinde gleiche Zahlen derselben Farbe mit Linien, die genau so lang sind wie die Zahl – am Ende steht ein Bild.',
    en: 'Join equal numbers of the same colour with lines exactly as long as the number – in the end a picture appears.'
  },
  lessons: [
    // 1 ---------------------------------------------------------------------
    {
      key: 'linelog-01',
      title: { de: 'Einsen und Zweien', en: 'Ones and twos' },
      technique: { de: 'Die Regeln', en: 'The rules' },
      intro: [
        {
          de: 'Bei Linelogs verbindest du **zwei gleiche Zahlen derselben Farbe** mit einer Linie. Die Zahl sagt, wie lang die Linie ist: wie viele Kästchen sie bedeckt – **die beiden Zahlen mitgezählt**.',
          en: 'In a linelog you join **two equal numbers of the same colour** with a line. The number tells how long the line is: how many cells it covers – **both numbers included**.'
        },
        {
          de: 'Linien laufen waagerecht und senkrecht, nie schräg. Sie kreuzen sich nicht und laufen nicht über andere Zahlen. Jede Linie bekommt die Farbe ihrer Zahlen; Kästchen ohne Linie bleiben weiß. Am Ende ergeben die Linien ein Bild.',
          en: 'Lines run across and down, never diagonally. They never cross and never run over other numbers. Each line takes the colour of its numbers; cells without a line stay white. In the end the lines make a picture.'
        },
        {
          de: 'So zeichnest du: Drück auf eine Zahl und zieh die Linie Kästchen für Kästchen bis zu ihrem Partner. Ziehst du zurück, wird die Linie kürzer; ein Rechtsklick löscht sie.',
          en: 'To draw, press on a number and drag the line cell by cell to its partner. Drag back to make it shorter; a right-click deletes it.'
        }
      ],
      tip: {
        de: 'Eine **1** ist schon fertig: eine Linie aus einem einzigen Kästchen. Eine **2** verbindet zwei Nachbarn.',
        en: 'A **1** is already done: a line of a single cell. A **2** joins two neighbours.'
      },
      steps: [
        {
          text: {
            de: 'Schau dir zuerst das Feld an. Jede Zahl ist das **Ende einer Linie**, und zwei gleiche Zahlen gehören zusammen – zum Beispiel die beiden markierten **3**. Zwischen ihnen soll eine Linie entstehen, die genau 3 Kästchen bedeckt: die beiden Dreien und ein Kästchen dazwischen.',
            en: 'First take a look at the board. Every number is **one end of a line**, and two equal numbers belong together – for example the two marked **3s**. A line is to join them that covers exactly 3 cells: both threes and one cell between them.'
          },
          highlight: { cells: [[2, 1], [2, 3]] }
        },
        {
          text: {
            de: 'Jedes Kästchen, über das eine Linie läuft, wird in der Farbe ihrer Zahlen gefärbt – hier rot. Alles ohne Linie bleibt weiß. Sind alle Linien richtig gezogen, ist das Bild fertig.',
            en: 'Every cell a line runs over is coloured in the colour of its numbers – red here. Everything without a line stays white. Once all lines are drawn correctly, the picture is done.'
          }
        },
        {
          text: {
            de: 'Eine **1** ist die kürzeste Linie: nur ein Kästchen, Anfang und Ende zugleich. Darum braucht sie keinen Partner und ist von Anfang an fertig – die markierten Einsen sind schon rot, du musst nichts tun.',
            en: 'A **1** is the shortest line: a single cell, start and end at once. So it needs no partner and is done from the start – the marked ones are already red, nothing to do.'
          },
          highlight: { cells: [[0, 1], [4, 1], [1, 2], [3, 2]] }
        },
        {
          text: {
            de: 'Eine **2** bedeckt genau zwei Kästchen: sich selbst und ihren Partner. Die beiden markierten Zweien liegen direkt untereinander. Drück auf die obere und zieh auf die untere.',
            en: 'A **2** covers exactly two cells: itself and its partner. The two marked twos sit right on top of each other. Press on the upper one and drag onto the lower one.'
          },
          highlight: { cells: [[1, 0], [1, 1]] },
          until: joined([[1, 0], [1, 1]])
        },
        {
          text: {
            de: 'Genauso auf der rechten Seite: Verbinde die beiden markierten Zweien.',
            en: 'The same on the right: join the two marked twos.'
          },
          highlight: { cells: [[3, 0], [3, 1]] },
          until: joined([[3, 0], [3, 1]])
        },
        {
          text: {
            de: 'Die **3** braucht drei Kästchen. Zwischen den beiden Dreien liegt genau ein freies Feld – zieh die Linie gerade nach unten hindurch.',
            en: 'The **3** needs three cells. Exactly one free cell lies between the two threes – drag the line straight down through it.'
          },
          highlight: { cells: [[2, 1], [2, 3]], path: [[2, 1], [2, 2], [2, 3]] },
          until: joined([[2, 1], [2, 3]])
        }
      ],
      outro: {
        de: 'Das Herz ist fertig! Du kennst jetzt die Regeln: gleiche Zahl, gleiche Farbe, die Linie ist so lang wie die Zahl, und Einsen sind von Anfang an fertig.',
        en: 'The heart is done! You now know the rules: same number, same colour, the line is as long as the number, and ones are done from the start.'
      }
    },

    // 2 ---------------------------------------------------------------------
    {
      key: 'linelog-02',
      title: { de: 'Gerade durch', en: 'Straight through' },
      technique: { de: 'Schritte zählen', en: 'Counting steps' },
      intro: [
        {
          de: 'Eine Linie aus **n** Kästchen macht **n − 1 Schritte** von Feld zu Feld. Eine 7 macht also 6 Schritte, eine 5 macht 4.',
          en: 'A line of **n** cells takes **n − 1 steps** from cell to cell. So a 7 takes 6 steps and a 5 takes 4.'
        },
        {
          de: 'Zähl die Schritte zwischen zwei Partnern. Liegen sie in derselben Zeile (oder Spalte) und sind genau **n − 1** Schritte voneinander entfernt, bleibt kein Schritt für einen Umweg: Die Linie geht **gerade durch**.',
          en: 'Count the steps between two partners. If they are in the same row (or column) and exactly **n − 1** steps apart, there is no step left for a detour: the line goes **straight through**.'
        }
      ],
      tip: {
        de: 'Abstand + 1 = Zahl → gerade Linie ohne Umweg.',
        en: 'Distance + 1 = number → a straight line, no detour.'
      },
      steps: [
        {
          text: {
            de: 'Die beiden **7er** liegen in derselben Zeile, 6 Schritte auseinander. 7 Kästchen machen genau 6 Schritte – für einen Umweg ist kein Platz. Zieh die Linie gerade hinüber.',
            en: 'The two **7s** are in the same row, 6 steps apart. 7 cells take exactly 6 steps – there is no room for a detour. Drag the line straight across.'
          },
          highlight: { cells: [[0, 3], [6, 3]], path: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3]] },
          until: joined([[0, 3], [6, 3]])
        },
        {
          text: {
            de: 'Jetzt die **5er**: 4 Schritte Abstand, und eine 5 macht 4 Schritte. Wieder gerade durch.',
            en: 'Now the **5s**: 4 steps apart, and a 5 takes 4 steps. Straight through again.'
          },
          highlight: { cells: [[1, 2], [5, 2]] },
          until: joined([[1, 2], [5, 2]])
        },
        {
          text: {
            de: 'Und die **3er**: 2 Schritte Abstand, 3 Kästchen. Du weißt schon, wie.',
            en: 'And the **3s**: 2 steps apart, 3 cells. You know how.'
          },
          highlight: { cells: [[2, 1], [4, 1]] },
          until: joined([[2, 1], [4, 1]])
        },
        {
          text: {
            de: 'Der Stamm ist **braun**, eine andere Farbe. Die zwei braunen Zweien liegen untereinander – verbinde sie. Die grüne 1 an der Spitze ist schon fertig.',
            en: 'The trunk is **brown**, another colour. The two brown twos sit one above the other – join them. The green 1 at the top is already done.'
          },
          highlight: { cells: [[3, 4], [3, 5]] },
          until: joined([[3, 4], [3, 5]])
        }
      ],
      outro: {
        de: 'Ein Tannenbaum! Merke dir: Ist der Abstand genau eins kleiner als die Zahl, gibt es nur den geraden Weg.',
        en: 'A fir tree! Remember: when the distance is exactly one less than the number, the straight way is the only way.'
      }
    },

    // 3 ---------------------------------------------------------------------
    {
      key: 'linelog-03',
      title: { de: 'Wer gehört zu wem?', en: 'Who goes with whom?' },
      technique: { de: 'Der passende Partner', en: 'The right partner' },
      intro: [
        {
          de: 'Oft gibt es dieselbe Zahl mehrmals. Welche gehören zusammen? Ein Partner muss **dieselbe Zahl** und **dieselbe Farbe** haben – und er muss **in Reichweite** liegen.',
          en: 'Often the same number appears several times. Which ones belong together? A partner must have **the same number** and **the same colour** – and it must be **within reach**.'
        },
        {
          de: 'In Reichweite heißt: Zähl die Schritte waagerecht plus senkrecht. Eine 3 macht genau 2 Schritte, eine 4 macht 3. Was weiter weg liegt, kommt nicht in Frage.',
          en: 'Within reach means: count the steps across plus down. A 3 takes exactly 2 steps, a 4 takes 3. Anything farther away is out.'
        }
      ],
      tip: {
        de: 'Suche bei jeder Zahl alle gleichen Zahlen in derselben Farbe und streiche die, die zu weit weg sind. Bleibt nur eine übrig, ist sie der Partner.',
        en: 'For each number, find all equal numbers in the same colour and rule out those that are too far away. If only one is left, it is the partner.'
      },
      steps: [
        {
          text: {
            de: 'Die markierte **3** oben links: Eine 3 reicht genau 2 Schritte weit. Alle anderen 3er sind weiter weg – bis auf die 3 zwei Felder darunter. Verbinde die beiden.',
            en: 'The marked **3** at the top left: a 3 reaches exactly 2 steps. All other 3s are farther away – except the 3 two cells below. Join the two.'
          },
          highlight: { cells: [[1, 0], [1, 2]] },
          until: joined([[1, 0], [1, 2]])
        },
        {
          text: {
            de: 'Die markierte **3** im rechten Flügel hat zwei 3er in der Nähe. Die direkt darunter ist nur 1 Schritt entfernt – **zu nah**: Mit genau 2 Schritten landest du nie auf einem Nachbarfeld. Also ist die 3 zwei Felder rechts der Partner.',
            en: 'The marked **3** in the right wing has two 3s nearby. The one right below is only 1 step away – **too close**: with exactly 2 steps you never land on a neighbouring cell. So the 3 two cells to the right is the partner.'
          },
          highlight: { cells: [[4, 1], [6, 1], [4, 2]] },
          until: joined([[4, 1], [6, 1]])
        },
        {
          text: {
            de: 'Und die **3** darunter? Ihr Partner liegt genau zwei Felder tiefer.',
            en: 'And the **3** below it? Its partner is exactly two cells further down.'
          },
          highlight: { cells: [[4, 2], [4, 4]] },
          until: joined([[4, 2], [4, 4]])
        },
        {
          text: {
            de: 'Eine **2** braucht einen direkten Nachbarn. Die markierte blaue 2 hat sogar zwei Zweien neben sich – aber die rechte ist **dunkelblau**, eine andere Farbe. Verbinde die blaue 2 mit der blauen 2 darüber.',
            en: 'A **2** needs a direct neighbour. The marked blue 2 even has two twos next to it – but the right one is **dark blue**, another colour. Join the blue 2 with the blue 2 above it.'
          },
          highlight: { cells: [[2, 2], [2, 1], [3, 2]] },
          until: joined([[2, 1], [2, 2]])
        },
        {
          text: {
            de: 'Die dunkelblauen Zweien sind der Körper des Schmetterlings. Verbinde sie.',
            en: 'The dark blue twos are the butterfly\'s body. Join them.'
          },
          highlight: { cells: [[3, 2], [3, 3]] },
          until: joined([[3, 2], [3, 3]])
        },
        {
          text: {
            de: 'Zwei **4er** direkt nebeneinander? Das geht: 4 Kästchen machen 3 Schritte – weg, hinüber, zurück. Die Linie macht einen Bogen. Nach oben ist alles voller Zahlen, also führt der Bogen nach unten.',
            en: 'Two **4s** right next to each other? That works: 4 cells take 3 steps – away, across, back. The line makes a loop. Above them everything is full of numbers, so the loop goes down.'
          },
          highlight: { cells: [[1, 3], [2, 3]], path: [[1, 3], [1, 4], [2, 4], [2, 3]] },
          until: joined([[1, 3], [2, 3]])
        },
        {
          text: {
            de: 'Noch ein 4er-Paar unten rechts. Links liegt die 3 im Weg – in welche Richtung muss der Bogen?',
            en: 'One more pair of 4s at the bottom right. The 3 is in the way on the left – which way must the loop go?'
          },
          highlight: { cells: [[5, 4], [5, 5]] },
          until: joined([[5, 4], [5, 5]])
        }
      ],
      outro: {
        de: 'Schön bunt! Ein Partner hat dieselbe Zahl, dieselbe Farbe und liegt in Reichweite. Und eine 3 kann nie ihren direkten Nachbarn erreichen.',
        en: 'Nice and colourful! A partner has the same number, the same colour and is within reach. And a 3 can never reach its direct neighbour.'
      }
    },

    // 4 ---------------------------------------------------------------------
    {
      key: 'linelog-04',
      title: { de: 'Mauern und Gänge', en: 'Walls and corridors' },
      technique: { de: 'Korridore', en: 'Corridors' },
      intro: [
        {
          de: 'Für eine Linie sind **Zahlen und der Rand** wie Mauern – sie kann nicht hindurch. Fertige Linien sind ebenfalls Mauern.',
          en: 'For a line, **numbers and the edge** are like walls – it cannot pass through. Finished lines are walls too.'
        },
        {
          de: 'Hat eine Zahl nur **einen freien Nachbarn**, muss ihre Linie dort entlang. Folge dem Gang Feld für Feld: Oft gibt es an jeder Stelle nur eine Richtung, die nicht in einer Sackgasse endet.',
          en: 'If a number has only **one free neighbour**, its line must go there. Follow the corridor cell by cell: often there is only one direction at each point that does not end in a dead end.'
        }
      ],
      tip: {
        de: 'Kurze, sichere Linien zuerst – sie bauen die Mauern für die langen.',
        en: 'Short, safe lines first – they build the walls for the long ones.'
      },
      steps: [
        {
          text: {
            de: 'Zuerst das Einfache: Verbinde die beiden grauen 2er-Paare oben. Das sind die Pole des Magneten.',
            en: 'First the easy part: join the two grey pairs of twos at the top. They are the magnet\'s poles.'
          },
          highlight: { cells: [[0, 0], [1, 0], [3, 0], [4, 0]] },
          until: joined([[0, 0], [1, 0]], [[3, 0], [4, 0]])
        },
        {
          text: {
            de: 'Jetzt die roten Zweien in den Armen: Jede hat genau eine rote 2 als Nachbarn.',
            en: 'Now the red twos in the arms: each has exactly one red 2 as a neighbour.'
          },
          highlight: { cells: [[1, 1], [1, 2], [3, 1], [3, 2]] },
          until: joined([[1, 1], [1, 2]], [[3, 1], [3, 2]])
        },
        {
          text: {
            de: 'Die **9er** sind nur 4 Schritte auseinander, brauchen aber 8 Schritte – die Linie muss einen großen Umweg machen. Wohin? Die linke 9 hat nur **einen freien Nachbarn**: das Feld darunter. Folge dem Gang an der linken Kante hinunter, unten herum und rechts wieder hinauf. Die Abzweigungen enden alle vor einer Zahl.',
            en: 'The **9s** are only 4 steps apart but need 8 steps – the line must make a big detour. Where to? The left 9 has only **one free neighbour**: the cell below. Follow the corridor down the left side, around the bottom and back up on the right. Every side turn ends at a number.'
          },
          highlight: { cells: [[0, 1], [4, 1]], path: [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [4, 2], [4, 1]] },
          until: joined([[0, 1], [4, 1]])
        },
        {
          text: {
            de: 'Für die **3er** unten bleibt nur das Feld zwischen ihnen. Verbinde sie.',
            en: 'For the **3s** at the bottom only the cell between them is left. Join them.'
          },
          highlight: { cells: [[1, 4], [3, 4]] },
          until: joined([[1, 4], [3, 4]])
        }
      ],
      outro: {
        de: 'Ein Magnet! Zahlen, Rand und fertige Linien sind Mauern. Wo nur ein Weg frei ist, muss die Linie hindurch.',
        en: 'A magnet! Numbers, the edge and finished lines are walls. Where only one way is open, the line has to go through.'
      }
    },

    // 5 ---------------------------------------------------------------------
    {
      key: 'linelog-05',
      title: { de: 'Sackgassen', en: 'Dead ends' },
      technique: { de: 'Sackgassen erkennen', en: 'Spotting dead ends' },
      intro: [
        {
          de: 'Eine Linie, die durch ein Feld läuft, kommt auf einer Seite hinein und auf einer anderen wieder hinaus. Ein Feld braucht also **zwei Ausgänge**, damit eine Linie hindurch kann.',
          en: 'A line passing through a cell comes in on one side and leaves on another. So a cell needs **two exits** for a line to pass through.'
        },
        {
          de: 'Eine Nische mit nur **einem Eingang** ist eine **Sackgasse**: Wer hineinläuft, kommt nicht mehr heraus – und enden darf eine Linie nur auf ihrer Partnerzahl. Solche Felder bleiben leer, und du kannst sie beim Suchen nach Wegen gleich ausschließen.',
          en: 'A pocket with only **one way in** is a **dead end**: a line that runs in cannot get out again – and a line may only end on its partner number. Such cells stay empty, and you can rule them out right away when looking for routes.'
        }
      ],
      tip: {
        de: 'Schau in die Ecken: Zwischen Rand und Zahlen entstehen leicht Sackgassen.',
        en: 'Look into the corners: dead ends easily form between the edge and numbers.'
      },
      steps: [
        {
          text: {
            de: 'Die markierte rote **5** oben links braucht 4 Schritte. Ihr Partner ist die rote 5 zwei Felder darunter (die rechte rote 5 ist 4 Schritte weit, aber der gerade Weg ist von der schwarzen 5 versperrt). Mit 2 Schritten Abstand bleiben 2 Schritte für einen Umweg. Aber wohin?',
            en: 'The marked red **5** at the top left needs 4 steps. Its partner is the red 5 two cells below (the red 5 on the right is 4 steps away, but the black 5 blocks the straight way). Being 2 steps apart leaves 2 steps for a detour. But where?'
          },
          highlight: { cells: [[1, 1], [1, 3]] }
        },
        {
          text: {
            de: 'Die durchgestrichenen Felder in der Ecke sind eine **Sackgasse**: ringsum nur Rand und Zahlen, der einzige Zugang ist die 5 selbst. Links herum geht es also nicht, und zwischen den 5ern sitzt eine schwarze 1. Bleibt nur der Bogen nach rechts – zeichne ihn.',
            en: 'The crossed-out cells in the corner are a **dead end**: only edge and numbers around them, the only way in is the 5 itself. So the line can\'t go left, and a black 1 sits between the 5s. Only the loop to the right is left – draw it.'
          },
          highlight: { cells: [[1, 1], [1, 3]], blocked: [[0, 0], [1, 0], [0, 1]] },
          until: joined([[1, 1], [1, 3]])
        },
        {
          text: {
            de: 'Rechts oben ist es spiegelbildlich: Die Ecke ist eine Sackgasse. Verbinde die rechten roten 5er.',
            en: 'The top right is the mirror image: the corner is a dead end. Join the red 5s on the right.'
          },
          highlight: { cells: [[5, 1], [5, 3]], blocked: [[5, 0], [6, 0], [6, 1]] },
          until: joined([[5, 1], [5, 3]])
        }
      ],
      outro: {
        de: 'Ein Marienkäfer! Felder mit nur einem Zugang sind Sackgassen – keine Linie läuft hindurch. Auch die unteren Ecken waren welche.',
        en: 'A ladybird! Cells with only one way in are dead ends – no line runs through them. The bottom corners were dead ends too.'
      }
    },

    // 6 ---------------------------------------------------------------------
    {
      key: 'linelog-06',
      title: { de: 'Das Schachbrett', en: 'The chessboard' },
      technique: { de: 'Abstand und Parität', en: 'Distance and parity' },
      intro: [
        {
          de: 'Stell dir das Gitter als **Schachbrett** vor. Jeder Schritt führt auf ein Feld der anderen Farbe. Ein Umweg kostet immer **zwei** Schritte: einen hin und einen zurück.',
          en: 'Picture the grid as a **chessboard**. Every step leads to a square of the other colour. A detour always costs **two** steps: one out and one back.'
        },
        {
          de: 'Darum gilt: Die Schritte der Linie (Zahl − 1) minus den Abstand muss eine **gerade Zahl** sein – 0, 2, 4 … Bei 0 geht die Linie ohne Umweg, bei 2 mit einem kleinen Bogen. Ist die Differenz ungerade, passen die beiden Zahlen **nie** zusammen.',
          en: 'So: the line\'s steps (number − 1) minus the distance must be an **even number** – 0, 2, 4 … With 0 the line takes no detour, with 2 a small loop. If the difference is odd, the two numbers **never** fit together.'
        }
      ],
      tip: {
        de: 'Ungerade Zahlen (3, 5, 7 …) verbinden Felder derselben Schachbrettfarbe, gerade Zahlen (2, 4, 6 …) Felder verschiedener Farbe.',
        en: 'Odd numbers (3, 5, 7 …) join squares of the same chessboard colour, even numbers (2, 4, 6 …) squares of different colours.'
      },
      steps: [
        {
          text: {
            de: 'Diese beiden blauen **5er** liegen direkt nebeneinander – und gehören trotzdem **nicht** zusammen. Eine 5 macht 4 Schritte, der Abstand ist 1: 4 − 1 = 3, ungerade. Mit Umwegen kommst du von 1 Schritt nur auf 3, 5, 7 … Schritte, nie auf 4.',
            en: 'These two blue **5s** sit right next to each other – and still do **not** belong together. A 5 takes 4 steps, the distance is 1: 4 − 1 = 3, odd. With detours, 1 step only grows to 3, 5, 7 … steps, never 4.'
          },
          highlight: { cells: [[2, 4], [3, 4]] }
        },
        {
          text: {
            de: 'Zum Aufwärmen der orange Schwanz: 5 Kästchen, 4 Schritte Abstand – Differenz 0, also gerade durch.',
            en: 'To warm up, the orange tail: 5 cells, 4 steps apart – difference 0, so straight through.'
          },
          highlight: { cells: [[7, 1], [7, 5]] },
          until: joined([[7, 1], [7, 5]])
        },
        {
          text: {
            de: 'Welche blaue 5 gehört zur 5 oben rechts im Körper? Die 5er links davon sind 3 Schritte entfernt – ungerade, fällt weg. Bleiben die beiden 5er unten, je 4 Schritte entfernt: kein Umweg erlaubt. Der gerade Weg nach unten ist von der 3 versperrt. Also: zur 5 rechts unten, ohne Umweg.',
            en: 'Which blue 5 belongs to the 5 at the top right of the body? The 5s to its left are 3 steps away – odd, ruled out. That leaves the two 5s below, each 4 steps away: no detour allowed. The 3 blocks the straight way down. So: to the 5 at the bottom right, without a detour.'
          },
          highlight: { cells: [[5, 1], [6, 4], [5, 5], [2, 1], [3, 2]] },
          until: joined([[5, 1], [6, 4]])
        }
      ],
      outro: {
        de: 'Ein Fisch! Zahl − 1 − Abstand muss gerade sein. Damit findest du Partner schnell – und weißt, wie viel Umweg eine Linie machen darf.',
        en: 'A fish! Number − 1 − distance must be even. That way you find partners fast – and know how much detour a line may take.'
      }
    },

    // 7 ---------------------------------------------------------------------
    {
      key: 'linelog-07',
      title: { de: 'Bunte Bilder', en: 'Colourful pictures' },
      technique: { de: 'Mehrere Farben', en: 'Several colours' },
      intro: [
        {
          de: 'In bunten Bildern hat jede Zahl eine Farbe. Eine Linie verbindet nur Zahlen **derselben Farbe** – eine rote 4 und eine beige 4 gehören nie zusammen, auch wenn sie nah beieinander liegen.',
          en: 'In colourful pictures every number has a colour. A line only joins numbers **of the same colour** – a red 4 and a beige 4 never belong together, even when they are close.'
        },
        {
          de: 'Für alle anderen Linien sind fremdfarbige Zahlen und Linien ganz normale Mauern. Die Farben helfen dir sogar: Sie teilen das Bild in Bereiche, die du einzeln lösen kannst.',
          en: 'For all other lines, numbers and lines of another colour are ordinary walls. The colours even help: they split the picture into areas you can solve one by one.'
        }
      ],
      tip: {
        de: 'Gleiche Zahl, aber andere Farbe? Kein Partner.',
        en: 'Same number but another colour? Not a partner.'
      },
      steps: [
        {
          text: {
            de: 'Die rote **4** am Hutrand und die beigen **4er** im Stiel: gleiche Zahl, aber verschiedene Farben – sie gehören nicht zusammen. Die rote 4 sucht sich eine rote Partnerin.',
            en: 'The red **4** at the edge of the cap and the beige **4s** in the stem: same number but different colours – they don\'t belong together. The red 4 looks for a red partner.'
          },
          highlight: { cells: [[2, 3], [4, 4], [2, 5]] }
        },
        {
          text: {
            de: 'Fang mit dem Stiel an: Verbinde die drei beigen Paare. Die 2er liegen nebeneinander, die 3er haben ein Feld zwischen sich, und die 4 geht ohne Umweg (3 Schritte Abstand) um die Ecke.',
            en: 'Start with the stem: join the three beige pairs. The 2s are neighbours, the 3s have one cell between them, and the 4 goes round the corner without a detour (3 steps apart).'
          },
          highlight: { cells: [[2, 4], [3, 4], [4, 4], [2, 5], [2, 6], [4, 6]] },
          until: joined([[2, 4], [3, 4]], [[2, 6], [4, 6]], [[4, 4], [2, 5]])
        },
        {
          text: {
            de: 'Jetzt oben am Hut: die rote 3 ganz oben und das rote 2er-Paar rechts daneben.',
            en: 'Now at the top of the cap: the red 3 at the very top and the pair of red 2s next to it.'
          },
          highlight: { cells: [[2, 0], [4, 0], [4, 1], [5, 1]] },
          until: joined([[2, 0], [4, 0]], [[4, 1], [5, 1]])
        }
      ],
      outro: {
        de: 'Ein Fliegenpilz! Die Farbe gehört zur Zahl: Nur gleiche Zahlen in gleicher Farbe sind Partner.',
        en: 'A toadstool! The colour is part of the number: only equal numbers in the same colour are partners.'
      }
    },

    // 8 ---------------------------------------------------------------------
    {
      key: 'linelog-08',
      title: { de: 'Lange Wege', en: 'Long ways' },
      technique: { de: 'Lange Linien zuletzt', en: 'Long lines last' },
      intro: [
        {
          de: 'Große Zahlen wirken schwer, weil ihre Linien viele Wege nehmen könnten. Darum: **Erst die kurzen Linien**, sie sind meist eindeutig. Jede fertige Linie ist eine neue Mauer.',
          en: 'Big numbers look hard because their lines could take many routes. So: **short lines first**, they are usually clear. Every finished line is a new wall.'
        },
        {
          de: 'Danach rechnest du für die lange Linie: Wie viele Schritte hat sie übrig (Zahl − 1 − Abstand)? Viele übrige Schritte heißt: Sie muss einen großen Bogen machen – oft durch genau den Platz, der noch frei ist.',
          en: 'Then work out for the long line: how many spare steps does it have (number − 1 − distance)? Many spare steps mean it must make a big loop – often through exactly the space that is still free.'
        }
      ],
      tip: {
        de: 'Die orange 15 ist nur 4 Schritte von ihrem Partner entfernt – 10 Schritte zu viel. Wo im Himmel ist so viel Platz frei?',
        en: 'The orange 15 is only 4 steps from its partner – 10 steps too many. Where in the sky is that much room free?'
      },
      steps: [],
      outro: {
        de: 'Ein Sonnenuntergang! Kurze Linien zuerst, dann nehmen die langen den Platz, der übrig bleibt.',
        en: 'A sunset! Short lines first, then the long ones take the room that is left.'
      }
    },

    // 9 ---------------------------------------------------------------------
    {
      key: 'linelog-09',
      title: { de: 'Platz lassen', en: 'Leave room' },
      technique: { de: 'Platz für andere', en: 'Room for others' },
      intro: [
        {
          de: 'Manchmal hat eine Linie zwei mögliche Wege, und beide passen für sich allein. Dann frag: **Was passiert mit den anderen Zahlen?** Ein Weg, der einer anderen Zahl den letzten Zugang zu ihrem Partner versperrt, ist falsch.',
          en: 'Sometimes a line has two possible routes, and each fits on its own. Then ask: **what happens to the other numbers?** A route that cuts another number off from its partner is wrong.'
        },
        {
          de: 'In diesem Regenbogen liegen die Bögen eng ineinander. Der grüne und der gelbe Bogen wollen durch dieselbe Ecke – nur einer von beiden kann dort laufen, ohne den anderen einzusperren.',
          en: 'In this rainbow the arcs lie close inside each other. The green and the yellow arc both want to pass through the same corner – only one of them can run there without shutting the other in.'
        }
      ],
      tip: {
        de: 'Probier in Gedanken beide Wege und prüfe, ob danach jede Zahl ihren Partner noch erreichen kann.',
        en: 'Try both routes in your head and check whether every number can still reach its partner afterwards.'
      },
      steps: [],
      outro: {
        de: 'Ein Regenbogen! Eine Linie muss nicht nur selbst passen – sie muss auch den anderen Platz lassen.',
        en: 'A rainbow! A line doesn\'t only have to fit itself – it also has to leave room for the others.'
      }
    },

    // 10 --------------------------------------------------------------------
    {
      key: 'linelog-10',
      title: { de: 'Das große Bild', en: 'The big picture' },
      technique: { de: 'Alles zusammen', en: 'Everything together' },
      intro: [
        {
          de: 'Jetzt ein größeres Bild ganz allein. Du hast alles, was du brauchst: Einsen sind fertig, gerade Strecken zählen, Partner nach Farbe, Reichweite und Schachbrett finden, Gängen folgen, Sackgassen meiden, kurze Linien zuerst und anderen Platz lassen.',
          en: 'Now a bigger picture all on your own. You have everything you need: ones are done, count straight runs, find partners by colour, reach and chessboard, follow corridors, avoid dead ends, short lines first and leave room for others.'
        },
        {
          de: 'Wenn du nicht weiterkommst: **Tipp** zeigt dir eine Linie der Lösung, **Prüfen** markiert Linien, die nicht ins Bild passen.',
          en: 'If you get stuck: **Hint** shows you one line of the solution, **Check** marks lines that don\'t fit the picture.'
        }
      ],
      tip: {
        de: 'Fang an den Rändern und bei den kleinen Zahlen an – dort ist am wenigsten Spielraum.',
        en: 'Start at the edges and with the small numbers – that is where there is the least room to move.'
      },
      steps: [],
      outro: {
        de: 'Geschafft – ein Haus mit Baum! Du hast den ganzen Linelog-Pfad gemeistert. Jetzt warten die Rätsel der Community auf dich.',
        en: 'Done – a house with a tree! You have mastered the whole linelog path. Now the community\'s puzzles are waiting for you.'
      }
    }
  ]
}
