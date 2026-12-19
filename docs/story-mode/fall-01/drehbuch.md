# Fall 1: Der Zug ohne Fahrgast

Staffel 1 · Bezirk Bahnhof · Einführungsfall · ★1–2 · 14 Rätsel (11 Pflicht, 3 Kür) · etwa 45–60 Minuten

> Entwurf vom 6. Dezember 2026. Die Daten dazu stehen in `backend/story/s1-01-zug/` (`case.json`, `script.json`, `puzzles.json`, `clues.json`); das Spiel liest sie von dort. Bei Abweichungen gilt dieses Drehbuch; `node backend/story/s1-01-zug/check.mjs` prüft, dass beide übereinstimmen und das Schluss-Logical eindeutig ist. Ein klickbarer Prototyp liegt in `prototype/`.

## Worum es geht

Spätabends findet Igel Ignaz mit seinem Lehrling (der Spielerin, dem Spieler) einen Koffer, der ganz allein auf Gleis 1 steht. Der letzte Zug ist um 22:10 angekommen, aber laut Zugbuch ist **niemand ausgestiegen**: ein Zug ohne Fahrgast. Wem gehört der Koffer, und wie kam er hierher?

**Die Wendung:** Der Koffer ist gar nicht angekommen. Er wartet darauf, abzufahren. Bruno, der Bäcker, hat ihn am Abend schon zum Bahnhof gebracht, weil er morgens um 5:50 direkt aus der Backstube zum Zug muss. Er will heimlich beim großen Backpreis in Weidenau mitmachen und hat niemandem davon erzählt, aus Angst, ausgelacht zu werden.

**Ton:** Geschrieben für Erwachsene, aber so, dass Kinder mitkommen. Alltagssprache, im Dorf duzt man sich, trockener Humor statt Ausrufezeichen. Ignaz ist ein ruhiger Dorfpolizist, der schon alles gesehen hat und es trotzdem genau wissen will. Der Einführungsfall bleibt bewusst harmlos (niemand hat etwas verbrochen); spätere Fälle werden krimineller und verwickelter.

**Was der Fall beibringt:** Szenen anklicken, mit Leuten reden, Rätsel lösen, Karten sammeln, falsche Fährten erkennen (zwei Karten werden später widerlegt), und am Ende ein kleines Logical aus genau den gesammelten Karten.

Gegenüber der ersten Idee („Wem gehört der Koffer?“) ist die Prämisse um die Wendung „angekommen oder abfahrbereit?“ ergänzt. Das gibt dem Fall einen echten Aha-Moment und dem Titel eine doppelte Bedeutung: Der Zug kam ohne Fahrgast, aber nicht ohne Post (Meister Graus erster Brief).

## Figuren

| Figur | Avatar | Rolle in diesem Fall |
|---|---|---|
| Igel Ignaz | `hedgehog.svg` | Dorfpolizist, führt durch den Fall |
| Eule Oda | `owl.svg` | hilft im Wartesaal, kennt das Wetterbuch |
| Bruno (Bär) | `bear.svg` | Bäcker; Besitzer des Koffers, erscheint erst in der Auflösung |
| Henni (Huhn) | `chicken.svg` | Uhrmacherin am Vorplatz, Zeugin |
| Paul (Pinguin) | `penguin.svg` | Leuchtturmwärter, auf dem Weg zur Nachtschicht; falscher Verdacht wegen „P“ |
| Fenja (Fuchs) | `fox.svg` | Jahrmarkt, räumt ihren Wagen auf; falscher Verdacht wegen der alten Fahrkarte |
| Kiki (Katze) | `cat.svg` | versteckt sich einmal im Fall (im Fenster der Bäckerei) |

Der Lehrling spricht nicht. Gefühle der Figuren: **normal**, **überrascht**, **verärgert**, **froh**.

## Ablauf auf einen Blick

| Abschnitt | Ort | Uhrzeit im Spiel | Pflicht-Rätsel | Freischaltung |
|---|---|---|---|---|
| Auftakt | Gleis 1 | 22:45 | 2 | Start |
| Ermitteln | Wartesaal | 22:55 | 2 | nach dem Auftakt (Rätsel 2 und 3) |
| Ermitteln | Vorplatz | 23:00 | 4 | nach dem Auftakt |
| Wendepunkt | Vorplatz, Gully | 23:40 | 1 | alle Pflicht-Rätsel in Wartesaal und Vorplatz gelöst |
| Ermitteln | Zug, Wagen 2 | 23:50 | 1 | nach dem Wendepunkt |
| Fallakte | — | — | 1 (Logical) | alle sechs Hinweiskarten gesammelt |
| Auflösung | Gleis 1 im Morgengrauen | 5:40 | — | Fallakte gelöst |

## Rätselliste

