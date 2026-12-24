# KNOWN_ISSUES – World Rise

Stand: Commit `cd18cc1`, 22.11.2026. Dieses Dokument **beschreibt nur**, es wurde nichts am Programmcode geändert. Sicherheit: **gemessen** = wirklich ausgeführt/beobachtet, **aus Code gelesen** = nicht ausgelöst, **unbekannt** = nicht prüfbar.
Bereits behobene Fehler (Prüfbericht 22.11.2026, Funde 1–9) stehen in `pruefbericht/Pruefbericht_2026-11-22.md` und `…_Behebung.md`, nicht hier. Ältere Prüfung: `pruefung/Pruefbericht-2026-11-19.md` (dort genannte Punkte hier **nicht** erneut geprüft).

## A. Bekannte Fehler und Auffälligkeiten
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| K-01 | **(Stand 23.11.2026, teilweise erledigt)** `konto/` steht jetzt in `.gitignore` und ist aus dem Git-Index entfernt. Die Datei steckt noch in drei früheren Commits; Inhalt: nur Test- und Botnamen, Repository auf GitHub privat. Kein Handlungsbedarf, solange das so bleibt. *Ursprünglicher Befund:* **Datenschutz:** `konto/konto.json` (Zuschauernamen und Punkte) ist im Git verfolgt und mit dem Remote `origin` synchron (`git status -sb`: nicht voraus). Ob das Repository privat oder öffentlich ist, ist unbekannt. | `.gitignore` (kein Eintrag `konto/`), `git ls-files konto` | gemessen (Git); Sichtbarkeit des Repositorys **unbekannt** |
| K-02 | **(erledigt 23.11.2026)** `einstellungen/` und `spielverlauf/` stehen in `.gitignore`. *Ursprünglicher Befund:* **Datenschutz:** `einstellungen/` (enthält `config.json` mit dem TikTok-Namen im Schlüssel `user`) fehlt in `.gitignore`; sobald die gepackte exe den Ordner im Projektordner anlegt, würde `git add -A` ihn mitnehmen. Der Ordner existiert im Projektordner noch nicht (nur in Testordnern erzeugt). | `.gitignore`, `main.js: cfgFile` | aus Code gelesen |
| K-03 | Tote Schnittstelle: `ipcMain.handle('voice:keepTake')` ruft `voice.keepTake`, das nicht mehr existiert (Aufruf würde einen Fehler werfen); `preload.js: voiceKeepTake` ist dazu da. In der Oberfläche gibt es keinen Aufruf mehr („Behalten“ entfernt). | `main.js` (`voice:keepTake`), `preload.js` | gemessen (Skript: `keepTake` fehlt in den Exporten von `voice.js`); Aufruf nicht ausgelöst |
| K-04 | Die Schnittstelle `window.api` wurde für die Sprache und das Konto erweitert (`voiceIntro`, `kontoLoad`, `kontoSave`, `voiceHello`, `onVoiceLib`, `onDataNotice`, `voiceOpenBotFolder` …), `tools/mobile/mobile-api.js` (Android-Ersatz) enthält davon nichts (0 Treffer für „voice“). Die Aufrufe im Spiel stehen meist in `try/catch`, `voicelib.js` nicht. | `tools/mobile/mobile-api.js`, `voicelib.js` | aus Code gelesen; Android **nicht** geprüft |
| K-05 | Echte Spieler ohne numerische TikTok-ID (Rückfall-Kennung `displayId`/`uniqueId`/Name in `main.js`) gelten als „Test“ und erscheinen nicht in der Top 10 des Endbilds. | `src/game.js: isRealKey`, `main.js: CHAT-Handler` | aus Code gelesen |
| K-06 | Länder-Einleitungen (Reiter „Länder-Einleitung“) sind nur nutzbar, wenn die Länder-Namen als `cn-<id>`-Töne vorhanden sind; eine Oberfläche dafür gibt es nicht (nur Vorab-Erzeugung im Wartezustand über „Länder sprechen“ und `voice:pregen`). Halbfertig laut Oberflächentext („Die Ländernamen selbst kommen später“). | `voice.js: country`, `voicelib.js` (Tab `cintro`) | aus Code gelesen |
| K-07 | Weihnachtsmann-Ende (`specialBegin`) rechnet mit `window.innerWidth` und 235 px/s; in der Spiel-Fläche arbeitet `hitfx.js` mit eigenen Größen (`W`). Ob beides übereinstimmt, wurde nur in der kleinen Testkopie (471 px breit) gemessen (4,3 s). | `src/game.js: specialBegin`, `src/hitfx.js: santa` | gemessen (Testkopie), echte Fenstergröße **unbekannt** |
| K-08 | Es gibt keinen Schutz, wenn zwei Sonderereignisse oder Monster-Ankündigungen sich überlappen: `specT` wird überschrieben, die Einblendungen kommen erst am Ende des letzten zurück. | `src/game.js: specialBegin` | aus Code gelesen |
| K-09 | Der Programm-Standardordner der Einstellungen (`%APPDATA%\WorldRise\config.json`) enthielt am 22.11. nur eine 522-Byte-Datei vom 18.11., obwohl die laufende Fassung 159 Einstellungen kannte. Woher die echte Fassung gelesen wurde, blieb ungeklärt; seit `cd18cc1` wird nach `einstellungen\config.json` migriert. | `main.js: cfgFile` | **unbekannt** (Ursache), Migration gemessen mit Testprofil |

