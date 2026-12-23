# PROJECT_CONTEXT – World Rise

Stand: 23.11.2026, Basis für Build 73: 4607a60 auf main. Aktueller Paket- und Teststand in HANDOFF.md und BUILD_LOG.md.
Kennzeichnung der Sicherheit: **[gemessen]** = wirklich ausgeführt/beobachtet, **[Code]** = aus dem Code gelesen, nicht ausgelöst, **[unbekannt]** = nicht prüfbar, **ANNAHME** / **OFFEN** = nicht belegt.

## Kurzbeschreibung
World Rise ist ein chatgesteuertes Länder-Spiel für TikTok LIVE. Zuschauer schreiben einen Ländernamen (oder Ländercode, Flaggen-Emoji) in den Chat; das Land wächst auf einem 3D-Globus, die Kamera fliegt hin, das Profilbild des Zuschauers erscheint, das Land bekommt Punkte. Am Rundenende zeigt das Endbild das Siegerland (3D-Land, Podest) und die zehn besten Spieler. Dazu: Glücksrad, das ein Monster wählt, das den Globus zerstört, Geschenk-Ereignisse, ein Punktekonto pro Spieler, eine englische KI-Stimme (lokaler Sprachserver), Bots und eine Zuschauer-Simulation für Tests. [Code, README.md, src/game.js Kopfkommentar]

## Zielgruppe
Ein einzelner Streamer (Bediener, kein Programmierer, Oberfläche deutsch, Spiel-Texte englisch), der das Spiel in TikTok LIVE Studio als Fensteraufnahme sendet. Zuschauer sehen nur das Spiel-Fenster (9:16). [Code: Fenster „World Rise Game“ 9:16, README]

## Hauptfunktionen (Auswahl, belegt durch Code und Commits)
- Runden-Spiel: Chat-Eingabe → Punkte (10 Punkte beim 1. Nennen eines Landes durch denselben Spieler, 9 beim 2. … 1 beim 10.; danach zählt nichts mehr; 5 s Sperre zwischen Eingaben) `src/game.js: handleMessage`, `POINTS`, `COOLDOWN_MS`. [Code]
- Rangliste „Top Countries“, Duell-Balken (Platz 1 gegen 2, Comeback-Bonus), Combo-Banner, Spitzenführer-Einblendung.
- Glücksrad (`src/wheel.js`) und Monster-Zerstörungen (`src/globe.js`, `doom()`): Auge/Kraken, Golem, Riesenwurm, Schlund, Frost-Kristall, Meteor, Kampfstation, Superheld, Lucky Cat.
- Sonderereignisse (Weihnachtsmann, Mutterschiff mit Kühen, Astronaut, Pixel-Aliens, eigene Bilder) `src/hitfx.js`, `SHOWS` in `src/game.js`.
- MON-Leiste (füllt sich mit Rosen; voll = Glücksrad); bestimmte Geschenke rufen nach der Hälfte der Spielzeit ein Monster (Einstellung `monGift1..3Name/Kind`).
- Punktekonto je Spieler (`konto/konto.json`): Punkte für Geschenke (Coins), richtige Ländernamen, erstes Nennen pro Runde; Einlösen per Chat-Wort `santa` (100) und `monster` (500); Top 10 auf der Rückseite der großen Rangliste am Rundenende. [gemessen in Testkopie]
- Sprachausgabe (Experiment): `voice.js` ↔ lokaler VibeVoice-Server; Begrüßung aus Bausteinen (Einleitung + Name + Schlusssatz), Länder-Einleitungen, Störgeräusch-Erkennung, Hörtest, Bot-Namen mit je 3 Varianten. [gemessen mit künstlichem Ersatz-Server; mit echter Stimme **unbekannt**]
- Bots (20 Namen, `botnames.json`) und Zuschauer-Simulation für Tests.
- Einstellungsfenster ab Build 155: neun Bereiche, 59 verschiebbare Blöcke, Suche mit festen Nummern. Ältere Zählung (Build-Stand der Dokumentation): 11 Reiter, 41 Blöcke, 172 Einstellungsfeldern (`data-xo`) und 72 Schaltern (`data-flag`) [gemessen per Zählskript].
- Statistik pro Tag (`stats/`), Leistungsmessung (FPS-Block, `tools/bench.js`), Overlay-Fenster mit Live-Kennzahlen und Knöpfen (nur für den Betreiber, von Aufnahmen ausgenommen). Das Programm startet immer im Wartemodus (mit automatischen Ereignissen alle 30 Sekunden); ein Spiel beginnt mit dem ersten Ländernamen eines echten Zuschauers, über das Testfeld oder mit ▶ im Overlay. Spielverlauf je Spiel (`spielverlauf/`, nur mit Geschenken und ≥ 1 Minute).
- Android-Fassung (Capacitor) aus denselben Dateien: `tools/build-android.js` → `..\worldrise-android\www` (hier **nicht** geprüft).