| Nr. | Ort | Titel | Art | Größe / Stufe | Pflicht | Ergebnis |
|---|---|---|---|---|---|---|
| 1 | Gleis 1 | Die Anzeigetafel | Nonogramm | 10×10, ★1, Motiv: Lokomotive | Kür | Notiz N1 |
| 2 | Gleis 1 | Das Zugbuch | Kopfnuss: Antwort eingeben | ★1 | ja | Notiz N2 |
| 3 | Gleis 1 | Der Koffer, von außen | Kopfnuss: Im Bild suchen | ★1 | ja | Hinweis H2 |
| 4 | Wartesaal | Das Wetterbuch | Nonogramm | 10×10, ★1, Motiv: Regenschirm mit Tropfen | ja | Hinweis H1 |
| 5 | Wartesaal | Schnipsel im Papierkorb | Kopfnuss: Legen und Drehen | ★1 | ja | Falsche Fährte F1 |
| 6 | Wartesaal | Das Fundbüro-Regal | Kopfnuss: Verschieben | ★1 | Kür | Lupe |
| 7 | Vorplatz | Spuren im Sand | Linelog | 9×7, ★2, Motiv: Pfotenabdruck | ja | Hinweis H5 |
| 8 | Vorplatz | Pauls Streichholz-Rechnung | Kopfnuss: Streichhölzer | ★1 | ja | Hinweis H4 |
| 9 | Vorplatz | Hennis Uhren | Kopfnuss: Antwort eingeben | ★1 | ja | Hinweis H6 |
| 10 | Vorplatz | Fenjas Fensterbild | Kopfnuss: Antwort eingeben (Zählen) | ★2 | ja | Widerlegung von F1 |
| 11 | Vorplatz | Der zerrissene Anhänger (Wendepunkt) | Kopfnuss: Legen und Drehen | ★2 | ja | Wende W, Widerlegung von F2 |
| 12 | Zug | Das Reservierungsschild | Kopfnuss: Antwort eingeben | ★1 | ja | Hinweis H3 |
| 13 | Zug | Das Gepäcknetz | Nonogramm | 15×15, ★2, Motiv: Brezel | Kür | Lupe, kleiner Wink auf Bruno |
| 14 | Fallakte | Wem gehört der Koffer? | Logical | 4×3 (3 Kategorien), ★2 | ja | Auflösung |

11 von 14 Rätseln sind Pflicht. Das ist mehr als die üblichen zwei Drittel; für den ersten Fall ist der Weg bewusst geführter.

## Karten in der Fallakte

Karten haben vier Arten: **Notiz** (Hintergrund, kommt nicht ins Logical), **Hinweis** (kommt als Hinweis ins Logical), **Wende** (der Wendepunkt) und **Falsche Fährte**. Eine falsche Fährte sieht beim Finden aus wie ein Hinweis; erst die Widerlegung färbt sie rot und stempelt sie „widerlegt“. Sie kommt nicht ins Logical. Beide falschen Fährten sind widerlegt, bevor die Fallakte sich lösen lässt.

| Karte | Art | Text auf der Karte | Woher |
|---|---|---|---|
| F2 | Falsche Fährte | Auf dem abgerissenen Kofferanhänger steht nur ein großes P. Gehört der Koffer Paul? | Auftakt (geschenkt, erste Karte) |
| N2 | Notiz | Zug ohne Fahrgast: Um 22:10 ist in Logivilia niemand ausgestiegen. Der Koffer kam nicht mit dem Zug. | Rätsel 2 |
| H2 | Hinweis | Frische Blütenblätter liegen auf dem Koffer und davor, nicht zertreten. Die Blumen kamen direkt nach dem Koffer an den Bahnhof. | Rätsel 3 |
| N1 | Notiz | Der letzte Zug kam um 22:10 an. Er bleibt über Nacht und fährt um 5:50 wieder ab. | Rätsel 1 (Kür) |
| H1 | Hinweis | Es hat bis 20:45 geregnet. Der Regenschirm kam als Erstes an den Bahnhof. | Rätsel 4 |
| F1 | Falsche Fährte | Im Papierkorb lag eine zerrissene Fahrkarte nach Weidenau, mit einem roten Haar daran. Wollte Fenja heimlich verreisen? | Rätsel 5 |
| N3 | Notiz | Vier waren heute Abend am Bahnhof: Bruno, Henni, Fenja und Paul. Jede und jeder kam allein, zu einem anderen Glockenschlag (20:30, 21:00, 21:30, 22:00), und hatte etwas anderes dabei: Regenschirm, Laterne, Koffer oder Blumen. | Gespräch mit Henni (geschenkt) |
| H5 | Hinweis | Pauls Spur liegt unter Brunos Tatzen. Paul war vor Bruno am Bahnhof. | Rätsel 7 |
| H4 | Hinweis | Paul sagt: Henni war vor mir am Bahnhof. | Rätsel 8 |
| H6 | Hinweis | Henni sagt: Fenja kam erst, als Bruno schon wieder weg war. | Rätsel 9 |
| F1 widerlegt | Stempel auf F1 | Die Fahrkarte ist vom 14. Juli, vom Sommerfest in Weidenau. Fenja hat sie heute nur weggeworfen. | Rätsel 10 |
| W | Wende | Der Koffer ist nicht angekommen. Er wartet auf den Zug um 5:50 nach Weidenau, Wagen 2, Platz 12. | Rätsel 11 |
| F2 widerlegt | Stempel auf F2 | Das P auf dem Anhänger steht für „Platz“, nicht für Paul. | Rätsel 11 |
| H3 | Hinweis | Die Reservierung für Platz 12 wurde um 21:30 gedruckt. Der Koffer kam um 21:30 an den Bahnhof. | Rätsel 12 |

---

## Szene 0: Karte

Auf der Karte von Logivilia liegt der Bahnhof im grauen Nebel. Ein Klick darauf öffnet die Fallkarte.

> **Fall 1: Der Zug ohne Fahrgast**
> Ein Koffer steht allein auf Gleis 1. Der letzte Zug kam ohne einen einzigen Fahrgast. Wem gehört der Koffer?
> 14 Rätsel · ★1–2 · etwa 45–60 Minuten
> Knopf: **Fall öffnen**

## Szene 1: Gleis 1 (Auftakt)

**Bild (Platzhalter):** Nacht, feuchter Bahnsteig unter zwei Laternen. Rechts steht der leere Zug mit dunklen Fenstern, links eine nasse Holzbank. In der Mitte, genau im Lichtkegel, ein brauner Koffer mit abgerissenem Anhänger. Oben die Anzeigetafel mit verdrehten Klappbuchstaben, an der Wand ein kleiner Briefkasten „Zugbuch“. Durch eine Tür hinten links sieht man Licht im Wartesaal, rechts führt eine Treppe zum Vorplatz.

