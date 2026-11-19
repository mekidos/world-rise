# Prüfbericht World Rise (PC-Version und Android-Version)

Datum: 19. November 2026
Geprüft wurde der Stand nach den letzten Umbauten (Geschenk-Konto, DOOM-Tab, Titel- und Abschlussbild, Spielfenster-Größe, Satelliten-Bild, Leistungsmessung).
Alle Messungen stammen aus echten Programmläufen einer Testkopie (eigenes leeres Profil, Fenster sichtbar, Debug-Anschluss), nicht aus dem Lesen des Codes allein. Wo ich nur den Code lesen konnte, steht das dabei.

---

## Teil 1: Bestätigte Fehler, behoben und nachgewiesen (nach Schwere)

### 1. Alle Einstellungen gehen verloren, wenn die Spielseite neu geladen wird (stiller Fehler, schwer)

- **Was ging schief:** Lädt sich das Spielfenster neu (zum Beispiel Absturz-Erholung, oder auf dem Handy nach Änderung der Bildqualität), fällt das Spiel auf Standardwerte zurück. Das Einstellungsfenster zeigt weiter die alten Werte, die Wirkung im Spiel fehlt. Es gibt keine Meldung.
- **Wann genau:** Nur beim Neuladen des Spielfensters allein, während das Einstellungsfenster geöffnet bleibt. Beim normalen Programmstart war es richtig.
- **Warum:** Das Einstellungsfenster reichte die Werte nur beim allerersten „bereit“-Signal des Spiels weiter und ignorierte jedes weitere.
- **Änderung:** Das Spiel schickt bei jedem Laden eine Kennung mit. Das Einstellungsfenster gibt bei jeder neuen Kennung wieder alle Einstellungen weiter (Optionen, Zusatz-Einstellungen, Layout, Bilder, Musik). Zwei „bereit“-Signale derselben Ladung werden weiter ignoriert.
- **Nachweis:** Messung vorher: Drehdauer 9 s, Titel „MEIN TITEL“, Kraken-Schalter aus, nach Neuladen des Spiels Drehdauer 5, Titel „WORLD RISE“, Schalter an (alles zurückgesetzt). Nachher: nach Neuladen weiter 9, „MEIN TITEL“, aus. Normaler Programmstart liefert weiter die gespeicherten Werte (geprüft nach Neustart der Testkopie).

### 2. Glücksrad startet nicht, wenn weniger als 2 Monster eingeschaltet sind; der MON-Zähler wird dabei verbraucht (stiller Fehler)

- **Was ging schief:** Sind im DOOM-Tab 0 oder 1 Monster auf dem Rad eingeschaltet und die Zuschauer tippen MON bis 100 %, passiert nichts. Der Balken springt wieder auf 0, die Zuschauer haben umsonst getippt.
- **Warum:** Das Rad bricht still ab, wenn es weniger als 2 Monster hat. Der Zähler setzte sich trotzdem zurück.
- **Änderung:** Hat das Rad weniger als 2 eingeschaltete Monster, nimmt es alle Monster, die überhaupt erlaubt sind. Der Zähler im DOOM-Tab sagt das jetzt („weniger als 2: dann nimmt das Rad alle Monster“).
- **Nachweis:** Messung vorher: 0 Monster eingeschaltet, MON auf 100 %: kein Rad zu sehen. Gegenprobe: alle Monster an, MON auf 100 %: Rad erscheint. Nachher, derselbe Ablauf (0 Monster eingeschaltet, MON auf 100 %): Das Rad erscheint. Der Zähler im DOOM-Tab zeigt den neuen Text.

### 3. Android-Bau stürzt ab, sobald ein eigenes Rad-Symbol als SVG-Bild im Ordner „extras“ liegt (Absturz)

