# Prüfbericht World Rise – 22.11.2026

Stand der geprüften Version: Build 3ae844c bis d556fe1 (Version 53 der Einstellungsoberfläche).
Geprüft wurde nur mit einer unsichtbaren Testkopie des Programms (Testordner, eigene Einstellungen) und einem Ersatz-Sprachserver mit künstlichen Tönen. Deine echten Dateien und das laufende Programm habe ich nicht verändert.

## Wichtig vorweg

- **Ich habe im Programmcode nichts geändert.** Ihr Auftrag sagt „behebe bestätigte Fehler direkt“, aber nach Ihrer eigenen Regel baue und ändere ich erst nach dem Codewort „Bau“. Alle Behebungen unten sind vorbereitet und beschrieben; sie warten auf Ihr „Bau“.
- Angelegt wurde nur dieser Ordner `pruefbericht` mit dieser Datei.
- Alle Funde unten habe ich **ausgelöst und gemessen**. Was ich nur vermute, steht getrennt im Abschnitt „Vermutungen“.

## Was ich geprüft habe und wie

| Prüfung | Weg | Ergebnis |
|---|---|---|
| Syntax aller Dateien, Bündelungswarnungen | `node --check` für jede Datei, esbuild mit Warnungen | keine Fehler, keine Warnungen |
| Fehlermeldungen im laufenden Programm | Testkopie gestartet, Fehler beider Fenster mitgeschrieben, dabei Chat, Geschenke, alle Sonderereignisse (Weihnachtsmann, Mutterschiff, Kühe, Astronaut, Aliens, Katze, Superheld), Monster, Sprachbausteine, Begrüßung, Blocklayout, Rundenende | nur 3 Fehlermeldungen, alle beim Start (Fund 5) |
| Einstellungen: Feld ohne Wirkung | 170 Einstellungsfelder gegen den Code abgeglichen | 1 Einstellung ohne Feld (Fund 6); alle anderen haben Code |
| Voreinstellung im Feld gegen Voreinstellung im Code | alle Schalter verglichen | ein Fehlalarm geprüft, kein Fehler |
| Beschädigte Dateien | Datei gezielt halbiert, Programm normal benutzt, Ergebnis gemessen | Funde 1, 2, 3 |
| Löschen ohne Rückfrage | Knopf mit Antwort „Nein“ auf eine mögliche Rückfrage geklickt | Fund 4 |
| Live-Schalter | Spielerkonto aus, Endliste auf Länder | wirken sofort, ohne Neustart |
| Geschwindigkeit | Töne zuschneiden 60 Mal, Störprüfung | 44 ms für 60 Töne, kein Problem |
| Gleiche Spielerkennung bei Chat und Geschenk | Code von Chat und Geschenk verglichen | gleich, die Punkte landen auf demselben Konto |

---

## Bestätigte Fehler (nach Schwere)

### Fund 1 – Eine beschädigte Einstellungsdatei setzt alle Einstellungen still zurück
- **Was ging schief:** Alle Einstellungen (Lautstärken, Schalter, Preise, Sprache, Layout) sind weg, und das Programm sagt nichts.
- **Wann:** Wenn `config.json` nicht lesbar ist, zum Beispiel halb geschrieben nach Absturz oder Stromausfall. Bei dem Test hatte ich die Datei auf die Hälfte gekürzt (139 Bytes).
- **Warum:** Das Programm liest bei einem Lesefehler einfach „leer“ und schreibt beim nächsten normalen Speichern nur noch die neuen Werte. Die Datei wird außerdem direkt überschrieben statt erst in eine Hilfsdatei geschrieben.
- **Messung:** Datei vorher mit Markierung „MY-SETTINGS-123“, `xopts` und Lautstärken. Nach dem Start 47 Bytes, nach einer einzigen normalen Änderung 70 Bytes mit nur 3 Einträgen. Markierung und alle Einstellungen verschwunden. Ohne beschädigte Datei bleibt der Inhalt erhalten (zweiter Lauf mit heiler Datei).
- **Geplante Behebung (noch nicht gebaut):** Datei zuerst in eine Hilfsdatei schreiben und dann umbenennen, vorher die letzte gute Fassung als `config.bak.json` sichern, bei Lesefehler die Sicherung laden und im Einstellungsfenster eine Meldung zeigen.
- **Nachweis nach der Behebung:** Test mit halbierter Datei, danach sind alle Werte da.

### Fund 2 – Eine beschädigte Punktekonto-Datei wird überschrieben, alle Punkte gehen verloren
- **Was ging schief:** Alle Spielerkonten weg.
- **Wann:** Wenn `konto/konto.json` beim Start nicht lesbar ist und danach ein einziger Punkt vergeben wird.
- **Warum:** gleiche Ursache wie Fund 1: Lesefehler wird als „leer“ behandelt, danach wird die Datei mit dem einen neuen Konto überschrieben.
- **Messung:** Datei mit 3 Konten (900, 450, 120 Punkte) halbiert. Nach einem einzigen vergebenen Punkt enthält die Datei nur noch das neue Konto.
- **Geplante Behebung:** Atomares Schreiben, Sicherung `konto.bak.json` vor jedem Überschreiben, bei Lesefehler Sicherung laden und Meldung.