### Auftakt-Dialog

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Letzte Runde für heute. Um diese Zeit passiert am Bahnhof nichts, das mag ich an ihm. |
| Ignaz | überrascht | Bis eben jedenfalls. Da steht ein Koffer, ganz allein auf Gleis 1. |
| Ignaz | normal | Der letzte Zug kam um 22:10. Wer vergisst seinen Koffer und merkt es eine halbe Stunde lang nicht? |
| Ignaz | normal | Aufmachen dürfen wir ihn nicht, das ist fremdes Eigentum. Also finden wir den Besitzer auf die altmodische Art. |
| Ignaz | überrascht | Der Anhänger ist abgerissen. Übrig ist nur ein großes P. |
| Ignaz | normal | P wie Paul, würde man meinen. Nur sitzt Paul seit zwanzig Jahren in keinem Zug mehr. Notier es trotzdem. |

→ **Karte F2** (Falsche Fährte, noch nicht als solche erkennbar). Die Fallakte öffnet sich zum ersten Mal mit kurzer Erklärung:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Das ist die Fallakte. Was wir herausfinden, kommt hier hinein, eine Karte pro Spur. |
| Ignaz | normal | Nicht jede Spur hält. Was sich als falsch herausstellt, streichen wir später durch, aber wir heben es auf. |
| Ignaz | normal | Sieh dich in Ruhe um. Wo etwas aufleuchtet, wenn du darüberfährst, lohnt sich ein zweiter Blick. |

### Klickstellen

| Klickstelle | Art | Was passiert |
|---|---|---|
| Koffer | Rätsel 3 | startet „Der Koffer, von außen“ |
| Briefkasten „Zugbuch“ | Rätsel 2 | startet „Das Zugbuch“ |
| Anzeigetafel | Rätsel 1 (Kür) | startet „Die Anzeigetafel“ |
| Zug | Ansehen | vor dem Wendepunkt gesperrt, danach Weg zu Szene 5 |
| Ignaz | Ansprechen | wiederholt den nächsten Schritt (siehe „Ignaz hilft“) |
| unter der Bank | Lupe (versteckt) | Lupe 1 |
| Tür Wartesaal | Weg | nach Rätsel 2 und 3 offen |
| Treppe Vorplatz | Weg | nach Rätsel 2 und 3 offen |

**Zug, vor dem Wendepunkt**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Abgeschlossen. Der Zug steht über Nacht hier, die Lokführerin ist längst zu Hause. |

**Lupe 1 unter der Bank**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | froh | Eine Lupe unter der Bank. Heb sie auf, damit kannst du dir später einen Tipp leisten. |

**Wege noch zu (vor Rätsel 2 und 3)**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Langsam. Erst das Gleis, dann der Rest. |

### Rätsel 2: Das Zugbuch (Pflicht)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Die Lokführerin wirft ihr Zugbuch abends in diesen Kasten. Darin steht, wer wo ein- und ausgestiegen ist. |

**Kopfnuss, Antwort eingeben, ★1.** Eine Seite aus dem Zugbuch:

| Halt | ausgestiegen | eingestiegen |
|---|---|---|
| Weidenau, ab 20:40 | – | 5 |
| Steinbach | 3 | 2 |
| Mühlbach | 4 | 1 |
| Kleefeld | 1 | 0 |
| Logivilia, an 22:10 | ? | – |

Frage: *Wie viele Fahrgäste sind in Logivilia ausgestiegen?* Eingabe: Zahl. **Lösung: 0** (5 → 4 → 1 → 0; Logivilia ist Endstation, alle Übrigen steigen aus).
Tipps: 1. „Rechne Halt für Halt, wie viele noch im Zug sitzen.“ 2. „Nach Steinbach sitzen noch 4 im Zug.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | überrascht | Null. Der Zug kam leer an. |
| Ignaz | normal | Dann kam der Koffer nicht mit dem Zug. Jemand hat ihn hergebracht und hier stehen lassen. |

→ **Karte N2**

### Rätsel 3: Der Koffer, von außen (Pflicht)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Anfassen nicht, ansehen schon. Drei Dinge fallen auf, wenn man genau hinsieht. |

**Kopfnuss, Im Bild suchen, ★1.** Nahaufnahme des Koffers auf dem Bahnsteig. Drei Stellen sind zu finden (Fehlklicks kosten nichts):

1. **Blütenblätter** auf dem Deckel und davor auf dem Boden, nicht zertreten.
2. **Trockener Koffer**, daneben eine nasse Bank mit Pfützen.
3. **Zahlenschloss** am Griff.

Tipp: „Schau auf den Deckel, auf den Boden davor und auf den Griff.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Ein Zahlenschloss. Das lassen wir zu. |
| Ignaz | überrascht | Der Koffer ist trocken, die Bank daneben noch nass. Er kam also erst, als der Regen vorbei war. |
| Ignaz | normal | Und auf die Blütenblätter ist niemand getreten. Wer die Blumen trug, kam direkt nach dem Koffer, dazwischen keiner. |

→ **Karte H2**

**Nach Rätsel 2 und 3** (einmalig):

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Im Wartesaal brennt noch Licht. Und auf dem Vorplatz ist um diese Zeit mehr los, als man denkt. |

### Rätsel 1: Die Anzeigetafel (Kür)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | verärgert | Die Klapptafel hängt schon wieder. Seit Jahren sage ich, die gehört ausgetauscht. Kriegst du sie sortiert? |

