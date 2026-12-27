// Copy for the server-rendered pages (backend/seo): titles, descriptions and
// the rules of each puzzle type, in German and English. Short labels that the
// app already has (type names, taglines, the start page subtitle, "Lernen")
// come from the frontend's i18n files, so both say the same.

const de = require('../../frontend/src/i18n/de.json');
const en = require('../../frontend/src/i18n/en.json');

const LOCALES = ['de', 'en'];
const DEFAULT_LOCALE = 'de';

const app = { de, en };

const texts = {
  de: {
    siteName: 'Logivilia',
    homeTitle: 'Logivilia – Nonogramme, Linelogs und Logikrätsel online',
    homeHeading: 'Logikrätsel online lösen',
    homeDescription: app.de.home.subtitle,
    typesHeading: 'Rätselarten',
    learnLink: 'Jede Rätselart Schritt für Schritt lernen',
    puzzleCount: n => `${n} Rätsel`,
    type: {
      nonogram: {
        plural: 'Nonogramme',
        heading: 'Nonogramme online spielen',
        title: 'Nonogramme online spielen – kostenlos | Logivilia',
        description: 'Nonogramme (auch Picross oder Griddler) kostenlos im Browser lösen: Zahlen am Rand verraten, welche Felder gefüllt werden. Ohne Anmeldung, schwarz-weiß und farbig.',
        rules: [
          'Ein Nonogramm ist ein Gitter, in dem ein Bild versteckt ist. Die Zahlen am Rand jeder Zeile und Spalte geben an, wie lang die Blöcke gefüllter Felder dort sind – in der richtigen Reihenfolge, von links nach rechts und von oben nach unten.',
          'Zwischen zwei Blöcken derselben Farbe liegt mindestens ein leeres Feld. Bei farbigen Nonogrammen hat jede Zahl die Farbe ihres Blocks; Blöcke verschiedener Farben dürfen direkt aneinanderstoßen.',
          'Gelöst wird durch Folgern, nicht durch Raten: Man vergleicht, wo ein Block in einer Zeile überhaupt liegen kann, füllt die Felder, die in jedem Fall dazugehören, und markiert sicher leere Felder mit einem Punkt.'
        ]
      },
      linelog: {
        plural: 'Linelogs',
        heading: 'Linelogs online spielen',
        title: 'Linelogs online spielen – kostenlos | Logivilia',
        description: 'Linelogs kostenlos im Browser lösen: gleiche Zahlen mit Pfaden der richtigen Länge verbinden, bis ein Bild entsteht. Ohne Anmeldung.',
        rules: [
          'Ein Linelog ist ein Gitter mit Zahlen. Je zwei gleiche Zahlen derselben Farbe werden durch einen Pfad verbunden, der genau so viele Felder lang ist wie die Zahl – Anfangs- und Endfeld mitgezählt.',
          'Pfade laufen waagrecht und senkrecht, nie diagonal, und kreuzen oder berühren sich nicht im selben Feld.',
          'Sind alle Zahlen richtig verbunden, ergeben die gefärbten Felder ein Bild.'
        ]
      },
      blocklog: {
        plural: 'Blocklogs',
        heading: 'Blocklogs online spielen',
        title: 'Blocklogs online spielen – kostenlos | Logivilia',
        description: 'Blocklogs kostenlos im Browser lösen: das Gitter in Rechtecke teilen, deren Fläche die Zahl darin ist, bis ein Bild entsteht. Ohne Anmeldung.',
        rules: [
          'Ein Blocklog ist ein Gitter mit Zahlen. Das ganze Gitter wird in Rechtecke geteilt; in jedem Rechteck steht genau eine Zahl, und sie sagt, wie viele Felder das Rechteck hat.',
          'Jedes Rechteck bekommt die Farbe seiner Zahl. Eine 1 ist schon ein fertiges Rechteck aus einem Feld.',
          'Liegen alle Rechtecke richtig, ergeben ihre Farben ein Bild.'
        ]
      },
      nonogram3d: {
        plural: '3D-Nonogramme',
        heading: '3D-Nonogramme online spielen',
        title: '3D-Nonogramme online spielen – kostenlos | Logivilia',
        description: '3D-Nonogramme kostenlos im Browser lösen: einen Block aus Würfeln drehen und nach Zahlen abtragen, bis eine Figur übrig bleibt. Ohne Anmeldung.',
        rules: [
          'Ein 3D-Nonogramm ist ein Block aus Würfeln, in dem eine Figur steckt. Die Zahl auf einer Würfelseite sagt, wie viele Würfel der Reihe, die von dort in den Block führt, stehen bleiben.',
          'Eine Zahl ohne Rahmen heißt: Diese Würfel hängen alle zusammen. Mit Kreis stehen sie in genau zwei Gruppen, mit Quadrat in drei oder mehr.',
          'Sind alle überflüssigen Würfel entfernt, bekommt die Figur ihre Farben.'
        ]
      },
      logical: {
        plural: 'Logikrätsel',
        heading: 'Logikrätsel online lösen',
        title: 'Logikrätsel online lösen – kostenlos | Logivilia',
        description: 'Logikrätsel (Logicals, Zebrarätsel) kostenlos im Browser lösen: aus den Hinweisen folgern, wer zu was gehört. Mit Hilfsgitter, ohne Anmeldung.',
        rules: [
          'Ein Logikrätsel erzählt eine kurze Geschichte mit mehreren Personen oder Dingen. Jede Kategorie – etwa Namen, Farben oder Orte – hat gleich viele Werte, und jeder Wert gehört zu genau einem Wert jeder anderen Kategorie.',
          'Aus den Hinweisen folgert man Schritt für Schritt, was zusammengehört und was nicht. Im Hilfsgitter markiert man Ausschlüsse und Treffer; am Ende steht die vollständige Lösungstabelle.',
          'Alles, was man braucht, steht in den Hinweisen. Manchmal muss man zwei oder drei davon zusammen lesen.'
        ]
      }
    },
    rulesHeading: 'So geht’s',
    bestHeading: type => `Die besten ${texts.de.type[type].plural}`,
    newestHeading: 'Neu hinzugekommen',
    allPuzzles: type => `Alle ${texts.de.type[type].plural} ansehen`,
    by: author => `von ${author}`,
    difficulty: d => `Schwierigkeit ${d} von 5`,
    size: (w, h) => `${w}×${h} Felder`,
    colors: n => (n === 1 ? 'einfarbig' : `${n} Farben`),
    rating: (avg, n) => `${avg.toLocaleString('de-DE', { maximumFractionDigits: 1 })} von 5 Sternen (${n} ${n === 1 ? 'Bewertung' : 'Bewertungen'})`,
    solves: n => `${n}× gelöst`,
    playCta: 'Jetzt im Browser lösen – kostenlos und ohne Anmeldung.',
    puzzleTitle: (name, typeName, extra) => `${name} – ${typeName}${extra ? ' ' + extra : ''} | Logivilia`,
    puzzleDescription: (typeName, name, author, d, extra) =>
      `${typeName} „${name}“${author ? ' von ' + author : ''}, Schwierigkeit ${d} von 5${extra ? ', ' + extra : ''}. Kostenlos im Browser lösen, ohne Anmeldung.`,
    cluesHeading: 'Die Zahlen',
    rowClues: 'Zeilen (von oben nach unten)',
    columnClues: 'Spalten (von links nach rechts)',
    colorShort: n => `Farbe ${n}`,
    emptyLine: '0 (leer)',
    gridHeading: 'Das Gitter',
    gridCaption: (w, h) => `Zahlen im Gitter, ${w}×${h}; ein Punkt ist ein leeres Feld.`,
    storyHeading: 'Die Geschichte',
    questionHeading: 'Die Frage',
    categoriesHeading: 'Kategorien',
    hintsHeading: 'Hinweise',
    typeRulesLink: type => `Mehr über ${texts.de.type[type].plural}`,
    profileTitle: name => `Rätsel von ${name} | Logivilia`,
    profileDescription: (name, n) => `${name} hat ${n === 1 ? 'ein Rätsel' : n + ' Rätsel'} auf Logivilia veröffentlicht. Kostenlos im Browser lösen.`,
    profilePuzzles: 'Veröffentlichte Rätsel',
    home: 'Start',
    learnTitle: 'Rätsel lernen – Nonogramme, Linelogs und Logikrätsel | Logivilia',
    learnDescription: app.de.tutorial.lead,
    bookletsTitle: 'Rätselhefte zum Ausdrucken | Logivilia',
    bookletsDescription: app.de.booklets.lead,
    leaderboardTitle: 'Bestenliste | Logivilia',
    leaderboardDescription: app.de.leaderboard.intro,
    imprintTitle: 'Impressum | Logivilia',
    privacyTitle: 'Datenschutz | Logivilia'
  },
  en: {
    siteName: 'Logivilia',
    homeTitle: 'Logivilia – nonograms, linelogs and logic puzzles online',
    homeHeading: 'Solve logic puzzles online',
    homeDescription: app.en.home.subtitle,
    typesHeading: 'Puzzle types',
    learnLink: 'Learn each puzzle type step by step',
    puzzleCount: n => `${n} puzzles`,
    type: {
      nonogram: {
        plural: 'Nonograms',
        heading: 'Play nonograms online',
        title: 'Play nonograms online – free | Logivilia',
        description: 'Solve nonograms (also called Picross or Griddlers) for free in your browser: the numbers on the edge tell you which cells to fill. No sign-up, black-and-white and colour.',
        rules: [
          'A nonogram is a grid with a hidden picture. The numbers beside each row and above each column give the lengths of the blocks of filled cells in that line, in order from left to right and from top to bottom.',
          'Two blocks of the same colour have at least one empty cell between them. In colour nonograms each number has the colour of its block, and blocks of different colours may touch.',
          'You solve it by reasoning, not guessing: work out where a block can possibly sit in its line, fill the cells it covers in every case, and mark cells that are certainly empty with a dot.'
        ]
      },
      linelog: {
        plural: 'Linelogs',
        heading: 'Play linelogs online',
        title: 'Play linelogs online – free | Logivilia',
        description: 'Solve linelogs for free in your browser: connect matching numbers with paths of the right length until a picture appears. No sign-up.',
        rules: [
          'A linelog is a grid with numbers. Each pair of equal numbers of the same colour is joined by a path exactly as many cells long as the number, counting both end cells.',
          'Paths run horizontally and vertically, never diagonally, and never cross or share a cell.',
          'Once every number is connected correctly, the coloured cells form a picture.'
        ]
      },
      blocklog: {
        plural: 'Blocklogs',
        heading: 'Play blocklogs online',
        title: 'Play blocklogs online – free | Logivilia',
        description: 'Solve blocklogs for free in your browser: split the grid into rectangles whose area is the number inside, until a picture appears. No sign-up.',
        rules: [
          'A blocklog is a grid with numbers. The whole grid is split into rectangles; each rectangle holds exactly one number, which tells how many cells it has.',
          'Each rectangle takes the colour of its number. A 1 is already a finished rectangle of one cell.',
          'Once every rectangle is in place, their colours form a picture.'
        ]
      },
      nonogram3d: {
        plural: '3D nonograms',
        heading: 'Play 3D nonograms online',
        title: 'Play 3D nonograms online – free | Logivilia',
        description: 'Solve 3D nonograms for free in your browser: turn a block of cubes and chip away by numbers until a model is left. No sign-up.',
        rules: [
          'A 3D nonogram is a block of cubes with a model inside. The number on the side of a cube tells how many cubes stay in the line that leads into the block from there.',
          'A plain number means these cubes are all connected. With a circle they stand in exactly two groups, with a square in three or more.',
          'Once every surplus cube is gone, the model takes its colours.'
        ]
      },
      logical: {
        plural: 'Logic puzzles',
        heading: 'Solve logic puzzles online',
        title: 'Solve logic puzzles online – free | Logivilia',
        description: 'Solve logic grid puzzles (zebra puzzles) for free in your browser: deduce from the clues who belongs to what. With a helper grid, no sign-up.',
        rules: [
          'A logic puzzle tells a short story about several people or things. Each category – names, colours or places, say – has the same number of values, and each value belongs to exactly one value of every other category.',
          'From the clues you work out, step by step, what goes together and what does not. The helper grid holds your exclusions and matches; at the end you fill in the complete solution table.',
          'Everything you need is in the clues. Sometimes you have to read two or three of them together.'
        ]
      }
    },
    rulesHeading: 'How to play',
    bestHeading: type => `The best ${texts.en.type[type].plural.toLowerCase()}`,
    newestHeading: 'Recently added',
    allPuzzles: type => `See all ${texts.en.type[type].plural.toLowerCase()}`,
    by: author => `by ${author}`,
    difficulty: d => `Difficulty ${d} of 5`,
    size: (w, h) => `${w}×${h} cells`,
    colors: n => (n === 1 ? 'one colour' : `${n} colours`),
    rating: (avg, n) => `${avg.toLocaleString('en-GB', { maximumFractionDigits: 1 })} of 5 stars (${n} ${n === 1 ? 'rating' : 'ratings'})`,
    solves: n => `Solved ${n}×`,
    playCta: 'Solve it in your browser now – free, no sign-up.',
    puzzleTitle: (name, typeName, extra) => `${name} – ${typeName}${extra ? ' ' + extra : ''} | Logivilia`,
    puzzleDescription: (typeName, name, author, d, extra) =>
      `${typeName} “${name}”${author ? ' by ' + author : ''}, difficulty ${d} of 5${extra ? ', ' + extra : ''}. Solve it for free in your browser, no sign-up.`,
    cluesHeading: 'The numbers',
    rowClues: 'Rows (top to bottom)',
    columnClues: 'Columns (left to right)',
    colorShort: n => `colour ${n}`,
    emptyLine: '0 (empty)',
    gridHeading: 'The grid',
    gridCaption: (w, h) => `Numbers in the grid, ${w}×${h}; a dot is an empty cell.`,
    storyHeading: 'The story',
    questionHeading: 'The question',
    categoriesHeading: 'Categories',
    hintsHeading: 'Clues',
    typeRulesLink: type => `More about ${texts.en.type[type].plural.toLowerCase()}`,
    profileTitle: name => `Puzzles by ${name} | Logivilia`,
    profileDescription: (name, n) => `${name} has published ${n === 1 ? 'one puzzle' : n + ' puzzles'} on Logivilia. Solve them for free in your browser.`,
    profilePuzzles: 'Published puzzles',
    home: 'Home',
    learnTitle: 'Learn puzzles – nonograms, linelogs and logic puzzles | Logivilia',
    learnDescription: app.en.tutorial.lead,
    bookletsTitle: 'Printable puzzle booklets | Logivilia',
    bookletsDescription: app.en.booklets.lead,
    leaderboardTitle: 'Leaderboard | Logivilia',
    leaderboardDescription: app.en.leaderboard.intro,
    imprintTitle: 'Legal notice | Logivilia',
    privacyTitle: 'Privacy policy | Logivilia'
  }
};

for (const locale of LOCALES) {
  const t = texts[locale];
  t.typeName = type => app[locale].puzzleTypes[type];
  t.tagline = type => app[locale].home[`${type}Tagline`];
}

module.exports = { texts, LOCALES, DEFAULT_LOCALE };
