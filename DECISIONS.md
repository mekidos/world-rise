# DECISIONS – World Rise

Stand: Commit `cd18cc1`, 22.11.2026. **belegt** = durch Kommentar im Code, Commit-Text oder Dokument gestützt; **vermutet** = aus dem Code erschlossen, kein ausdrücklicher Beleg; **Betreiber** = Entscheidung ist im Verlauf der Zusammenarbeit vom Betreiber getroffen worden (nur als Hinweis; Quelle ist dann der Commit-Text).

## Architektur

**D-01 Electron mit zwei Fenstern (Spiel 9:16 und Einstellungen).** Das Spiel-Fenster wird von TikTok LIVE Studio als Fenster aufgenommen, die Bedienung bleibt in einem eigenen Fenster. *Belegt:* README.md („Two windows … 9:16, captured by TikTok LIVE Studio“). *Verworfene Alternative:* nicht erkennbar. *Folge:* alles Gemeinsame läuft über Nachrichten (D-06); später kam ein drittes Fenster (Overlay) dazu (`ovWin`, Commit 17.11.–20.11., Kommentar „small bar … while the game runs“).

**D-02 three.js + eigener Code ohne UI-Framework, Spiel-Quellen in `src/` gebündelt zu `game.bundle.js` (esbuild).** *Belegt:* `package.json` (Skript `bundle`), `game.html` lädt `game.bundle.js`. *Folge:* Große Einzeldateien (`src/game.js` 138 KB, `src/globe.js` 227 KB, `control.js` 167 KB); Änderungen am Spiel brauchen immer `npm run bundle`.

**D-03 Einstellungsoberfläche als frei anordnbare Blöcke in Reitern, in `control.html` fest eingetragen (41 Blöcke) und in `control.js` zu Reitern/Spalten/Bändern gebaut.** *Belegt:* Commits 17.11. („tabs with movable blocks“, „tabs are rows of columns“, „every block has its own width“), 22.11. („Blocks sorted by topic (standard arrangement), applied once with a backup and a restore button“). *Folge:* Jeder neue Block braucht Eintrag in `DEFAULT_TABS` und in der Liste in `normalize()`, sonst landet er im Reiter „1“ (Regel des Betreibers: Neues zuerst in „1“).

**D-04 Dieselben Dateien für PC und Android.** `tools/build-android.js` kopiert `control.*`, `game.bundle.js`, Bilder in `..\worldrise-android\www`. *Belegt:* Kommentar am Anfang von `tools/build-android.js` („The game, the settings and all options are the SAME files as in the PC version“); `tools/mobile/mobile-api.js` ersetzt `preload.js`. *Folge:* Jede neue `window.api`-Funktion muss auch in `tools/mobile/mobile-api.js` bedient werden, sonst fehlt sie auf dem Handy **[Code; Android nicht geprüft]**.

**D-05 Eigene Zeit (`src/clock.js`) statt Browser-Zeit.** `performance.now` und `setTimeout` werden ersetzt, „Pause“ hält alles an. *Belegt:* Kopfkommentar der Datei. *Folge:* Neue Timer nur über diese Funktionen, Datei zuerst importieren.

**D-06 Nachrichtenkanal `ctl` zwischen den Fenstern, vermittelt vom Hauptprozess; nach „ready“ wird alles erneut gesendet.** *Belegt:* `main.js` (`ipcMain.on('ctl')`), `control.js: gameReady` mit Kommentar („once per LOAD of the game page … hand over ALL options again“). *Begründung (vermutet aus dem Fehlerbild):* Das Spiel lädt länger als das Einstellungsfenster. Die Wolkenliste fehlte in dieser Wiederholung und ging bei jedem Start verloren; behoben in `cd18cc1`. *Folge:* siehe Einschränkungen.

**D-07 Daten liegen in Ordnern neben dem Programm (`userDir`), nicht im Benutzerprofil.** *Belegt:* Kommentare in `main.js` („Folders next to the program where the user can change things“, „added files are COPIED there, so the original may be deleted“), `.gitignore`. *Begründung (vermutet):* Der Betreiber soll Dateien ansehen, kopieren und austauschen können. *Ergänzung `cd18cc1`:* Auch die Einstellungsdatei liegt jetzt in `einstellungen/` (Betreiber-Wunsch „einen neuen Ordner dafür“; Commit-Text); beim ersten Start wird sie aus dem alten Electron-Datenordner kopiert (`cfgFile` in `main.js`).