**Nonogramm 10×10, ★1, Motiv: Lokomotive von der Seite**. Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | „An 22:10, ab 5:50.“ Der Zug steht also die ganze Nacht hier. |

→ **Karte N1** (Notiz; kleiner Vorgriff auf die Wendung)

## Szene 2: Wartesaal

**Bild (Platzhalter):** Kleiner holziger Wartesaal mit Bänken, ein Ofen, eine große Wanduhr. An der Wand das Wetterbuch auf einem Pult, daneben ein Fahrplan-Aushang. Ein Papierkorb aus Draht. Ein vollgestopftes Fundbüro-Regal mit Kisten und Hutschachteln. Ein Fahrkartenautomat mit Schild „Nachts geschlossen, 22:00 bis 5:30“. Oda sitzt auf der Hutablage.

### Ankunft (einmalig)

| Wer | Gefühl | Text |
|---|---|---|
| Oda | normal | Ignaz. Ich hab vom Archiv aus Licht gesehen und dachte mir: entweder Einbrecher oder du. |
| Ignaz | normal | Ein Koffer ohne Besitzer, Oda. Und ein Zug, aus dem niemand ausgestiegen ist. |
| Oda | überrascht | Das ist mehr, als hier sonst in einem ganzen Jahr passiert. Ich bleibe noch. |
| Oda | normal | Das Wetterbuch auf dem Pult ist verschmiert, der Stationsvorsteher hat seinen Kaffee darüber gekippt. Vielleicht kriegst du die Seite wieder lesbar. |

### Klickstellen

| Klickstelle | Art | Was passiert |
|---|---|---|
| Wetterbuch | Rätsel 4 | startet „Das Wetterbuch“ |
| Papierkorb | Rätsel 5 | startet „Schnipsel im Papierkorb“ |
| Fundbüro-Regal | Rätsel 6 (Kür) | startet „Das Fundbüro-Regal“ |
| Oda | Ansprechen | Tipp zum nächsten Schritt |
| Fahrkartenautomat | Ansehen | nur Text |
| hinter dem Fahrplan | Lupe (versteckt) | Lupe 2 |
| Tür Gleis 1 | Weg | immer offen |

**Fahrkartenautomat**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | „Nachts geschlossen, 22:00 bis 5:30.“ Wer nach zehn noch eine Fahrkarte will, hat Pech. |

**Lupe 2 hinter dem Fahrplan**

| Wer | Gefühl | Text |
|---|---|---|
| Oda | froh | Hinter dem Fahrplan. Der hängt da seit Jahren, da sieht keiner mehr hin. |

### Rätsel 4: Das Wetterbuch (Pflicht)

**Nonogramm 10×10, ★1, Motiv: Regenschirm mit drei Tropfen**. Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Oda | normal | Ein Regenschirm, und darunter: Regen bis 20:45. |
| Oda | normal | Danach hat niemand mehr einen Schirm gebraucht. Wer einen dabeihatte, war vor allen anderen hier. |

→ **Karte H1**

### Rätsel 5: Schnipsel im Papierkorb (Pflicht)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Im Papierkorb liegen Schnipsel. Sieht nach einer Fahrkarte aus. |

**Kopfnuss, Legen und Drehen, ★1.** Vier Schnipsel einer Fahrkarte, zwei davon verdreht. Fertig gelegt zeigt sie: „Logivilia → Weidenau · einfache Fahrt · 14.07. · 1 Person“. An einer Ecke klebt ein rotes Haar.
Lösung: jedes Teil an seinem Platz und richtig gedreht (Ecken und Schriftzug passen nur auf eine Art). Tipp: „Fang mit den Teilen an, die eine gerade Kante haben.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Eine einfache Fahrt nach Weidenau. Und an der Ecke klebt ein rotes Haar. |
| Ignaz | verärgert | Rote Haare gibt es in Logivilia nicht viele. Wollte Fenja sich heimlich davonmachen? |

→ **Karte F1** (Falsche Fährte; wer genau hinsieht, bemerkt schon hier das Datum im Juli.)

### Rätsel 6: Das Fundbüro-Regal (Kür)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Oda | normal | Das Fundbüro. Drei Regenschirme, ein Hut, ein einzelner Schlittschuh. Ganz hinten glänzt etwas. |

**Kopfnuss, Verschieben, ★1.** Raster 4×4 (ein Regal mit vier Fächern auf vier Böden). Kisten liegen waagerecht (2 breit) oder hochkant (2 hoch) und lassen sich nur in ihrer Längsrichtung schieben. Ziel: die kleine glänzende Schachtel (1×1) nach rechts aus dem Regal schieben. Die kürzeste Lösung hat 5 Züge (die hochkante Kiste rechts zuerst nach unten) und steht im Datensatz (`puzzles.json`); der Baustein prüft nur, ob die Schachtel am Ausgang ist.

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Oda | froh | Eine Lupe. Nimm sie mit, die vermisst hier seit Jahren keiner. |

→ **Lupe** (keine Karte)

## Szene 3: Vorplatz

**Bild (Platzhalter):** Kleiner Platz vor dem Bahnhofsgebäude, nasser Sand mit Spuren, eine Straßenlaterne. Links Hennis Uhrmacherei mit hell erleuchtetem Schaufenster voller Uhren. Rechts Fenjas bunter Jahrmarktswagen mit einem Fensterbild aus Dreiecken. Hinten die Bäckerei, dunkel. Paul steht mit einer Laterne am Weg zum Leuchtturm. Am Bordstein ein Gully, ein Blumenkübel.

### Ankunft (einmalig)

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Der Vorplatz. Wer zum Bahnhof will, kommt hier vorbei, und Henni sieht ihn. |
| Ignaz | normal | Bei ihr brennt noch Licht, Fenja räumt ihren Wagen auf, und da drüben steht Paul. Für elf Uhr abends erstaunlich viel Betrieb. |

