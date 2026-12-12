# World Rise – Prüfbericht vom 13.12.2026

Prüfer: Claude Code · Ausgangsstand: Build 150 · Quellstand nach der Prüfung: geändert, Nachtrag: **als Build 151 gebaut und eingecheckt**

## Kurzfassung

- **11 Fehler wirklich ausgelöst und im Quellcode behoben**, dazu eine Warnung des Compilers beseitigt.
- **Seit Build 151 in deinem Programm** (installiert, noch nicht von dir gestartet). Die Handy-App ist noch die alte.
- **Das war keine Vollprüfung.** Gründlich: Stimme und Moderator, Einstellungsfenster, Länder-Erkennung, die Aufnahmen für das Handy. Große Teile des Spiels nicht (siehe letzter Abschnitt).
- Alle Tests liefen in unsichtbaren, stummen Kopien mit eigenen Testdaten. Inworld und TikTok waren nachgebaut. Dein Schlüssel wurde nicht benutzt, deine Dateien wurden nicht verändert.

## Behobene Fehler (Schwerstes zuerst)

### 1. Punkte gingen ins falsche Land
- **Was ging schief:** Wer den vollen Namen „Democratic Republic of the Congo“ tippte, gab der *Republik* Kongo Punkte. „South Georgia and the South Sandwich Islands“ zählte für Georgien, „Heard Island and McDonald Islands“ für Island. Sechs amtliche Namen wurden gar nicht erkannt.
- **Wann:** Bei Ländernamen aus mehr als vier Wörtern. Außerdem bei vielen Namen auf Hindi und Bengalisch.
- **Warum:** Das Spiel sah sich höchstens vier Wörter am Stück an und nahm dann den kürzeren Teil. Bei Hindi und Bengalisch warf es die Vokalzeichen weg.
- **Geändert:** Alle Wörter zählen, die Vokalzeichen bleiben (`src/game.js`).
- **Nachweis:** Ich habe jeden Namen jedes Landes durch die Erkennung des Spiels geschickt. Falsche Zuordnungen vorher 80, jetzt 6. Nicht erkannte Namen (Name, Englisch, Deutsch) vorher 6, jetzt 0. Im laufenden Testspiel nennt der Moderator für den Kongo-Satz jetzt die Demokratische Republik. Gegenproben (Germany, ❤️Germany, Flaggen-Zeichen, GER, Niger, Nigeria, Dominica, „hello“, „mon“) stimmen.
- **Die 6 übrigen** sind Namen, die wirklich doppeldeutig sind (zum Beispiel „Saint-Martin“, vietnamesisch „Nga“).

### 2. „0 = nie löschen“ löschte nach 7 Tagen
- **Was ging schief:** Gespeicherte Spielverläufe verschwanden, obwohl das Fenster „0 = nie“ verspricht.
- **Wann:** Im Feld „Tage“ beim Spielverlauf stand 0.
- **Warum:** Das Programm hielt die 0 für „nichts eingetragen“ und nahm 7.
- **Geändert:** 0 gilt als 0 (`main.js`).
- **Nachweis:** Testspiel, 10 Tage alt, mit Geschenk. Bei 0: vorher gelöscht, jetzt da. Bei 30: da. Bei 7: gelöscht, wie gewollt.
- **Dich betraf es nicht:** Bei dir steht 7.

### 3. Deutscher Satz verschwand beim Korrigieren des englischen
- **Was ging schief:** Du änderst im englischen Satz ein Wort und drückst „Änderungen übernehmen“. Danach ist das deutsche Feld leer, und auf Deutsch sagt der Moderator diesen Satz nicht mehr.
- **Wann:** Bei jedem Standardsatz, dessen deutschen Text du nicht selbst geändert hattest.
- **Warum:** Die deutsche Fassung hängt am englischen Wortlaut und wurde beim neuen Wortlaut nicht mitgespeichert.
- **Geändert:** Sie wandert mit (`moderator-ui.js`).
- **Nachweis:** Vorher nach dem Übernehmen leer, jetzt unverändert. Ein nicht angefasster Satz behält seinen Text.

