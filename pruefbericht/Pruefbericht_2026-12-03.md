# World Rise – Prüfbericht vom 3.12.2026

Prüfer: Claude Code · Ausgangsstand: Build 126

## Kurzfassung

- **8 Fehler bestätigt und im Quellcode behoben.**
- **Noch nicht in deinem Programm:** nichts installiert, keine neue Handy-App, nichts committet. Dafür brauche ich dein „Bau“.
- **Das war keine Vollprüfung.** Gründlich geprüft sind die Einstellungen des PC-Fensters und die zuletzt gebauten Funktionen. Große Teile des Spiels nicht (siehe letzter Abschnitt).
- Alle Tests liefen unsichtbar und stumm, mit eigenen Testordnern. Inworld wurde durch eine Attrappe ersetzt, dein Schlüssel wurde nicht benutzt.

## Behobene Fehler (Schwerstes zuerst)

### 1. Neuer Name: Begrüßung konnte still wegfallen
- **Was:** Scheitert die Aufnahme eines neuen Namens bei Inworld, sprach niemand die Begrüßung.
- **Wann:** „Ansagen aus Aufnahmen“ und „Neue Namen automatisch aufnehmen“ an, Inworld meldet einen Fehler.
- **Warum:** Das Programm meldete „erledigt“, bevor die Aufnahme da war. Die alte Stimme kam nicht mehr zum Zug.
- **Geändert:** Bei einem Fehler übernimmt die alte Stimme (`voice.js`).
- **Nachweis:** Attrappe liefert Fehler 500. Danach meldet das Programm „die alte Stimme übernimmt“ und versucht den alten Sprachserver. Im Test lief kein Server, hörbar war also nichts.

### 2. Inworld-Kosten, obwohl nichts zu hören war
- **Was:** Neue Namen wurden bezahlt aufgenommen, obwohl das Spiel den Ton verwarf.
- **Wann:** AI Moderator an und beide Aufnahme-Haken gesetzt.
- **Warum:** Der Moderator schaltet die alte Stimme stumm, die Aufnahme wusste davon nichts.
- **Geändert:** Bei eingeschaltetem Moderator wird nichts aufgenommen.
- **Nachweis:** Moderator an: vorher 1 bezahlte Anfrage, jetzt 0. Gegenprobe Moderator aus: weiterhin 1.

### 3. Ländereinleitung fehlte still in der neuen Stimme
- **Was:** War nur der Ländername aufgenommen, kam nur der Name. Der Haken verspricht „fehlt eine Aufnahme, spricht die alte Stimme“.
- **Wann:** Neue Stimme an, Einleitungen noch nicht aufgenommen (zum Beispiel neu angelegte Zeile).
- **Geändert:** Fehlt die Einleitung, übernimmt für diese Ansage die alte Stimme.
- **Nachweis:** Nur Name aufgenommen: vorher Name allein, jetzt geht die Ansage nicht mehr an die neue Stimme. Beides aufgenommen: weiterhin Einleitung und Name.

### 4. Overlay-Fenster kam nach dem Neustart nicht wieder
- **Was:** Das Programm soll es wieder öffnen, tat es aber nie.
- **Wann:** Overlay war beim Beenden offen.
- **Warum:** Beim Schließen des ganzen Programms wurde „Overlay aus“ gespeichert.
- **Geändert:** Beim Beenden wird das nicht mehr gespeichert (`main.js`).
- **Nachweis:** Eingeschaltet, Spielfenster geschlossen, neu gestartet: vorher aus, jetzt an. Gegenprobe von Hand ausgeschaltet: bleibt aus.

### 5. Lange Begrüßung blockierte die Ländernamen im Andrang
- **Was:** Eine laufende Begrüßung sollte bei Andrang abbrechen, lief aber zu Ende.
- **Warum:** Der Abbruchbefehl traf ins Leere (die Begrüßung hatte keine Kennung).
- **Geändert:** Kennung ergänzt (`src/game.js`).
- **Nachweis:** Künstliche 20-Sekunden-Begrüßung, 9 wartende Länder: vorher 20 s gespielt, jetzt nach 5,9 s abgebrochen. Gegenprobe 2 Länder: weiterhin 20 s.

### 6. Aufgenommene Bot-Namen wurden teils nie benutzt
- **Was:** Namen mit Großbuchstaben mitten im Wort („McKenzie“, „DJ Max“) wären bezahlt, aber nie abgespielt worden.
- **Warum:** Aufnahme und Abfrage schrieben den Namen unterschiedlich groß.
- **Geändert:** Groß- und Kleinschreibung zählt beim Wiederfinden nicht mehr (`newvoice.js`).
- **Nachweis:** „McKenzie“, „DJ Max“, „Anna“ werden gefunden, ein nicht aufgenommener Name nicht. Deine jetzigen 20 Bot-Namen waren nicht betroffen.