## B. Tote Reste / ungenutzte Teile
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| K-10 | Der Ordner `stimme/auswahl/` aus der früheren Einleitungs-Speicherung wird nicht mehr gelesen (im Projektordner nicht vorhanden; bei anderen Installationen möglich). | früher `voice.js: introDir` (entfernt) | aus Code gelesen |
| K-11 | `stimme/test` heißt „Test“, enthält aber inzwischen die **echt benutzten** Bot-Namen (`g4-…`) und die Varianten; bei jedem Aufräumen daran denken. | `voice.js: testDir/varDir` | aus Code gelesen |
| K-12 | `src/game.js` beginnt mit einem Byte-Order-Mark. | `src/game.js` Zeile 1 | gemessen (Dateikopf) |
| K-13 | Vorschaubilder `preview/` (70 Dateien) und `pruefung/` sind im Git, werden aber nicht ins Programm gepackt (`--ignore`). | `package.json` (pack) | gemessen |

## C. Veraltete Dokumentation
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| K-14 | `README.md` nennt zwei Fenster (es gibt drei: Overlay), erwähnt `Spiel starten.cmd`, die Datenordner (`konto`, `einstellungen`, `stimme`, `export`) und die Sprachfunktion nicht. | `README.md` | gemessen (Datei gelesen) |
| K-15 | Tooltip/Hinweistexte im Einstellungsfenster, die auf frühere Aufteilungen zeigen, wurden im Prüfdurchlauf nur stichprobenhaft geprüft („oben/unten“-Hinweis im Abschnitt „Aufräumen“, Hinweis `voiceNameCount`). | `control.html` | aus Code gelesen, stichprobenhaft |