### 4. Kein Dank für neue Follower, sobald der Inworld-Moderator an ist
- **Was ging schief:** Bei einem echten Follow blieb es still, obwohl der Folgen-Dank eingeschaltet ist.
- **Wann:** Inworld-Moderator an, egal welche Sprache. **Das ist deine jetzige Einstellung.**
- **Warum:** Der Dank wurde wie eine Begrüßung behandelt, und Begrüßungen übernimmt der Moderator selbst. Für Follows hat er aber keinen eigenen Satz.
- **Geändert:** Der Dank wird wieder gesprochen (`voice.js`).
- **Nachweis:** Nachgebauter Follow. Moderator an, Englisch und Deutsch: vorher still, jetzt kommt der Dank. Moderator aus: wie vorher.
- **Du wirst das merken:** Nach Follows hörst du jetzt einen Satz. Er wird einmal mit der neuen Stimme aufgenommen. Abschalten geht beim Folgen-Dank.

### 5. Bot-Folgen-Dank auf Deutsch blieb still, obwohl „gesprochen“ gemeldet wurde
- **Was ging schief:** Die Statuszeile sagte „Folgen-Dank für Bot“, zu hören war nichts.
- **Wann:** Moderator auf Deutsch, Bot-Folgen-Dank an.
- **Warum:** Name und Dank waren zu einem Ton zusammengeklebt, für den es keinen deutschen Text gab.
- **Geändert:** Auf Deutsch werden Name und Dank als zwei deutsche Teile gesprochen (`voice.js`). Die Meldung „die alte Stimme übernimmt“ erscheint nur noch, wenn das stimmt.
- **Nachweis:** Vorher keine Ausgabe, jetzt „Lena!“ und „Danke, dass du dem Kanal folgst!“. Englisch und Moderator aus: wie vorher.

### 6. Handy auf Deutsch: alte englische Aufnahmen, neue fehlten
- **Was ging schief:** Beim Packen für das Handy kamen für Länder ohne deutsche Aufnahme die alten englischen mit. Ein Land, das nur eine neue deutsche Aufnahme hatte, fehlte ganz.
- **Wann:** Beim nächsten Bau der Handy-App mit Moderator auf Deutsch.
- **Warum:** Das Packen ging einen anderen Weg als das Spiel am PC. Die Korrektur aus Build 150 fehlte dort.
- **Geändert:** `tools/pack-voice.js`.
- **Nachweis:** Künstlicher Datenordner. Vorher: Frankreich mit alter Aufnahme dabei, Deutschland mit neuer fehlte. Jetzt umgekehrt.

### 7. Lange eigene Sätze: falsche Meldung und abgeschnittene Neuaufnahme
- **Was ging schief:** „▶ Anhören“ sagte „noch nicht aufgenommen“, obwohl der Satz aufgenommen war. „↻ Neu“ nahm nur die ersten 80 Zeichen auf, bezahlt, und meldete „Neu aufgenommen“.
- **Wann:** Begrüßungen oder Einleitungen mit mehr als 80 Zeichen.
- **Warum:** Zwei Stellen kürzten den Text, die Aufnahme selbst nicht.
- **Geändert:** Es wird nicht mehr gekürzt (`main.js`).
- **Nachweis:** Satz mit 116 Zeichen: vorher Meldung und 80 Zeichen, jetzt spielt er und wird mit 116 Zeichen neu aufgenommen.

### 8. Gespeicherte Stimme des alten Sprachservers ging verloren
- **Was ging schief:** Die Auswahl war nach einem Neustart leer, und beim nächsten Verstellen wurde „leer“ gespeichert.
- **Wann:** Bei einer Stimme, die nur dein Server kennt und die nicht in der eingebauten Liste steht.
- **Warum:** Für sie gab es beim Laden keinen Listeneintrag.
- **Geändert:** Der Eintrag wird ergänzt (`control.js`).
- **Nachweis:** Erfundene Stimme „en-Zoe_woman“: vorher leer gespeichert, jetzt erhalten. Eine normale Stimme: wie vorher.

### 9. Lange Ländernamen wurden mitten im Wort abgeschnitten
- **Was ging schief:** Der Moderator sagte „Federated States of Micr“. Das wurde zusätzlich neu bei Inworld bezahlt, obwohl der ganze Name schon aufgenommen sein kann.
- **Wann:** Bei 13 Ländern mit mehr als 24 Zeichen, auf Englisch.
- **Warum:** Die Kürzung für Zuschauernamen galt auch für Länder.
- **Geändert:** `src/moderator.js`.
- **Nachweis:** Vorher „…of Micr“, jetzt „…of Micronesia“.