### 7. Stimmwechsel während der Aufnahme mischte zwei Stimmen
- **Wann:** Während „Sätze jetzt aufnehmen“ lief, wurde die Stimme umgestellt.
- **Geändert:** Ein Durchlauf behält die Stimme vom Start.
- **Nachweis:** Wechsel nach dem ersten Satz: vorher 2 Sätze in der alten und 2 in der neuen Stimme, jetzt alle 4 in der Startstimme.

### 8. Handy: Schnellwörter verschwanden
- **Was:** Von mehr als 14 eingegebenen Wörtern wurde der Rest ohne Hinweis gelöscht.
- **Geändert:** Alle bleiben, die Zeile lässt sich wischen (`tools/mobile/index.html`).
- **Nachweis:** 16 eingegeben: vorher 14 gespeichert, jetzt 16. Keine Skriptfehler.

**Ein eigener Patzer unterwegs:** Meine erste Änderung zu Punkt 8 hat die OK-Taste der Schnellwörter lahmgelegt. Ich habe das vor den Nachweisen bemerkt und berichtigt.

## Was weiterhin funktioniert (nachgeprüft)

- Alle geänderten Hauptdateien bestehen die Syntaxprüfung, der Bau meldet keine Warnungen.
- Start und Verstellen von 336 Feldern im Einstellungsfenster: keine Fehlermeldungen.
- Aufnehmen mit der Attrappe: jeder Satz nur einmal angefragt, danach aus der Datei.
- Handy-Teil: Länderansagen werden bis zum Ende gesprochen. Der Andrang-Test mit mehr als 5 Wartenden wurde nach der Behebung nur über Punkt 5 geprüft.

## Zum Entscheiden (nicht angefasst)

1. **Handy-Demo überschreibt deine Einstellung (bestätigt).** Demo-Geschenke ausgeschaltet und auf 3 % gestellt: Beim Start der Demo stehen sie wieder auf „an, 10 %“. Das war so gebaut. Vorschlag: deine Einstellung gelten lassen.
2. **Demo-Einstellungen werden am PC nicht gespeichert (gemessen).** Tempo, Geschenke, Monsterwunsch und Lieblingsland stehen nach jedem Neustart auf Standard. Möglicherweise Absicht. Speichern?
3. **Neue Zuschauernamen kosten ohne Obergrenze je Name** (nur das Tageslimit des Moderators gilt), wenn die Automatik an ist. Eigene Grenze gewünscht?
4. **Vermutung, nicht ausgelöst:** Die Anzeige „Endbild, nächste Runde in … Sekunden“ könnte bei ausgeschaltetem Auto-Start nicht stimmen, weil dann gewartet wird.
5. **Vermutung, nicht ausgelöst:** Wird im Einstellungsfenster etwas verstellt, bevor die gespeicherten Einstellungen geladen sind, könnten Standardwerte gespeichert werden.
6. **Reste:** Im Ordner `tools` liegen alte Bauskripte (`pack-build95/96/105/106.cjs`). Am Handy fehlt die Datei `buildinfo.json`, deshalb zeigt es keine Versionsnummer.

Absichtlich nicht gespeichert und daher kein Fehler: die Werte der neuen Top-Länder-Liste (erst mit Bestätigen-Knopf), Test- und Suchfelder. Die Bildqualität ist eine reine Handy-Einstellung.

## Nicht geprüft

- **Spielablauf:** Punkte, Konten, Rundenende, Siegerehrung, Monster, Rad, Ereignisse, Duell, Titel- und Abschlussbilder.
- **TikTok-Verbindung** und echte Geschenke (braucht ein laufendes LIVE).
- **Echtes Inworld** (Format, Klang, Kosten) und **echter alter Sprachserver**.
- **Ton hörbar** und **das Handy selbst**: nur der Handy-Teil am PC.
- **Ob jede Einstellung im Spiel sofort wirkt.** Geprüft ist nur Speichern und Laden im Einstellungsfenster, nicht die Wirkung jeder einzelnen, auch nicht bei langsamem oder fehlgeschlagenem Laden.
- **Datenverlust** bei Spielerkonten, Statistik, Verlauf und Sicherungen.
- Handy-Einstellungen nach einem App-Neustart.
- Das fertige Windows-Paket mit diesen Änderungen (noch nicht gebaut).

## Nächste Schritte

1. Du schreibst „Bau“: Windows-Paket und Handy-App bauen, prüfen, committen.
2. Danach selbst ansehen: Overlay einschalten, Programm schließen, neu starten. Das Overlay muss wieder da sein.
3. Optional ein zweiter Prüfdurchgang für Spielablauf und Spielerdaten.