## D. Fragile Stellen
| ID | Befund | Ort | Sicherheit |
|---|---|---|---|
| K-16 | **Einmalige `ctl`-Sendungen** beim Laden des Einstellungsfensters gehen verloren, wenn das Spiel noch nicht bereit ist. Beispiele, die inzwischen abgesichert sind: Wolkenliste (`cloudOff`), `opts`. Neue Sendungen ohne Wiederholung bei „ready“ haben dasselbe Risiko. | `control.js: gameReady`, `src/game.js: api.onCtl` | gemessen (Fehler in der Konsole, behoben) |
| K-17 | `overlay.html` hat keine Content-Security-Policy (Spiel und Einstellungen haben eine). | `overlay.html` | gemessen (Zählskript) |
| K-18 | Sehr große Einzeldateien (`src/globe.js` 227 KB, `control.js` 167 KB, `src/game.js` 138 KB, `voice.js` 68 KB) mit vielen Zuständen auf Modulebene; Änderungen haben leicht Nebenwirkungen. | siehe Pfade | gemessen (Größen) |
| K-19 | `voicelib.js`/`konto.js` greifen auf Globale aus `control.js` zu (`toast`, `busyRun`, `DEMO_USERS`, `cfgReady`); Ladereihenfolge in `control.html` darf nicht verändert werden. | `control.html` Z. 940–942 | aus Code gelesen |
| K-20 | Der Testmodus des Programms (Haken `window.__wr`, Likes-Wartebild aus) hängt allein an Umgebungsvariablen; wer `WR_DATADIR` im Alltag setzt, hat ihn an. | `preload.js: testMode` | aus Code gelesen |
| K-21 | Tests ohne `WR_DATADIR` und ohne `--user-data-dir` schreiben in die echten Datenordner (frühere Vorfälle laut Projektgedächtnis des Betreibers: Editor-Tests überschrieben echte Dateien). | Testverfahren | aus Notizen, nicht erneut ausgelöst |
| K-22 | `buildinfo.json` ist im Git und ändert sich bei jedem Build (51 von 176 Commits enthalten sie; zusätzliche „Build-Stempel“-Commits). | `tools/stamp.js` | gemessen (`git log --name-only`) |
| K-23 | Doppelte Wege (Begrüßung ganze Sätze/Bausteine, Länder `c-`/`cn-`, zwei Punktesysteme, Top-10 an zwei Stellen) – siehe DECISIONS.md, Abschnitt Einschränkungen. | siehe dort | aus Code gelesen |

## E. Performance
| ID | Befund | Sicherheit |
|---|---|---|
| K-24 | Tonhöhen-Analyse (`analyze` in `voice.js`): 86 ms für einen synthetischen 2-s-Ton, 5 Durchläufe 433 ms; läuft bei jedem Abspielen im Hauptprozess, wenn `voicePitch` an ist (Standard aus). | gemessen (Node, synthetischer Ton) |
| K-25 | Zuschneiden von 60 Zwei-Sekunden-Tönen: 44 ms; Störprüfung `badSound` je Ton 1 ms (frühe Rückgabe bei Tönen, die nichts melden – für echte Sprache **nicht** gemessen). | gemessen (synthetisch) |
| K-26 | Bildrate, Grafikspeicher mit laufendem Sprachserver, Dauerlauf über Stunden: nicht gemessen; das Programm enthält dafür `tools/bench.js` und den Block „Bildrate (FPS)“. | **unbekannt** |
| K-27 | Nur-Ton-Modus: 0 WebGL-Zeichenaufrufe in 2 s (Testkopie). | gemessen |
| K-28 | Die Schnellstart-Prüfliste fragt alle 12 s Server und Bibliothek ab (`voice:intro 'lib'` je Tab, liest und zuschneidet alle Töne der Bibliothek); bei sehr großen Bibliotheken nicht gemessen. | aus Code gelesen |

## F. Testlücken
- Keine automatischen Tests, keine CI (K-29, gemessen). Alle Prüfungen vom 22.11. liefen mit Wegwerf-Skripten (nicht im Repository).
- Nicht getestet: echte TikTok-Verbindung, echte Sprachstimme (Güte der Störerkennung, Klang, Zusammensetzen der drei Teile), Maus-Bedienung (Ziehen von Blöcken/Reglern, Fensteranordnung beim Start), Android, Dauerbetrieb, Updates über `dist-next`/`dist-old`, `Spiel starten.cmd`, `tools/bench.js`, Karten-Neuaufbau (`tools/build_*`), Blender-Skripte.