### 10. „Alles neu aufnehmen“ nannte falsche Zahlen
- **Was ging schief:** Nach einem Abbruch fragte das Fenster nach „Alle 741 Teile“, aufgenommen wurde nur der Rest. Die Kosten waren eine fest eingetragene Schätzung.
- **Geändert:** Die Nachfrage nennt jetzt die wirkliche Zahl der Teile und Zeichen und sagt, wenn sie nur fortsetzt. Die Abbruchmeldung sagt dazu, dass das Fortsetzen nur bis zum Schließen des Programms geht (`moderator-ui.js`, `newvoice.js`).
- **Nachweis:** Nach Abbruch bei 20: „noch 714 von 734“, aufgenommen wurden 714. Ein voller deutscher Durchlauf nennt 14.306 Zeichen (mit Teststand, ohne deine eigenen Namen).

### 11. Kuh-Ton bei „0 Sekunden“ kam erst nach 2 Sekunden
- **Geändert:** 0 gilt als 0 (`src/game.js`).
- **Nachweis:** Abstand zwischen Anflug und Ton vorher 2,3 s, jetzt 0,3 s. Bei 4 s: weiterhin 4,0 s.

### Warnung des Compilers
Ein Eintrag stand in `src/game.js` doppelt da, beide gleich. Einer ist entfernt. Der Bau meldet keine Warnung mehr. Am Verhalten ändert sich nichts.

## Was weiterhin funktioniert (nachgeprüft)

- 214 Einstellungsfelder verstellt, neu gestartet: alle unverändert.
- 15 Reiter angeklickt, in keinem Testlauf eine Skript-Fehlermeldung.
- Die früheren Testläufe zum Moderator (Deutsch, Countdown, Abbruch und Fortsetzen, Schalter, Diagnose) sind alle grün.

## Zum Entscheiden (nicht angefasst)

1. **„+ Satz hinzufügen“ ist bei der Begrüßung neuer Zuschauer gesperrt (im Code gesehen).** Grenze im Fenster: 12 Sätze, Standard dort: schon 12. Vorschlag: Grenze auf 30.
2. **Vermutung: Eigene Sätze der Sprachbausteine ohne deutschen Text** spricht die deutsche Stimme auf Englisch. Vorschlag: auslassen oder deutlich anzeigen.
3. **Vermutung: Handy**, eine Einleitung, die nur eine neue Aufnahme hat (keine alte), fehlt dort.
4. **Vermutung (seit dem 3.12. offen):** Wird im Fenster etwas verstellt, bevor die Einstellungen geladen sind, könnten Standardwerte gespeichert werden. Ich konnte das nicht auslösen.
5. **Seit dem 3.12. offen:** Demo-Einstellungen (Handy überschreibt sie, der PC speichert sie nicht).
6. **Reste:** vier alte Bauskripte `tools/pack-build95/96/105/106.cjs`. Löschen nur mit deinem Ja.

## Was ich NICHT prüfen konnte

- **Das fertige Windows-Programm:** Im gepackten Build sind nur Start, Stimmenwahl, Test-Knopf und Neustart geprüft. Die 11 Behebungen wurden am Quellstand nachgewiesen.
- **Echtes Inworld** (Klang, Kosten, deutsche Stimmen) und der **alte Sprachserver**.
- **Echtes TikTok LIVE** mit echten Follows und Geschenken.
- **Hörbarer Ton und sichtbares Fenster:** Alle Testkopien waren stumm und unsichtbar. Ich habe geprüft, was ans Spiel geschickt wird, nicht wie es klingt oder aussieht.
- **Das Handy selbst:** Nur das Packen der Aufnahmen am PC.
- **Ob jede der 214 Einstellungen im Spiel wirkt:** Geprüft ist Speichern und Laden, die Wirkung nur dort, wo oben ein Fehler steht.
- **Spielablauf:** Rundenende, Siegerehrung, Monster, Glücksrad, Duell, Statistik, Punktekonten, Wiederherstellung beschädigter Dateien.
- **Dateiauswahl-Fenster** (Bilder, Töne, Musik hinzufügen).

## Nächste Schritte

1. Selbst hören: ein Follow-Dank, ein langer Ländername, ein Land auf Deutsch.