## Tech-Stack
| Bereich | Technik | Beleg |
|---|---|---|
| Laufzeit | Electron 45.3.2 (Node 24.18.0 auf dieser Maschine) | `npm`/`electron --version` [gemessen] |
| 3D / Grafik | three 0.187, three-conic-polygon-geometry, WebGL; 2D-Canvas für Effekte | `package.json`, `src/globe.js`, `src/hitfx.js` |
| Bündelung | esbuild 0.28.2 → `game.bundle.js` (IIFE, 2 231 206 Bytes) | `npm run bundle` [gemessen, 2,6 s] |
| TikTok | tiktok-live-connector 2.5 (Events CHAT, GIFT, LIKE, MEMBER, FOLLOW, ROOM_USER) | `main.js: startChat` |
| Flaggen | flag-icons 7 | `package.json` |
| Verpacken | @electron/packager 20 → `dist\WorldRise-win32-x64\WorldRise.exe` | `npm run pack` [gemessen] |
| Sprache | lokaler Python-Server VibeVoice-Realtime-0.5B (WebSocket `ws://127.0.0.1:3000/stream`, 24 kHz PCM16) | `voice.js` [Code; Server selbst nicht geprüft] |
| Daten | JSON-Dateien und PCM/WAV-Dateien im Programmordner (keine Datenbank) | `main.js: userDir`, `voice.js` |
| Mobil | Capacitor 8 (Projekt `..\worldrise-android`) | `..\worldrise-android\package.json` [Code] |
| Karten-Daten | Natural-Earth-Rohdaten → `tools/build_data.py`, `build_geometry.mjs`, `build_detail.py` → `assets/` | README, `tools/` [Code] |

## Einstiegspunkte (alle)
1. `main.js` – Electron-Hauptprozess (`package.json: "main"`). Erzeugt 3 Fenster (Spiel, Einstellungen, Overlay), IPC, Chat-Anbindung, Dateien, Sprachmodul.
2. `preload.js` – Brücke `window.api` (contextBridge) für alle drei Fenster.
3. `game.html` + `game.bundle.js` (aus `src/game.js`) – Spiel-Fenster.
4. `control.html` + `control.js` + `voicelib.js` + `konto.js` – Einstellungsfenster.
5. `overlay.html` – schlanke Overlay-Leiste ohne Titel (Lampe, Viewer, Round, Playtime) mit fünf Symbol-Knöpfen (▶ Spiel starten, Simulation, Bots, Pause mit drei Zuständen, Runde beenden). Immer im Vordergrund, Doppelklick verkleinert, Inhaltsschutz gegen Aufnahmen.
6. `Spiel starten.cmd` – startet die gepackte exe (setzt vorher `dist-next` an die Stelle von `dist`). `Messung starten.cmd` – `node tools\bench.js`.
7. `tools/stamp.js` (Build-Zähler), `tools/bench.js` (Messung), `tools/build-android.js`, `tools/build_*.py|mjs`, `tools/blender/*.py`.
8. `tools/mobile/` (`index.html`, `mobile-api.js`) – Ersatz für `preload.js` auf dem Handy [Code].

## Wichtigste Ordner und Dateien
| Pfad | Inhalt / Größe |
|---|---|
| `main.js` (71 KB), `preload.js`, `voice.js` (68 KB), `safefile.js` | Hauptprozess, Brücke, Sprachmodul, sicheres JSON-Schreiben |
| `src/game.js` (138 KB) | Spiel-Logik: Runden, Chat, Punkte, Konto, Shows, Monster, Bots |
| `src/globe.js` (227 KB) | Globus, Länder, Kamera, Monster-Modelle |
| `src/round.js` (94 KB) | Bildschirm-Einblendungen (HUD), Ergebnisbild, Rangliste |
| `src/hitfx.js` (69 KB), `src/wheel.js` (38 KB), `src/blackfx.js`, `src/fx.js`, `src/audio.js`, `src/layout.js`, `src/clock.js`, `src/botdata.js`, `src/giftart.js` | Effekte, Rad, Töne, frei platzierbare Einblendungen, Zeitgeber, Bots, Geschenk-Symbole |
| `control.js` (167 KB), `control.html` (155 KB) | Einstellungsfenster (Reiter/Blöcke, Felder, Testknöpfe) |
| `voicelib.js`, `konto.js` | Sprachbausteine-Oberfläche und Schnellstart; Konto-Anzeige |
| `assets/` | Karten, Texturen, Modelle (`models/`), Standard-Töne (`sounds/`), Standard-Bilder (`extras-default/`) |
| Datenordner neben dem Programm | `einstellungen/`, `konto/`, `stimme/`, `stats/`, `spielverlauf/`, `export/`, `extras/`, `monsters/`, `musik/`, `toene/`, `leistung/`, `messung/` (siehe ARCHITECTURE.md) |
| `pruefung/`, `pruefbericht/`, `preview/` | frühere Prüfberichte (19.11. und 22.11.2026), Vorschaubilder |