### Fund 3 – Eine beschädigte Bausteine-Datei ersetzt eigene Sätze still durch Standardtexte
- **Was ging schief:** Deine selbst getippten Einleitungs- oder Schlusssätze sind weg, die Beispielsätze stehen wieder da.
- **Wann:** Wenn `stimme/bausteine/<Art>/index.json` nicht lesbar ist.
- **Warum:** Beim Lesefehler legt das Programm die Standardzeilen neu an und schreibt sie sofort über die Datei.
- **Messung:** Zeile 1 auf „MY OWN SENTENCE THAT I TYPED“ geändert, Datei halbiert, danach liefert das Programm wieder „Hi there,“ und der eigene Satz ist nirgends mehr (Test: „own sentence still there: false“). Die Tonaufnahmen selbst bleiben liegen, gehören aber zu keiner Zeile mehr.
- **Geplante Behebung:** Bei Lesefehler nichts überschreiben, Sicherung laden, Meldung zeigen; atomar schreiben.

### Fund 4 – „Bot-Namen-Töne löschen“ löscht ohne Rückfrage alle gewählten Varianten
- **Was ging schief:** Ein Klick löscht alle 60 Bot-Namen-Varianten, deine Auswahl (`auswahl.json`) und den WAV-Ordner.
- **Wann:** Beim Klick auf den Knopf „Bot-Namen-Töne löschen“ im Abschnitt „Aufräumen“.
- **Warum:** Der Knopf löscht den ganzen Ordner `stimme/test` einschließlich `varianten`. Er hat keine Rückfrage. Früher lagen dort nur Wegwerf-Töne, jetzt deine ausgewählten Favoriten.
- **Messung:** Testdateien in `varianten` angelegt, Rückfragen auf „Nein“ gestellt, ein Klick: Ordner komplett verschwunden.
- **Zusätzlich falsch:** Die Anzeige „Test-Töne der Bots: n Dateien“ zählt auch Ordner als Dateien und der Hinweistext nennt diese Wirkung nicht.
- **Geplante Behebung:** Rückfrage mit klarem Text („löscht auch deine Auswahl der Varianten“), Trennung in „nur Rohtöne“ und „auch gewählte Varianten“, richtige Zählung.

### Fund 5 – Die Liste der abgeschalteten Wolken geht bei jedem Start verloren
- **Was ging schief:** Wolken, die du mit dem Herz-Symbol ausgeschaltet hast, werden nach dem Start vermutlich nicht mehr ausgeblendet.
- **Wann:** Bei jedem Programmstart, wenn das Spiel-Fenster langsamer lädt als das Einstellungsfenster (das ist der Normalfall: die Länderdaten werden erst geladen).
- **Warum:** Das Einstellungsfenster schickt die Liste nur einmal beim Laden. Das Spiel ist da noch nicht fertig und wirft einen Fehler (`Cannot read properties of null (reading 'setCloudOff')`). Beim späteren „Spiel bereit“ werden die anderen Einstellungen noch einmal gesendet, die Wolkenliste nicht.
- **Messung:** Der Fehler stand in jedem der gemessenen Starts in der Konsole des Spiels. Gegenprobe: Die Wolkengrößen (`extraScale`) lösen den gleichen Fehler aus, werden aber beim „Spiel bereit“ erneut gesendet und sind deshalb in Ordnung (im Code geprüft: `sendOpts` enthält `extraScale`, aber keine Wolkenliste).
- **Nicht gemessen:** Ob nach dem Start tatsächlich eine abgeschaltete Wolke erscheint. Ich konnte den Himmel nicht gezielt beobachten.
- **Geplante Behebung:** Die Liste beim „Spiel bereit“ erneut senden.

### Fund 6 – Der Schlusssatz-Text hat kein Eingabefeld mehr, und der Text darüber verspricht eins
- **Was ging schief:** Im Abschnitt „Ganze Sätze“ steht „Begrüßungstext in zwei Hälften … Die zweite Hälfte ändert sich nie …“, aber das Feld für die zweite Hälfte (`voiceGreetB`) gibt es nicht mehr. Das Programm benutzt dafür immer den Standardtext. Ein altes Umstellungsprogramm in `control.js` sucht das Feld noch.
- **Wann:** Beim Umbau auf die Sprachbausteine ging das Feld verloren.
- **Messung:** Die Suche in `control.html` findet kein `data-xo="voiceGreetB"`, der Code in `voice.js` liest die Einstellung weiterhin.
- **Geplante Behebung:** Feld zurück in „Ganze Sätze“ oder Text anpassen (du entscheidest, siehe unten).

