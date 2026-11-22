# Prüfbericht World Rise – Teil 2: Behebung (22.11.2026)

Das hier ergänzt `Pruefbericht_2026-11-22.md`. Behoben wurden alle dort bestätigten Fehler, dazu ein neuer Fund und deine Entscheidungen zu den Vermutungen. Jede Behebung habe ich einzeln in einer unsichtbaren Testkopie nachgewiesen. Mit der echten Stimme und echten Zuschauern habe ich nicht getestet.

## Behoben, mit Nachweis

### Fund 1, 2, 3 – Beschädigte Einstellungs-, Konto- und Bausteine-Datei
- **Geändert:** Neue Datei `safefile.js`. Alle drei Dateien (und die kleinen Hilfsdateien der Sprachbausteine) werden jetzt erst in eine Hilfsdatei geschrieben und dann umbenannt, es bleibt immer die neueste gute Fassung als `.bak` liegen. Ist eine Datei beschädigt, wird sie als `.broken-<Zeit>` aufbewahrt, aus der Sicherung wiederhergestellt und das Einstellungsfenster zeigt eine Meldung. Gibt es keine Sicherung, bleibt die beschädigte Datei unangetastet und es gibt eine Meldung statt stillem Überschreiben. Schreibfehler werden ebenfalls gemeldet.
- **Nachweis (Konten):** 2 Konten gespeichert, Datei halbiert, Neustart, ein neuer Punkt: Alle alten Konten sind noch da (`Old1=3, Old2=3, New1=3`), die beschädigte Datei liegt als `.broken` daneben, die Meldung erschien.
- **Nachweis (Einstellungen):** Datei mit Markierung `MY-SETTINGS-123` halbiert, Neustart: Markierung, `kontoCoin=7`, Lautstärke 0,3 sind wieder da, nach einer normalen Änderung bleibt alles erhalten.
- **Nachweis (Bausteine):** Eigener Satz „MY OWN SENTENCE …“, Datei halbiert: Satz bleibt erhalten, Datei wiederhergestellt, Meldung, `.broken`-Kopie. Ohne Sicherung: die Beispielzeilen stehen nur im Speicher, die beschädigte Datei bleibt auf der Platte unverändert. Normales Bearbeiten funktioniert weiter (`.bak` = neueste Datei).

### Fund 4 – „Bot-Namen-Töne löschen“
- **Geändert:** Der Knopf heißt jetzt „Rohtöne der Bots löschen“, hat eine Rückfrage und lässt die gewählten Varianten stehen. Die gewählte Variante wird danach wieder als Spiel-Ton eingesetzt. Neu: „Alle Bot-Varianten und Auswahl löschen“ mit deutlicher Warnung. Die Anzeige zählt Rohtöne, Varianten und WAV-Dateien getrennt.
- **Nachweis:** Antwort „Nein“ beim Rohtöne-Löschen: nichts gelöscht. „Ja“: Rohton bleibt wieder da (1), 3 Varianten und Auswahl bleiben. „Alle löschen“ mit „Nein“: nichts passiert, mit „Ja“: Ordner weg.

### Fund 5 – Wolkenliste beim Start
- **Geändert:** Das Einstellungsfenster sendet die Liste der abgeschalteten Wolken jetzt auch beim „Spiel bereit“. Das Spiel ignoriert Meldungen, solange es noch nicht fertig geladen ist, und wirft dabei keine Fehler mehr (auch Avatar-Größe, Zusatzbilder, Wolkengrößen).
- **Nachweis:** Config mit 2 abgeschalteten Wolken: Nach dem normalen Start meldet das Spiel „2 Wolken ausgeschaltet angewendet“. Vorher stand dort ein Fehler in der Konsole, jetzt keiner. Gesamtlauf mit Chat, Geschenken, allen Sonderereignissen, Monster, Sprachbausteinen, Begrüßung, Layout und Rundenende: 0 Fehler (vorher 3).
- **Nicht gemessen:** Ob am Himmel eine abgeschaltete Wolke erscheint; die Anwendung der Liste im Spiel ist aber nachgewiesen.

### Fund 6 – Schlusssatz-Feld
- **Geändert:** Das Feld „Zweite Hälfte (Schlusssatz)“ ist zurück im Abschnitt „Ganze Sätze“.
- **Nachweis:** Das Feld ist da und wird gelesen (Test im laufenden Programm).

### Fund 7 – Tote Alt-Funktionen
- **Geändert:** Entfernt wurden die alte Einleitungs-Erzeugung, das alte Speichern, der alte Hörtest für Einleitungen, `tailEnsure`, `botVariantsMake`, `pregenTest`, der Kanal `voice:pregenTest`, der Knopf-Handler dazu und alle nicht mehr genutzten Befehle der Schnittstelle.
- **Nachweis:** Alle Dateien bestehen die Syntaxprüfung, kein Rest der entfernten Namen im Code. Dann alle Bausteinfunktionen im laufenden Programm ausprobiert (Erzeugen, Wählen, Anhören, Zusammensetzen, Umbenennen, Löschen, WAV-Export): alle laufen.