- **Was ging schief:** Der Befehl zum Erzeugen der Handy-Version bricht mit „Datei nicht gefunden“ ab. Die Handy-Version lässt sich dann nicht mehr aktualisieren.
- **Wann genau:** Sobald im Ordner `extras` eine Datei wie `w_kraken.svg` liegt (entsteht, wenn du im DOOM-Tab ein Symbol durch ein SVG ersetzt).
- **Warum:** Der Bau verglich die Datei mit einer Standarddatei, die es für Rad-Symbole nicht gibt.
- **Änderung:** Der Vergleich prüft zuerst, ob eine Standarddatei existiert.
- **Nachweis:** Vorher: Absturz mit Fehlermeldung (Datei `w_kraken.svg` fehlt im Standard-Ordner). Nachher mit derselben Testdatei: Bau läuft durch, die Datei steht im Handy-Paket. Ohne die Datei: Bau läuft wie vorher.

### 4. Spielfenster: kleinste Größe war nicht 9:16 (Spielbild leicht verzerrt)

- **Was ging schief:** Auf die kleinste Größe gesetzt, wurde das Fenster 363 × 669 Pixel (Verhältnis 0,543 statt 0,5625). Das Spielbild füllt das ganze Fenster, ist dort also leicht gestreckt.
- **Warum:** Die Mindestgröße enthielt den Fensterrahmen doppelt.
- **Änderung:** Mindestgröße ist jetzt direkt 360 × 640 (Inhaltsgröße).
- **Nachweis:** Messung nachher: kleinste Größe 362 × 642, Verhältnis 0,5625; 540 breit ergibt Verhältnis 0,5639. Gegenprobe vorher: 0,543 beim kleinsten Wert.

### 5. Falsche Versprechen in der Oberfläche

- **Einstellung „Danke-Banner erst ab so vielen Münzen“ fehlte:** Ich hatte dir geschrieben, die Grenze stehe im Block „Rosen-Bonus“. Dort gab es kein Feld, die Grenze war fest bei 2. Jetzt ist das Feld da.
  - **Nachweis:** Rose bei Grenze 2: kein Banner. Dieselbe Rose bei Grenze 1: Banner. Beides im laufenden Spiel gemessen.
- **Test-Geschenk-Hinweis nannte „Test-Zuschauer 1“:** Die Knöpfe senden aber als „Du“. Text korrigiert.

### 6. Reste entfernt (toter Code)

- Nicht mehr benutzte Variable für die alte Rosen-Regel, ungenutzter Text und Stil des alten Hinweis-Textes („type-now“), Test-Zugang zum Monster-Status. Nur Entfernung, keine neue Funktion. Das Programm baut und startet wie vorher.

---

## Teil 2: Gemessen und in Ordnung (ohne Änderung)

- **Ton bei 0 %:** Mit Effekt-Lautstärke 0 % zeigte die Ton-Anzeige bei zwölf Auslösungen den Höchstwert 0, bei 50 % den Höchstwert 64. Die Musik habe ich nicht gemessen (in der Testkopie war keine Musikdatei hinterlegt).
- **Geschenk-Konto:** Corgi (299) senden, dann „Germany“ als „Du“ tippen: 349 Punkte (299 plus 50 fürs Tippen). Danach Rose: 350, kein Banner, kleines Symbol fliegt in die Liste.
- **Spielende nach Runden:** Einstellung „nach 1 Runde“, danach Ende: Nach den Ergebnissen erscheint das Abschlussbild mit dem Abschluss-Text, 10 Sekunden später immer noch „beendet“, keine neue Runde.
- **Titelbild:** Erscheint in der ersten Runde. In der zweiten (bei „alle 5 Runden“) nicht.
- **Spielfenster-Größen:** 540 ergibt 539 bis 542 × 955 bis 962; die Höhe folgt automatisch.
- **Zerstörung, Monster, Frame-Schleife** wurden in der Sitzung davor einzeln gemessen und gelten weiter.

---

## Teil 3: Vermutungen, die du entscheiden sollst (nichts davon angefasst)

1. **Geschenke im Endbild und bei Game Over zählen keine Punkte, werden aber mit Dank-Banner begrüßt (bestätigt, aber Entscheidung nötig).**
   Gemessen: Corgi (299 Münzen) im Endbild gesendet, danach in der nächsten Runde „Japan“ getippt: nur 50 Punkte, die 299 sind weg. Das Banner zeigt keine Punkte-Zeile, der Spender merkt es aber nicht.
   Frage: Sollen solche Geschenke fürs Punktekonto der nächsten Runde zählen?
