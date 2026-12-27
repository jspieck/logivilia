// The rules of each puzzle type, shown by the "Spielregeln" button on every
// puzzle page (PuzzleRules.vue). Texts as in the tutorials: { de, en },
// **bold** is the only markup (rendered by tutorials/TutorialText.vue).
//
// Per type:
//   goal:     Text      one or two sentences: what the puzzle is about
//   rules:    [Text]    the rules, complete
//   controls: [Text]    how to play with mouse, keys and touch
//   helpers:  [Text]    Tipp, Prüfen and the other tools
//   strategy: Text      a first technique, as a way into the lessons

const assisted = {
  de: '**Tipp** und **Prüfen** helfen, wenn du feststeckst. Ein Rätsel, das du damit löst, zählt als gelöst – die Zeit kommt aber nicht in die Bestenliste.',
  en: '**Hint** and **Check** help when you are stuck. A puzzle solved with them counts as solved, but the time does not go on the best-time board.'
}

const undo = {
  de: '**Rückgängig** und **Wiederholen** gibt es oben in der Leiste oder mit Strg+Z / Strg+Y. Dein Stand wird automatisch gespeichert, du kannst jederzeit später weitermachen.',
  en: '**Undo** and **redo** are in the toolbar, or Ctrl+Z / Ctrl+Y. Your progress is saved automatically, so you can carry on later.'
}