## G. Randfälle
- Namen mit Emojis/Sonderzeichen werden für die Stimme bereinigt; ein rein aus Emojis bestehender Name wird zu „new friend“ bzw. leer (`cleanName`). [Code]
- Rosen-Serien kommen als Gesamtmenge (`main.js: roseStreaks`); ein Abbruch mitten in der Serie bucht die bisher gezählte Menge. [Code]
- Die Konto-Datei kann bei 1000en Spielern groß werden; sie wird bei jeder Änderung vollständig neu geschrieben (2,5 s Verzögerung). [Code]
- Das Statistik-Protokoll der Sprache `stimme/protokoll.txt` wird bei 2 MB zu `.alt` rotiert. [Code]

## H. TODO/FIXME
Im Programmcode (`main.js`, `voice.js`, `control.js`, `voicelib.js`, `konto.js`, `safefile.js`, `preload.js`, `src/`, `tools/*.js`, HTML-Dateien) gibt es **keine** `TODO`-, `FIXME`-, `XXX`- oder `HACK`-Marker [gemessen, `grep`]. Eine Backlog-Datei gibt es nicht; offene Wünsche des Betreibers stehen nur in der Unterhaltung (zuletzt: Ländernamen-Bausteine „kommen später“, bestimmtes Monster per Chat-Befehl, Bots geben Geschenke, Ausblenden weiterer Einblendungen am Rundenende).

## I. Neu seit 23.11.2026 (Builds 63 bis 66)
- **`dist-old` war nicht verschiebbar (erledigt 30.11.2026):** `Spiel starten.cmd` brach am 23.11. mit „Zugriff verweigert“ ab, weil `dist-old` nicht umbenannt werden konnte. Nach einem weiteren Neustart des PCs ließ er sich wieder umbenennen, und die Übernahme von Build 107 lief mit dem Skript ohne Fehler. Ursache nie gefunden (vermutet: ein Programm hielt eine Datei offen). Tritt es wieder auf: Übernahme von Hand (RUNBOOK.md Abschnitt 14). [gemessen]
- **Animationen (Build 111):** Rainbow-Überschrift animiert weiter die Schriftfarbe (gemessen unauffällig); einige seltene Effekte (MON-Balken, Duell, Siegertreppe, Geschenk-Symbole) animieren noch Schatten/Filter, da sie nur kurz laufen. Maskottchen-Ziehen mit der Maus und die Monster-Auftauchstufe sind nicht im echten Spiel angesehen. [offen]
- **AI Moderator (Build 110):** nur mit nachgebautem Server geprüft. Nicht bestätigt: ob `inworld-tts-2-flash` am Streaming-Endpunkt angenommen wird und ob es die Stimmen Trevor, Piper, Chloe, Edward, Theodore, Victor, Oliver, Serena unter diesen Namen gibt (Knopf „Stimmen bei Inworld prüfen“). Bots werden nicht beim Namen genannt (nur echte Zuschauer). Der alte Sprachassistent erzeugt weiter, nur seine Wiedergabe ist stumm. [offen]
- **Hauptstadt-Karte (Build 108):** Die Einwohnerzahl ist die des Landes, nicht der Hauptstadt; Aussehen im echten Spiel noch nicht angesehen. [offen]
- **Sicherungsordner (aufgeräumt 30.11.2026):** Auf Wunsch des Benutzers wurden 31 alte Ordner `dist-sicherung-*` gelöscht (rund 17 GB), die beiden neuesten (`dist-sicherung-build105-vor106`, `dist-sicherung-build104-vor105`) und `dist-old` (Build 106) bleiben. Die vier Testpakete `dist-pruefung-build95/96/105/106` (von Codex) wurden danach auf Wunsch ebenfalls gelöscht. Künftig nach jedem Build nur die letzten zwei Sicherungen behalten. [gemessen]
- **Nicht im echten Spiel gesehen:** Overlay-Leiste (Vordergrund über Vollbild, Inhaltsschutz in einer echten Aufnahme), Start im Wartemodus, Monster-Banner, Spielverlauf mit echten Zuschauern. Nur in Testkopien geprüft.
- **Einzelner verlorener Klick:** In einem Testlauf ging ein Klick auf den Pause-Knopf in einer schnellen Folge nicht durch; bei Wiederholung stimmten alle Wechsel. Ursache offen.
- **Demo und Bots sind zwei Dinge:** Die Demo-Zuschauer laufen im Einstellungsfenster (Reiter Test), die Bots im Spiel, die Simulation nutzt dieselben Namen wie die Bots, hat aber eigene Konten (`n:Name`) und keine Punktegrenze. Das kann verwirren.
- **„Double Points“ dauerhaft sichtbar (gemeldet 23.11.2026):** nicht nachgestellt; abgesichert durch Zurücksetzen außerhalb einer Runde (Build 67). Ob die Ursache eine stehende Rundenuhr (Monster, Rad oder Pause) war, ist offen.

