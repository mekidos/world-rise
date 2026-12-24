# RUNBOOK – World Rise

Stand: Commit `cd18cc1`, 22.11.2026, Windows 11, Git Bash und PowerShell. Jeder Befehl ist mit **[ausgeführt]** (am 22.11.2026 wirklich gelaufen, Ergebnis beschrieben) oder **ANNAHME / [nicht ausgeführt]** gekennzeichnet.

## 1. Voraussetzungen
| Was | Stand | Beleg |
|---|---|---|
| Betriebssystem | Windows 11 (Ziel der exe: `win32 x64`) | `npm run pack`-Skript, [ausgeführt] |
| Node.js | v24.18.0 auf dieser Maschine | `node --version` [ausgeführt] |
| Electron | 45.3.2 (devDependency) | `npx electron --version` [ausgeführt] |
| esbuild | 0.28.2 (devDependency) | `npx esbuild --version` [ausgeführt] |
| Grafikkarte | WebGL; Hinweis im UI: der Betreiber hat 4 GB Grafikspeicher, Sprachmodell braucht ca. 3 GB | `control.html` Text, **unbekannt** wie knapp es wirklich ist |
| Sprachserver (optional) | Ordner `..\VibeVoice` mit `.venv\Scripts\python.exe` und `demo\vibevoice_realtime_demo.py` | `voice.js: serverStart` [Code]; Server selbst **nicht** gestartet |
| Android (optional) | Projekt `..\worldrise-android` (Capacitor 8, Gradle) | [Code]; **nicht** geprüft |

## 2. Installation
```
npm install
```
**[nicht ausgeführt]** (Ordner `node_modules/` war schon vorhanden, `package-lock.json` liegt bei). `node_modules/`, `dist/`, `game.bundle.js`, `data-src/` sind nicht im Git (`.gitignore`).