**D-08 Nur echte TikTok-Ereignisse werden in die Statistik geschrieben; Tests nur im Speicher.** *Belegt:* Kommentar `main.js` Z. 556.

**D-09 Profilbilder lädt der Hauptprozess herunter (nur `https` und nur TikTok-Hosts).** *Belegt:* Kommentar `main.js` Z. 798 („cannot load TikTok images into WebGL/canvas directly (no CORS)“), `AVATAR_HOSTS`.

**D-10 Update-Ablauf `dist-next`.** Läuft das Spiel, wird in `dist-next` gebaut; `Spiel starten.cmd` setzt es an die Stelle von `dist`. *Belegt:* Commit 21.11. „new version builds into dist-next while the game runs and replaces dist on quit“; `main.js` Z. 187. *Grund:* Windows sperrt eine laufende exe (EBUSY, **[gemessen]**).

**D-11 Sichere Dateien (`safefile.js`).** Hilfsdatei + Umbenennen, `.bak`, beschädigte Datei als `.broken-*`, Meldung. *Belegt:* Commit `cd18cc1` und `pruefbericht/Pruefbericht_2026-11-22*.md` (Funde 1–3: Messung zeigte stilles Zurücksetzen bzw. Überschreiben). Gilt für Einstellungen, Konten, Sprachbausteine, Namenslisten, Töne (nur atomares Schreiben).

## Spiel-Regeln und Produkt

**D-12 Punkte: derselbe Spieler darf dasselbe Land bis zu 10-mal nennen (10, 9 … 1 Punkt), 5 Sekunden Sperre.** *Belegt:* Commit 20.11. „Same country up to 10 times per player (10..1 points)“, `src/game.js: POINTS, COOLDOWN_MS`.

**D-13 Bots: zuerst 100, dann 25, jetzt 20 Namen (`botnames.json`), Test-Spieler heißen alle „Bots“.** *Belegt:* Commits 20.–22.11. („bots run in the game with 100 bots“, „Bots reduced to 25“, „nur noch 20 Bots“). *Grund (Betreiber):* weniger Namen, die eingesprochen werden müssen. Bot-Namen sind änderbar (Konfig `botNames`, Commit `3ae844c`).

**D-14 MON-Leiste füllt sich nur mit Rosen; das Chat-Wort MON zählt nicht mehr.** *Belegt:* Commit 22.11. „MON bar is filled by roses only (typing MON removed)“. *Folge:* `monGiftAdd`/`roseTick` tickt jede Rose einzeln; Rosen-Serien kommen als Summe aus `main.js` (`roseStreaks`).

**D-15 Bestimmte Geschenke rufen sofort ein Monster (ohne Rad).** *Belegt:* Commit 22.11. „a gift can call a monster at once (Corgi = maw)“; Ablauf MON-Leiste → Hinweis → Ankündigung → Monster (`summonMonster`, Commit `acc0c60`/`258a547`).

**D-16 Spielerkonto mit Chat-Befehlen statt Automatik.** `santa` (100 Punkte) und `monster` (500 Punkte, zufälliges Monster ohne Rad), Preise und Wörter einstellbar; Quellen Geschenke (Coins), +1 je richtigem Land, +2 beim ersten Mal pro Runde. *Belegt:* Commit `6e9f133`; *Begründung (Betreiber, im Commit nicht ausgeführt):* Automatik bei 500 Punkten hätte Santa und Monster gegeneinander ausgespielt, deshalb Befehle (**vermutet**). Verworfen: automatisches Einlösen bei 500.

**D-17 Zwei getrennte Punktesysteme: Länderpunkte je Runde (`scores`/`users`) und Konto-Punkte über Runden (`acct`).** *Belegt:* Code und Commit `6e9f133` (Endbild zeigt Konto-Top-10 auf der Rückseite der Länder-Liste). Ältere Vorstufe: „Geschenk-Konto“ (`roseBank`, Commits 19.11.) bleibt bestehen (Geschenke zählen zusätzlich für das Land).

