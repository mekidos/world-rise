# World Rise – Prüfbericht vom 23.12.2026

Prüfer: Claude Code · Ausgangsstand: Build 155 · Quellstand nach der Prüfung: geändert, Nachtrag: **als Build 156 gebaut und eingecheckt**

## Kurzfassung

- **15 Fehler wirklich ausgelöst und im Quellcode behoben.** Jeder wurde vorher gemessen und danach mit demselben Versuch noch einmal geprüft.
- **Seit Build 156 sind die Korrekturen in deinem Windows-Programm** (installiert, noch nicht von dir gestartet). Handys und Tablet haben Build 154 und wurden nicht angefasst.
- **Nachtrag: seit Build 157 behoben.** Ein weiterer Punkt war ausgelöst, aber zunächst nicht behoben, weil die Behebung das Spiel spürbar ändert: Ein Geschenk, das ein Monster rufen soll, verpufft im Ergebnisbild. Siehe „Zum Entscheiden“, Punkt 1. **Bei dir betrifft das den Corgi.**
- Alle Versuche liefen in unsichtbaren, stummen Testkopien mit eigenen Testdaten. Dein Inworld-Schlüssel, deine Einstellungen, Konten und Statistiken wurden nicht benutzt oder verändert.

## Behobene Fehler (Schwerstes zuerst)

### 1. Echte Geschenke fehlten in der Statistik
- **Was ging schief:** Geschenke und Zuschauer einer Runde verschwanden spurlos aus der Tagesstatistik.
- **Wann:** Wenn die Runde nicht normal zu Ende ging: „Neue Runde“ mitten im Spiel, Programm während der Runde geschlossen, Globus zerplatzt ohne ein einziges Land. Außerdem bei Geschenken im Wartezustand.
- **Warum:** Gespeichert wurde nur beim normalen Rundenende. Alle anderen Wege warfen die Sammlung weg.
- **Geändert:** Jeder dieser Wege übergibt die Zahlen jetzt vorher an die Statistik (`src/game.js`, `main.js`).
- **Nachweis:** Vorher standen 2 von 5 Geschenken in der Datei, jetzt 5 von 5. Gegenprobe: Zweimal „Neue Runde“ ohne dass etwas passiert, legt keinen Eintrag an. Eine Testrunde ohne LIVE kommt weiterhin nicht in die Datei. Ein Geschenk wird nicht doppelt gezählt.
- **Das wirst du merken:** Abgebrochene Runden mit Geschenken oder Zuschauern stehen jetzt als eigener Eintrag ohne Sieger in der Statistik. Schon verlorene Geschenke lassen sich nicht zurückholen.

### 2. Ein Klick konnte deine Einstellungen mit Standardwerten überschreiben
- **Was ging schief:** Ein einziger Klick ersetzte die gespeicherten Einstellungen durch die Standardwerte, ohne Meldung.
- **Wann:** Nur wenn die Einstellungen noch nicht geladen waren oder das Laden fehlschlug. Bei einem normalen Start sind sie in weniger als einer Sekunde da, dann passiert es nicht.
- **Warum:** Das Fenster war schon bedienbar und speicherte, was gerade in den Feldern stand.
- **Geändert:** Das Fenster ist gesperrt, bis alles geladen ist. Dauert es länger, steht dort „Einstellungen werden geladen …“. Schlägt es fehl, sagt es das und versucht es alle zwei Sekunden neu (`control.js`).
- **Nachweis:** Laden um 5 Sekunden verzögert oder ganz verhindert: vorher bis zu 65 Einstellungen und 25 Schalter überschrieben und die Rundendauer von 777 auf 600 gesetzt. Jetzt nach echten Mausklicks nichts verändert. Danach lässt sich das Fenster normal bedienen.

### 3. Bezahlte Punkte waren weg, ohne dass etwas kam
- **Was ging schief:** Ein Zuschauer tippt „santa“ oder „monster“, die Punkte werden abgezogen, der Auftritt kommt nie.
- **Wann:** Wenn die Runde in den Sekunden danach endet oder „Neue Runde“ gedrückt wird.
- **Warum:** Abgebucht wurde sofort. Fiel der Auftritt aus, buchte niemand zurück.
- **Geändert:** Die Punkte gehen zurück, und im Protokoll steht eine Meldung (`src/game.js`).
- **Nachweis:** Weihnachtsmann vorher 1004 → 904 und nichts kam, jetzt wieder 1004. Monster mit „Neue Runde“ dazwischen: 1000 → 500 → wieder 1000. Gegenprobe ohne Störung: Beide kommen, die Punkte bleiben abgezogen.