### Klickstellen

| Klickstelle | Art | Was passiert |
|---|---|---|
| Henni (Schaufenster) | Ansprechen → Rätsel 9 | Gespräch, Karte N3, dann „Hennis Uhren“ |
| Paul | Ansprechen → Rätsel 8 | Gespräch, dann „Pauls Streichholz-Rechnung“ |
| Fenja (Wagen) | Ansprechen → Rätsel 10 | Gespräch, dann „Fenjas Fensterbild“ |
| Spuren im Sand | Rätsel 7 | startet „Spuren im Sand“ |
| Bäckerei | Ansehen | nur Text |
| Bäckerfenster | Kiki (versteckt) | Kiki gefunden |
| Blumenkübel | Lupe (versteckt) | Lupe 3 |
| Gully | Wendepunkt, Rätsel 11 | sichtbar, sobald die Pflicht-Rätsel 4, 5, 7, 8, 9, 10 gelöst sind |
| Treppe Gleis 1 | Weg | immer offen |

**Bäckerei**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Brunos Backstube ist dunkel. Der schläft schon, um drei steht er wieder am Ofen. |

**Kiki im Bäckerfenster**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | überrascht | Kiki. Wie bist du in das Schaufenster gekommen? |
| Kiki | froh | Miau. |

→ **Kiki gefunden** (Stern-Bedingung)

**Lupe 3 im Blumenkübel**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | froh | Eine Lupe zwischen den Stiefmütterchen. Gute Augen hast du. |

### Henni → Rätsel 9: Hennis Uhren (Pflicht)

| Wer | Gefühl | Text |
|---|---|---|
| Henni | überrascht | Ignaz? Um diese Zeit? Ich sitze noch an einer Kuckucksuhr, die nur noch krächzt. |
| Ignaz | normal | Henni, warst du heute Abend am Bahnhof? Oder hast du jemanden gesehen? |
| Henni | normal | Beides. Ich hab die Bahnhofsuhr aufgezogen, und von meiner Werkbank aus sehe ich jeden, der über den Platz geht. |
| Henni | normal | Wir waren zu viert: Bruno, Fenja, Paul und ich. Jeder für sich, jeder genau zu einem Glockenschlag, halb neun, neun, halb zehn und zehn. |
| Henni | normal | Und jeder hatte etwas in der Hand. Ein Regenschirm, eine Laterne, ein Koffer, ein Blumenstrauß. |

→ **Karte N3** (Notiz, gibt den Rahmen für das Logical)

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Und in welcher Reihenfolge? |
| Henni | verärgert | Das ist ja das Peinliche. Ich bin Uhrmacherin, und meine Uhren hier zeigen alle etwas anderes. |
| Henni | normal | Hilf mir, die richtige zu finden. Wenn ich weiß, wie spät es ist, weiß ich auch wieder, wer wann da war. |

**Kopfnuss, Antwort eingeben (Auswahl), ★1.** Drei Uhren im Schaufenster:

- Uhr A zeigt 23:20
- Uhr B zeigt 22:50
- Uhr C zeigt 23:00

„Eine Uhr geht richtig, eine geht 20 Minuten vor, eine geht 10 Minuten nach.“ Frage: *Welche Uhr geht richtig?* Auswahl A, B, C. **Lösung: C** (richtig 23:00; A = 23:00 + 20; B = 23:00 − 10. Mit A oder B als richtiger Uhr fehlt jeweils die passende Vor- oder Nachgeh-Uhr.)
Tipp: „Die Uhr, die vorgeht, zeigt die späteste Zeit.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Henni | froh | Uhr C, natürlich. Die hab ich heute früh selbst gestellt. |
| Henni | normal | Fenja kam erst, als Bruno schon wieder weg war. Ich hab mich noch gefragt, was Bruno um die Zeit am Bahnhof will. |

→ **Karte H6**

### Paul → Rätsel 8: Pauls Streichholz-Rechnung (Pflicht)

| Wer | Gefühl | Text |
|---|---|---|
| Paul | normal | Abend, Ignaz. Ich bin spät dran für die Nachtschicht. |
| Ignaz | normal | Paul, am Gleis steht ein Koffer, auf dem Anhänger ein P. Ist das deiner? |
| Paul | überrascht | Ich und ein Koffer? Ich war seit zwanzig Jahren nicht weiter weg als bis zum Leuchtturm. |
| Paul | normal | Am Bahnhof war ich trotzdem, kurz. Und seitdem knoble ich an dieser Rechnung aus Streichhölzern, ein Hölzchen liegt falsch. |

**Kopfnuss, Streichhölzer, ★1.** Gelegt ist die falsche Rechnung **6 + 4 = 4**. Lege genau ein Hölzchen um, damit sie stimmt.
**Lösungen (beide gelten): 0 + 4 = 4** (der Mittelstrich der 6 wandert nach rechts oben) **oder 8 − 4 = 4** (der senkrechte Strich des Plus wandert in die 6).
Tipp: „Schau dir die 6 genau an. Ein Strich in der Mitte, einer fehlt oben rechts.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Paul | froh | Na also. Jetzt kann ich in Ruhe zum Leuchtturm. |
| Paul | normal | Als ich am Bahnhof ankam, ging Henni gerade. Sie war vor mir da, da bin ich sicher. |

→ **Karte H4**

### Fenja → Rätsel 10: Fenjas Fensterbild (Pflicht)

Vor dem Rätsel (wenn Karte F1 noch fehlt):