### Fund 8 – Schnellstart prüft Effekte-Lautstärke
- **Geändert:** Neue Prüfzeile „Effekte-Lautstärke nicht auf 0“ mit Knopf „Auf 50 % setzen“.
- **Nachweis:** In der Testkopie mit Effekte-Lautstärke 0 zeigt die Liste jetzt ✗ bei dieser Zeile.

### Fund 9 (neu) – „Fertig“ nach „Alle fehlenden erzeugen“ löste einen Fehler aus
- **Was ging schief:** Wenn „Alle fehlenden erzeugen“ fertig war, wurde die Schluss-Meldung fälschlich als Einzelmeldung behandelt. Es gab einen Fehler im Hintergrund, die Liste wurde nicht neu geladen, die Statuszeile und die Meldung „x Varianten erzeugt“ blieben aus.
- **Wann:** Jedes Mal am Ende von „Alle fehlenden erzeugen“ oder „Alle ⚠ neu“.
- **Entdeckt:** Beim Nachweis für Fund 5 (zwei Fehler im Lauf). Ursache gemessen: `refresh` wurde mit „nichts“ aufgerufen. Dazu schreibt das Programm Fehler der Sprachbausteine jetzt in `stimme\fehler.log` und zeigt sie an.
- **Nachweis:** Danach steht die Statuszeile „4 Zeilen, davon 4 mit allen 3 Varianten …“, die Meldung „12 Varianten erzeugt“ kommt und es gibt keinen Fehler.

## Deine Entscheidungen zu den Vermutungen, umgesetzt

- **Bots nicht in der Top 10:** Im Endbild stehen nur echte TikTok-Zuschauer (Konto-Schlüssel ist eine lange Zahl). Bots, Simulation und Testnamen erscheinen nicht. Gibt es keinen echten Spieler, bleibt die Länderliste. Neuer Schalter in Tab 1: „Auch Bots und Test-Spieler in der Top 10 zeigen (zum Ausprobieren)“. In der Konto-Liste in den Einstellungen sind Bots mit „(Bot/Test)“ markiert.
  - Nachweis: Mit Schalter aus steht nur der echte Spieler auf der Rückseite der Liste, mit Schalter an erscheinen 10 Einträge.
  - **Achtung:** Hat ein echter Zuschauer keine Nummer (selten), zählt er als Test-Spieler und fehlt in der Top 10.
- **Weihnachtsmann ohne Bild:** Fehlt die Bilddatei des Schlittens, fliegt jetzt ein Schlitten-Symbol (🛷) mit Glitzerspur durchs Bild, das Ereignis läuft normal weiter, die Punkte gehen wie gewohnt ab. Dein eigenes Bild ersetzt es, sobald du eins einsetzt.
- **Neuer Ordner für die Einstellungen:** Die Einstellungsdatei liegt jetzt in `einstellungen\config.json` im Programmordner (neben `stimme`, `konto`, `export`). Beim ersten Start wird die bisherige Datei dorthin kopiert, egal wo das Programm sie bisher gelesen hat. In `export\einstellungen.json` steht jetzt auch der genaue Pfad.
  - Nachweis: Alte Config mit Markierung `FROM-OLD-PLACE` wurde beim ersten Start in den neuen Ordner kopiert, neue Änderungen landen dort, die alte Datei bleibt unberührt.

## Zu deiner Frage: „teilweise geschriebene Tondateien“ und „Rechenzeit der Tonhöhen-Angleichung“

- **Teilweise geschriebene Tondateien:** Die gespeicherten Töne wurden direkt in ihre endgültige Datei geschrieben. Wird das Programm genau dabei beendet (Absturz, Stromausfall, Spiel schließen), kann ein abgeschnittener Ton liegen bleiben, den das Programm später als „fertig“ benutzt. Das hört man dann als abgeschnittenes Wort im Spiel. Ausgelöst habe ich es nicht. Behoben ist es trotzdem: Töne werden jetzt wie die Dateien oben erst in eine Hilfsdatei geschrieben und dann umbenannt. Nach allen Schreibvorgängen im Test lag keine Hilfsdatei mehr herum.
- **Rechenzeit der Tonhöhen-Angleichung:** Jetzt gemessen: Die Tonhöhen-Analyse braucht etwa 86 Millisekunden für einen 2-Sekunden-Ton (5 Mal: 433 ms). Sie läuft bei jeder Begrüßung für jeden Teil, aber nur wenn „Tonhöhe leicht angleichen“ an ist, und im Hauptprogramm, nicht im Spiel selbst. Bei einer Begrüßung mit drei Teilen sind das etwa 0,2 bis 0,3 Sekunden Rechenzeit. Das ist spürbar, aber kein Problem für die Bildrate. Ich habe daran nichts geändert; sag Bescheid, wenn du sie ausgeschaltet lassen willst oder ich sie beschleunigen soll (die Analyse einmal beim Erzeugen speichern statt bei jedem Abspielen).

## Was ich NICHT prüfen konnte

- Alles mit der echten Stimme, Hörbares und das echte Aussehen der Einblendungen.
- Echte TikTok-LIVE-Verbindung, Maus-Bedienung der Oberfläche, die Android-App.
- Die Wirkung der Wolkenliste auf dem Bildschirm.
- Dein echtes Programm: ich habe es nicht gestartet. Die Meldungen über wiederhergestellte Dateien kommen nur, wenn wirklich eine Datei beschädigt ist.