### 4. Getippter Text ging beim Schließen verloren
- **Was ging schief:** Du tippst etwas in ein Feld und schließt gleich das Fenster. Die Eingabe war weg.
- **Wann:** Wenn du das Feld vorher nicht verlassen hattest.
- **Warum:** Gespeichert wurde erst beim Verlassen des Feldes.
- **Geändert:** Beim Schließen wird das offene Feld noch übernommen (`control.js`).
- **Nachweis:** Chatwort „weihnacht“ getippt und Einstellungsfenster geschlossen, „drache“ getippt und Spielfenster geschlossen: beide gespeichert. Vorher ging die Eingabe im Einstellungsfenster verloren, den Weg über das Spielfenster habe ich nur nachher gemessen.

### 5. Geänderte Moderator-Sätze gingen verloren
- **Was ging schief:** Sätze, die du geändert, aber noch nicht mit „Änderungen übernehmen“ bestätigt hattest, waren nach dem Schließen weg.
- **Geändert:** Sie werden als Entwurf aufbewahrt. Beim nächsten Öffnen sind sie wieder da, mit einem Hinweis. Im Spiel gelten sie weiterhin erst nach „Änderungen übernehmen“ (`moderator-ui.js`).
- **Nachweis:** Satz geändert, Programm geschlossen und neu gestartet: vorher weg, jetzt da. Im Spiel gilt er noch nicht. Nach „Übernehmen“ gilt er, der Entwurf ist aufgeräumt.

### 6. Gleichnamige Bilder überschrieben sich
- **Was ging schief:** Ein zweites Bild mit demselben Dateinamen ersetzte das erste endgültig.
- **Wann:** Bei Titel- und Abschlussbildern, eigenen Bildern und Monster-Dateien, sowohl beim Hineinziehen als auch über „Datei wählen“.
- **Geändert:** Das neue Bild heißt dann „bild (2).png“. Ist es genau dasselbe Bild, wird nichts doppelt angelegt (`main.js`).
- **Nachweis:** Zwei verschiedene Bilder „bild.png“: vorher blieb eines übrig, jetzt sind beide da, auf beiden Wegen.

### 7. Abgelehnte Dateien ohne Meldung
- **Was ging schief:** Eine zu große, unlesbare oder falsche Datei wurde still übergangen. Du musstest glauben, sie sei übernommen.
- **Geändert:** Es erscheint eine Meldung mit Dateiname und Grund (`main.js`, `control.js`).
- **Nachweis:** Titelbild 13 MB, eigenes Bild 5 MB, Ersatzbild 7 MB, Film 61 MB, GIF, fehlende Musik- und Tondatei: vorher keine Meldung, jetzt jeweils eine. Gute Dateien kommen ohne Meldung an.

### 8. Der gewählte Ordner für die Maskottchen-Figur wurde vergessen
- **Was ging schief:** Nach dem Verschieben des Maskottchens im Spiel war der über „Ordner wählen“ eingestellte Ordner gelöscht.
- **Warum:** Das Spiel speicherte beim Verschieben den ganzen Eintrag mit seinem alten Stand.
- **Geändert:** Vom Spiel kommen nur noch Platz und Größe (`src/game.js`).
- **Nachweis:** Ordner gewählt, Maskottchen im Spiel umgesetzt: vorher leer, jetzt erhalten.
- **Dich betraf es nicht:** Bei dir ist kein eigener Ordner eingestellt.

### 9. MON-Balken voll, aber nichts passierte
- **Was ging schief:** Die Zuschauer füllten den Balken, er wurde verbraucht, das Glücksrad kam nicht.
- **Wann:** Wenn weniger als zwei Monster eingeschaltet sind.
- **Warum:** Im Fenster steht „weniger als 2: dann nimmt das Rad alle Monster“. Das Spiel tat das nicht.
- **Geändert:** Das Rad nimmt dann wirklich alle Monster (`src/game.js`).
- **Nachweis:** Mit einem und mit keinem Monster: vorher nichts, jetzt läuft das Rad. Mit zwei Monstern: wie vorher.
- **Dich betraf es nicht:** Bei dir sind alle neun an.