**D-18 Top 10 im Endbild nur mit echten Zuschauern (Konto-Schlüssel ≥5 Ziffern); Schalter `kontoBots` zeigt Bots zum Testen.** *Belegt:* Commit `cd18cc1`. *Folge:* Ein echter Zuschauer ohne numerische ID würde ausgeblendet (KNOWN_ISSUES K-06).

**D-19 Große Liste am Rundenende und nach Monster-Zerstörung, dann Drehung um 180 Grad (senkrechte Achse, 1,3 s) auf die Spieler-Rückseite.** *Belegt:* Commits `acc0c60`, `6e9f133`, `d556fe1`; Fallback Länderliste, wenn kein Konto. Technik: `hud.rankBig/rankFlip` (`src/round.js`).

**D-20 Auftritt-Sperre (`holdDoom`) und Sicherung erst nach 8 s Leerlauf.** *Belegt:* Commit `6e9f133`; Fehlerbild: Die alte 3-Sekunden-Sicherung gab das Spiel während der 5,5 s langen Ankündigung frei und die Kamera flog zu einem Land **[gemessen]**.

**D-21 Sonderereignisse blenden das HUD sanft aus; Weihnachtsmann-Dauer aus Fensterbreite und Flug-Geschwindigkeit (235 px/s).** *Belegt:* Commit `d556fe1` (`specialBegin`, `#hud.special`). *vermutet:* Die Rechnung `(innerWidth + 450) / 235` setzt voraus, dass die Zeichenfläche in CSS-Pixeln arbeitet (**nicht** geprüft mit echtem Bildschirm).

**D-22 Dank-Banner nur für Geschenke der Preisliste (`giftart.js: E`) ab `thanksMin` Coins; die „Gift Points“-Meldung entfiel, die Buchung wird als kleines Geschenk-Zeichen im Länder-Schild gezeigt.** *Belegt:* Commit `d556fe1`.

## Sprache

**D-23 Lokaler Sprachserver (VibeVoice-Realtime-0.5B) statt Cloud-Dienst; Zugriff per WebSocket aus dem Hauptprozess.** *Belegt:* Commit 21.11. „Speech output experiment (VibeVoice client …)“, UI-Text „Eine englische KI-Stimme … als eigener lokaler Server“. Datenschutz/Kosten sind plausible Gründe, aber nicht ausdrücklich belegt (**vermutet**).

**D-24 Server nur im Wartezustand und keine Live-Erzeugung neuer Namen im Spiel.** *Belegt:* UI-Text „Wichtig für deine Grafikkarte (4 GB)“, Commits 21.11. („overload guard“, „Waiting time: warm up speech server and fill sounds“). Schalter `voiceServerWaitingOnly` (Standard an), `voiceLiveGen` (Standard aus).

**D-25 Begrüßung in Bausteinen (Einleitung + Name + Schlusssatz), zufällige Kombination; Namen einzeln erzeugt.** *Belegt:* Commits 21.11. („greeting split into the name part … and a saved fixed part“), 22.11. (`c0b1c9c`, `24ab6e9`). *Grund (Betreiber):* Abwechslung; 30 Varianten eines Satzes mit Namen drin lassen sich nicht auf viele Namen übertragen (Begründung im Verlauf, nicht im Commit-Text).

**D-26 Qualitätsstufen nur „Hoch“ (Standard) und „Sehr hoch“; „Schnell“ entfernt.** *Belegt:* Commit `52f59f7` („Schnell entfernt, Hoch als Standard“); Hörproben des Betreibers (Schnell klang schlecht). Davor waren `fast`/`high`/`max` vorhanden (`2961317`, `f66c9be`).

**D-27 Störgeräusch-Erkennung `badSound` mit automatischer Wiederholung (bis 5 Versuche) und einstellbarer Strenge (locker Standard).** *Belegt:* Commits `52f59f7`, `e1ddb27`, `44f77a7`. **Vermutet:** Die Schwellenwerte (`0,10`, `0,15`, `0,07`, Faktor 1,0/1,25/1,8) sind Schätzungen; sie wurden nur an wenigen Hörproben des Betreibers und synthetischen Tönen geprüft (an 48 Hörproben wurden 23 beanstandet), **nicht** an einer unabhängigen Menge.