## J. Leistungsmessung Build 70
- Die Wirkung auf FPS hängt von Szene und PC-Last ab. TikTok LIVE Studio und Sprachserver liefen in der Vergleichsmessung nicht mit. Schwere Monster, das Rundenende und die tatsächliche Live-Ausgabe brauchen einen gesonderten Vergleich.

- Der Overlay-Fix in Build 73 hält beim Ziehen Breite und Höhe fest. Eine praktische Prüfung mit physischer Maus über Monitore mit verschiedener Skalierung steht aus.

- **Build 76:** Physische Mausbewegung vom ▶-Knopf in das Rundendauer-Popup und Monitorränder sowie Reihenfolge nach echtem Neustart noch nicht am normalen Benutzerfenster geprüft.

- **Golem-Effekt Build 77:** Die Formänderung wirkt auf den gesamten Globus entlang der Aufprallachse; sie bildet keine lokal begrenzte Delle ab. Die optische Abstimmung muss der Benutzer im Spiel beurteilen.

- **Banner während Flugobjekten (23.12.2026):** Solange Mond, UFO, Weihnachtsmann und Ähnliches zu sehen sind, blendet das Spiel alle Banner aus, auch den Dank für Geschenke; sie werden nicht nachgeholt [ausgelöst, Entscheidung offen].
- **Build 157 (23.12.2026):** Vorgemerkte Monster-Geschenke liegen nur im Speicher und verfallen, wenn das Programm geschlossen wird. Offene Punkte aus der Prüfung: `pruefbericht/Pruefbericht_2026-12-23.md`, Abschnitt „Zum Entscheiden“.
- **Build 155 (23.12.2026):** Beim ersten Start wird die Anordnung einmalig auf die neun Bereiche gesetzt (Sicherung `tabsLayoutVor155`). Im sichtbaren Fenster und auf den Handys noch nicht geprüft.
- **Build 128 (10.12.2026):** Das Layout wird beim ersten Start einmalig auf die neue Tab-Ordnung gesetzt (Sicherung `tabsLayoutBackup`, Knopf im Zahnrad-Tab). Die Hinweistexte nennen 25 Bots, der Block „Bot-Namen“ zeigt 20: ungeklärt. `history` und `history2` tragen denselben Titel. Der Klang zusammengesetzter Moderator-Sätze (feste Teile plus Name, 120 ms Pause) ist ungehört; das Format der echten Inworld-LINEAR16-Antwort ist weiter unbestätigt.

## Handy: Glücksrad und Monster in der Startleiste (Stand Build 159, Vermutung)

Im Quelltext gibt `tools/mobile/mobile-api.js` kein `onOverlay` weiter. Damit blieben die Knöpfe „Glücksrad“ und „Monster“ oben im neuen Einstellungsfenster auf Handy und Tablet dauerhaft grau. Nicht am Gerät geprüft (dort läuft noch 154 mit dem alten Fenster). Vor dem nächsten APK-Bau prüfen und beheben.