### 10. Zahlenfelder zeigten etwas anderes, als das Spiel benutzte
- **Was ging schief:** Zum Beispiel „Punkte je Münze“ geleert: Das Spiel gab 50 Punkte je Münze. Ergebnisbild auf 400 Sekunden: gespeichert 400, benutzt 300.
- **Wann:** Bei leeren, zu kleinen oder zu großen Eingaben in 40 Zahlenfeldern.
- **Geändert:** Ein geleertes Feld bekommt seinen letzten gültigen Wert zurück, ein Wert außerhalb der Grenzen wird zur Grenze. Was du siehst, gilt (`control.js`). Bei der Rundendauer zählt ein leeres Minuten- oder Sekundenfeld als 0, die kürzeste Runde ist 10 Sekunden.
- **Nachweis:** 25 Eingaben in elf verschiedene Einstellungen getippt. Feld, Datei und Spiel stimmen jedes Mal überein. Auch auf der Startseite: 999 Minuten wurden vorher so gespeichert, jetzt steht überall 120.

### 11. „Tag löschen“ meldete Erfolg, obwohl nichts gelöscht war
- **Was ging schief:** War die Datei gesperrt, blieb sie da, ohne Hinweis. Auch bei Erfolg blieb eine Sicherungskopie des Tages liegen.
- **Geändert:** Klappt es nicht, kommt eine Meldung. Die Sicherungskopie wird mitgelöscht (`main.js`).
- **Nachweis:** Gesperrte Datei: vorher „erledigt“, jetzt Meldung. Freie Datei: vorher blieb die Kopie übrig, jetzt nichts.

### 12. Falscher Alarm beim Geschenke-Dank
- **Was ging schief:** Das Protokoll meldete „Danke-Banner ist nicht zu sehen“, obwohl gar keines kommen sollte.
- **Wann:** Bei einer einzelnen Rose (Dank erst ab 2 Münzen) und bei unbekannten Geschenken.
- **Geändert:** Gewarnt wird nur noch, wenn ein Banner kommen sollte (`src/game.js`).
- **Nachweis:** Eine Rose und ein unbekanntes Geschenk: keine Meldung mehr. Fünf Rosen: Banner kommt.

### 13. Beschädigte Datei wurde immer wieder gemeldet
- **Was ging schief:** Eine kaputte Statistikdatei ohne Sicherung erzeugte bei jedem Öffnen eine neue Kopie und dieselbe Meldung.
- **Geändert:** Sie wird einmal beiseitegelegt und einmal gemeldet (`safefile.js`). Eine Datei, die nur kurz gesperrt ist, bleibt unberührt.
- **Nachweis:** Dreimal gelesen: vorher 3 Kopien und 3 Meldungen, jetzt 1 und 1. Konten und Einstellungen werden weiterhin aus der Sicherung wiederhergestellt.

### 14. Zerstörte Umlaute im Leistungsbericht
- **Was ging schief:** Im Bericht stand Buchstabensalat statt „Zerstörung“ und „Tätigkeit“, ebenso in einer Meldung im Protokoll.
- **Nachweis:** Gleicher Messlauf: vorher 12 kaputte Stellen, jetzt 0.

### 15. Hinweise auf Tabs, die es nicht mehr gibt
- **Was ging schief:** Zwei Hilfedateien „LIES MICH.txt“ schickten dich zum „Tab Aussehen“. Den gibt es seit Build 155 nicht mehr.
- **Geändert:** Dort steht jetzt „460“ beziehungsweise „590 in die Suche tippen“ (`main.js`).
- **Nachweis:** Beide Dateien neu erzeugt und gelesen. Alle „Such …“-Hinweise im Fenster führen zur richtigen Einstellung.

### Aufgeräumt
Zwei Empfänger für Einstellungen, die niemand mehr sendet, sind entfernt (`src/game.js`). Der Bau meldet keine Warnung.

## Was weiterhin funktioniert (nachgeprüft)

- **270 Einstellungen** verstellt: Fenster und Spiel stimmen überein, auch nach einem Neustart. Ausgenommen sind die Felder der Rangliste, die erst mit ihrem Bestätigen-Knopf gelten. Das ist so gewollt.
- **Alle neun Monster** zerstören den Globus, das Ergebnisbild kommt, die nächste Runde beginnt.
- **Punkteregeln:** erster Name, 5-Sekunden-Sperre, Combo, Geschenkpunkte, doppelte Punkte am Ende, Aufholbonus.
- **Spielende** nach Runden und nach Minuten. Mit ausgeschaltetem Schalter endet es nicht.
- **Suche, Startseite, Favoriten, „Zuletzt geändert“ und Anordnen:** alle früheren Testläufe grün. Dein Inworld-Schlüssel steht nicht in der Export-Datei der Testkopie.
- **Konten:** Eine Buchung kurz vor dem Schließen ist gespeichert.

