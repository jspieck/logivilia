// Tutorial path for nonograms (format: ./index.js). Puzzles: backend/tutorials/nonogram.json.
//
// State reported by the board (tutorial.report(state)), after every change
// and once when the board starts (a restored game counts):
//   { width, height, cells }   cells: flat, row by row, -1 = not decided,
//                              0 = dot (marked empty), k >= 1 = colour k
//
// Highlight (step.highlight), read by NonogramBoard.vue; all optional,
// coordinates count from 0 (the texts count from 1, as players do):
//   {
//     rows:    [y],              // rows to look at: clues and line tinted
//     columns: [x],              // columns to look at
//     cells:   [[x, y]],         // single cells to look at (outlined)
//     fill:    [[x, y, colour?]] // cells to fill (outlined, faint preview);
//                                // colour defaults to 1
//     dots:    [[x, y]]          // cells to mark empty (outlined, faint dot)
//   }
// A step with `fill` or `dots` waits until all of them are set (see step()).
// backend/test/tutorialNonogram.test.js checks that each step's cells follow
// from the highlighted lines alone, given what the steps before it set.
//
// No imports on purpose: the backend test loads this file as data.

/** Cell value of the reported state at x, y. */
const at = (state, x, y) => state.cells[y * state.width + x]

/** Cells [x, y] of row y at the given columns. */
const row = (y, ...xs) => xs.map(x => [x, y])
/** Cells [x, y] of column x at the given rows. */
const col = (x, ...ys) => ys.map(y => [x, y])
/** a..b inclusive. */
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
/** Gives cells a colour (multi-colour puzzles). */
const coloured = (colour, cells) => cells.map(([x, y]) => [x, y, colour])

/**
 * A step. With `fill` or `dots` it waits until the player has set them all;
 * without, the player moves on with "Weiter".
 */
function step (text, { rows, columns, cells, fill = [], dots = [] } = {}) {
  const highlight = { rows: rows ?? [], columns: columns ?? [], cells: cells ?? [], fill, dots }
  if (!fill.length && !dots.length) return { text, highlight }
  return {
    text,
    highlight,
    until: state => fill.every(([x, y, colour = 1]) => at(state, x, y) === colour) &&
      dots.every(([x, y]) => at(state, x, y) === 0)
  }
}