| Wer | Gefühl | Text |
|---|---|---|
| Fenja | verärgert | Polizei, um die Uhrzeit? Ich räume meinen Wagen auf, das ist nicht verboten. |
| Ignaz | normal | Die redet nicht, solange wir nichts in der Hand haben. Sehen wir uns erst weiter um. |

Das Rätsel ist erst startbar, wenn F1 gefunden ist.

Vor dem Rätsel (wenn Karte F1 da ist):

| Wer | Gefühl | Text |
|---|---|---|
| Fenja | verärgert | Polizei, um die Uhrzeit? Ich räume meinen Wagen auf, das ist nicht verboten. |
| Ignaz | normal | Im Papierkorb lag eine Fahrkarte nach Weidenau. Mit einem roten Haar dran. |
| Fenja | überrascht | Ihr wühlt in Papierkörben? Na schön. |
| Fenja | normal | Ihr bekommt eine Antwort, wenn ich eine bekomme. Wie viele Dreiecke sind in meinem Fensterbild? Die meisten liegen daneben. |

**Kopfnuss, Antwort eingeben (Zählen), ★2.** Fenjas Fensterbild: ein großes Dreieck. Von der Spitze gehen zwei Linien hinunter zur Grundseite, und eine waagerechte Linie läuft quer durch das ganze Dreieck. Frage: *Wie viele Dreiecke siehst du?* **Lösung: 12** (alle Dreiecke haben die Spitze oben; ihre Unterseite liegt entweder auf der Querlinie oder auf der Grundseite; auf jeder liegen 4 Punkte, also je 6 Möglichkeiten).
Tipps: 1. „Jedes Dreieck hier hat seine Spitze ganz oben.“ 2. „Zähl erst die Dreiecke, die auf der Querlinie stehen, dann die auf der Grundseite.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Fenja | überrascht | Zwölf. Stimmt tatsächlich. |
| Fenja | normal | Seht aufs Datum: 14. Juli, Sommerfest in Weidenau. Die Karte steckte seit Monaten in meiner Jacke, heute hab ich sie weggeworfen. |
| Fenja | verärgert | Was ich sonst am Bahnhof wollte, ist meine Sache. |

→ **Stempel „widerlegt“ auf F1**

### Rätsel 7: Spuren im Sand (Pflicht)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Im nassen Sand sind Spuren, alle übereinander. Wenn wir sie auseinanderkriegen, sehen wir, welche oben liegt. |

**Linelog 9×7, ★2, Motiv: Pfotenabdruck**. Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Pinguinfüße, und mittendrin Bärentatzen. |
| Ignaz | normal | Wer später kommt, tritt in die ältere Spur. Paul war also vor Bruno hier. |
| Ignaz | überrascht | Bruno. Ich dachte, der liegt um die Zeit längst im Bett. |

→ **Karte H5**

### Wendepunkt: Rätsel 11, Der zerrissene Anhänger (Pflicht)

Sobald Rätsel 4, 5, 7, 8, 9 und 10 gelöst sind, glitzert der Gully. Beim ersten Betreten des Vorplatzes danach (oder bei Klick auf den Gully):

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | überrascht | Da, im Gully. Ein nasses Stück Pappe mit einem Bindfaden dran. |
| Ignaz | normal | Die andere Hälfte vom Kofferanhänger. Der Wind hat sie über den Platz getragen. Leg die Teile zusammen. |

**Kopfnuss, Legen und Drehen, ★2.** Fünf Schnipsel (zwei vom Koffer, drei aus dem Gully), drei davon verdreht (gedreht wird in Vierteln, gespiegelt wird nicht). Fertig gelegt:

```
RESERVIERT
Logivilia ab 5:50 → Weidenau
Wagen 2 · Platz 12
```

Das große **P** vom Kofferanhänger ist der Anfang von „Platz“. Tipp: „Das P gehört an den Anfang einer Zeile, nicht in die Mitte.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | überrascht | Reserviert. Logivilia ab 5:50 nach Weidenau, Wagen 2, Platz 12. |
| Ignaz | normal | Das P steht für Platz, nicht für Paul. Und der Koffer ist nicht angekommen, er will weg. |
| Ignaz | normal | Wir haben die ganze Zeit falsch herum gedacht. Komm, wir sehen uns Platz 12 an. |

→ **Karte W**, **Stempel „widerlegt“ auf F2**, der Zug auf Gleis 1 ist jetzt offen.

## Szene 4: Im Zug, Wagen 2

**Bild (Platzhalter):** Ein dunkler, leerer Wagen, Ignaz leuchtet mit der Taschenlampe. Gepolsterte Sitze mit Nummernschildern, Platz 12 hat ein Reservierungsschild im Fensterrahmen. Oben das Gepäcknetz mit einer Papiertüte. Auf Platz 13 liegt etwas Helles (erst in der Auflösung klickbar).

### Ankunft (einmalig)

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Ich hab einen Schlüssel für alle Wagen. Leise, auch wenn keiner da ist. |
| Ignaz | normal | Keine Seele. Ein Zug ohne Fahrgast, ganz wörtlich. |

### Klickstellen

| Klickstelle | Art | Was passiert |
|---|---|---|
| Reservierungsschild Platz 12 | Rätsel 12 | startet „Das Reservierungsschild“ |
| Gepäcknetz | Rätsel 13 (Kür) | startet „Das Gepäcknetz“ |
| unter Sitz 7 | Lupe (versteckt) | Lupe 4 |
| Platz 13 | Ansehen | vor der Auflösung nur ein Satz von Ignaz (siehe unten) |
| Tür | Weg | zurück zu Gleis 1 |

**Platz 13 (vor der Auflösung)**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Auf Platz 13 liegt etwas. Eins nach dem anderen, erst der Koffer. |

