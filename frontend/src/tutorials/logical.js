// Tutorial path for logic puzzles (format: ./index.js). Puzzles: backend/tutorials/logical.json.
//
// State reported by the board (tutorial.report(state)), after every change of
// the helper grid or the answer table (LogicalDisplay.vue):
//   { n, m,                        categories, values per category
//     grid: number[],              the helper grid (shared/puzzles/logicalGrid.js):
//                                  EMPTY 0 / NO 1 / YES 2
//     table: (number | null)[][] } answer table: per value of category 0, per
//                                  category 1 .. n-1 the chosen value's index
// Steps read it with yes() / no() below: a pair of values is named by
// category index and value index, (category, value, category, value).
//
// Highlight (step.highlight, drawn by LogicGrid / LogicalCluesPanel /
// LogicalSolutionTable / LogicalBoard, all optional):
//   clues:  [i]                clue indexes (0-based) to read
//   cells:  [[a, va, b, vb]]   grid cells where value va of category a meets vb of b
//   values: [[a, va]]          whole grid lines of these values
//   blocks: [[a, b]]           whole block of categories a and b
//   table:  true               the answer table
//   check:  true               the "Überprüfen" button
// (Shape and grid mapping: frontend/src/puzzles/logical/tutorialHighlight.js.)
//
// Techniques (backend/test/tutorialLogical.test.js checks with the solver
// that each puzzle needs what its lesson teaches):
//   1 yes / no from direct clues      6 order clues (older than)
//   2 one yes per row and column      7 either-or clues
//   3 the last free cell              8 number differences
//   4 carrying a yes between blocks   9 re-reading clues
//   5 carrying a no between blocks   10 assumption and contradiction

import { markOf } from '@/puzzles/logical/tutorialHighlight.js'
import { NO, YES } from '@shared/puzzles/logicalGrid.js'

const yes = (state, a, va, b, vb) => markOf(state, a, va, b, vb) === YES
const no = (state, a, va, b, vb) => markOf(state, a, va, b, vb) === NO
/** Every listed pair ([a, va, b, vb]) has the mark. */
const allYes = (state, pairs) => pairs.every(pair => yes(state, ...pair))
const allNo = (state, pairs) => pairs.every(pair => no(state, ...pair))
// The last step of a guided lesson: waits for the solve (the panel then
// shows the outro).
const checkStep = text => ({ text, highlight: { table: true, check: true }, until: () => false })

const CHECK_TEXT = {
  de: 'Fertig! Jedes „Ja“ in der obersten Blockreihe hat die Lösungstabelle unten schon ausgefüllt. Klicke auf **Überprüfen**.',
  en: 'Done! Every “Yes” in the top row of blocks has already filled in the answer table below. Click **Check** under the table.'
}