## 3. Starten
| Modus | Befehl | Stand |
|---|---|---|
| Entwicklung | `npm start` (= `npm run bundle` + `electron .`) | `npm run bundle` [ausgeführt: 2,6 s, `game.bundle.js` 2 231 206 Bytes, keine Warnungen]; `electron .` [ausgeführt, siehe Testkopie]; `npm start` als Ganzes **nicht** ausgeführt |
| Normalbetrieb (gepackt) | `Spiel starten.cmd` im Projektordner (bricht ab, wenn `WorldRise.exe` schon läuft; setzt `dist-next\WorldRise-win32-x64` an die Stelle von `dist\WorldRise-win32-x64`, der alte Ordner heißt dann `dist-old`; startet `dist\WorldRise-win32-x64\WorldRise.exe`) | [Code]; nicht ausgeführt |
| Testkopie (unsichtbar, stumm, eigene Daten) | siehe Abschnitt 8 | [ausgeführt, vielfach] |
| Messung | `Messung starten.cmd` oder `node tools\bench.js [--secs 45] [--visible] [--no-server]` (ca. 6 Minuten laut Skript-Kommentar; vorher Spiel und andere Grafikprogramme schließen; Ergebnis in `messung\`) | **nicht ausgeführt** |

## 4. Build
| Zweck | Befehl | Ergebnis |
|---|---|---|
| nur bündeln | `npm run bundle` | `game.bundle.js` aus `src/game.js` [ausgeführt] |
| exe bauen | `npm run pack` = `node tools/stamp.js` (Build-Nummer in `buildinfo.json` +1) + bündeln + `electron-packager . WorldRise --platform=win32 --arch=x64 --out=dist --overwrite --prune=true --ignore="^/(data-src|tools|src|dist|preview)"` | `dist\WorldRise-win32-x64\WorldRise.exe` [ausgeführt, mehrfach erfolgreich] |
| exe bauen, während das Spiel läuft | `npm run pack:next` (gleich, Ausgabe `dist-next`) | [ausgeführt]; Update wird beim nächsten Start durch `Spiel starten.cmd` eingesetzt [Code] |
| Android-App | in `..worldrise-android`: `npm run sync`; dann in `..worldrise-androidandroid` mit `JAVA_HOME` = JDK 21: `gradlew assembleDebug`; installieren mit `adb install -r appuildoutputsapkdebugapp-debug.apk` | ausgeführt am 03.12.2026; `npm run apk` scheitert hier |
| Karten-Daten neu | `python tools/build_data.py` (braucht `data-src/` mit Natural-Earth-Rohdaten, nicht im Git), `node tools/build_geometry.mjs`, `python tools/build_detail.py`; Blender-Skripte `tools/blender/*.py` für Golem/Schlund | **nicht ausgeführt** |

Hinweis: `npm run pack` ändert `buildinfo.json` (im Git); danach erscheint die Datei als geändert.

## 5. Test
**Es gibt keine automatischen Tests** (kein `npm test`, kein Test-Ordner, keine CI) [gemessen]. Prüfen heißt: Testkopie starten und steuern (Abschnitt 8) oder `tools/bench.js`. Syntax aller Dateien prüfen:
```
node --check main.js; node --check preload.js; node --check voice.js; node --check control.js; node --check voicelib.js; node --check konto.js; node --check safefile.js
node --check src/game.js   (und die übrigen Dateien in src/)
```
[ausgeführt, ohne Fehler, Stand `cd18cc1`].

## 6. Lint / Format
**Nicht vorhanden** (keine ESLint-/Prettier-/EditorConfig-Dateien) [gemessen: Dateiliste]. Stil im Code: ES-Module in `src/`, CommonJS im Hauptprozess, einzeilige Kommentare auf Englisch, UI-Texte auf Deutsch.

## 7. Umgebungsvariablen
| Name | Wirkung | Pflicht | Fundstelle |
|---|---|---|---|
| `WR_HIDDEN` | Fenster liegen weit außerhalb des Bildschirms, nicht in der Taskleiste, ohne Fokus (alles läuft, nichts ist zu sehen); beendet auch keinen Sprachserver beim Programmende | nein (nur Tests) | `main.js` Z. 65 und Z. 695 (`before-quit`), Stand `cd18cc1` |
| `WR_MUTE` | Lautstärken Musik und Effekte 0; schaltet zusammen mit `WR_DATADIR` den Test-Modus der Brücke (`api.testMode`) | nein | `main.js` (Lautstärke-Sendungen), `preload.js` |
| `WR_DATADIR` | Basisordner aller Datenordner (`userDir`: `einstellungen`, `konto`, `stimme`, `export` …) statt Programmordner; Test-Modus | nein | `main.js: userDir`, `preload.js` |
| `WR_NOCLAMP` | Fenstergrößen werden nicht auf den Bildschirm begrenzt | nein | `main.js` Z. 102, 127, 149, 168 (Stand `cd18cc1`) |
| `WR_TESTLIKES` | Test-Modus **aus** (Likes-Wartebild bleibt in Testläufen aktiv) | nein | `preload.js` |
Weitere Schalter sind Startparameter von Electron/Chromium, keine Programmvariablen: `--user-data-dir=<Ordner>` (eigenes Browser-Profil, **wichtig** für Tests), `--remote-debugging-port=<Port>` (Steuerung per DevTools-Protokoll). Geheimnisse (Schlüssel, Tokens) gibt es im Projekt nicht; der TikTok-Name steht in `einstellungen/config.json` (Schlüssel `user`).

## 8. Testkopie starten und steuern (so wurde am 22.11.2026 geprüft)
Beispiel in Git Bash [ausgeführt]; die Steuerung läuft über das DevTools-Protokoll: `http://127.0.0.1:<Port>/json` listet die Fenster (`game.html`, `control.html`, WebSocket-Adresse je Fenster), dann `Runtime.evaluate` (Spiel: `window.__wr.*`, Einstellungsfenster: `api.*`, `document…`).
```
WR_HIDDEN=1 WR_MUTE=1 WR_DATADIR=<Test-Datenordner> WR_NOCLAMP=1 \
  node_modules/electron/dist/electron.exe . --remote-debugging-port=9411 --user-data-dir=<Test-Profilordner>
```
PowerShell-Entsprechung (ANNAHME, nicht ausgeführt): `$env:WR_HIDDEN='1'; $env:WR_MUTE='1'; $env:WR_DATADIR='<Ordner>'; & .\node_modules\electron\dist\electron.exe . --remote-debugging-port=9411 --user-data-dir='<Ordner>'`.
Nützliche Test-Haken (nur in Testkopien): `window.__wr.handleMessage({user, uid, text}, true)`, `window.__wr.timeUp()`, `window.__wr.doom('maw')`, `window.__wr.acct`, `window.__wr.round`, `window.__wr.queue()`, `window.__wr.focus()`, `window.__wr.summon(kind)`. Ereignisse im Einstellungsfenster: `api.ctl({type:'show', kind:'santa'})`, `api.testGift({user, gift, diamonds, count})`, `api.saveConfig({...})`, `api.voiceIntro('lib', 'intro', [])` usw.
Wichtig für Tests: `window.confirm = () => true` setzen, sonst blockiert eine Rückfrage unsichtbar (ein Testlauf hat dem Betreiber früher einen Dialog auf den Bildschirm gebracht). Ohne `WR_DATADIR` schreiben Tests in die **echten** Datenordner. Stimme ohne echten Server testen: ein WebSocket-Server auf Port 3999, der auf `/stream?text=…` Binärdaten (PCM16, 24 kHz) schickt und auf `/config` JSON antwortet (so geschehen, Wegwerf-Skript außerhalb des Repositorys); dann im Einstellungsfenster `voiceUrl` auf `ws://127.0.0.1:3999` setzen.

## 9. Häufige Fehler (Symptom → Ursache → Abhilfe)
| Symptom | Ursache | Abhilfe |
|---|---|---|
| `npm run pack` meldet `EBUSY: resource busy or locked, rmdir …\dist\WorldRise-win32-x64` | `WorldRise.exe` läuft noch [gemessen] | Spiel schließen und `npm run pack` wiederholen, oder `npm run pack:next` und später `Spiel starten.cmd` |
| Hörtest/„Alle fehlenden erzeugen“: „Der Sprachserver ist nicht erreichbar (fetch failed)“ | Server nicht gestartet oder lädt noch (2–3 Minuten beim ersten Start) [gemessen: Meldung] | Im Abschnitt „Sprachserver“ **Start** drücken, auf „● Server läuft“ warten |
| „Der Sprachserver antwortet nicht innerhalb von 10 Sekunden“ | Server beschäftigt (z. B. Vorab-Erzeugung) [gemessen: Hörtest pausiert dafür das Vorabeinlesen] | kurz warten, erneut versuchen |
| Kein Ton von der Stimme, obwohl „Server läuft“ | Regler „Lautstärke Effekte“ auf 0 oder „Ton aus“ [gemessen: Schnellstart-Zeile] | Regler anheben; Schnellstart-Liste prüfen |
| Begrüßung bleibt stumm | Schalter „Spieler begrüßen“ aus, keine Zeile „ins Spiel“ in Einleitung/Name/Schlusssatz oder Ton für den Namen fehlt (wird im Wartezustand erzeugt) [Code] | Schnellstart-Prüfliste (Reiter „Ton und Sprache“) abarbeiten |
| Dauerhaftes leises Rauschen | Schalter „Spielrauschen (für LIVE Studio)“ an [Code] oder Grafikkarte/Lüfter | Schalter ausschalten; Sprachserver stoppen und vergleichen |
| Einstellung wirkt erst nach Neuladen/gar nicht | Nachricht ging verloren, bevor das Spiel „ready“ war; neue Einstellung ohne Wiederholung bei „ready“ [Code, Fund 5 behoben] | `gameReady()` in `control.js` ergänzen |
| Meldung „Die Datei … war beschädigt und wurde aus der Sicherung wiederhergestellt“ | `safefile.js` hat eine beschädigte JSON-Datei erkannt [gemessen] | beschädigte Kopie `*.broken-<Zeit>` ansehen; Normalfall: nichts tun |
| Fehlermeldungen im Sprachmodul | `stimme\fehler.log` (neu seit `cd18cc1`) | Zeile mit Befehl und Stack lesen |
| Zoom auf ein Land während eines Monster-Auftritts | früher Sicherung gab Spiel nach 3 s frei; seit `6e9f133` Auftritt-Sperre `holdDoom` [gemessen] | bei Wiederkehr `doomHoldUntil`/`holdDoom` in `src/game.js` prüfen |

## 10. Troubleshooting und Debugging
- **Protokolle:** `stimme\protokoll.txt` (Sprache; wird bei 2 MB zu `.alt` umbenannt), `stimme\fehler.log` (Sprachbefehle), Einstellungsfenster: Protokoll-Block („Auswertung“) und Meldungen `giftWarn`; Konsole des Spiel-Fensters (DevTools: per `--remote-debugging-port`).
- **Fehler im Spiel-Frame** werden einmalig als Meldung ins Einstellungsfenster geschickt (`giftWarn`, „Interner Fehler im Spiel“).
- **Aktuelle Einstellungen lesen:** `export\einstellungen.json` (alles + Pfad `einstellungsdatei`); **von außen ändern:** `export\umstellen.json` mit `{"xopts": {"voiceBots": true}}` anlegen; Wirkung nach etwa 2 s, Ergebnis in `export\umstellen.ergebnis.txt` [gemessen].
- **Render-Kosten:** Block „Bildrate (FPS)“ in „Auswertung“ (Linie, Zeichenaufrufe, Dreiecke, Texturen, Speicher); **Nur-Ton-Modus** (Nummer 909) zum Testen der Stimme ohne Grafiklast.

## 11. Deployment
Kein Server. „Auslieferung“ = der Ordner `dist\WorldRise-win32-x64` (exe) zusammen mit den Datenordnern **zwei Ebenen darüber** (also im Projektordner: `einstellungen`, `konto`, `stimme`, `extras`, …), denn bei der gepackten exe liegen die Datenordner im Projektordner (`main.js: userDir`: `path.resolve(dirname(execPath), '..', '..')`). Updates: neue exe nach `dist-next` bauen, `Spiel starten.cmd`. Git: Branch `main`, Remote `origin` (GitHub); gepusht wird auf ausdrücklichen Wunsch des Betreibers nach jedem Build. [Code/Git]

## 12. Plattformhinweise (Windows)
- `Spiel starten.cmd`/`Messung starten.cmd` sind Stapeldateien (cmd).
- Pfad enthält Leerzeichen und Punkt (`D:\.CODEX NEU APPS\…`): in Befehlen anführen.
- Im Git-Bash gelten Unix-Pfade; mehrzeilige Eingaben mit Anführungszeichen führten wiederholt zu Fehlern → Skripte als Datei schreiben und ausführen.
- Electron-Packager ignoriert beim Verpacken `data-src`, `tools`, `src`, `dist`, `preview` und alle Datenordner (`konto`, `spielverlauf`, `stats`, `export`, `messung`, `stimme`, `einstellungen`, `leistung`, `hoerproben`, `pruefbericht`, `pruefung`, `musik`, `toene`, `monsters`, `extras`, `.git`) sowie `*.md`/`*.cmd` (Regex im `pack`-Skript); `node_modules` wird mit `--prune=true` bereinigt. Beim Test des Ausdrucks `|` nie ungeschützt über `cmd` weitergeben (es wirkt als Pipe): Packager mit `node node_modules/@electron/packager/bin/electron-packager.mjs …` starten.

## 13. Backup / Restore
- Automatisch seit `cd18cc1`: `<Datei>.bak` neben `einstellungen/config.json`, `konto/konto.json`, `stimme/bausteine/*/index.json`, `stimme/namen.json`, `stimme/test/varianten/auswahl.json` usw.; beschädigte Dateien bleiben als `*.broken-<Zeit>`. [gemessen]
- **Einstellungen finden (ab Build 155):** oben im Einstellungsfenster ein Wort oder die Nummer eintippen (Strg+F springt ins Suchfeld). Angaben wie „Tab 1“ oder „Zahnrad-Reiter“ in älteren Abschnitten gelten nicht mehr; die Blocknamen findet die Suche. „Anordnen“ → „Vorherige Anordnung“ holt die Ordnung vor der letzten Umstellung zurück.
- Layout der Reiter: `export/tabs-anordnung.txt` (nur Text zum Nachsehen), Konfig-Schlüssel `tabsLayoutBackup` (Anordnung vor der Themen-Sortierung; Wiederherstellen per Knopf im Einstellungsfenster). [Code]
- Kein Backup der Ton-Caches `stimme/*.pcm` (werden bei Bedarf neu erzeugt).

## 14. Bedienung im Betrieb (Stand Build 66)
- **Start:** Das Programm startet immer im Wartemodus (Globus, Mond, Satelliten, noch keine Runde). Ein Spiel beginnt, wenn ein echter Zuschauer einen gültigen Ländernamen schreibt, über das Testfeld oder mit ▶ im Overlay beziehungsweise „Neue Runde starten“. Bots, Simulation und Demo starten es nicht. Den früheren Schalter „Auto-Start“ gibt es nicht mehr. Im Wartemodus zeigt das Spiel alle 30 Sekunden ein anderes Ereignis (Weihnachtsmann, Ufo, Kühe, Astronaut, Eindringlinge, Held, Katze, Monster; Monster nach den Glücksrad-Schaltern), abschaltbar im Block „Wartemodus: Ereignisse“ (Reiter „1“).
- **Overlay:** Knopf 📊 oben im Einstellungsfenster oder Schalter im Zahnrad-Reiter. Knöpfe: ▶ Spiel starten, 👥 Simulation, 🤖 Bots (grün = an, rot = aus), ⏸ Pause (grün = Runde läuft, grau = Wartemodus, rot = angehalten), ⏹ Runde beenden. Doppelklick auf die Lampe verkleinert die Leiste auf Lampe und Status. Das Overlay ist für Fenster- und Bildschirmaufnahmen unsichtbar. Ziehen auf einer freien Fläche verschiebt die Leiste bei fester Größe. 🎡 löst während einer laufenden Runde eine zufällige Globus-Zerstörung über das Glücksrad aus.
- **Spielverlauf:** Block „Spielverlauf“ im Reiter „1“ und im Reiter „Auswertung“. Nur Spiele mit Geschenken und mindestens einer Minute. Löschen: Spiel (✕), Tag, „Älter als N Tage“, Alles. Das Feld „Tage“ steuert auch das automatische Aufräumen (0 = nie).
- **Monster per Geschenk:** Geschenk 1 bis 3 in „Geschenke: Rosen und Monster“ ruft ein Monster, immer erst nach der Hälfte der Spielzeit (Banner „… COMES AT HALF TIME“). Der Spender bekommt dafür keine Punkte (weder Konto noch Land). Hinweis und Ansage stehen in der MON-Leiste, dazu ein Banner „SUMMONED …“. Geht es gerade nicht (Ergebnisbild, Wartemodus, Glücksrad, anderes Monster), kommt es in der nächsten Runde nach der Hälfte der Spielzeit, höchstens eines pro Runde (Banner „… COMES NEXT ROUND“).
- **Konten:** Bot-, Simulations- und Testkonten werden bei jedem Start auf 0 gesetzt; echte Zuschauer (Schlüssel aus mindestens 5 Ziffern) bleiben.
- **Neuen Build einsetzen:** Läuft `WorldRise.exe` nicht, `npm run pack:next` und dann `Spiel starten.cmd` mit `WR_NOSTART=1`. Das Skript sichert die alte Fassung nach `dist-old`. Scheitert die Sicherungsrotation (am 23.11. war `dist-old` nicht verschiebbar, „Zugriff verweigert“; seit dem Neustart vom 30.11. geht es wieder), von Hand: `dist\WorldRise-win32-x64` nach `dist-sicherung-build<N>` verschieben, `dist-next\WorldRise-win32-x64` nach `dist\WorldRise-win32-x64`, bei Fehler zurück. Nur die letzten zwei Sicherungen (`dist-sicherung-*`) behalten, ältere nach Rückfrage löschen (je ca. 540 MB). Danach die Buildnummer im `app.asar` prüfen (in einen Ordner außerhalb des Projekts extrahieren, nie im Projektordner).
- **Testhilfen (nur mit `WR_DATADIR`):** `stats:testLive`, `test:chatState`, `WR_FAKETIKTOK` (Ersatzverbindung), in der Testkopie `window.__wr` (`standby`, `waitDbg`, `waitReset`, `kontoAdd`, `summon`, `timeUp`, `handleMessage` …). Hinweis: Die Testkopie startet im Testmodus sofort eine Runde; für den Wartemodus erst nach ein paar Sekunden `__wr.standby()` aufrufen.

- **FPS testen (ab Build 70):** Nummer 901 (3D-Auflösung). Mit 100 % beginnen, dann 75 % im gleichen Zustand probieren und bei Bedarf zurückstellen. Beim Vergleich denselben FPS-Zielwert, dasselbe Fenster und dieselben Grafikoptionen verwenden.

## AI Moderator (Build 110)
Reiter 1, Block „AI Moderator“: Inworld-API-Schlüssel eintragen und „Speichern“ (er steht danach nur in `einstellungen/config.json`, nie im Code oder in Git), Stimme und Lautstärke wählen, „Test Moderator“ spielt drei Beispielsätze (auch bei ausgeschaltetem Schalter). „Enable AI Moderator“ schaltet ihn ein und den alten Sprachassistenten stumm. Verbrauch heute und Rest stehen im Block; Grenze 500.000 Zeichen pro Tag (Datei `einstellungen/moderator-usage.json`). Tests ohne echten Schlüssel: `WR_DATADIR` plus `WR_INWORLD_URL=http://127.0.0.1:<Port>` (nachgebauter Server).

## Hauptstadt-Bilder und Maskottchen (Build 111)
Neue Hauptstadt-Bilder: als `assets/capitals/<iso2>.webp` (etwa 1024x576, unter 60 KB) ablegen, den Code in `assets/capitals/list.json` eintragen, neu bauen; Probe im Wartemodus mit dem Knopf in Reiter 1 (nur Deutschland) oder über den Zufall. Maskottchen: Reiter 1, Block „AI Moderator“ (Show Moderator Mascot, Größe, Lippen-Empfindlichkeit, Position zurücksetzen); verschieben im Bearbeiten-Modus (Pause) mit der Maus. Ab Build 112 kann es mit dem Schalter „Maskottchen spricht mit der alten Stimme“ auch ohne Inworld laufen (Mund folgt der alten Sprachausgabe).

## Overlay-Schnellsteuerung (Build 76)
- Den Lautsprecherknopf oben im Einstellungsfenster mit der Maus berühren. Musik, Effekte und Maskottchen stehen nebeneinander, jeder Regler mit eigenem Lautsprecher zum Stummschalten; es sind dieselben Werte wie im Block 600. Der Knopf „Ton“ selbst schaltet alles stumm und wieder zurück (seit Build 159).
- Die Meldungsleiste zeigt FPS und Tätigkeit. Zum Sortieren ein Symbol gedrückt nach links oder rechts ziehen. Beim Startknopf ▶ den Mauszeiger nach unten ins kleine Fenster bewegen und 3, 5 oder 8 Minuten wählen; die laufende Runde bleibt erhalten.

## Golem-Effekt (Build 77)
- Tab 1 → „Golem: Gummiball-Effekt“: Intensität 0–100 %, 0 = aus. „Nur Auftritt“ funktioniert auch im Bereitschaftsmodus.