**Lupe 4 unter Sitz 7**

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | froh | Unter Sitz 7. Das ist die vierte heute, du übertreibst. |

### Rätsel 12: Das Reservierungsschild (Pflicht)

Vorher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Das Reservierungsschild. Die Uhrzeit ist verwischt, aber der Zählerstand vom Drucker ist noch zu lesen. |

**Kopfnuss, Antwort eingeben (Uhrzeit), ★1.** Auf dem Schild: „Gedruckt bei Zählerstand 90“. Auf dem Automaten klebt die Anleitung: „Der Zähler beginnt jeden Abend um 20:00 bei 0 und zählt jede Minute eins weiter.“ Frage: *Um wie viel Uhr wurde die Reservierung gedruckt?* **Lösung: 21:30.**
Tipp: „90 Minuten sind anderthalb Stunden.“

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Halb zehn. Wer den Koffer gebracht hat, war um 21:30 hier. |
| Ignaz | normal | Das dürfte reichen. Setzen wir uns an die Fallakte. |

→ **Karte H3**, die Fallakte zeigt den Knopf „Fall lösen“.

### Rätsel 13: Das Gepäcknetz (Kür)

**Nonogramm 15×15, ★2, Motiv: Brezel**. Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | überrascht | Eine Papiertüte voller Brezelkrümel. Wer packt Brezeln für eine Reise ein, die erst morgen anfängt? |
| Ignaz | normal | Darunter lag noch eine Lupe. |

→ **Lupe** (keine Karte; ein Wink für alle, die genau hinsehen)

## Fallakte: Rätsel 14, Wem gehört der Koffer?

Vorher (beim Öffnen von „Fall lösen“):

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Jetzt kommt der Teil, den man in Kriminalfilmen nie sieht: Karten sortieren. |
| Ignaz | normal | Was widerlegt ist, bleibt draußen. Nur was hält, kommt in die Tabelle. |

**Logical 4×3, ★2.** Beschreibung (aus Karte N3): *Heute Abend waren vier am Bahnhof: Bruno, Henni, Fenja und Paul. Jede und jeder kam allein, zu einem anderen Glockenschlag, und hatte etwas anderes dabei.*
Frage: *Wer kam wann, mit was? Und wem gehört der Koffer?*

| Kategorie | Werte |
|---|---|
| Person | Bruno, Henni, Fenja, Paul |
| Uhrzeit (geordnet) | 20:30, 21:00, 21:30, 22:00 |
| Mitgebracht | Regenschirm, Laterne, Koffer, Blumen |

Hinweise (genau die sechs Hinweiskarten, in der Reihenfolge, in der man sie meistens findet; im Spiel zeigt die Fallakte sie in Fundreihenfolge):

1. **H2** Die Blumen kamen direkt nach dem Koffer an den Bahnhof. → `directlyAfter(Blumen, Koffer, Uhrzeit)`
2. **H1** Der Regenschirm kam als Erstes an den Bahnhof. → `same(Regenschirm, 20:30)`
3. **H5** Paul war vor Bruno am Bahnhof. → `before(Paul, Bruno, Uhrzeit)`
4. **H4** Henni war vor Paul am Bahnhof. → `before(Henni, Paul, Uhrzeit)`
5. **H6** Fenja kam nach Bruno. → `after(Fenja, Bruno, Uhrzeit)`
6. **H3** Der Koffer kam um 21:30 an den Bahnhof. → `same(Koffer, 21:30)`

**Lösung:**

| Person | Uhrzeit | Mitgebracht |
|---|---|---|
| Henni | 20:30 | Regenschirm |
| Paul | 21:00 | Laterne |
| Bruno | 21:30 | Koffer |
| Fenja | 22:00 | Blumen |

**Lösungsweg (nur Schlussfolgern, kein Raten):**

1. Hinweise 3, 4, 5 ergeben die Reihenfolge Henni, Paul, Bruno, Fenja. Bei vier Zeiten heißt das: Henni 20:30, Paul 21:00, Bruno 21:30, Fenja 22:00.
2. Hinweis 2: Regenschirm um 20:30. Hinweis 6: Koffer um 21:30. Hinweis 1: Blumen direkt danach, also 22:00. Übrig bleibt die Laterne um 21:00.
3. Zusammen: Bruno kam um 21:30 mit dem Koffer.

**Geprüft mit dem Solver** (`shared/puzzles/logicalSolver.js`, über `check.mjs`): genau eine Lösung, Technik `elimination` (reines Ausschließen), keine Regel widerspricht der Lösung. Jeder der sechs Hinweise ist nötig: Ohne einen von ihnen gibt es zwei oder drei Lösungen.

Nachher:

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | überrascht | Bruno. Unser Bäcker hat um halb zehn einen Koffer hergebracht und ist wieder nach Hause gegangen. |
| Ignaz | normal | Um 5:50 fährt sein Zug. Ich würde sagen, wir warten hier und sehen, ob er ihn erwischt. |

## Auflösung: Gleis 1 im Morgengrauen

**Bild (Platzhalter):** Dasselbe Gleis, jetzt im rosa Morgenlicht, Dampf über dem Zug. Ignaz sitzt gähnend auf der Bank neben dem Koffer. Bruno kommt mit Mehl auf der Nase und einer Brezeltüte die Treppe heruntergerannt. Später kommt Fenja mit einem Blumenstrauß dazu.