2. **Das Punktekonto eines Spenders wird mit jeder neuen Runde gelöscht.** Wer ein Geschenk gibt, aber nie ein Land schreibt, verliert die Punkte am Rundenende. Das Verhalten ist so gewollt gebaut, aber nirgends erklärt. Frage: Soll das Konto über mehrere Runden bleiben?
3. **Zuschauer-Kennung bei Chat und Geschenk wird im Programm unterschiedlich gebildet** (Chat nimmt zusätzlich `idStr` und `uniqueId` mit). Fehlt bei einem echten Zuschauer die `id`, kann das Geschenk-Konto nicht gefunden werden. Als Rückfall greift der Name. Ich konnte das ohne echte TikTok-Daten nicht auslösen.
4. **Legst du in den Ordner `extras` von Hand ein PNG neben die mitgelieferte SVG (zum Beispiel `title.png` neben `title.svg`), gewinnt die SVG still.** Über den Editor („Ersetzen“) tritt das nicht auf, dort wird die SVG gelöscht. Nur beim Hineinlegen von Hand.
5. **Zählung der Statistik:** Die „Diamanten“ in den Tagesdateien sind in Wahrheit Münz-Werte der Geschenke (in der Oberfläche heißen sie schon „Münzen“). Es gibt eine Schätzung in Geld über diesen Wert. TikTok zahlt anders aus. Der Text dazu steht schon in der Oberfläche.

---

## Teil 4: Was ich nicht prüfen konnte

- **Echte TikTok-Verbindung:** Chat und Geschenke kamen nur aus den Testknöpfen, nie von TikTok.
- **Verkleinern am Bildschirmrand:** Den Fall „Fenster größer als der Bildschirm“ habe ich nur mit abgeschalteter Begrenzung gemessen; die Rechnung für die Obergrenze (437 Pixel Breite auf diesem Bildschirm) steht in der Anzeige, aber das Anwenden mit Begrenzung habe ich nicht durchgespielt.
- **Handy und Tablet:** Die neue Handy-Version ist gebaut, aber nicht installiert, weil das Handy nicht angeschlossen war; das Tablet war gar nicht verfügbar. Bedienung der Oberfläche auf dem Handy habe ich nicht automatisch geprüft.
- **Musik bei 0 %** (siehe oben) und **Klang auf echten Lautsprechern.**
- **Titel- und Abschlussbild mit eigenen PNG-Bildern, Ersetzen der Rad-Symbole über den Dateidialog:** Der Dateidialog lässt sich nicht automatisch bedienen. Schritte zum Selbsttesten:
  1. Einstellungen, Tab DOOM, Block „Glücksrad-Symbole austauschen“: bei einer Karte „Ersetzen…“ wählen, ein PNG aussuchen.
  2. Tab DOOM, bei diesem Monster „Nur Auftritt“ klicken: Das Rad muss dein Bild zeigen.
  3. „Original“ klicken und wiederholen: das gezeichnete Symbol muss zurück sein.
- **Leistung:** Der Länder-Anflug wurde nicht neu gemessen. Dazu im Zahnrad-Tab die Leistungsmessung starten und einen Testlauf machen.
- **Titelbild-Qualität:** Die beiden Bilder sind gezeichnete Standardgrafiken. Eine KI-Version habe ich noch nicht erzeugt.

---

## Teil 5: Ablauf meiner Prüfung

1. Suche nach Behauptungen in Texten, die nicht zum Programm passen, und nach totem Code (Textsuche, danach jeder Treffer im laufenden Programm gegengeprüft).
2. Einstellungen: ändern, speichern, Programm neu starten, Spielfenster allein neu laden, jeweils messen.
3. Wege mit gleicher Aufgabe: Geschenk vor dem Land, Geschenk nach dem Land, Geschenk im Endbild, Banner-Grenze.
4. Fenster-Größe: Werte 300, 360, 540, 1080 gesetzt und das Verhältnis gemessen.
5. Spielende und Titelbild: Einstellungen setzen, Runde beenden, Zustand abfragen.
6. Android-Bau mit und ohne eigene Rad-Symbole.
7. Ton bei 0 % und 50 % über die Ton-Anzeige.
8. Jeden bestätigten Fehler einzeln behoben und danach mit derselben Messung erneut geprüft.