export const RULES = {
  nonogram: {
    goal: {
      de: 'Färbe die richtigen Kästchen ein. Die Zahlen am Rand verraten, welche – am Ende steht ein Bild.',
      en: 'Fill in the right cells. The numbers along the edges tell you which – in the end a picture appears.'
    },
    rules: [
      {
        de: 'Jede Zeile hat links Zahlen, jede Spalte oben. Jede Zahl steht für einen **Block**: so viele gefüllte Kästchen direkt hintereinander.',
        en: 'Each row has numbers on the left, each column on top. Each number stands for a **block**: that many filled cells in a row.'
      },
      {
        de: 'Die Blöcke kommen **in der Reihenfolge der Zahlen** vor – in Zeilen von links nach rechts, in Spalten von oben nach unten. „3 1“ heißt: erst ein Block aus 3, später einer aus 1.',
        en: 'The blocks appear **in the order of the numbers** – left to right in rows, top to bottom in columns. “3 1” means: first a block of 3, later one of 1.'
      },
      {
        de: 'Zwischen zwei Blöcken **derselben Farbe** bleibt mindestens ein Kästchen frei. Wie viele genau, sagen die Zahlen nicht – das musst du herausfinden.',
        en: 'Between two blocks **of the same colour** there is at least one empty cell. How many exactly, the numbers do not say – that is for you to work out.'
      },
      {
        de: 'Bei **bunten Nonogrammen** hat jede Zahl die Farbe ihres Blocks. Blöcke verschiedener Farben dürfen direkt aneinanderstoßen.',
        en: 'In **colour nonograms** each number has the colour of its block. Blocks of different colours may touch directly.'
      },
      {
        de: 'Alle anderen Kästchen bleiben leer. Jedes Rätsel hat genau eine Lösung.',
        en: 'All other cells stay empty. Every puzzle has exactly one solution.'
      }
    ],
    controls: [
      {
        de: '**Linksklick** füllt ein Kästchen, **Rechtsklick** setzt einen Punkt: „sicher leer“. Ein zweiter Klick nimmt es zurück. Mit gedrückter Maus füllst du eine ganze Reihe auf einmal.',
        en: '**Left-click** fills a cell, **right-click** sets a dot: “surely empty”. Clicking again takes it back. Hold the button and drag to fill a whole line at once.'
      },
      {
        de: 'Statt mit Rechtsklick (am Mac auch Ctrl+Klick) setzt du Punkte auch, indem du in der Leiste den **weißen Kreis mit dem Punkt** wählst; dann malt die linke Maustaste Punkte und die rechte Farbe. Bei bunten Nonogrammen wählst du die Farbe in der Leiste oder mit den Tasten **1–9** (0 oder X: Punkt). Ein Klick auf eine Zahl am Rand wählt ihre Farbe, ein Rechtsklick streicht sie als erledigt ab.',
        en: 'Instead of right-clicking (on a Mac also Ctrl+click) you can pick the **white circle with the dot** in the toolbar; the left button then sets dots and the right one colour. In colour nonograms pick the colour in the toolbar or with keys **1–9** (0 or X: dot). Clicking a number on the edge picks its colour; right-clicking it crosses it off.'
      },
      {
        de: 'Am Handy: tippen oder ziehen füllt, für Punkte wählst du in der Leiste unten den Punkt. Mit „Tippen wechselt“ geht jedes Tippen Farbe → Punkt → leer. Zwei Finger verschieben und zoomen; mit einem Finger geht es über den **Joystick** unten in der Leiste: halten und in eine Richtung schieben.',
        en: 'On a phone: tap or drag to fill; pick the dot in the bar at the bottom for dots. With “Tap cycles” each tap goes colour → dot → empty. Two fingers move and zoom; with one finger, use the **joystick** in the bar at the bottom: hold it and push in a direction.'
      }
    ],
    helpers: [
      {
        de: '**Tipp** zeigt eine Zeile oder Spalte, in der sich gerade etwas folgern lässt. **Prüfen** markiert falsch gesetzte Kästchen rot.',
        en: '**Hint** shows a row or column where something can be worked out right now. **Check** marks wrongly set cells in red.'
      },
      undo,
      {
        de: '**Großansicht** legt das Gitter über die ganze Seite – praktisch bei großen Rätseln.',
        en: '**Full view** spreads the grid over the whole page – handy for big puzzles.'
      },
      assisted
    ],
    strategy: {
      de: 'Ein guter Anfang: Ist ein Block länger als die halbe Reihe, steht seine Mitte fest – egal, wo genau er liegt. Wie das geht und vieles mehr zeigt der Lernpfad Schritt für Schritt.',
      en: 'A good start: if a block is longer than half the line, its middle is fixed – wherever exactly it lies. The learning path shows this and much more, step by step.'
    }
  },

  linelog: {
    goal: {
      de: 'Verbinde gleiche Zahlen mit Linien. Wenn alle Linien liegen, ergeben ihre Farben ein Bild.',
      en: 'Join equal numbers with lines. Once every line is in place, their colours make a picture.'
    },
    rules: [
      {
        de: 'Jede Zahl ab 2 hat genau **einen Partner**: dieselbe Zahl in derselben Farbe. Die beiden verbindest du mit einer Linie.',
        en: 'Every number from 2 up has exactly **one partner**: the same number in the same colour. You join the two with a line.'
      },
      {
        de: 'Die Zahl ist die **Länge der Linie**: So viele Kästchen bedeckt sie, **beide Zahlen mitgezählt**. Eine 4 läuft also über ihre beiden Zahlen und zwei Kästchen dazwischen.',
        en: 'The number is the **length of the line**: that many cells it covers, **both numbers included**. So a 4 runs over its two numbers and two cells between them.'
      },
      {
        de: 'Linien laufen **waagerecht und senkrecht** von Kästchen zu Kästchen, nie schräg. Abbiegen dürfen sie, so oft sie wollen.',
        en: 'Lines run **across and down** from cell to cell, never diagonally. They may turn as often as they like.'
      },
      {
        de: 'Jedes Kästchen gehört höchstens zu einer Linie: Linien **kreuzen sich nicht**, überlappen nicht und laufen **nicht über andere Zahlen**.',
        en: 'Each cell belongs to at most one line: lines **never cross**, never overlap and **never run over other numbers**.'
      },
      {
        de: 'Eine **1** ist eine Linie aus einem einzigen Kästchen – sie hat keinen Partner und ist von Anfang an fertig.',
        en: 'A **1** is a line of a single cell – it has no partner and is done from the start.'
      },
      {
        de: 'Kästchen ohne Linie bleiben weiß. Oft passen mehrere Wege zu einer Zahl, aber nur eine Verteilung aller Linien ergibt das Bild – genau diese ist die Lösung.',
        en: 'Cells without a line stay white. Often several routes fit one number, but only one layout of all lines makes the picture – that one is the solution.'
      }
    ],
    controls: [
      {
        de: '**Drück auf eine Zahl** und zieh die Linie Kästchen für Kästchen bis zu ihrem Partner. Hat sie die richtige Länge und landet auf dem Partner, ist sie fertig.',
        en: '**Press on a number** and drag the line cell by cell to its partner. When it has the right length and ends on the partner, it is done.'
      },
      {
        de: 'Zurückziehen macht die Linie kürzer. Ein Klick mitten in eine Linie kürzt sie bis dorthin, ein **Rechtsklick** löscht sie ganz. Am Handy geht alles genauso mit dem Finger.',
        en: 'Dragging back makes the line shorter. A click in the middle of a line cuts it there, a **right-click** deletes it. On a phone it all works the same with your finger.'
      },
      {
        de: 'Oben zählt „verbunden“ mit, wie viele Paare schon fertig sind.',
        en: 'At the top, “connected” counts how many pairs are already done.'
      }
    ],
    helpers: [
      {
        de: '**Tipp** zeigt eine Verbindung aus der Lösung gestrichelt; ein Klick darauf zeichnet sie ein. **Prüfen** umrandet Linien rot, die nicht zum Bild passen.',
        en: '**Hint** shows one connection of the solution as a dashed line; click it to draw it. **Check** outlines lines in red that do not fit the picture.'
      },
      undo,
      assisted
    ],
    strategy: {
      de: 'Ein guter Anfang: Liegen zwei Partner so weit auseinander, wie die Linie Schritte hat, bleibt kein Platz für einen Umweg – die Linie geht gerade durch. Der Lernpfad zeigt das und mehr Schritt für Schritt.',
      en: 'A good start: if two partners are exactly as far apart as the line has steps, there is no room for a detour – the line goes straight through. The learning path shows this and more, step by step.'
    }
  },

  blocklog: {
    goal: {
      de: 'Teile das Gitter in Rechtecke. Wenn alle liegen, ergeben ihre Farben ein Bild.',
      en: 'Split the grid into rectangles. Once all are in place, their colours make a picture.'
    },
    rules: [
      {
        de: 'Das **ganze Gitter** wird in Rechtecke geteilt. Jedes Kästchen gehört zu genau einem Rechteck.',
        en: 'The **whole grid** is split into rectangles. Every cell belongs to exactly one rectangle.'
      },
      {
        de: 'In jedem Rechteck steht **genau eine Zahl**. Sie sagt, wie viele Kästchen das Rechteck hat: Eine 6 kann 1×6, 2×3, 3×2 oder 6×1 groß sein.',
        en: 'Each rectangle holds **exactly one number**. It says how many cells the rectangle has: a 6 can be 1×6, 2×3, 3×2 or 6×1.'
      },
      {
        de: 'Jedes Rechteck bekommt die **Farbe seiner Zahl**. Eine **1** ist schon ein fertiges Rechteck aus einem Kästchen.',
        en: 'Each rectangle takes the **colour of its number**. A **1** is already a finished rectangle of one cell.'
      },
      {
        de: 'Es gibt nur **eine Lösung**, und man findet sie ohne Raten.',
        en: 'There is only **one solution**, and you can find it without guessing.'
      }
    ],
    controls: [
      {
        de: '**Zieh** von einer Ecke zur gegenüberliegenden, um ein Rechteck zu zeichnen. Beim Ziehen siehst du seine Größe; grün heißt: passt zur Zahl darin.',
        en: '**Drag** from one corner to the opposite one to draw a rectangle. While dragging you see its size; green means it fits the number inside.'
      },
      {
        de: 'Du musst nicht gleich das ganze Rechteck zeichnen: **Zieh von seinem Rand aus**, um es zu vergrößern oder zu verkleinern. Ein Rechteck ersetzt die, die es überdeckt. Ein **Klick** oder **Rechtsklick** auf ein Rechteck löscht es. Am Handy geht alles genauso mit dem Finger.',
        en: 'You need not draw the whole rectangle at once: **drag from its edge** to make it larger or smaller. A rectangle replaces those it covers. A **click** or **right-click** on a rectangle deletes it. On a phone it all works the same with your finger.'
      },
      {
        de: 'Passt ein Rechteck nicht zu seiner Zahl, bleibt es gestrichelt und ungefärbt.',
        en: 'A rectangle that does not fit its number stays dashed and uncoloured.'
      }
    ],
    helpers: [
      {
        de: '**Tipp** zeigt ein Rechteck aus der Lösung gestrichelt; ein Klick darauf zeichnet es ein. **Prüfen** umrandet Rechtecke rot, die nicht zur Lösung gehören. **Offene zeigen** hebt hervor, was noch fehlt; **Bild ansehen** blendet Linien und fertige Zahlen aus.',
        en: '**Hint** shows one rectangle of the solution, dashed; click it to draw it. **Check** outlines rectangles in red that are not part of the solution. **Show open** highlights what is still missing; **View picture** hides lines and finished numbers.'
      },
      undo,
      assisted
    ],
    strategy: {
      de: 'Ein guter Anfang: Zahlen in Ecken und an Rändern haben wenig Platz. Und ein Kästchen, das nur eine einzige Zahl erreichen kann, gehört zu ihr.',
      en: 'A good start: numbers in corners and along edges have little room. And a cell that only one number can reach belongs to that number.'
    }
  },

  nonogram3d: {
    goal: {
      de: 'In einem Block aus Würfeln steckt eine Figur. Trag ab, was nicht dazugehört – dann bekommt sie ihre Farben.',
      en: 'A model hides in a block of cubes. Take away what does not belong – then it gets its colours.'
    },
    rules: [
      {
        de: 'Die **Zahl auf einer Würfelseite** gilt für die Reihe, die von dort gerade in den Block führt. Sie sagt, wie viele Würfel dieser Reihe **stehen bleiben**. Bei einer **0** verschwindet die ganze Reihe.',
        en: 'The **number on a side of a cube** is for the line that leads straight into the block from there. It says how many cubes of that line **stay**. With a **0** the whole line goes.'
      },
      {
        de: 'Eine Zahl **ohne Rahmen**: Die Würfel hängen alle zusammen. Mit **Kreis**: Sie stehen in genau zwei Gruppen, mit mindestens einer Lücke dazwischen. Mit **Quadrat**: in drei oder mehr Gruppen.',
        en: '**No frame** around the number: the cubes are all connected. A **circle**: they stand in exactly two groups with at least one gap between. A **square**: in three or more groups.'
      },
      {
        de: 'Reihen **ohne Zahl** verraten nichts – dort kann alles sein.',
        en: 'Lines **without a number** tell you nothing – anything is possible there.'
      },
      {
        de: 'Es gibt nur **eine Lösung**, und man findet sie ohne Raten.',
        en: 'There is only **one solution**, and you can find it without guessing.'
      }
    ],
    controls: [
      {
        de: '**Drehen:** neben dem Block ziehen, mit der rechten Maustaste ziehen oder die Pfeiltasten benutzen. Am Handy geht es auch mit dem Werkzeug „Drehen“; zwei Finger zoomen und verschieben.',
        en: '**Turning:** drag beside the block, drag with the right mouse button, or use the arrow keys. On a phone the “Turn” tool works too; two fingers zoom and move.'
      },
      {
        de: '**Entfernen** nimmt den angeklickten Würfel weg; ziehst du weiter, die ganze Strecke in einer Linie. Ein Klick auf eine 0 räumt die Reihe auf einmal ab.',
        en: '**Remove** takes away the cube you click; keep dragging to clear a straight stretch. A click on a 0 clears its line at once.'
      },
      {
        de: '**Markieren** (oder Rechtsklick) färbt Würfel gelb, die sicher zur Figur gehören. Sie lassen sich dann nicht aus Versehen entfernen. **Zurückholen** setzt an die angeklickte Seite wieder einen entfernten Würfel.',
        en: '**Mark** (or right-click) turns cubes yellow that surely belong to the model. They can then not be removed by accident. **Put back** returns a removed cube to the side you click.'
      },
      {
        de: '**Einblick** blendet ganze Schichten aus, damit du an Würfel und Zahlen im Inneren kommst.',
        en: '**Look inside** hides whole layers, so you can reach cubes and numbers inside.'
      }
    ],
    helpers: [
      {
        de: 'Eine Zahl wird **blass**, sobald ihre Reihe passt, und **rot**, wenn zu wenige Würfel übrig sind.',
        en: 'A number **fades** once its line fits and turns **red** when too few cubes are left.'
      },
      {
        de: '**Tipp** zeigt eine Reihe, aus deren Zahl etwas folgt, und umrandet die Würfel. **Prüfen** färbt Fehler rot; zu Unrecht entfernte Würfel erscheinen durchsichtig, ein Klick holt sie zurück.',
        en: '**Hint** shows a line whose number settles something and outlines the cubes. **Check** turns mistakes red; cubes removed by mistake appear see-through, and a click puts them back.'
      },
      undo,
      assisted
    ],
    strategy: {
      de: 'Ein guter Anfang: erst alle Nullen abräumen, dann Reihen markieren, deren Zahl so groß ist wie die Reihe lang. Ist eine Zahl größer als die halbe Reihe und ohne Rahmen, bleibt die Mitte auf jeden Fall stehen.',
      en: 'A good start: clear all zeros first, then mark lines whose number equals their length. If a number without a frame is more than half the line, the middle is sure to stay.'
    }
  },

  logical: {
    goal: {
      de: 'Finde heraus, was zusammengehört: Aus den Hinweisen folgt, welcher Wert jeder Kategorie zu welchem gehört.',
      en: 'Work out what belongs together: the clues tell you which value of each category goes with which.'
    },
    rules: [
      {
        de: 'Es gibt mehrere **Kategorien** (zum Beispiel Namen, Haustiere, Alter), jede mit gleich vielen Werten.',
        en: 'There are several **categories** (for example names, pets, ages), each with the same number of values.'
      },
      {
        de: 'Jeder Wert gehört zu **genau einem** Wert jeder anderen Kategorie – und kein anderer Wert teilt ihn. Hat Anna die Katze, hat niemand sonst die Katze und Anna kein anderes Tier.',
        en: 'Each value belongs to **exactly one** value of every other category – and no other value shares it. If Anna has the cat, nobody else has the cat and Anna has no other pet.'
      },
      {
        de: 'Alle **Hinweise stimmen**. Einzeln reichen sie selten, zusammen ergeben sie genau eine Lösung. Was nicht in den Hinweisen steht, darfst du nicht annehmen.',
        en: 'All **clues are true**. One alone is rarely enough; together they give exactly one solution. Do not assume anything the clues do not say.'
      },
      {
        de: 'Gelöst ist das Rätsel, wenn die **Lösungstabelle** vollständig und richtig ausgefüllt ist.',
        en: 'The puzzle is solved when the **solution table** is filled in completely and correctly.'
      }
    ],
    controls: [
      {
        de: 'Im **Hilfsraster** vergleicht jeder Block zwei Kategorien. Ein Kästchen steht für ein Paar: **Ja (●)** – gehört zusammen, **Nein (✕)** – gehört nicht zusammen.',
        en: 'In the **helper grid** each block compares two categories. A cell stands for one pair: **Yes (●)** – belongs together, **No (✕)** – does not.'
      },
      {
        de: 'Wähle die Markierung und klick oder zieh über die Kästchen. **Rechtsklick** setzt immer Nein, ein zweiter Klick nimmt die Markierung zurück. Mit „Automatisch ausschließen“ setzt ein Ja in seiner Zeile und Spalte des Blocks überall Nein.',
        en: 'Pick a marker and click or drag over the cells. **Right-click** always sets No, clicking again removes the mark. With “Rule out automatically” a Yes sets No across its row and column of the block.'
      },
      {
        de: 'Ein Ja in den obersten Blöcken trägt den Wert in die **Lösungstabelle** ein; du kannst sie auch direkt ausfüllen. Ein Klick auf einen Hinweis streicht ihn als erledigt ab.',
        en: 'A Yes in the top blocks enters the value in the **solution table**; you can also fill it in directly. Clicking a clue crosses it off.'
      }
    ],
    helpers: [
      {
        de: '**Tipp** zeigt den nächsten Schritt und aus welchem Hinweis er folgt. **Prüfen** markiert falsche Einträge im Raster und in der Tabelle.',
        en: '**Hint** shows the next step and which clue it follows from. **Check** marks wrong entries in the grid and the table.'
      },
      {
        de: 'Der **Notizblock** (und bei Zahlenwerten die **Skala**) ist Platz für eigene Überlegungen: Karten legen, Hinweise dazuziehen, ausprobieren. Er ändert nichts am Raster.',
        en: 'The **notepad** (and the **scale** for numeric values) is room for your own reasoning: lay out cards, add clues, try things. It never changes the grid.'
      },
      undo,
      assisted
    ],
    strategy: {
      de: 'Ein guter Anfang: Steht in einer Zeile eines Blocks überall Nein bis auf ein Kästchen, muss das letzte Ja sein. Wie man Hinweise verknüpft, zeigt der Lernpfad Schritt für Schritt.',
      en: 'A good start: if a row of a block is all No except one cell, that last one must be Yes. The learning path shows how to combine clues, step by step.'
    }
  }
}

export const MOSAIC_NOTE = {
  de: 'Dieses Rätsel ist ein **Mosaik**: Es ist in Teile zerlegt, und jeder Teil ist ein eigenes Rätsel nach denselben Regeln. Klick in der Übersicht auf einen Teil, um ihn zu lösen – zusammen ergeben alle Teile das Bild.',
  en: 'This puzzle is a **mosaic**: it is cut into parts, and each part is a puzzle of its own with the same rules. Click a part in the overview to solve it – together all parts make the picture.'
}