| Wer | Gefühl | Text |
|---|---|---|
| Bruno | überrascht | Ignaz? Was machst du an meinem Koffer? |
| Ignaz | normal | Aufpassen. Ein Koffer, der die ganze Nacht allein auf dem Bahnsteig steht, macht mich nervös. |
| Bruno | normal | Hier nimmt doch keiner was weg. Und um fünf mussten die Brezeln aus dem Ofen, da war für den Weg keine Zeit mehr. |
| Ignaz | normal | Und wohin so früh? |
| Bruno | verärgert | Zum Backpreis nach Weidenau. Ich hab es niemandem erzählt. Wenn ich mit leeren Händen zurückkomme, muss es auch keiner wissen. |
| Ignaz | froh | Jetzt wissen es zwei. Und beide drücken dir die Daumen. |
| Fenja | froh | Henni meinte, hier wartet jemand auf Bruno. Die sind für dich. |
| Fenja | normal | Eigentlich waren sie für meinen Cousin, der gestern Abend kommen wollte. Der Zug kam ohne ihn, und wegwerfen wollte ich sie nicht. |
| Bruno | froh | Danke, Fenja. Hier, für alle: die erste Brezel des Tages. |

Der Zug pfeift, Bruno steigt mit Koffer und Blumen ein. **Der Bahnhof bekommt seine Farbe zurück** (Nebel zieht ab, Farben laufen ins Bild).

| Wer | Gefühl | Text |
|---|---|---|
| Bruno | überrascht | Moment. Auf Platz 13 liegt ein Brief. „Für den Lehrling von Ignaz.“ |
| Ignaz | überrascht | Ein Brief? Der Zug kam doch leer an. |
| Ignaz | normal | Ohne Fahrgast, aber nicht ohne Post. Mach ihn auf. |

### Der erste Brief von Meister Grau

> Lieber Lehrling,
>
> wenn du das liest, hast du deinen ersten Fall gelöst. Ich hatte gehofft, dass es jemand tut.
>
> Man nennt mich Meister Grau. Die Rätsel in diesem Dorf stammen von mir, vom kleinsten Nonogramm bis zum Uhrwerk im Rathausturm. Seit ich fort bin, liegt ein grauer Schleier über Logivilia, und die Farbe kehrt nur dorthin zurück, wo jemand einen Fall zu Ende denkt.
>
> Ich werde dir aus jedem Bezirk schreiben. Heb die Briefe auf. Was du suchst, steht nicht in den Zeilen, sondern auf der Rückseite.
>
> Ordnung kommt vor Eile.
>
> M. G.

**Rückseite:** Ein Stück einer alten, handgezeichneten Karte: ein Stück Küstenlinie mit dem Leuchtturm und eine gestrichelte Linie, die am Rand abbricht. Im Sammelalbum lässt sich der Brief umdrehen.

**Rätsel über die Staffel (entschieden):** Jeder Brief der Staffel trägt auf der Rückseite ein Kartenstück. Im Staffelfinale legt man alle Stücke zusammen (Kopfnuss „Legen und Drehen“); die gestrichelten Linien führen zu Graus Versteck. So bleibt der Brieftext frei formulierbar, und wer die Briefe aufmerksam liest, ahnt es früh.

| Wer | Gefühl | Text |
|---|---|---|
| Ignaz | normal | Meister Grau. Den Namen hab ich lange nicht mehr gehört. |
| Ignaz | froh | Gute Arbeit, Lehrling. Ich fürchte, das war nicht dein letzter Fall. |

### Abschlussbild

> **Fall gelöst: Der Zug ohne Fahrgast**
> Der Bahnhof leuchtet wieder in Farbe.
> +100 XP für den Fall, +5 XP je gelöstem Rätsel (bis 170 XP)
> Sterne: ★ Fallakte ohne Tipp gelöst · ★ alle 4 versteckten Lupen gefunden · ★ Kiki gefunden (je 20 XP)
> Neu im Sammelalbum: bis zu 12 Karten, Graus Brief Nr. 1
> Freigeschaltet auf dem Profil: Brunos Spruch „Wer früh backt, kommt weit.“
> Knöpfe: **Zur Karte** · **Fallakte ansehen**

## Ignaz hilft (Gespräch mit Ignaz, je nach Stand)

| Stand | Wer | Gefühl | Text |
|---|---|---|---|
| Rätsel 2 oder 3 offen | Ignaz | normal | Sieh dir den Koffer an. Und das Zugbuch liegt im Kasten an der Wand. |
| Wartesaal oder Vorplatz offen | Ignaz | normal | Oda sitzt im Wartesaal, Henni, Paul und Fenja sind auf dem Vorplatz. Irgendwer hat etwas gesehen. |
| Wendepunkt bereit | Ignaz | überrascht | Im Gully auf dem Vorplatz liegt etwas. Sehen wir nach. |
| Zug offen, H3 fehlt | Ignaz | normal | Wagen 2, Platz 12. Der Zug steht auf Gleis 1. |
| alle Hinweise da | Ignaz | normal | Wir haben alles, was wir brauchen. Fallakte auf, dann lösen wir das. |

## Entscheidungen des Owners (6. Dezember 2026)

1. **Prämisse:** Für den Einführungsfall passt der harmlose Koffer mit Brunos Backpreis. Spätere Fälle sollen krimineller sein und eine verwickeltere Geschichte haben.
2. **Grau und die Farbe:** Graus Verschwinden und der graue Schleier über den Bezirken sind der rote Faden von Staffel 1.
3. **Verstecktes in den Briefen:** Kartenstück auf der Rückseite jedes Briefs, im Finale zusammenlegen (siehe oben beim Brief).
4. **Geschenkte erste Karte F2:** in Ordnung.
5. **Pflichtanteil 11 von 14:** passt so.
6. **Uhrzeit:** nur im Text, keine Uhr im Bild.
7. **Ton:** natürlicher und für Erwachsene geschrieben (für Kinder verständlich). Alle Dialoge sind darauf umgeschrieben.