export default {
  type: 'logical',
  title: { de: 'Logikrätsel lernen', en: 'Learn logic puzzles' },
  summary: {
    de: 'Finde mit Hinweisen und dem Logikgitter heraus, wer was wann gemacht hat.',
    en: 'Use the clues and the logic grid to find out who did what and when.'
  },
  lessons: [
    // 1 ----------------------------------------------------------------
    {
      key: 'logical-01',
      title: { de: 'Ja und Nein', en: 'Yes and no' },
      technique: { de: 'Hinweise eintragen', en: 'Marking clues' },
      intro: [
        {
          de: 'Ein Logikrätsel erzählt eine kleine Geschichte. Die **Hinweise** verraten, was zusammengehört – das **Hilfsraster** hilft dir, den Überblick zu behalten.',
          en: 'A logic puzzle tells a little story. The **clues** reveal what belongs together – the **helper grid** helps you keep track.'
        },
        {
          de: 'Jede Zeile steht hier für ein Kind, jede Spalte für ein Haustier. In das Feld, wo sich beide treffen, setzt du ein **Ja** (Punkt: gehört zusammen) oder ein **Nein** (Kreuz: gehört nicht zusammen).',
          en: 'Here every row stands for a child, every column for a pet. In the cell where they meet you put a **Yes** (dot: they belong together) or a **No** (cross: they don’t).'
        }
      ],
      tip: {
        de: 'Lies jeden Hinweis und trage sofort ein, was er sagt: „hat“ wird ein Ja, „hat nicht“ ein Nein.',
        en: 'Read each clue and mark at once what it says: “has” becomes a Yes, “does not have” a No.'
      },
      steps: [
        {
          text: {
            de: 'Hinweis 1: **Anna hat den Hund.** Wähle oben das Werkzeug **Ja** und klicke in das markierte Feld, wo Annas Zeile die Spalte „Hund“ trifft.',
            en: 'Clue 1: **Anna has the dog.** Pick the **Yes** tool above the grid and click the marked cell where Anna’s row meets the “dog” column.'
          },
          highlight: { clues: [0], cells: [[0, 0, 1, 0]] },
          until: s => yes(s, 0, 0, 1, 0)
        },
        {
          text: {
            de: 'Siehst du die Kreuze? Anna hat nur **ein** Haustier, und der Hund gehört nur **einem** Kind. Darum ist der Rest von Annas Zeile und der Hund-Spalte jetzt „Nein“. Solange **Automatisch ausschließen** an ist, setzt das Raster diese Kreuze selbst.',
            en: 'See the crosses? Anna has only **one** pet, and the dog belongs to only **one** child. So the rest of Anna’s row and of the dog column is now “No”. While **Rule out automatically** is on, the grid sets these crosses for you.'
          },
          highlight: { values: [[0, 0], [1, 0]] }
        },
        {
          text: {
            de: 'Hinweis 2: **Clara hat keine Katze.** Setze ein **Nein** in das Feld Clara/Katze – mit dem Werkzeug „Nein“ oder per Rechtsklick.',
            en: 'Clue 2: **Clara does not have the cat.** Put a **No** in the Clara/cat cell – with the “No” tool or by right-clicking.'
          },
          highlight: { clues: [1], cells: [[0, 2, 1, 1]] },
          until: s => no(s, 0, 2, 1, 1)
        },
        {
          text: {
            de: 'Schau dir Claras Zeile an: Hund und Katze sind ausgeschlossen. Also bleibt nur der **Fisch**! Setze dort ein **Ja**.',
            en: 'Look at Clara’s row: dog and cat are ruled out. So only the **fish** is left! Put a **Yes** there.'
          },
          highlight: { values: [[0, 2]], cells: [[0, 2, 1, 2]] },
          until: s => yes(s, 0, 2, 1, 2)
        },
        {
          text: {
            de: 'Für Ben bleibt nur noch die **Katze**. Setze das letzte Ja.',
            en: 'Only the **cat** is left for Ben. Set the last Yes.'
          },
          highlight: { cells: [[0, 1, 1, 1]] },
          until: s => yes(s, 0, 1, 1, 1)
        },
        checkStep(CHECK_TEXT)
      ],
      outro: {
        de: 'Du hast dein erstes Logikrätsel gelöst! Hinweise werden zu Ja und Nein im Raster – und aus dem, was übrig bleibt, folgt der Rest.',
        en: 'You solved your first logic puzzle! Clues turn into Yes and No in the grid – and the rest follows from what is left.'
      }
    },

    // 2 ----------------------------------------------------------------
    {
      key: 'logical-02',
      title: { de: 'Ein Ja, viele Neins', en: 'One yes, many noes' },
      technique: { de: 'Ein Ja pro Zeile und Spalte', en: 'One yes per row and column' },
      intro: [
        {
          de: 'Jedes Kind nimmt genau **eine** Sorte, und jede Sorte gibt es nur **einmal**. Das ist in fast jedem Logikrätsel so – und daraus folgt die wichtigste Regel im Raster.',
          en: 'Every child picks exactly **one** flavour, and each flavour is there only **once**. That is true in almost every logic puzzle – and it gives the most important rule of the grid.'
        },
        {
          de: 'In dieser Lektion setzt du die Kreuze einmal selbst, damit du siehst, woher sie kommen.',
          en: 'In this lesson you set the crosses yourself once, so you see where they come from.'
        }
      ],
      tip: {
        de: 'In jeder Zeile und jeder Spalte eines Blocks steht genau ein Ja. Ein Ja schließt den Rest seiner Zeile und seiner Spalte aus.',
        en: 'Every row and every column of a block holds exactly one Yes. A Yes rules out the rest of its row and its column.'
      },
      steps: [
        {
          text: {
            de: 'Schalte über dem Raster **Automatisch ausschließen** aus. Dann setzt das Raster nach einem Ja keine Kreuze mehr – das machst jetzt du.',
            en: 'Above the grid, switch off **Rule out automatically**. Then the grid no longer sets crosses after a Yes – you do it now.'
          }
        },
        {
          text: {
            de: 'Hinweis 1: **Mia nimmt Erdbeere.** Setze das Ja.',
            en: 'Clue 1: **Mia picks strawberry.** Set the Yes.'
          },
          highlight: { clues: [0], cells: [[0, 0, 1, 0]] },
          until: s => yes(s, 0, 0, 1, 0)
        },
        {
          text: {
            de: 'Mia isst kein anderes Eis, und niemand sonst isst Erdbeere. Setze **Nein** in den Rest von Mias Zeile und der Erdbeer-Spalte – sechs Kreuze. Tipp: Mit gedrückter Maus kannst du über mehrere Felder ziehen.',
            en: 'Mia eats no other flavour, and nobody else eats strawberry. Put a **No** in the rest of Mia’s row and the strawberry column – six crosses. Tip: hold the mouse button and drag over several cells.'
          },
          highlight: { values: [[0, 0], [1, 0]] },
          until: s => allNo(s, [[0, 0, 1, 1], [0, 0, 1, 2], [0, 0, 1, 3], [0, 1, 1, 0], [0, 2, 1, 0], [0, 3, 1, 0]])
        },
        {
          text: {
            de: 'Hinweis 2: **Das Vanilleeis ist für Tom.** Setze das Ja – und wieder die Kreuze in Toms Zeile und der Vanille-Spalte.',
            en: 'Clue 2: **The vanilla ice cream is for Tom.** Set the Yes – and again the crosses in Tom’s row and the vanilla column.'
          },
          highlight: { clues: [1], cells: [[0, 1, 1, 1]], values: [[0, 1], [1, 1]] },
          until: s => yes(s, 0, 1, 1, 1) && allNo(s, [[0, 1, 1, 2], [0, 1, 1, 3], [0, 2, 1, 1], [0, 3, 1, 1]])
        },
        {
          text: {
            de: 'Hinweis 3: **Finn mag keine Schokolade.** Setze das Nein.',
            en: 'Clue 3: **Finn does not like chocolate.** Set the No.'
          },
          highlight: { clues: [2], cells: [[0, 3, 1, 2]] },
          until: s => no(s, 0, 3, 1, 2)
        },
        {
          text: {
            de: 'In Finns Zeile sind jetzt drei Kreuze. Ein Eis muss er aber bekommen: Setze das Ja bei **Zitrone**.',
            en: 'Finn’s row now has three crosses. But he must get one ice cream: set the Yes at **lemon**.'
          },
          highlight: { values: [[0, 3]], cells: [[0, 3, 1, 3]] },
          until: s => yes(s, 0, 3, 1, 3)
        },
        {
          text: {
            de: 'Und Lea? Erdbeere und Vanille sind weg, Zitrone hat Finn. Ihr bleibt **Schoko**.',
            en: 'And Lea? Strawberry and vanilla are gone, Finn has lemon. **Chocolate** is left for her.'
          },
          highlight: { values: [[0, 2]], cells: [[0, 2, 1, 2]] },
          until: s => yes(s, 0, 2, 1, 2)
        },
        checkStep({
          de: 'Schalte **Automatisch ausschließen** ruhig wieder ein – ab jetzt darf das Raster die Kreuze setzen. Klicke dann auf **Überprüfen**.',
          en: 'Feel free to switch **Rule out automatically** back on – from now on the grid may set the crosses. Then click **Check** under the table.'
        })
      ],
      outro: {
        de: 'Ein Ja bringt immer eine ganze Reihe Neins mit sich: den Rest seiner Zeile und seiner Spalte. Das Raster kann das für dich erledigen.',
        en: 'A Yes always brings a whole set of noes: the rest of its row and its column. The grid can do that for you.'
      }
    },

    // 3 ----------------------------------------------------------------
    {
      key: 'logical-03',
      title: { de: 'Der letzte freie Platz', en: 'The last free cell' },
      technique: { de: 'Letztes freies Feld', en: 'Last free cell' },
      intro: [
        {
          de: 'Diesmal sagt dir kein Hinweis direkt, was zusammengehört – alle Hinweise sind Verbote. Trotzdem lässt sich das Rätsel lösen.',
          en: 'This time no clue tells you directly what belongs together – all clues are bans. Still, the puzzle can be solved.'
        },
        {
          de: 'Der Trick: Jede Zeile und jede Spalte braucht genau ein Ja. Sind alle Felder bis auf eines gekreuzt, muss das letzte ein Ja sein.',
          en: 'The trick: every row and every column needs exactly one Yes. When all cells but one are crossed, the last one must be a Yes.'
        }
      ],
      tip: {
        de: 'Suche Zeilen und Spalten mit nur noch einem freien Feld. Prüfe beide Richtungen – eine Spalte kann genauso entscheiden wie eine Zeile.',
        en: 'Look for rows and columns with only one free cell. Check both directions – a column can decide just like a row.'
      },
      steps: [
        {
          text: {
            de: 'Hinweis 1 schließt zwei Felder aus: Setze **Nein** bei Bär/Bananen und Bär/Heu.',
            en: 'Clue 1 rules out two cells: put a **No** at bear/bananas and bear/hay.'
          },
          highlight: { clues: [0], cells: [[0, 1, 1, 0], [0, 1, 1, 3]] },
          until: s => allNo(s, [[0, 1, 1, 0], [0, 1, 1, 3]])
        },
        {
          text: {
            de: 'Hinweis 2: drei Neins für die Giraffe.',
            en: 'Clue 2: three noes for the giraffe.'
          },
          highlight: { clues: [1], cells: [[0, 2, 1, 0], [0, 2, 1, 1], [0, 2, 1, 3]] },
          until: s => allNo(s, [[0, 2, 1, 0], [0, 2, 1, 1], [0, 2, 1, 3]])
        },
        {
          text: {
            de: 'Die Giraffe hat drei Kreuze in ihrer Zeile. Ein Futter muss sie aber bekommen – es bleiben nur die **Blätter**. Setze das Ja.',
            en: 'The giraffe has three crosses in its row. But it must get some food – only the **leaves** are left. Set the Yes.'
          },
          highlight: { values: [[0, 2]], cells: [[0, 2, 1, 2]] },
          until: s => yes(s, 0, 2, 1, 2)
        },
        {
          text: {
            de: 'Jetzt die Zeile des Bären: Bananen und Heu sind verboten, die Blätter hat die Giraffe. Der letzte freie Platz ist **Fisch**.',
            en: 'Now the bear’s row: bananas and hay are banned, the giraffe has the leaves. The last free cell is **fish**.'
          },
          highlight: { values: [[0, 1]], cells: [[0, 1, 1, 1]] },
          until: s => yes(s, 0, 1, 1, 1)
        },
        {
          text: {
            de: 'Hinweis 3: **Die Bananen sind nicht für das Zebra.** Setze das Nein.',
            en: 'Clue 3: **The bananas are not for the zebra.** Set the No.'
          },
          highlight: { clues: [2], cells: [[0, 3, 1, 0]] },
          until: s => no(s, 0, 3, 1, 0)
        },
        {
          text: {
            de: 'Schau dir die **Spalte** „Bananen“ an: Bär, Giraffe und Zebra sind ausgeschlossen. Auch in einer Spalte gilt: Das letzte freie Feld ist ein Ja.',
            en: 'Look at the **column** “bananas”: bear, giraffe and zebra are ruled out. A column works the same way: the last free cell is a Yes.'
          },
          highlight: { values: [[1, 0]], cells: [[0, 0, 1, 0]] },
          until: s => yes(s, 0, 0, 1, 0)
        },
        {
          text: {
            de: 'Für das Zebra bleibt nur noch das **Heu**.',
            en: 'Only the **hay** is left for the zebra.'
          },
          highlight: { cells: [[0, 3, 1, 3]] },
          until: s => yes(s, 0, 3, 1, 3)
        },
        checkStep(CHECK_TEXT)
      ],
      outro: {
        de: 'Auch reine Verbote führen zum Ziel: Wenn in einer Zeile oder Spalte nur ein Feld frei bleibt, ist es ein Ja.',
        en: 'Bans alone can get you there: when only one cell of a row or column is left free, it is a Yes.'
      }
    },

    // 4 ----------------------------------------------------------------
    {
      key: 'logical-04',
      title: { de: 'Von Block zu Block', en: 'From block to block' },
      technique: { de: 'Ja übertragen', en: 'Carrying a yes' },
      intro: [
        {
          de: 'Jetzt hat das Rätsel **drei** Kategorien: Kind, Haustier und Fahrrad. Das Raster bekommt dafür drei Blöcke – für jedes Paar von Kategorien einen: oben Kind × Haustier und Kind × Fahrrad, unten Fahrrad × Haustier.',
          en: 'Now the puzzle has **three** categories: child, pet and bike. So the grid has three blocks – one for every pair of categories: at the top child × pet and child × bike, below bike × pet.'
        },
        {
          de: 'Was du in einem Block weißt, hilft oft in einem anderen weiter.',
          en: 'What you know in one block often helps in another.'
        }
      ],
      tip: {
        de: 'Gehört A zu B, und B zu C, dann gehört auch A zu C. Trage es gleich im dritten Block ein.',
        en: 'If A belongs to B, and B to C, then A belongs to C as well. Mark it right away in the third block.'
      },
      steps: [
        {
          text: {
            de: 'Schau dir die drei Blöcke an. Jeder verbindet zwei Kategorien. Die **Lösungstabelle** füllen nur die beiden oberen Blöcke – der untere ist dein Notizzettel für Haustier und Fahrrad.',
            en: 'Look at the three blocks. Each one links two categories. Only the two top blocks fill the **answer table** – the lower one is your notepad for pet and bike.'
          },
          highlight: { blocks: [[0, 1], [0, 2], [2, 1]] }
        },
        {
          text: {
            de: 'Hinweis 1: **Lena hat den Hund.** Setze das Ja.',
            en: 'Clue 1: **Lena has the dog.** Set the Yes.'
          },
          highlight: { clues: [0], cells: [[0, 0, 1, 0]] },
          until: s => yes(s, 0, 0, 1, 0)
        },
        {
          text: {
            de: 'Hinweis 2 nennt kein Kind, er verbindet **Hund** und **rotes Fahrrad**. Das gehört in den unteren Block: Setze das Ja bei rot/Hund.',
            en: 'Clue 2 names no child, it links the **dog** and the **red bike**. That goes into the lower block: set the Yes at red/dog.'
          },
          highlight: { clues: [1], blocks: [[2, 1]], cells: [[2, 0, 1, 0]] },
          until: s => yes(s, 2, 0, 1, 0)
        },
        {
          text: {
            de: 'Jetzt kommt der Trick: Lena hat den Hund, und der Hund gehört zum roten Fahrrad. Also fährt **Lena das rote Fahrrad**! Setze das Ja bei Lena/rot.',
            en: 'Now for the trick: Lena has the dog, and the dog goes with the red bike. So **Lena rides the red bike**! Set the Yes at Lena/red.'
          },
          highlight: { cells: [[0, 0, 1, 0], [2, 0, 1, 0], [0, 0, 2, 0]] },
          until: s => yes(s, 0, 0, 2, 0)
        },
        {
          text: {
            de: 'Hinweis 3: **Max fährt das blaue Fahrrad.**',
            en: 'Clue 3: **Max rides the blue bike.**'
          },
          highlight: { clues: [2], cells: [[0, 1, 2, 1]] },
          until: s => yes(s, 0, 1, 2, 1)
        },
        {
          text: {
            de: 'Hinweis 4: **Das blaue Fahrrad gehört nicht dem Kind mit dem Hasen.** Setze unten das Nein bei blau/Hase.',
            en: 'Clue 4: **The blue bike does not belong to the child with the rabbit.** Set the No at blue/rabbit in the lower block.'
          },
          highlight: { clues: [3], cells: [[2, 1, 1, 2]] },
          until: s => no(s, 2, 1, 1, 2)
        },
        {
          text: {
            de: 'Sieh dir die Zeile „blau“ im unteren Block an: Der Hund gehört zu rot, der Hase ist verboten. Also gehört das blaue Fahrrad zur **Katze**.',
            en: 'Look at the “blue” row of the lower block: the dog goes with red, the rabbit is banned. So the blue bike goes with the **cat**.'
          },
          highlight: { values: [[2, 1]], blocks: [[2, 1]], cells: [[2, 1, 1, 1]] },
          until: s => yes(s, 2, 1, 1, 1)
        },
        {
          text: {
            de: 'Und wieder übertragen: Max fährt blau, blau gehört zur Katze – also hat **Max die Katze**.',
            en: 'Carry it over again: Max rides blue, blue goes with the cat – so **Max has the cat**.'
          },
          highlight: { cells: [[0, 1, 2, 1], [2, 1, 1, 1], [0, 1, 1, 1]] },
          until: s => yes(s, 0, 1, 1, 1)
        },
        {
          text: {
            de: 'Für Sophie bleiben der Hase und das grüne Fahrrad. Setze die letzten drei Ja – auch unten bei grün/Hase.',
            en: 'The rabbit and the green bike are left for Sophie. Set the last three Yes marks – also green/rabbit in the lower block.'
          },
          highlight: { cells: [[0, 2, 1, 2], [0, 2, 2, 2], [2, 2, 1, 2]] },
          until: s => allYes(s, [[0, 2, 1, 2], [0, 2, 2, 2], [2, 2, 1, 2]])
        },
        checkStep(CHECK_TEXT)
      ],
      outro: {
        de: 'Ein Ja wandert von Block zu Block: Gehören A und B zusammen und B und C, dann auch A und C. So füllt sich das ganze Raster.',
        en: 'A Yes travels from block to block: if A and B belong together and so do B and C, then so do A and C. That is how the whole grid fills up.'
      }
    },

    // 5 ----------------------------------------------------------------
    {
      key: 'logical-05',
      title: { de: 'Kreuze wandern mit', en: 'Crosses travel too' },
      technique: { de: 'Nein übertragen', en: 'Carrying a no' },
      intro: [
        {
          de: 'Nicht nur ein Ja lässt sich in einen anderen Block übertragen – ein Nein auch. Dafür braucht es ein Ja als Brücke.',
          en: 'Not only a Yes can be carried into another block – a No can too. It needs a Yes as a bridge.'
        },
        {
          de: 'Ab dieser Lektion führe ich dich nur durch den Anfang. Den Rest löst du selbst.',
          en: 'From this lesson on I only guide you through the start. You solve the rest yourself.'
        }
      ],
      tip: {
        de: 'Gehören B und C zusammen, aber A nicht zu B, dann gehört A auch nicht zu C.',
        en: 'If B and C belong together but A does not belong to B, then A does not belong to C either.'
      },
      steps: [
        {
          text: {
            de: 'Hinweis 1: **Das Kind mit der Trommel isst das Marmeladenbrot.** Das gehört in den unteren Block (Brot × Instrument).',
            en: 'Clue 1: **The child with the drum eats the jam sandwich.** That goes into the lower block (sandwich × instrument).'
          },
          highlight: { clues: [0], cells: [[2, 2, 1, 2]] },
          until: s => yes(s, 2, 2, 1, 2)
        },
        {
          text: {
            de: 'Hinweis 3 beginnt mit: **Mila isst keine Marmelade.** Setze das Nein bei Mila/Marmelade.',
            en: 'Clue 3 starts with: **Mila does not eat jam.** Set the No at Mila/jam.'
          },
          highlight: { clues: [2], cells: [[0, 3, 2, 2]] },
          until: s => no(s, 0, 3, 2, 2)
        },
        {
          text: {
            de: 'Die Trommel gehört zur Marmelade. Wenn Mila keine Marmelade isst, kann sie auch **nicht Trommel** spielen. Setze das Nein bei Mila/Trommel.',
            en: 'The drum goes with the jam. If Mila does not eat jam, she cannot play the **drum** either. Set the No at Mila/drum.'
          },
          highlight: { cells: [[2, 2, 1, 2], [0, 3, 2, 2], [0, 3, 1, 2]] },
          until: s => no(s, 0, 3, 1, 2)
        },
        {
          text: {
            de: 'Hinweis 3 sagt noch mehr: Mila spielt weder Gitarre noch Klavier. Damit bleibt ihr nur ein Instrument – setze dort das Ja.',
            en: 'Clue 3 says more: Mila plays neither guitar nor piano. That leaves her only one instrument – set the Yes there.'
          },
          highlight: { clues: [2], values: [[0, 3]], cells: [[0, 3, 1, 3]] },
          until: s => yes(s, 0, 3, 1, 3)
        },
        {
          text: {
            de: 'Hinweis 2: **Jonas isst das Käsebrot.** Damit isst er keine Marmelade – und spielt deshalb auch nicht Trommel. Trage das Ja und das übertragene Nein ein.',
            en: 'Clue 2: **Jonas eats the cheese sandwich.** So he does not eat jam – and therefore does not play the drum. Set the Yes and the carried-over No.'
          },
          highlight: { clues: [1], cells: [[0, 0, 2, 0], [0, 0, 1, 2]] },
          until: s => yes(s, 0, 0, 2, 0) && no(s, 0, 0, 1, 2)
        }
      ],
      outro: {
        de: 'Ein Nein wandert über ein Ja in den nächsten Block. Wann immer du ein neues Ja setzt, schau, welche Kreuze es mitnehmen kann.',
        en: 'A No travels across a Yes into the next block. Whenever you set a new Yes, check which crosses it can carry along.'
      }
    },

    // 6 ----------------------------------------------------------------
    {
      key: 'logical-06',
      title: { de: 'Älter und jünger', en: 'Older and younger' },
      technique: { de: 'Reihenfolge-Hinweise', en: 'Order clues' },
      intro: [
        {
          de: 'Manche Kategorien haben eine **Reihenfolge**: Alter, Uhrzeiten, Preise. Hinweise wie „älter als“ nennen keine genaue Zahl – aber sie schließen etwas aus.',
          en: 'Some categories have an **order**: ages, times, prices. Clues like “older than” give no exact number – but they rule something out.'
        },
        {
          de: 'Wer älter ist als jemand anderes, kann nicht der Jüngste sein. Und wer jünger ist als jemand, nicht der Älteste.',
          en: 'Whoever is older than someone else cannot be the youngest. And whoever is younger than someone cannot be the oldest.'
        }
      ],
      tip: {
        de: '„A ist älter als B“: A ist nicht der Jüngste, B nicht der Älteste. Mehrere solche Hinweise ergeben oft eine ganze Reihe.',
        en: '“A is older than B”: A is not the youngest, B not the oldest. Several such clues often make a whole line.'
      },
      steps: [
        {
          text: {
            de: 'Hinweis 1: **Pia ist älter als Ida.** Also ist Pia nicht 7 (dann wäre niemand jünger) und Ida nicht 10. Setze zwei Neins.',
            en: 'Clue 1: **Pia is older than Ida.** So Pia is not 7 (nobody would be younger) and Ida is not 10. Set two noes.'
          },
          highlight: { clues: [0], cells: [[0, 2, 1, 0], [0, 0, 1, 3]] },
          until: s => allNo(s, [[0, 2, 1, 0], [0, 0, 1, 3]])
        },
        {
          text: {
            de: 'Lies jetzt Hinweis 2 und 3 dazu: Pia ist älter als Ida, Ida älter als Tim, Tim älter als Ole. Das ist eine Reihe aus allen vier Kindern: **Pia > Ida > Tim > Ole**.',
            en: 'Now read clues 2 and 3 as well: Pia is older than Ida, Ida older than Tim, Tim older than Ole. That is a line of all four children: **Pia > Ida > Tim > Ole**.'
          },
          highlight: { clues: [0, 1, 2], blocks: [[0, 1]] }
        },
        {
          text: {
            de: 'Damit steht jedes Alter fest: Ole ist 7, Tim 8, Ida 9 und Pia 10. Setze die vier Ja.',
            en: 'That fixes every age: Ole is 7, Tim 8, Ida 9 and Pia 10. Set the four Yes marks.'
          },
          highlight: { cells: [[0, 1, 1, 0], [0, 3, 1, 1], [0, 0, 1, 2], [0, 2, 1, 3]] },
          until: s => allYes(s, [[0, 1, 1, 0], [0, 3, 1, 1], [0, 0, 1, 2], [0, 2, 1, 3]])
        },
        {
          text: {
            de: 'Hinweis 4: **Das Kind, das Murmeln spielt, ist 9 Jahre alt.** 9 ist Ida – also spielt Ida Murmeln.',
            en: 'Clue 4: **The child who plays marbles is 9 years old.** 9 is Ida – so Ida plays marbles.'
          },
          highlight: { clues: [3], cells: [[0, 0, 2, 3]] },
          until: s => yes(s, 0, 0, 2, 3)
        }
      ],
      outro: {
        de: 'Reihenfolge-Hinweise streichen die Enden: Der Ältere ist nie der Jüngste, der Jüngere nie der Älteste. Und mehrere davon ergeben zusammen eine Reihe.',
        en: 'Order clues cut off the ends: the older one is never the youngest, the younger one never the oldest. And several of them together make a line.'
      }
    },

    // 7 ----------------------------------------------------------------
    {
      key: 'logical-07',
      title: { de: 'Entweder – oder', en: 'Either – or' },
      technique: { de: 'Entweder-oder-Hinweise', en: 'Either-or clues' },
      intro: [
        {
          de: '„Entweder … oder …“ heißt: **genau eines** von beiden stimmt, nicht beide. Allein hilft so ein Hinweis oft wenig. Aber sobald du eine Hälfte kennst, kennst du auch die andere.',
          en: '“Either … or …” means: **exactly one** of the two is true, not both. On its own such a clue often helps little. But as soon as you know one half, you know the other too.'
        }
      ],
      tip: {
        de: 'Ist die eine Hälfte ausgeschlossen, stimmt die andere. Stimmt die eine Hälfte, ist die andere falsch.',
        en: 'If one half is ruled out, the other is true. If one half is true, the other is false.'
      },
      steps: [
        {
          text: {
            de: 'Hinweis 1: Ben geht ins Kino **oder** fährt Zug. Hinweis 2 schließt den Zug aus – also bleibt das Kino. Setze das Nein bei Ben/Zug und das Ja bei Ben/Kino.',
            en: 'Clue 1: Ben goes to the cinema **or** takes the train. Clue 2 rules out the train – so the cinema is left. Set the No at Ben/train and the Yes at Ben/cinema.'
          },
          highlight: { clues: [0, 1], cells: [[0, 3, 2, 2], [0, 3, 1, 3]] },
          until: s => no(s, 0, 3, 2, 2) && yes(s, 0, 3, 1, 3)
        },
        {
          text: {
            de: 'Hinweis 3: Nele fährt Bus **oder** geht ins Kino. Ins Kino geht aber schon Ben. Also fährt Nele mit dem **Bus**.',
            en: 'Clue 3: Nele takes the bus **or** goes to the cinema. But Ben already goes to the cinema. So Nele takes the **bus**.'
          },
          highlight: { clues: [2], cells: [[0, 0, 1, 3], [0, 0, 2, 0]] },
          until: s => yes(s, 0, 0, 2, 0)
        },
        {
          text: {
            de: 'Und andersherum: Weißt du später, dass Ella Zug fährt, sagt dir Hinweis 6 sofort, dass sie **nicht** in den Zoo geht. Ab hier löst du allein weiter.',
            en: 'And the other way round: once you know Ella takes the train, clue 6 tells you at once that she does **not** go to the zoo. From here on you continue alone.'
          },
          highlight: { clues: [5] }
        }
      ],
      outro: {
        de: 'Entweder-oder-Hinweise warten, bis du eine Hälfte kennst – dann entscheiden sie die andere gleich mit.',
        en: 'Either-or clues wait until you know one half – then they decide the other one too.'
      }
    },

    // 8 ----------------------------------------------------------------
    {
      key: 'logical-08',
      title: { de: 'Um wie viel mehr?', en: 'How much more?' },
      technique: { de: 'Zahlenabstände', en: 'Number differences' },
      intro: [
        {
          de: 'Hinweise wie „kostet 2 € mehr als“ verbinden zwei Dinge über eine Zahl. Schreib dir auf, welche Paare überhaupt passen.',
          en: 'Clues like “costs €2 more than” link two things through a number. Work out which pairs fit at all.'
        },
        {
          de: 'Beispiel: Kostet das Buch 2 € mehr als der Ball, gibt es bei 1 € bis 4 € nur zwei Möglichkeiten: Ball 1 € und Buch 3 €, oder Ball 2 € und Buch 4 €. Der Ball kostet also höchstens 2 €, das Buch mindestens 3 €.',
          en: 'Example: if the book costs €2 more than the ball, with prices from €1 to €4 there are only two ways: ball €1 and book €3, or ball €2 and book €4. So the ball costs at most €2, the book at least €3.'
        },
        {
          de: 'Diese Lektion löst du allein.',
          en: 'You solve this lesson on your own.'
        }
      ],
      tip: {
        de: 'Ein Abstand schneidet die Enden ab: Was mehr kostet, kann nicht ganz unten liegen, was weniger kostet, nicht ganz oben. Mit „Beziehungen anzeigen“ siehst du jeden Hinweis als kleines Bild.',
        en: 'A difference cuts off the ends: what costs more cannot be at the bottom, what costs less not at the top. “Show relations” draws each clue as a small picture.'
      },
      steps: [],
      outro: {
        de: 'Bei Zahlenabständen zählen nur die Paare, die passen. Je mehr du über eine Seite weißt, desto weniger bleibt für die andere.',
        en: 'With number differences only the pairs that fit count. The more you know about one side, the less is left for the other.'
      }
    },

    // 9 ----------------------------------------------------------------
    {
      key: 'logical-09',
      title: { de: 'Hinweise neu lesen', en: 'Reading clues again' },
      technique: { de: 'Hinweise verknüpfen', en: 'Linking clues' },
      intro: [
        {
          de: 'Nicht jeder Hinweis hilft sofort. „Der Apfelkuchen kommt nicht um 16 Uhr“ sagt am Anfang gar nichts über die Kinder. Später, wenn du weißt, wer um 16 Uhr kommt, entscheidet er ein ganzes Feld.',
          en: 'Not every clue helps right away. “The apple pie does not arrive at 4 pm” says nothing about the children at first. Later, once you know who arrives at 4 pm, it decides a whole cell.'
        },
        {
          de: 'Geh die Hinweise darum immer wieder durch. Jedes neue Ja kann einen alten Hinweis zum Leben erwecken.',
          en: 'So go through the clues again and again. Every new Yes can bring an old clue back to life.'
        },
        {
          de: 'Diese Lektion löst du allein.',
          en: 'You solve this lesson on your own.'
        }
      ],
      tip: {
        de: 'Streiche einen Hinweis erst ab (ein Klick darauf), wenn alles, was er sagt, im Raster steht. So siehst du, welche noch arbeiten können.',
        en: 'Cross a clue off (click it) only when everything it says is in the grid. That way you see which ones can still work.'
      },
      steps: [],
      outro: {
        de: 'Hinweise sind nie „verbraucht“, solange nicht alles im Raster steht. Mit jedem neuen Ja lohnt sich ein zweiter Blick.',
        en: 'Clues are never “used up” until everything they say is in the grid. Every new Yes is worth a second look.'
      }
    },

    // 10 ---------------------------------------------------------------
    {
      key: 'logical-10',
      title: { de: 'Das große Rätsel', en: 'The big puzzle' },
      technique: { de: 'Annahme und Widerspruch', en: 'Assume and contradict' },
      intro: [
        {
          de: 'Zum Abschluss ein ganzes Rätsel mit vier Kategorien und sechs Blöcken. Du kennst jetzt alle Werkzeuge.',
          en: 'To finish, a whole puzzle with four categories and six blocks. You know all the tools now.'
        },
        {
          de: 'Einmal wirst du steckenbleiben: Kein Hinweis hilft mehr direkt. Dann nimm probeweise etwas an: „Angenommen, Dora liefe den Sprint …“ – und verfolge, was daraus folgt. Passen die Hinweise dann nicht mehr zusammen, war die Annahme falsch: Du darfst dort ein Nein setzen.',
          en: 'At one point you will get stuck: no clue helps directly any more. Then assume something for a moment: “Suppose Dora ran the sprint …” – and follow what it leads to. If the clues no longer fit together, the assumption was wrong: you may put a No there.'
        }
      ],
      tip: {
        de: 'Probiere Annahmen dort, wo nur zwei Möglichkeiten übrig sind. Wenn du nicht weiterkommst, zeigt dir **Tipp** über dem Raster den nächsten Schritt und sagt, woraus er folgt.',
        en: 'Try assumptions where only two options are left. If you get stuck, **Hint** above the grid shows the next step and tells you where it comes from.'
      },
      steps: [],
      outro: {
        de: 'Geschafft – du hast den ganzen Pfad gemeistert! Hinweise eintragen, Ja und Nein übertragen, Reihenfolgen, Entweder-oder, Abstände und zur Not eine Annahme: Damit knackst du jedes Logikrätsel auf Logivilia.',
        en: 'Done – you have mastered the whole path! Marking clues, carrying yes and no, orders, either-or, differences and, if needed, an assumption: with these you can crack every logic puzzle on Logivilia.'
      }
    }
  ]
}