## Zum Entscheiden (nicht angefasst)

1. **Erledigt mit Build 157** (nachgeholt in der nächsten Runde nach der Hälfte der Spielzeit). **Ausgelöst: Ein Monster-Geschenk verpufft im falschen Moment.** Im Ergebnisbild oder während ein anderes Monster läuft, kommt das gerufene Monster nicht, auch nicht in der nächsten Runde. Es gibt keine Meldung. Bei dir ruft der Corgi den Schlund. *Vorschlag:* merken und in der nächsten Runde nachholen.
2. **Nur ein Monster eingeschaltet:** Jetzt nimmt das Rad alle, so wie es im Fenster steht. Alternative: Es kommt immer nur dieses eine.
3. **Im Code gesehen:** Geschenke im Wartezustand fehlen im Spielverlauf. In der Statistik stehen sie jetzt.
4. **Vermutung:** Bei einer Bildraten-Grenze von 30 oder 45 bleibt die automatische Qualität unten, wenn sie einmal gesenkt wurde. Bei dir steht „keine Grenze“.
5. **Im Code gesehen:** Die Combo verdoppelt auch Bot-Punkte und angesparte Geschenkpunkte. Ist das so gewollt?
6. **Im Code gesehen:** Für den Geschenk-Stern gibt es keinen Schalter.
7. **Seit früher offen:** „+ Satz hinzufügen“ ist bei der Begrüßung neuer Zuschauer gesperrt (Grenze 12, schon 12 vorhanden). *Vorschlag:* Grenze 30.
8. **Seit früher offen, Vermutung:** Eigene Sätze der Sprachbausteine ohne deutschen Text spricht die deutsche Stimme auf Englisch.
9. **Seit früher offen, Vermutung:** Auf dem Handy fehlt eine Einleitung, die nur eine neue Aufnahme hat.
10. **Seit früher offen:** Demo-Einstellungen: Das Handy überschreibt sie, der PC speichert sie nicht.
11. **Reste:** vier alte Bauskripte `tools/pack-build95/96/105/106.cjs`. Löschen nur mit deinem Ja.

## Was ich NICHT prüfen konnte

- **Das fertige Windows-Programm nur zum Teil:** Die Fehler 1, 3, 4, 5, 6, 7, 9, 10 und 12 habe ich an Build 156 noch einmal geprüft, bei 6 und 7 nur das Hineinziehen. Die übrigen sind am Quellstand nachgewiesen, die Programmdateien sind gleich.
- **Echtes TikTok LIVE:** Geschenke und Zuschauer waren nachgestellt.
- **Echtes Inworld** (Klang, Kosten) und der **alte Sprachserver**.
- **Hörbarer Ton und sichtbares Fenster:** Die Testkopien waren stumm und unsichtbar.
- **Dateifenster von Windows:** Die Auswahl war nachgestellt. Das Fenster selbst habe ich nicht bedient.
- **Verschieben mit der echten Maus** im Spiel und im Einstellungsfenster.
- **Handys und Tablet:** Sie haben Build 154. Auf dem Handy gibt es keine Statistik, Fehler 1 betrifft dort nichts.
- **Betrieb zusammen mit TikTok LIVE Studio** und stundenlange Läufe.
- **Ob jede der 270 Einstellungen sichtbar das Richtige tut:** Geprüft ist, dass der Wert im Spiel ankommt. Die Wirkung habe ich nur dort geprüft, wo sie oben genannt ist.
- **Beobachtung ohne Erklärung:** In einem Testlauf meldete der Browser-Kern einmal einen Fehler des Audiogeräts. In den anderen Läufen kam er nicht vor.

## Das kannst du selbst prüfen

1. Während eines LIVE „Neue Runde“ drücken, nachdem ein Geschenk kam. Danach in der Statistik nachsehen: Das Geschenk muss dort stehen.
2. **Such 111**, Minuten leeren und Enter drücken: Es müssen 0 Minuten und mindestens 10 Sekunden dastehen. Danach deine Rundendauer wieder eintragen.
3. Ein zu großes Bild als Titelbild hineinziehen: Es muss eine Meldung erscheinen.