**D-28 Stille vor dem ersten und nach dem letzten Wort wird auf Null gesetzt (kein Tipp/Klick), Lautstärke angeglichen (Standard an), Tonhöhe angleichen als Experiment (aus).** *Belegt:* Commits `c0b1c9c`, `6e9f133`; Messung der Tonhöhen-Analyse: 86 ms je 2-s-Ton **[gemessen, synthetischer Ton]**.

**D-29 Stimme läuft über den Effekte-Regler.** *Vermutet:* Die Stimme wurde in den vorhandenen Effekte-Bus gelegt (`src/audio.js: playPcm` über `bus.sfxGain`), kein eigener Regler; die Prüfliste meldet seit `cd18cc1` Effekte = 0.

## Werkzeuge und Prozess

**D-30 Prüfen im laufenden Programm statt automatischer Tests.** Testmodus über Umgebungsvariablen (`WR_HIDDEN`, `WR_MUTE`, `WR_DATADIR`, `WR_NOCLAMP`, `WR_TESTLIKES`), Test-Haken `window.__wr`. *Belegt:* Commits 21.11. („WR_HIDDEN: test runs keep the windows outside the screen“, „test hook“) und der Kommentar von `tools/bench.js`. *Folge:* siehe KNOWN_ISSUES K-07, K-08.

**D-31 Codewort „Bau“.** Der Betreiber verlangt seit dem 22.11., dass Änderungen, Builds und Commits erst nach dem Codewort „Bau“ erfolgen. *Quelle:* Projektgedächtnis des Betreibers (nicht im Repository); gilt auch für diese Dokumentation: es wurde **kein Programmcode** geändert.

## Einschränkungen für künftige Änderungen (doppelt vorhandene Logik, die gemeinsam geändert werden muss)
1. **Begrüßung: ganze Sätze und Bausteine.** `greetParts` in `voice.js` wählt je nach `introOn('greet')`; Schlusssatz über `tailPart` (Bibliothek `outro`) oder `tail()` (Einstellung `voiceGreetB`). Änderungen an Texten/Schlüsseln (`gkey`, `nameKey4`, `backKey`) in `greetParts`, `idleFill`, `pregen`, `noteName`, `botName` gemeinsam prüfen.
2. **Ländernamen: ganze Sätze (`c-`) und Einleitung + Name (`cn-`).** `country()` wählt per `introOn('country')`; `idleFill` und `pregen` erzeugen je nach Modus andere Schlüssel. Die Oberfläche für Ländernamen in der Bibliothek fehlt (K-09).
3. **Punkte an zwei Stellen:** Länderpunkte in `handleMessage`/`awardRose` (`scores`, `users`, `roseBank`) und Konto in `kontoAdd`. Eine neue Punktequelle muss bewusst in beiden Systemen entschieden werden; Konto-Schlüssel immer über `kKey`.
4. **Top-10 im Endbild an zwei Stellen:** `hud.rankFlip` (Rückseite der großen Liste) und der Fallback `rs-plist` in `showResults`; beide lesen `res.konto`.
5. **Einstellungen an drei Stellen:** Feld in `control.html` (`data-xo`), Lesen in `src/game.js`/`voice.js` (`opts.x`/`opts()`), und die Voreinstellung muss in HTML (`checked`/`value`) und Code (`!== false` / `=== true`) übereinstimmen (siehe Prüfbericht, Schalter-Abgleich).
6. **Einmal gesendete Einstellungen** brauchen Wiederholung bei „ready“ (`gameReady`) und einen Null-Schutz im Spiel.
7. **Konfiguration schreiben:** `config:save` (Fenster) und `applyOverride` (Datei `export/umstellen.json`) schreiben beide `einstellungen/config.json` über `writeCfg`; direkte Datei-Schreibzugriffe daran vorbei umgehen die Sicherung.
8. **PC und Android:** neue `window.api`-Funktionen auch in `tools/mobile/mobile-api.js` (nicht geprüft).