## Worauf bei Änderungen besonders zu achten ist
- **Regel des Betreibers (Projektgedächtnis):** Neue Funktionen/Änderungen erst nach dem Codewort „Bau“; neue Funktionen kommen in ihren passenden Bereich und tragen das Zeichen „Neu“ (seit Build 155); Tests unsichtbar (`WR_HIDDEN=1`) und stumm (`WR_MUTE=1`) mit eigenem Datenordner (`WR_DATADIR`); läuft `WorldRise.exe`, lässt sich `dist` nicht überschreiben → `npm run pack:next` (Update beim Beenden). [Quelle: Notizen des Betreibers; `Spiel starten.cmd`, `main.js` Z. 187]
- **Zwei Fenster sprechen über Nachrichten (`ctl`)**: Eine Einstellung wirkt nur, wenn (a) im Einstellungsfenster gespeichert (`data-xo` → `config.xopts`), (b) per `ctl`-Nachricht ans Spiel geschickt und (c) im Spiel in `opts.x` gelesen wird. Das Spiel lädt langsamer als die Einstellungen: Nachrichten vor „ready“ gehen verloren, deshalb schickt `gameReady()` in `control.js` alles erneut (Fund 5 der Prüfung, behoben). Jede neue Einstellung, die ein Objekt des Spiels (`globe`, `hud`, `fx`, `hitFx`) anfasst, braucht einen Null-Schutz und das erneute Senden bei „ready“.
- **Zeit:** `src/clock.js` ersetzt `performance.now()` und `setTimeout` (Pause hält alles an). Muss vor allen anderen Teilen importiert werden. Eigene Timer im Spiel nur über diese Funktionen.
- **Kein Test-Gerüst im Repository:** Änderungen müssen im laufenden Programm geprüft werden (siehe RUNBOOK.md, Abschnitt „Testkopie starten“).
- **Doppelte Wege, die zusammen geändert werden müssen:** siehe DECISIONS.md, Abschnitt „Einschränkungen für künftige Änderungen“.
- **Datenschutz:** `stimme/` (Zuschauernamen), `stats/`, `export/`, `konto/`, `einstellungen/`, `spielverlauf/` stehen in `.gitignore` und werden von den Paketen ausgeschlossen (`package.json`, Regex im Skript `pack`). `konto/konto.json` steckt noch in früheren Commits (Inhalt nur Test- und Botnamen, Repository privat; siehe KNOWN_ISSUES.md K-01).
- **BOM:** `src/game.js` beginnt mit einem Byte-Order-Mark (harmlos, aber beim Neuschreiben der Datei erhalten oder bewusst entfernen). [Code]

## Stabil zu haltende Bereiche
- `src/clock.js`, `safefile.js`, `preload.js`-Schnittstelle (`window.api`), die Cache-Schlüssel der Sprache (`c-`, `cn-`, `g1-`…`g4-`, Hash in `voice.js: hash`) – eine Änderung macht gespeicherte Töne unbrauchbar.
- Dateiformate der Datenordner (`konto.json`, `bausteine/*/index.json`, `config.json`).

## Am häufigsten geänderte Bereiche (Git, 176 Commits)
Anzahl der Commits, in denen eine Datei vorkommt [gemessen, `git log --name-only`]: `control.html` 126 · `control.js` 123 · `src/game.js` 99 · `main.js` 68 · `src/globe.js` 60 · `buildinfo.json` 51 (jeder Build) · `preload.js` 48 · `voice.js` 41 · `src/round.js` 40 · `src/hitfx.js` 34 · `src/audio.js` 17 · `src/fx.js` 13 · `src/layout.js` 12 · `src/wheel.js` 11. Das Sprachmodul (`voice.js`, `voicelib.js`) wurde vor allem am 21.–22.11. geändert, Monster/Effekte am 17.–20.11. Commits pro Tag: 16.11.: 1 · 17.11.: 8 · 18.11.: 26 · 19.11.: 22 · 20.11.: 44 · 21.11.: 42 · 22.11.: 33. [gemessen, `git log`]