const lessons = [
  // 1 ------------------------------------------------------------------------
  {
    key: 'nonogram-01',
    title: { de: 'Volle Reihen', en: 'Full lines' },
    technique: { de: 'Volle Reihe', en: 'Full line' },
    intro: [
      {
        de: 'Ein Nonogramm versteckt ein Bild in einem Gitter. Die **Zahlen links** gehören zu den Zeilen, die **Zahlen oben** zu den Spalten. Jede Zahl steht für einen Block: so viele gefüllte Felder direkt nebeneinander.',
        en: 'A nonogram hides a picture in a grid. The **numbers on the left** belong to the rows, the **numbers on top** to the columns. Each number stands for one block: that many filled cells side by side.'
      },
      {
        de: 'Ist eine Zahl genauso groß, wie die Reihe lang ist, gibt es nur eine Möglichkeit: Die ganze Reihe wird gefüllt.',
        en: 'If a number is as big as the line is long, there is only one way: the whole line is filled.'
      },
      {
        de: 'So malst du: **Klicke oder tippe** auf ein Feld, um es zu füllen. Halte gedrückt und **ziehe**, um mehrere Felder einer Reihe auf einmal zu füllen. Ein zweiter Klick leert ein Feld wieder.',
        en: 'How to paint: **click or tap** a cell to fill it. Hold and **drag** to fill several cells of a line at once. Clicking again clears a cell.'
      }
    ],
    tip: {
      de: 'Zahl = Länge der Reihe → die ganze Reihe füllen.',
      en: 'Number = length of the line → fill the whole line.'
    },
    steps: [
      step({
        de: 'Sieh dir Zeile 1 an: Links steht eine **1**. In dieser Zeile ist also genau ein Feld gefüllt – welches, verraten dir gleich die Spalten.',
        en: 'Look at row 1: there is a **1** on its left. So exactly one cell of this row is filled – the columns will tell you which.'
      }, { rows: [0] }),
      step({
        de: 'Zeile 2 hat eine **3** – genau so viele Felder, wie die Zeile lang ist. Fülle alle drei Felder.',
        en: 'Row 2 has a **3** – exactly as many cells as the row is long. Fill all three cells.'
      }, { rows: [1], fill: row(1, 0, 1, 2) }),
      step({
        de: 'Spalte 2 hat ebenfalls eine **3**. Das mittlere Feld hast du schon – fülle die beiden anderen.',
        en: 'Column 2 has a **3** too. You already have the middle cell – fill the other two.'
      }, { columns: [1], fill: col(1, 0, 2) })
    ],
    outro: {
      de: 'Geschafft – ein Plus! Volle Reihen sind der leichteste Einstieg: Zahl = Länge der Reihe, also alles füllen. Die Einsen haben sich dabei von selbst erledigt.',
      en: 'Done – a plus! Full lines are the easiest start: number = length of the line, so fill it all. The ones took care of themselves.'
    }
  },

  // 2 ------------------------------------------------------------------------
  {
    key: 'nonogram-02',
    title: { de: 'Überlappung', en: 'Overlap' },
    technique: { de: 'Überlappung', en: 'Overlap' },
    intro: [
      {
        de: 'Nicht jede Zahl füllt die ganze Reihe. Eine **4** in einer Reihe mit 5 Feldern kann ganz oben liegen (Felder 1–4) oder ganz unten (Felder 2–5).',
        en: 'Not every number fills the whole line. A **4** in a line of 5 cells can sit at the very top (cells 1–4) or at the very bottom (cells 2–5).'
      },
      {
        de: 'Die Felder 2, 3 und 4 sind aber **in beiden Fällen** gefüllt. Sie sind also sicher – egal, wo der Block wirklich liegt. Das nennt man **Überlappung**.',
        en: 'Cells 2, 3 and 4 are filled **either way**. So they are certain, wherever the block really is. This is called **overlap**.'
      }
    ],
    tip: {
      de: 'Schiebe den Block in Gedanken ganz an den Anfang und ganz ans Ende. Was beide Male gefüllt ist, ist sicher.',
      en: 'Push the block to the very start and to the very end in your mind. What is filled both times is certain.'
    },
    steps: [
      step({
        de: 'Zum Aufwärmen: Die Zeilen 2 und 3 haben jeweils eine **5**. Fülle beide ganz.',
        en: 'To warm up: rows 2 and 3 each have a **5**. Fill both completely.'
      }, { rows: [1, 2], fill: [...row(1, ...span(0, 4)), ...row(2, ...span(0, 4))] }),
      step({
        de: 'Spalte 2 hat eine **4** bei 5 Feldern. Ganz oben belegt sie die Zeilen 1–4, ganz unten die Zeilen 2–5. Die Zeilen 2–4 sind beide Male dabei. Zwei davon hast du schon – fülle das Feld in Zeile 4.',
        en: 'Column 2 has a **4** in 5 cells. At the very top it covers rows 1–4, at the very bottom rows 2–5. Rows 2–4 are covered both times. You have two of them – fill the cell in row 4.'
      }, { columns: [1], fill: [[1, 3]] }),
      step({
        de: 'Die Spalten 3 und 4 haben auch eine **4**: dieselbe Überlegung. Fülle jeweils das Feld in Zeile 4.',
        en: 'Columns 3 and 4 have a **4** as well: same idea. Fill the cell in row 4 of each.'
      }, { columns: [2, 3], fill: [[2, 3], [3, 3]] }),
      step({
        de: 'Die Spalten 1 und 5 haben ihre **2** schon (Zeilen 2 und 3) – mehr darf dort nicht gefüllt werden. Für die **1 1** in Zeile 1 bleiben also die drei mittleren Felder. Zwischen zwei Blöcken muss mindestens ein leeres Feld liegen: Fülle die Felder 2 und 4.',
        en: 'Columns 1 and 5 already have their **2** (rows 2 and 3) – nothing more may be filled there. So the **1 1** of row 1 must fit into the three middle cells. Two blocks need at least one empty cell between them: fill cells 2 and 4.'
      }, { rows: [0], columns: [0, 4], fill: row(0, 1, 3) }),
      step({
        de: 'Spalte 3 braucht eine **4**. Zeile 1 ist fertig, ihr mittleres Feld bleibt leer. Also muss der Block nach unten bis Zeile 5 reichen – fülle das letzte Feld.',
        en: 'Column 3 needs a **4**. Row 1 is finished, its middle cell stays empty. So the block must reach down to row 5 – fill the last cell.'
      }, { rows: [0], columns: [2], fill: [[2, 4]] })
    ],
    outro: {
      de: 'Ein Herz! Die Überlappung ist eine der wichtigsten Techniken: Sie greift bei jedem Block, der länger als die halbe Reihe ist – und mit mehreren Zahlen genauso, wie du bald siehst.',
      en: 'A heart! Overlap is one of the most important techniques: it works for every block longer than half the line – and with several numbers too, as you will see soon.'
    }
  },

  // 3 ------------------------------------------------------------------------
  {
    key: 'nonogram-03',
    title: { de: 'Punkte setzen', en: 'Marking empty cells' },
    technique: { de: 'Punkte & fertige Reihen', en: 'Dots & finished lines' },
    intro: [
      {
        de: 'Genauso wichtig wie gefüllte Felder sind Felder, von denen du **sicher weißt, dass sie leer bleiben**. Markiere sie mit einem **Punkt** – dann siehst du sofort, wo kein Block mehr hinpasst.',
        en: 'Cells you **know will stay empty** matter just as much as filled ones. Mark them with a **dot** – then you see at once where no block can go.'
      },
      {
        de: 'Einen Punkt setzt du mit der **rechten Maustaste**. Auf dem Handy wählst du oben in der Farbleiste das **weiße Feld mit dem Punkt** und tippst dann. Ein zweiter Klick nimmt den Punkt wieder weg.',
        en: 'Set a dot with the **right mouse button**. On a phone, pick the **white swatch with the dot** in the colour bar on top, then tap. Clicking again removes the dot.'
      },
      {
        de: 'Wann ist ein Feld sicher leer? Zum Beispiel, wenn eine Reihe **fertig** ist: Alle ihre Blöcke stehen schon, also ist der Rest leer. Eine Reihe **ohne Zahl** ist von Anfang an ganz leer.',
        en: 'When is a cell surely empty? For example when a line is **finished**: all its blocks are in place, so the rest is empty. A line **without a number** is completely empty from the start.'
      }
    ],
    tip: {
      de: 'Ist eine Reihe fertig, fülle den Rest mit Punkten. Punkte sind kein Muss – aber sie helfen enorm beim Weiterdenken.',
      en: 'When a line is finished, fill the rest with dots. Dots are optional – but they help a lot with the next steps.'
    },
    steps: [
      step({
        de: 'Zeile 3 ist voll (**5**). Fülle sie.',
        en: 'Row 3 is full (**5**). Fill it.'
      }, { rows: [2], fill: row(2, ...span(0, 4)) }),
      step({
        de: 'Die Spalten 2 und 4 haben eine **4** – Überlappung! Die Zeilen 2–4 sind sicher. Fülle sie in beiden Spalten.',
        en: 'Columns 2 and 4 have a **4** – overlap! Rows 2–4 are certain. Fill them in both columns.'
      }, { columns: [1, 3], fill: [...col(1, 1, 3), ...col(3, 1, 3)] }),
      step({
        de: 'Spalte 1 hat nur eine **1** – und die steht schon in Zeile 3. Die Spalte ist fertig: Setze in die übrigen vier Felder **Punkte** (rechte Maustaste oder Punkt-Werkzeug).',
        en: 'Column 1 has just a **1** – and it is already there in row 3. The column is finished: put **dots** in its other four cells (right mouse button or the dot tool).'
      }, { columns: [0], dots: col(0, 0, 1, 3, 4) }),
      step({
        de: 'Spalte 5 ebenso: Ihre **1** steht schon. Setze dort auch Punkte.',
        en: 'Column 5 likewise: its **1** is in place. Put dots there too.'
      }, { columns: [4], dots: col(4, 0, 1, 3, 4) }),
      step({
        de: 'Zeile 4 hat **1 1** – beide Blöcke stehen schon (Spalten 2 und 4). Also bleibt auch das mittlere Feld leer: Setze einen Punkt.',
        en: 'Row 4 has **1 1** – both blocks are already there (columns 2 and 4). So the middle cell stays empty too: put a dot.'
      }, { rows: [3], dots: [[2, 3]] }),
      step({
        de: 'Spalte 3 braucht eine **3**. Der Punkt in Zeile 4 versperrt den Weg nach unten – der Block muss nach oben: Zeilen 1–3. Fülle sie und setze in Zeile 5 einen Punkt.',
        en: 'Column 3 needs a **3**. The dot in row 4 blocks the way down – the block must go up: rows 1–3. Fill them and put a dot in row 5.'
      }, { columns: [2], fill: col(2, 0, 1), dots: [[2, 4]] }),
      step({
        de: 'Zeile 5 hat **1 1**. Drei ihrer Felder sind schon mit Punkten gesperrt – es bleiben genau die Felder 2 und 4. Fülle sie.',
        en: 'Row 5 has **1 1**. Three of its cells are blocked by dots – exactly cells 2 and 4 remain. Fill them.'
      }, { rows: [4], fill: row(4, 1, 3) })
    ],
    outro: {
      de: 'Ein Haus! Punkte machen sichtbar, was du schon weißt: fertige Reihe → Rest mit Punkten füllen. Und ein Punkt kann einem Block den Weg versperren – darauf baut die Randregel auf.',
      en: 'A house! Dots make visible what you already know: finished line → fill the rest with dots. And a dot can block a block’s way – the edge rule builds on that.'
    }
  },

  // 4 ------------------------------------------------------------------------
  {
    key: 'nonogram-04',
    title: { de: 'Die Summenregel', en: 'The sum rule' },
    technique: { de: 'Summenregel', en: 'Sum rule' },
    intro: [
      {
        de: 'Hat eine Reihe mehrere Zahlen, muss zwischen zwei Blöcken **mindestens ein leeres Feld** liegen. Rechne also: Zahlen plus Lücken. Bei **1 1 1 1** sind das 4 Felder und 3 Lücken, zusammen **7**.',
        en: 'If a line has several numbers, there must be **at least one empty cell** between two blocks. So add up: numbers plus gaps. For **1 1 1 1** that is 4 cells and 3 gaps, **7** in total.'
      },
      {
        de: 'Ist diese Summe genauso groß, wie die Reihe lang ist, gibt es **nur eine Anordnung**: Alle Blöcke liegen dicht an dicht, mit genau einem Punkt dazwischen.',
        en: 'If this sum equals the length of the line, there is **only one arrangement**: all blocks sit tightly together with exactly one dot between them.'
      }
    ],
    tip: {
      de: 'Zahlen + Lücken = Länge → die Reihe ist sofort klar. Ist die Summe kleiner, rechne den Rest aus: Jeder Block, der länger als dieser Rest ist, hat eine Überlappung.',
      en: 'Numbers + gaps = length → the line is clear at once. If the sum is smaller, work out what is left over: every block longer than that has an overlap.'
    },
    steps: [
      step({
        de: 'Die Zeilen 2 und 3: **7** bei 7 Feldern. Fülle sie.',
        en: 'Rows 2 and 3: **7** in 7 cells. Fill them.'
      }, { rows: [1, 2], fill: [...row(1, ...span(0, 6)), ...row(2, ...span(0, 6))] }),
      step({
        de: 'Zeile 1 hat **1 1 1 1**: 4 Felder + 3 Lücken = 7. Es gibt nur eine Möglichkeit – fülle jedes zweite Feld und setze Punkte in die Lücken.',
        en: 'Row 1 has **1 1 1 1**: 4 cells + 3 gaps = 7. There is only one way – fill every other cell and put dots in the gaps.'
      }, { rows: [0], fill: row(0, 0, 2, 4, 6), dots: row(0, 1, 3, 5) }),
      step({
        de: 'Zeile 4: **3 3** → 3 + 1 + 3 = 7. Fülle beide Blöcke, in die Mitte kommt ein Punkt.',
        en: 'Row 4: **3 3** → 3 + 1 + 3 = 7. Fill both blocks, a dot goes in the middle.'
      }, { rows: [3], fill: row(3, 0, 1, 2, 4, 5, 6), dots: [[3, 3]] }),
      step({
        de: 'Die Spalten 1 und 7 haben eine **6** – so hoch wie das Gitter. Fülle sie ganz.',
        en: 'Columns 1 and 7 have a **6** – as tall as the grid. Fill them completely.'
      }, { columns: [0, 6], fill: [...col(0, 4, 5), ...col(6, 4, 5)] }),
      step({
        de: 'Spalte 2 hat eine **5**, doch oben steht ein Punkt. Darunter sind genau 5 Felder frei – die Summenregel gilt auch für den Rest einer Reihe. Fülle sie, und Spalte 6 genauso.',
        en: 'Column 2 has a **5**, but there is a dot on top. Below it exactly 5 cells are free – the sum rule works for the rest of a line too. Fill them, and column 6 the same way.'
      }, { columns: [1, 5], fill: [...col(1, 4, 5), ...col(5, 4, 5)] })
    ],
    outro: {
      de: 'Die Burg steht! Die Summenregel spart viel Nachdenken: Zahlen und Lücken zusammenzählen und mit der Länge vergleichen. Punkte am Rand machen eine Reihe kürzer – dann rechnest du einfach neu.',
      en: 'The castle stands! The sum rule saves a lot of thinking: add numbers and gaps and compare with the length. Dots at the end make a line shorter – then just count again.'
    }
  },

  // 5 ------------------------------------------------------------------------
  {
    key: 'nonogram-05',
    title: { de: 'Die Randregel', en: 'The edge rule' },
    technique: { de: 'Randregel', en: 'Edge rule' },
    intro: [
      {
        de: 'Ein Block, der ein gefülltes Feld **direkt an einer Wand** hat, kann nur in eine Richtung wachsen. Ist Feld 1 einer Reihe gefüllt und die erste Zahl eine 3, sind die Felder 1–3 gefüllt und Feld 4 ist leer.',
        en: 'A block with a filled cell **right at a wall** can only grow in one direction. If cell 1 of a line is filled and the first number is a 3, cells 1–3 are filled and cell 4 is empty.'
      },
      {
        de: 'Als **Wand** zählt nicht nur der Rand des Gitters, sondern auch jeder **Punkt**: Ein Block kann nicht durch ein leeres Feld hindurch.',
        en: 'Not only the border of the grid counts as a **wall**, but every **dot** too: a block cannot pass through an empty cell.'
      },
      {
        de: 'Die ersten Schritte zeigen wir dir, den Rest des Bildes löst du allein.',
        en: 'We show you the first steps, then you finish the picture on your own.'
      }
    ],
    tip: {
      de: 'Gefülltes Feld an einer Wand (Rand oder Punkt)? Miss die Blocklänge von der Wand aus ab und setze dahinter einen Punkt.',
      en: 'Filled cell at a wall (border or dot)? Measure the block length from the wall and put a dot right after it.'
    },
    steps: [
      step({
        de: 'Zum Start: Die Zeilen 3 und 5 haben eine **8**. Fülle sie.',
        en: 'To start: rows 3 and 5 have an **8**. Fill them.'
      }, { rows: [2, 4], fill: [...row(2, ...span(0, 7)), ...row(4, ...span(0, 7))] }),
      step({
        de: 'Zeile 4: **1 4 1** → 1 + 4 + 1 und 2 Lücken = 8. Die Summenregel! Fülle die Blöcke und setze die zwei Punkte.',
        en: 'Row 4: **1 4 1** → 1 + 4 + 1 plus 2 gaps = 8. The sum rule! Fill the blocks and put the two dots.'
      }, { rows: [3], fill: row(3, 0, 2, 3, 4, 5, 7), dots: row(3, 1, 6) }),
      step({
        de: 'Jetzt die Randregel. Spalte 2 hat **2 3**. Das Feld in Zeile 3 gehört zur 2, und direkt darunter liegt ein Punkt – eine Wand. Also reicht die 2 von Zeile 2 bis 3. Die 3 beginnt direkt unter dem Punkt: Zeilen 5–7. Fülle das und setze Punkte in Zeile 1 und 8.',
        en: 'Now the edge rule. Column 2 has **2 3**. The cell in row 3 belongs to the 2, and right below it is a dot – a wall. So the 2 covers rows 2–3. The 3 starts right below the dot: rows 5–7. Fill them and put dots in rows 1 and 8.'
      }, { columns: [1], fill: col(1, 1, 5, 6), dots: col(1, 0, 7) }),
      step({
        de: 'Spalte 7 sieht genauso aus. Wende die Randregel dort selbst an.',
        en: 'Column 7 looks just the same. Apply the edge rule there yourself.'
      }, { columns: [6], fill: col(6, 1, 5, 6), dots: col(6, 0, 7) })
    ],
    outro: {
      de: 'Miau! Die Randregel hilft immer, wenn ein Block an eine Wand stößt – an den Gitterrand oder an einen Punkt. Deshalb lohnen sich Punkte so sehr.',
      en: 'Meow! The edge rule helps whenever a block touches a wall – the border of the grid or a dot. That is why dots pay off so much.'
    }
  },

  // 6 ------------------------------------------------------------------------
  {
    key: 'nonogram-06',
    title: { de: 'Unerreichbare Felder', en: 'Unreachable cells' },
    technique: { de: 'Unerreichbare Felder', en: 'Unreachable cells' },
    intro: [
      {
        de: 'Kennst du ein Feld eines Blocks, weißt du auch, wie weit der Block **höchstens** reicht. Eine **2**, die das Feld 5 enthält, liegt irgendwo in den Feldern 4–6. Alles, was weiter weg ist, erreicht sie nie.',
        en: 'If you know one cell of a block, you also know how far the block can reach **at most**. A **2** that contains cell 5 lies somewhere in cells 4–6. Anything further away it never reaches.'
      },
      {
        de: 'Felder, die **kein Block erreichen kann**, sind leer – setze Punkte. Das klappt besonders gut bei kleinen Zahlen in langen Reihen.',
        en: 'Cells **no block can reach** are empty – put dots. This works especially well for small numbers in long lines.'
      },
      {
        de: 'Wir zeigen dir die ersten Schritte, dann segelst du allein weiter.',
        en: 'We show you the first steps, then you sail on alone.'
      }
    ],
    tip: {
      de: 'Zähle vom bekannten Feld aus die Blocklänge minus 1 in jede Richtung. Was dahinter liegt, ist für diesen Block unerreichbar.',
      en: 'From the known cell, count the block length minus 1 in each direction. What lies beyond is out of this block’s reach.'
    },
    steps: [
      step({
        de: 'Zeile 7 ist voll (**10**). Zeile 10 hat **keine Zahl** – sie ist ganz leer. Fülle Zeile 7 und ziehe in Zeile 10 eine Reihe Punkte (rechte Maustaste gedrückt halten und ziehen).',
        en: 'Row 7 is full (**10**). Row 10 has **no number** – it is completely empty. Fill row 7 and drag a line of dots across row 10 (hold the right mouse button and drag).'
      }, { rows: [6, 9], fill: row(6, ...span(0, 9)), dots: row(9, ...span(0, 9)) }),
      step({
        de: 'Spalte 5 hat eine **9**. Ganz unten ist ein Punkt – darüber sind genau 9 Felder frei. Fülle sie.',
        en: 'Column 5 has a **9**. At the bottom there is a dot – above it exactly 9 cells are free. Fill them.'
      }, { columns: [4], fill: col(4, 0, 1, 2, 3, 4, 5, 7, 8) }),
      step({
        de: 'Zeile 2 hat nur eine **2**, und ihr Feld in Spalte 5 ist gefüllt. Die 2 liegt also irgendwo in den Spalten 4–6. Alles weiter links oder rechts ist unerreichbar: Setze Punkte in die Spalten 1–3 und 7–10.',
        en: 'Row 2 has just a **2**, and its cell in column 5 is filled. So the 2 lies somewhere in columns 4–6. Everything further left or right is unreachable: put dots in columns 1–3 and 7–10.'
      }, { rows: [1], dots: row(1, 0, 1, 2, 6, 7, 8, 9) }),
      step({
        de: 'Zeile 4 hat eine **4**, die Spalte 5 enthält. Sie reicht nach links höchstens bis Spalte 2 und nach rechts höchstens bis Spalte 8. Setze Punkte in die Spalten 1, 9 und 10.',
        en: 'Row 4 has a **4** that contains column 5. It reaches left at most to column 2 and right at most to column 8. Put dots in columns 1, 9 and 10.'
      }, { rows: [3], dots: row(3, 0, 8, 9) }),
      step({
        de: 'Spalte 2 hat eine **2**, und ihr Feld in Zeile 7 ist gefüllt. Die 2 reicht also höchstens von Zeile 6 bis 8. Die Zeilen 1–5 und 9 sind unerreichbar – setze dort Punkte.',
        en: 'Column 2 has a **2**, and its cell in row 7 is filled. So the 2 reaches at most from row 6 to row 8. Rows 1–5 and 9 are unreachable – put dots there.'
      }, { columns: [1], dots: col(1, 0, 2, 3, 4, 8) })
    ],
    outro: {
      de: 'Leinen los! Unerreichbare Felder findest du vor allem bei kleinen Zahlen. Frag dich bei jedem offenen Feld: Kann irgendein Block bis hierher reichen? Wenn nicht – Punkt.',
      en: 'Cast off! You find unreachable cells mostly with small numbers. Ask yourself for every open cell: can any block reach this far? If not – dot.'
    }
  },

  // 7 ------------------------------------------------------------------------
  {
    key: 'nonogram-07',
    title: { de: 'Verbinden und Trennen', en: 'Joining and splitting' },
    technique: { de: 'Verbinden & Trennen', en: 'Join & split' },
    intro: [
      {
        de: '**Verbinden:** Hat eine Reihe nur **einen** Block und sind darin schon zwei Felder gefüllt, gehört alles dazwischen zum selben Block – fülle die Lücke.',
        en: '**Joining:** if a line has only **one** block and two of its cells are already filled, everything between them belongs to that block – fill the gap.'
      },
      {
        de: '**Trennen:** Würde ein Feld zwei gefüllte Stücke zu einem Block verbinden, der **länger als jede Zahl** der Reihe ist, muss es leer bleiben.',
        en: '**Splitting:** if a cell would join two filled pieces into a block **longer than any number** of the line, it must stay empty.'
      },
      {
        de: 'Wir zeigen dir je ein Beispiel, den Rest des Schmetterlings löst du allein.',
        en: 'We show you one example of each, then you finish the butterfly on your own.'
      }
    ],
    tip: {
      de: 'Frag dich bei jeder Lücke zwischen zwei gefüllten Stücken: Gehören sie zum selben Block (verbinden) – oder wäre der Block dann zu lang (trennen)?',
      en: 'For every gap between two filled pieces ask: do they belong to the same block (join) – or would the block get too long (split)?'
    },
    steps: [
      step({
        de: 'Zum Aufwärmen: Zeile 4 ist voll (**9**). Die Zeilen 3 und 8 haben **4 4** → 4 + 1 + 4 = 9, die Summenregel. Fülle alle drei Zeilen und setze die Punkte in die Mitte.',
        en: 'To warm up: row 4 is full (**9**). Rows 3 and 8 have **4 4** → 4 + 1 + 4 = 9, the sum rule. Fill all three rows and put the dots in the middle.'
      }, {
        rows: [2, 3, 7],
        fill: [...row(2, 0, 1, 2, 3, 5, 6, 7, 8), ...row(3, ...span(0, 8)), ...row(7, 0, 1, 2, 3, 5, 6, 7, 8)],
        dots: [[4, 2], [4, 7]]
      }),
      step({
        de: 'Die Spalten 2 und 8 haben **5 3** → 5 + 1 + 3 = 9. Auch hier gibt es nur eine Möglichkeit: Fülle sie und setze die Punkte.',
        en: 'Columns 2 and 8 have **5 3** → 5 + 1 + 3 = 9. Again there is only one way: fill them and put the dots.'
      }, {
        columns: [1, 7],
        fill: [...col(1, 0, 1, 4, 6, 8), ...col(7, 0, 1, 4, 6, 8)],
        dots: [[1, 5], [7, 5]]
      }),
      step({
        de: '**Verbinden:** Spalte 4 hat nur einen Block, die **6**. Gefüllt sind schon die Zeilen 3, 4 und 8 – sie gehören alle zu diesem einen Block. Also ist alles von Zeile 3 bis 8 gefüllt. Das sind genau 6 Felder: Der Rest der Spalte bleibt leer.',
        en: '**Joining:** column 4 has only one block, the **6**. Rows 3, 4 and 8 are already filled – they all belong to that one block. So everything from row 3 to row 8 is filled. That is exactly 6 cells: the rest of the column stays empty.'
      }, { columns: [3], fill: col(3, 4, 5, 6), dots: col(3, 0, 1, 8) }),
      step({
        de: 'Spalte 6 ist das Spiegelbild. Verbinde dort selbst.',
        en: 'Column 6 is the mirror image. Join there yourself.'
      }, { columns: [5], fill: col(5, 4, 5, 6), dots: col(5, 0, 1, 8) }),
      step({
        de: '**Trennen:** Zeile 6 hat **2 2**. Die Felder in Spalte 4 und 6 sind gefüllt. Wäre das Feld dazwischen auch gefüllt, entstünde ein Block aus 3 – zu lang für eine 2. Setze dort einen Punkt.',
        en: '**Splitting:** row 6 has **2 2**. The cells in columns 4 and 6 are filled. If the cell between them were filled too, it would make a block of 3 – too long for a 2. Put a dot there.'
      }, { rows: [5], dots: [[4, 5]] }),
      step({
        de: 'Jetzt hilft die Randregel: Der linke Block steckt zwischen dem Punkt in Spalte 2 und dem neuen Punkt in der Mitte – er liegt in den Spalten 3 und 4. Rechts genauso. Die äußeren Felder bleiben leer.',
        en: 'Now the edge rule helps: the left block is stuck between the dot in column 2 and the new dot in the middle – it sits in columns 3 and 4. The same on the right. The outer cells stay empty.'
      }, { rows: [5], fill: row(5, 2, 6), dots: row(5, 0, 8) })
    ],
    outro: {
      de: 'Was für ein Schmetterling! Verbinden und Trennen sind wie ein Rätsel im Rätsel: Passt der Block zur Zahl, gehören die Stücke zusammen; wird er zu lang, bleiben sie getrennt.',
      en: 'What a butterfly! Joining and splitting are a puzzle within the puzzle: if the block fits the number, the pieces belong together; if it gets too long, they stay apart.'
    }
  },

  // 8 ------------------------------------------------------------------------
  {
    key: 'nonogram-08',
    title: { de: 'Zeilen und Spalten kombinieren', en: 'Combining rows and columns' },
    technique: { de: 'Kombinieren', en: 'Combining' },
    intro: [
      {
        de: 'Jetzt wird das Gitter größer. Keine Reihe verrät dir alles auf einmal – die Kunst ist, **hin und her zu wechseln**: Was eine Zeile ergibt, bringt eine Spalte weiter, und umgekehrt.',
        en: 'Now the grid gets bigger. No line tells you everything at once – the trick is to **switch back and forth**: what a row gives you moves a column on, and the other way round.'
      },
      {
        de: 'Ein guter Ablauf: erst die großen Zahlen (Überlappung, Summenregel), dann jede Reihe noch einmal ansehen, in der sich seit dem letzten Blick etwas geändert hat.',
        en: 'A good routine: the big numbers first (overlap, sum rule), then look again at every line that changed since you last looked at it.'
      },
      {
        de: 'Diesmal löst du allein. Wenn du hängst, zeigt dir **Tipp** eine Reihe, in der sich etwas schließen lässt, und **Prüfen** markiert Fehler.',
        en: 'This time you solve alone. If you get stuck, **Hint** shows you a line where something follows, and **Check** marks mistakes.'
      }
    ],
    tip: {
      de: 'Hast du ein Feld gesetzt, schau sofort in die Reihe, die es kreuzt – dort hat sich gerade etwas geändert.',
      en: 'Whenever you set a cell, look at once at the line crossing it – something just changed there.'
    },
    steps: [],
    outro: {
      de: 'Uhu! Das Hin und Her zwischen Zeilen und Spalten ist der Kern jedes Nonogramms. Mit den Techniken bis hier kannst du schon die meisten Rätsel auf Logivilia lösen.',
      en: 'Hoo-hoo! Switching between rows and columns is the heart of every nonogram. With the techniques so far you can already solve most puzzles on Logivilia.'
    }
  },

  // 9 ------------------------------------------------------------------------
  {
    key: 'nonogram-09',
    title: { de: 'Bunte Nonogramme', en: 'Colour nonograms' },
    technique: { de: 'Mehrere Farben', en: 'Several colours' },
    intro: [
      {
        de: 'In bunten Nonogrammen hat jede Zahl eine **Farbe**. Wähle die Farbe oben in der Leiste – oder klicke einfach auf eine Zahl, dann ist ihre Farbe ausgewählt.',
        en: 'In colour nonograms every number has a **colour**. Pick the colour in the bar on top – or simply click a number to select its colour.'
      },
      {
        de: 'Die wichtigste neue Regel: Zwischen Blöcken **verschiedener Farbe** muss **keine Lücke** sein. Nur gleichfarbige Blöcke brauchen ein leeres Feld dazwischen.',
        en: 'The most important new rule: blocks of **different colours** need **no gap** between them. Only blocks of the same colour need an empty cell between them.'
      },
      {
        de: 'Alle Techniken funktionieren weiter – du zählst Lücken nur noch zwischen gleichen Farben. Nach zwei Schritten löst du allein.',
        en: 'All techniques still work – you just count gaps only between equal colours. After two steps you solve alone.'
      }
    ],
    tip: {
      de: 'Summenregel in Farbe: Lücken zählen nur zwischen zwei Blöcken derselben Farbe.',
      en: 'Sum rule in colour: gaps count only between two blocks of the same colour.'
    },
    steps: [
      step({
        de: 'Zeile 5 hat eine rote **9** – fülle sie rot.',
        en: 'Row 5 has a red **9** – fill it in red.'
      }, { rows: [4], fill: coloured(1, row(4, ...span(0, 8))) }),
      step({
        de: 'Zeile 4: rot **2**, gelb **1**, rot **3**, gelb **1**, rot **2**. Zwischen verschiedenen Farben braucht es keine Lücke: 2 + 1 + 3 + 1 + 2 = 9. Die Zeile ist eindeutig – male sie aus (die Farbe wählst du oben oder per Klick auf die Zahl).',
        en: 'Row 4: red **2**, yellow **1**, red **3**, yellow **1**, red **2**. Different colours need no gap: 2 + 1 + 3 + 1 + 2 = 9. The row is fixed – paint it (pick the colour on top or by clicking the number).'
      }, { rows: [3], fill: [...coloured(1, row(3, 0, 1, 3, 4, 5, 7, 8)), ...coloured(3, row(3, 2, 6))] })
    ],
    outro: {
      de: 'Lecker! Bei bunten Rätseln ist die fehlende Lücke zwischen Farben oft der Schlüssel. Und jede Farbe verrät dir auch, wo sie **nicht** sein kann: Hat eine Spalte gar kein Grün, ist dort kein Feld grün.',
      en: 'Yummy! In colour puzzles the missing gap between colours is often the key. And every colour also tells you where it **cannot** be: if a column has no green at all, none of its cells is green.'
    }
  },

  // 10 -----------------------------------------------------------------------
  {
    key: 'nonogram-10',
    title: { de: 'Alles zusammen', en: 'Putting it all together' },
    technique: { de: 'Alles zusammen', en: 'All together' },
    intro: [
      {
        de: 'Das große Finale: ein Bild mit 15 × 15 Feldern. Du kennst jetzt alle Techniken: volle Reihen, Überlappung, Punkte, Summenregel, Randregel, unerreichbare Felder, Verbinden und Trennen.',
        en: 'The grand finale: a picture of 15 × 15 cells. You now know all the techniques: full lines, overlap, dots, sum rule, edge rule, unreachable cells, joining and splitting.'
      },
      {
        de: 'Fang mit den großen Zahlen an und arbeite dich vor. Raten musst du nie – wenn du nicht weiterkommst, zeigt dir **Tipp** den nächsten logischen Schritt.',
        en: 'Start with the big numbers and work your way on. You never have to guess – if you get stuck, **Hint** shows you the next logical step.'
      }
    ],
    tip: {
      de: 'Zähle mit den dicken Linien: Sie teilen das Gitter in Fünferblöcke.',
      en: 'Count with the thick lines: they split the grid into blocks of five.'
    },
    steps: [],
    outro: {
      de: 'Herzlichen Glückwunsch – du hast den ganzen Nonogramm-Pfad geschafft! Jetzt warten die Rätsel auf Logivilia auf dich. Fang mit kleinen an und steigere dich.',
      en: 'Congratulations – you have finished the whole nonogram path! Now the puzzles on Logivilia are waiting for you. Start small and work your way up.'
    }
  }
]

export default {
  type: 'nonogram',
  title: { de: 'Nonogramme lernen', en: 'Learn nonograms' },
  summary: {
    de: 'Male ein verstecktes Bild, Zeile für Zeile – mit Zahlen statt Pinsel.',
    en: 'Paint a hidden picture line by line, with numbers instead of a brush.'
  },
  lessons
}