### Fund 7 – Tote Alt-Funktionen im Sprachmodul, zwei davon werfen Fehler
- **Was ging schief:** Alte Aufrufe (`save`, `delete`) lösen `introDir is not defined` aus. Von der Oberfläche aus ist das nicht erreichbar, aber der Rest liegt im Code und kann bei späteren Änderungen überraschen.
- **Messung:** Aufruf einzeln getestet: `save` und `delete` werfen den Fehler, `saved`, `test`, `gen` liefern leere Antworten. Weitere ungenutzte Reste: der Knopf-Handler `voicePregenTest` (der Knopf existiert nicht mehr) und der Kanal `voice:pregenTest`.
- **Geplante Behebung:** Alt-Code entfernen.

### Fund 8 – Die Schnellstart-Liste meldet „alles bereit“, obwohl die Stimme stumm sein kann
- **Was ging schief:** Die Sprache läuft über den Regler „Lautstärke Effekte“ und den Stumm-Knopf. Die Prüfliste prüft nur die „Lautstärke der Stimme“.
- **Messung:** In der Testkopie stand „Lautstärke Effekte: 0 %“, die Liste zeigte bei der Lautstärke der Stimme ein ✓. Sie hat keine Zeile für Effekte oder Stumm.
- **Geplante Behebung:** Eine Zeile „Effekte-Lautstärke und Stumm“ in die Prüfliste.

---

## Vermutungen (nicht angefasst, du entscheidest)

1. **Bots und Simulation sammeln im echten Betrieb dauerhaft Punkte.** In deiner Konten-Datei stehen Bot-Namen wie „Chloe“ mit hohen Punktzahlen. Wenn echte Zuschauer spielen, stehen im Endbild dann auch Bots in der Top 10. Soll das so sein, oder sollen Bots im echten Betrieb nicht in der Liste auftauchen?
2. **Weihnachtsmann für Punkte ohne Bild.** Fehlt die Bilddatei des Schlittens, würde der Befehl „santa“ Punkte abziehen und die Anzeige ausblenden, ohne dass etwas fliegt. Ich konnte das nicht auslösen, ohne dein Bild zu entfernen.
3. **Wo liegt die echte Einstellungsdatei?** Im Standardordner (`AppData\Roaming\WorldRise\config.json`) liegt nur eine 522-Byte-Datei vom 18.11. Gleichzeitig zeigt die neue Datei `export\einstellungen.json` 159 Einstellungen. Ich konnte nicht klären, aus welcher Datei die Einstellungen wirklich gelesen werden. Ein Test mit der gepackten exe und eigenem Ordner speicherte einwandfrei. Du kannst es prüfen: Ändere eine Einstellung und sieh nach, ob sich der Zeitstempel von `export\einstellungen.json` mit ändert.
4. **Teil geschriebene Tondateien.** Auch die gespeicherten Töne werden direkt geschrieben. Bricht das Programm mitten im Schreiben ab, könnte ein abgeschnittener Ton als „fertig“ gelten. Nicht ausgelöst.
5. **Tonhöhe angleichen.** Die Rechenzeit dieser Funktion habe ich nicht gemessen.

## Was ich NICHT prüfen konnte

- **Alles mit der echten Stimme:** Ich hatte nur einen Ersatzserver mit künstlichen Tönen. Klang, Störgeräusch-Erkennung bei echter Sprache, die Grafikkarten-Belastung und der Serverstart waren nicht prüfbar.
- **Hörbares:** Ob die Töne gleich laut sind, ob der Schlitten-Ton endet, ob das Rauschen weg ist.
- **Das tatsächliche Aussehen** der gekippten Einblendungen und der Drehung der Liste. Ich habe Bilder angesehen, aber keinen Bildschirm mit echten Zuschauern.
- **Echte TikTok-LIVE-Verbindung** und echte Geschenkströme.
- **Bedienung per Maus:** Ziehen von Blöcken, Reglerziehen, Größe der Fenster beim Programmstart. Ich konnte die Oberfläche nur per Befehl bedienen, nicht mit der Maus.
- **Die Android-App** habe ich gar nicht geprüft.
- **Wolkenfund 5:** Auswirkung auf dem Bildschirm (siehe dort).
- **Langzeitbetrieb** über Stunden (Speicher, Dauerlauf).

## Vorgeschlagene Reihenfolge, wenn du „Bau“ schreibst

1. Funde 1, 2, 3 zusammen: atomares Schreiben und Sicherungen für Einstellungen, Konten und Bausteine.
2. Fund 4: Rückfrage und richtige Zählung.
3. Fund 5: Wolkenliste beim „Spiel bereit“ erneut senden.
4. Fund 6, 7, 8: Feld, Alt-Code, Prüfzeile.
Nach jedem Fund prüfe ich einzeln, dass er weg ist (Test mit beschädigter Datei bzw. Klick bzw. Konsole beim Start) und dass das Vorherige weiter funktioniert (die oben beschriebenen Läufe).
