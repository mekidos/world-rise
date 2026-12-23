# ARCHITECTURE – World Rise

Stand: Commit `cd18cc1`, 22.11.2026. Sicherheit der Angaben: **[gemessen]**, **[Code]**, **[unbekannt]**, **ANNAHME**, **OFFEN** (siehe PROJECT_CONTEXT.md).

## 1. Gesamtbild

```
 TikTok LIVE ──WebSocket (tiktok-live-connector)──►  main.js  (Electron-Hauptprozess)
                                                      │  Chat/Gift/Like/Member/Follow/Room-Events
                                                      │
        ┌─────────────────────────────────────────────┼───────────────────────────────────────────┐
        │ IPC (preload.js → window.api)               │ IPC                                        │ IPC
        ▼                                             ▼                                            ▼
  Spiel-Fenster 9:16                         Einstellungsfenster                          Overlay-Fenster
  game.html + game.bundle.js                 control.html + control.js                    overlay.html
  (= src/game.js + Module)                   + voicelib.js + konto.js                     (Lampe, Viewer, Knöpfe,
  Rendering: three.js (WebGL)                                                              Rundenzeit, Laufzeit)
  + 2D-Canvas-Effekte + HTML-HUD                        ▲  ▲
        ▲  │                                            │  └── Nachrichten „ctl“ (beide Richtungen, von main.js weitergereicht)
        │  └── Ton: Web-Audio (src/audio.js), wird von LIVE Studio aufgenommen
        │
        └── Sprach-PCM per ctl-Nachricht „voice“ ◄── voice.js (im Hauptprozess)
                                                         │  WebSocket ws://127.0.0.1:3000/stream  (24 kHz PCM16)
                                                         ▼
                                                    VibeVoice-Server (Python, Ordner ..\VibeVoice, getrennt vom Projekt)

 Dateien neben dem Programm (userDir):  einstellungen/ konto/ stimme/ stats/ spielverlauf/ export/ extras/ monsters/ musik/ toene/ leistung/ messung/
```
[Code; Fensteraufbau und Datenfluss beim Betrieb der Testkopie bestätigt **[gemessen]**]

## 2. Prozess- und Fenstermodell (Desktop-Abschnitt)
- Ein Electron-Hauptprozess (`main.js`), **drei** Fenster (`new BrowserWindow` in `main.js`): Spiel (`win`), Einstellungen (`ctlWin`), Overlay (`ovWin`, nur wenn eingeschaltet). Genau eine Programm-Instanz (zweiter Start bringt die vorhandenen Fenster nach vorn, `main.js` Z. 177). [Code]
- `webPreferences`: `preload.js`, `backgroundThrottling: false`, `autoplayPolicy: 'no-user-gesture-required'`; keine Abweichung von den Electron-Standardwerten für `contextIsolation`/`nodeIntegration` gesetzt. [Code]
- Das Spiel-Fenster hat eine Content-Security-Policy (`default-src 'self'`, `connect-src 'self'`); das Einstellungsfenster ebenfalls; `overlay.html` hat **keine** (KNOWN_ISSUES K-17). [Code, gemessen per Zählskript]
- Fenster merken Position/Größe (`rememberBounds`, Konfigurationsschlüssel `winGame`, `winSettings`, `winOverlay`, `gameStd`, `winStd`); Standard: Spiel 9:16 (Breite einstellbar, Standard 360 px laut UI-Text), Einstellungen 900×672 laut UI-Text. Beim Start ordnet `arrangeWindows(big)` beide Fenster nebeneinander (`autoBig` in der Konfiguration: Standard „groß“). [Code]
- Aktualisierung: Ein während des Spiels gebautes Programm liegt in `dist-next`; beim Beenden/Start ersetzt es `dist` (`main.js` Z. 187, `Spiel starten.cmd`: alter Ordner wird zu `dist-old`). [Code; `pack:next` und `pack` **[gemessen]**, der Ersatz-Ablauf selbst nicht]
- Grafikkarte: Auf Laptops mit zwei Chips wird die schnelle (NVIDIA) bevorzugt (`main.js` Z. 5). [Code]
- Mehrere Bildschirme: Fensterposition wird auf dem Hauptbildschirm zurückgesetzt, wenn der gemerkte Bildschirm fehlt. [Code]

## 3. Module und ihre Verantwortung (je Datei)
| Datei | Verantwortung |
|---|---|
| `modlines.js` | Sätze des AI Moderators (eine Liste für Spiel und Aufnahme-Block); `split()` zerlegt sie in feste Teile, Name und Land; `fixedTexts()` liefert, was aufgenommen wird. Spielseitig `src/moderator.js` (spielt zuerst gespeicherte Teile über `mod:sayParts` in `main.js`, sonst den ganzen Satz live), Aufnahmen über `newvoice.js`. |
| `newvoice.js` | Einmal aufgenommene Sätze der Inworld-Stimme (`stimme/inworld/<Stimme>/`); `voice.newVoiceGroups()` gruppiert sie für den Block „Sätze aufnehmen“. |
| `main.js` | Fenster, IPC (86 `ipcMain.handle`, 11 `ipcMain.on`) [gemessen], Chat-Anbindung (`startChat`), Konfiguration (`readCfg/writeCfg`, `cfgFile`), Einstellungs-Export (`snapNow`) und Fern-Umstellung (`applyOverride`), Statistik pro Tag, Musik-/Ton-/Bilder-Verwaltung, Auswahl der Profilbilder (nur TikTok-Hosts), Statistik, Sprachmodul-Anbindung, Konto-Datei |
| `preload.js` | `contextBridge.exposeInMainWorld('api', …)`: 96 `invoke/send` + 12 `on`-Einträge [gemessen]; `api.testMode` = `WR_MUTE` oder `WR_DATADIR` gesetzt und `WR_TESTLIKES` nicht gesetzt |
| `safefile.js` | `readJson`/`writeJson`: atomares Schreiben (Hilfsdatei + Umbenennen), `.bak` der neuesten guten Fassung, beschädigte Datei einmalig als `.broken-<Zeit>` beiseitelegen, Meldung an den Benutzer |
| `voice.js` | Sprachmodul (siehe Abschnitt 6) |
| `src/game.js` | Spiel-Schleife und -Logik: Runden (`startRound/timeUp/endRound/endGame`), Chat (`handleMessage`), Punkte, Warteschlange (`pump/play`), Konto (`kontoAdd/kontoCommand/kontoResults`), Shows (`giftEvent/testShow/runShow/specialBegin`), Monster (`doom`, `summonMonster`, `startWheel`), MON-Leiste (`monAdd/monGiftAdd/roseTick`), Bots und Simulation, `api.onCtl`-Nachrichten, Test-Haken `window.__wr` |
| `src/globe.js` | Globus: Ozean, Länder als hebbare 3D-Platten, Grenzen, Atmosphäre, Kamera-Flüge, Monster-Modelle und -Animationen, Wolken, Satelliten, Mond/Kampfstation |
| `src/round.js` | `createRoundHud`: Kopfzeile, Timer, Rangliste (`.rk`, Variante 2 mit 3D-Drehung, `rankBig`, `rankFlip`), Duell-Balken, Banner (`banner`), MON-Leiste/Hinweis/Ankündigung, Ergebnisbild (`showResults`), Titel-/Abschlussbild |
| `src/hitfx.js` | 2D-Effekte über dem Globus (Partikel, Emojis), Sonderereignisse (`sky`, `ambient`, `santa()` …), eigene Bilder |
| `src/wheel.js` | Glücksrad (Rollen, Drehen, Stoppen, Symbole) |
| `src/blackfx.js` | Effekte auf dem Schwarzbild beim Glücksrad |
| `src/fx.js` | Profilbild über dem Land, Münz-Tropfen, Länder-Schild |
| `src/audio.js` | Web-Audio: synthetisierte Effekte, Musik, Begrenzer/Ducking, `playPcm` (Sprache), `stopSfx`, `setKeepAlive` (Spielrauschen) |
| `src/layout.js` | frei platzierbare Einblendungen (`translate`/`scale` per CSS, Werte in Prozent) |
| `src/clock.js` | einfrierbare Zeit: ersetzt `performance.now` und `setTimeout`; muss zuerst importiert werden |
| `src/botdata.js` | 20 Bot-Namen aus `botnames.json` + 10 Bot-Profilbilder (SVG), `BOT_NAMES` ist ein veränderbares Array |
| `src/giftart.js` | Geschenk-Symbole je Name (Preisliste `E`), `isKnownGift`, `giftEmoji`, `giftTier` |
| `control.js` | Einstellungsfenster: Reiter/Blöcke-Modell (`tabs`, `allCols`, `locate`, `toggleWide`, `moveTop`, `moveBottom`, `placeBlock`, `normalize`, `DEFAULT_TABS`), Felder (`data-xo` → `collect/push`), Schalter (`data-flag`), `sendOpts`, `gameReady` (alles erneut senden), Test- und Editor-Funktionen, Version, `toast`, `busyRun` |
| `einstellungen-liste.js` | Ordnung des Einstellungsfensters ab Build 155: neun Bereiche, Blöcke, feste Nummern, Suchwörter, Icons (`window.EINST`). Ersetzt `DEFAULT_TABS`. |
| `einstellungen-ui.js` | Suche, Nummern, Favoriten, Startseite mit Ampel, „Zuletzt geändert“, „?“-Hilfe, Zeichen „Neu“ (arbeitet auf den echten Feldern in `control.html`) |
| `voicelib.js` | Sprachbausteine (Reiter Einleitung/Name/Schlusssatz/Länder-Einleitung/Zusammensetzen), Schnellstart-Prüfliste, Navigation, Suche |
| `konto.js` | Live-Liste der Spielerkonten, Testknöpfe |
| `overlay.html` | Overlay-Leiste (Lampe, Viewer, Round, Playtime, Knöpfe ▶ Simulation Bots Pause Ende); rahmenlos, 720 × 34 (verkleinert 130 × 34), `setAlwaysOnTop('screen-saver')`, `setContentProtection(true)`; Verschieben per Hand (`ov:drag`), Doppelklick = `overlay:set {collapse}`; Knöpfe senden `ov:act` an das Einstellungsfenster, das sie ausführt und den Zustand über `ov:states` zurückmeldet |
| `tools/*` | siehe RUNBOOK.md |

## 4. Datenfluss der wichtigsten Abläufe
**4.1 Chat → Punkte (Hauptweg).** `main.js: startChat` hört `WebcastEvent.CHAT` → `voice.noteName` (Name merken) und `send('chat', {id, uid, user, avatar, text, delayMs})` → `api.onChat` im Spiel → `handleMessage` (`src/game.js`): Pause/Standby prüfen → `kontoCommand` (Chat-Wort `santa`/`monster`) → `findCountry` → Sperre 5 s → Punkte (10…1, Gäste/Geschenk-Geber ausgenommen) → `scores`/`users` → Warteschlange `queue` → `pump()` → `play(ev)`: Kamera `flyTo`, `fx.drop` (Profilbild, Münzen), Rangliste neu. Gleichzeitig `kontoAdd` (Konto) und `window.api.voiceHello` (Begrüßung, nur echte Zuschauer). [Code; Teilwege **[gemessen]** mit `handleMessage`-Aufrufen in der Testkopie]
**4.2 Geschenk.** `WebcastEvent.GIFT` → `main.js` (`roseStreaks` berechnet Rosen je Serie; Nachricht `monGift` an das Spiel) und `recordGift` (Statistik) → `api.onGift`: `monsterGiftCheck` (Geschenk ruft Monster) → `giftEventCheck` (Geschenk ruft Sonderereignis) → `onGiftInner`: `awardRose` (Punkte an das zuletzt genannte Land oder auf das Konto bis zum nächsten Land: `roseBank`), `kontoAdd` (Coins × `kontoCoin`), Danke-Banner nur für Geschenke der Preisliste (`isKnownGift`) ab `thanksMin` Coins. [Code, Teilwege gemessen]
**4.3 Monster.** Auslöser: voller MON-Balken → `startWheel` → Rad wählt → `doom(kind)`; Geschenk (`monsterGiftCheck`) oder Chat-Wort `monster` → `summonMonster(kind, giftName|null)` (MON-Leiste → Hinweis „Monster = Geschenk“ → rotes Ankündigungs-Feld → nach 5,5 s `doom`). `doom` setzt `round.doomed`, leert die Warteschlange, `holdDoom(9000)` (Auftritt-Sperre), `globe.monster(...)`, danach `afterBoom` → Zustand `over` → Rangliste groß (`hud.rankBig`) → Wiederaufbau → `endRound`. [Code; gemessen: Kamera bleibt während der Ankündigung ruhig]
**4.4 Runde.** `round.state`: `loading` → `play` → `over` (Zeit um oder Zerstörung) → `results` → nächste Runde oder `ended`; dazu `standbyOn` (Warten auf den ersten gültigen Ländernamen), `warmMode` (Optimierungs-Lauf), `likeWait` (Titelbild wartet auf Likes). `timeUp()` zeigt nach 0,9 s die große Liste (`rankBig(true)`) und ruft nach 4,3 s `endRound()`; dort dreht sich die Liste (`rankFlip`) und zeigt auf der Rückseite die Top-10-Spieler, wenn `kontoResults()` Einträge liefert, sonst Länderliste. [gemessen]
**4.9 AI Moderator.** Hauptprozess `inworld.js` (`say`, `status`, `setKey`, `checkVoices`; IPC `mod:say/status/setKey/voices`): ruft `POST /tts/v1/voice:stream` (Modell `inworld-tts-2-flash`, MP3 24 kHz, `Authorization: Basic <Schlüssel>`), liest die Antwort zeilenweise (`result.audioContent`, Base64) und gibt die MP3-Bytes ans Spiel; zählt Zeichen pro Tag (`einstellungen/moderator-usage.json`, Grenze 500.000). Der Schlüssel (`inworldApiKey` in config.json) verlässt den Hauptprozess nicht (`config:load` entfernt ihn). Spiel: `src/moderator.js: createModerator` (Sätze, Warteschlange max. 4, je Art nur der neueste, Vorrang, 3-s-Abstand, Ruhe-Satz nach 30–60 s); Ereignisse aus `src/game.js` (MEMBER über `ctl {type:'member'}` aus `main.js`, Punkte nur echter Zuschauer, Führungswechsel, `startRound`, `endRound`, letzte 20 s, `onGiftInner`); Wiedergabe `src/audio.js: playMp3` (eigener Gain-Kanal, Musik-Ducking, `modDuck` bei lauten Effekten). Ist `opts.x.modOn` an, überspringt `pumpVoice` die Wiedergabe des alten Systems. Hinweis `#modTag` unten rechts. Einstellungen: `moderator-ui.js`, Block `moderator` (Reiter 1).
**4.10 Maskottchen und Animations-Regeln.** (Ab Build 113 besteht das Maskottchen aus Bildteilen in `assets/mascot/`; die folgende Beschreibung des gezeichneten Globus-Caches ist überholt: `src/mascot.js` zeichnet die Teile nur bei geändertem Schlüssel.) `src/mascot.js: createMascot` (Canvas 2D, fester Platz unten rechts oder `moderatorMascot.x/y` in % des Fensters; Globus-Cache `body`, Gesicht nur bei geändertem Schlüssel aus Mund/Blinzeln/Lächeln/Sprechen neu, Atmen und Nicken als `style.transform`), Lautstärke aus `src/mascot-audio.js` (AnalyserNode `modAnalyser()` vor der Moderator-Lautstärke; mit `moderatorMascot.oldVoice` zusätzlich `voiceAnalyser()` an `playPcm`, der alten Sprachausgabe). Regel für HUD-Animationen: dauerhaft laufende Leucht-/Puls-Effekte nicht über `box-shadow`, `text-shadow` oder `filter` animieren, sondern über eine Lichtschicht (`::before`/Kopie) mit `opacity` (Beispiele `.rd-head .hglow`, `.bn.thanks::before`); in Bild-Schleifen DOM-Werte nur bei Änderung schreiben und keine Layout-Größen pro Bild lesen (`fx.js: hudSize`). Monster: `updateMonster` nimmt die Zusatzstufen (`MON.k`) vor dem `update` des Monsters zurück und legt sie danach wieder an.
**4.7a Länder in Gruppen.** `batch` in `src/globe.js` zeichnet ruhende Länder zusammen (höchstens 48 Regionen, je Fläche, Wände, Grenze). `stateTex` hält je Land die Höhe, 0 = hier nicht zeichnen. Aktive Länder (`e.settled` falsch) und Spaßländer zeichnen sich selbst.

**4.7b Sparmodus.** `weak=1` in der Spieladresse (gesetzt von `gameUrl` in `tools/mobile/mobile-api.js`) lädt die Globus-Bilder aus `assets/klein`, vereinfacht Meer, Sterne, Wolken und Grenzlinien und begrenzt auf 60 Bilder/s. `passRootOn()` gibt vor jedem Zeichnen die Lage von `globeRoot` an die ruhenden Ländergruppen weiter; ohne das können sie nach einem Wackeln verschoben bleiben.

**4.8 Flaggen-Speicher.** `flagTexture(c, w)` in `src/globe.js` legt Flaggen-Texturen in `flagCache`. Die kleinen (256 px) bleiben für alle Länder (Vorladen 6 s nach dem Start), die großen (1024 px, Siegerehrung) nur für die letzten 6 (`hiFlags`, `HI_FLAGS_KEEP`); ältere werden mit `dispose()` freigegeben.
**4.7 Wartemodus-Ereignisse.** `standby()` setzt `standbyOn`, setzt Double-Points zurück und plant das erste Ereignis nach 8 s (`waitEv.next`). `waitEventTick` (alle 500 ms) wählt aus `waitKinds()` (`SHOWS`-Schlüssel mit eingeschaltetem Schalter; Monster, Held und Katze zusätzlich mit `wh_<Name>` wie das Glücksrad) einen Eintrag aus einem gemischten Beutel (nie derselbe zweimal hintereinander), fährt die Kamera auf den ganzen Globus (`whenOverview`) und ruft `runShow(kind)` (die Auftritte ohne Zerstörung). Abstand 30 s von Start zu Start. `startRound` beendet das Ganze (`globe.restore()` beendet Monster, `hud.setSpecial(false)`). Schalter `waitEvents` (`data-xo`). Sonderfall `city` (Hauptstadt-Karte): `runShow('city')` ruft `cityShow()` (`src/game.js`): Flug mit `globe.flyTo`, danach `hud.banner({kind:'event', icon: Land, small, text})`, dann `globe.overview`; bricht ab, sobald `standbyOn`/`round.state`/`round.no` nicht mehr passen. Länderliste aus `byIso2` (nur mit `capital`, ohne `fun`), gemischter Beutel `cityBag`; Schalter `waitCity` (`data-xo`, Standard an, nicht in `opts.flags`). Bilder: `assets/capitals/<iso2>.webp`, Liste `assets/capitals/list.json` (beim Start in `capPics` geladen); das Bild ist ein `<img class="cpic">` im Banner und verschwindet mit ihm. Probe: `ctl {type:'show', kind:'city', iso}` (Knopf `cityTest`).
**4.6 Spielverlauf.** `src/game.js: hist*` sammelt Ereignisse im Speicher (`histEv`) und schreibt sie erst, wenn mindestens ein Geschenk kam und ≥ 60 s vergangen sind (`histCheck`); `histBegin` bei `startRound`, `histEnd` bei `standby`/`endGame`; Herkunft `src` = real/bot/sim/test (`srcOfMsg`, `srcOfKey`, Marke `sim:true` an Test-Geschenken). `main.js` (`history:*`) hängt Zeilen an, listet, löscht, räumt auf. Anzeige: Blöcke `history` (Reiter 1) und `history2` (Auswertung) in `control.js`.
**4.5 Einstellungen.** Feld `data-xo` im Einstellungsfenster → `collect()` → `api.saveConfig({xopts})` (→ `main.js: writeCfg` → `einstellungen/config.json`) und `api.ctl({type:'xopts', o})` → `src/game.js` mischt in `opts.x`. Beim Laden der Einstellungen wird nach „ready“ (Nachricht des Spiels) alles erneut gesendet (`gameReady`: `sendOpts`, `__xoPush`, Layout, Wolkenliste, Bilder). Schalter `data-flag` → `opts.flags`. [gemessen: Schalter kontoOn/kontoList wirken sofort; Wolkenliste nach dem Start angewendet]
**4.4a Fern-Umstellung.** `main.js: setInterval(applyOverride, 2000)` liest `export/umstellen.json` (Schlüssel `xopts` wird gemischt, andere Schlüssel ersetzen), benennt sie in `umstellen.angewendet.json` um, schreibt `umstellen.ergebnis.txt`, lädt das Einstellungsfenster neu; `snapNow` schreibt `export/einstellungen.json` (alle Einstellungen + Zusammenfassung der Sprachbausteine). [gemessen]
**4.6 Sprache.** Siehe Abschnitt 6.

## 5. State-Management
- **Spiel:** Modul-Variablen in `src/game.js` (`round`, `scores: Map`, `users: Map`, `queue`, `acct: Map` (Konto), `opts` (`opts.x` = freie Einstellungen, `opts.flags`, `opts.mon`), `mon`, `evHold`, `showHoldUntil`, `doomHoldUntil`, `summoning`). Keine Bibliothek; Hilfsfunktionen im selben File. [Code]
- **Einstellungsfenster:** `tabs` (Reiter→Spalten→Blöcke), `folded`, `blockZoom`, `widths`, Konfig-Schlüssel `tabsLayout`; `window.__monState`, `window.__kontoTop`, `window.__vlibShow` als Brücken zwischen Dateien. [Code]
- **Persistenz:** nur Dateien (Abschnitt 8); Browser-`localStorage` im Einstellungsfenster für `vlibTab`, `vsecOpen`. [Code]

## 6. Sprachmodul (`voice.js`, Hintergrunddienst im Hauptprozess)
- **Server:** `serverStart/serverStop` startet `..\VibeVoice\.venv\Scripts\python.exe demo\vibevoice_realtime_demo.py --model_path microsoft/VibeVoice-Realtime-0.5B --device cuda --port 3000`, Protokoll in `..\VibeVoice\server.log`; `check()` fragt `http://127.0.0.1:3000/config`. Optional nur im Wartezustand (`voiceServerWaitingOnly`, Standard an). [Code]
- **Erzeugen:** `generate(text, tries, key, ov)` (WebSocket `/stream?text=…&cfg=…&steps=…&voice=…`; Qualität `QUALITY.high` = `cfg=1.5`, `max` = `cfg=1.5&steps=10`; 25-s-Zeitgrenze; 5 Wiederholungen bei „busy“ 1013), `gen2` (bis 5 Versuche mit **Störprüfung** `badSound`: Lärm/Musik am Anfang, Hintergrund zwischen Wörtern, Klick/abgeschnittenes Ende, Ton nach dem Satz; Strenge `voiceStrict` locker/normal/streng), `makeSound` (mehrere Versionen, Auswahlregel ruhig/lebhaft/schnell je Namen/Länder/Begrüßung). Ein Server-Aufruf gleichzeitig (`genActive`, `pauseFill`, `libRun`).
- **Abspielen:** `say(parts, kind)` → Warteschlange (`MAX_QUEUE` 6) → `work()` → je Teil `partPcm` → `finishPcm` (Stille vor/nach dem Sprechen auf Null mit Ein-/Ausblenden `trimSilence`, gleiche Lautstärke `normPcm` (`voiceNorm`), optional Tonhöhe `pitchPcm` (`voicePitch`)) → `H.toGame('ctl', {type:'voice', pcm, rate, vol})` → `src/audio.js: playPcm` im Spiel.
- **Begrüßung:** `hello(name)` (aus dem Spiel bei erstem gültigem Ländernamen eines echten Zuschauers, einmal je Programmlauf): bekannt aus früherem Spiel (`backWait`) → „Willkommen zurück“ (`g3-`), sonst `greet` → `greetParts`: **Einleitung** (zufällige gewählte Zeile der Bibliothek `intro`) + **Name** (`g4-<slug>`, einzeln erzeugt, gespeichert) + **Schlusssatz** (zufällige gewählte Zeile `outro`); ohne gewählte Bausteine der ganze Satz in einem Stück (`g1-`, `g2-` fester Teil). Länder: `country(id,name)` mit `cintro` + Land (`cn-<id>`) oder ganze Sätze (`c-<id>`). [Code; Zusammensetzen mit Ersatz-Server **[gemessen]**]
- **Bibliothek:** `stimme/bausteine/<intro|outro|cintro>/index.json` (Zeilen `{id,text,use,chosen,bad}`) + `<id>_<1..3>.pcm`; Bot-Namen: `stimme/test/varianten/<slug>_<1..3>.pcm`, Auswahl `auswahl.json`, Störmarken `bad.json`, gewählter Ton als Cache `g4-<slug>-<Stimme>-<Qualität>.pcm` in `stimme/test/`; eigene Namen `stimme/bausteine/name/extra.json`. Schnittstelle `voice.intro(op, …)` (Befehle `lib`, `libMake`, `libMissing`, `libBad`, `libCancel`, `libPlay`, `libChoose`, `libUse`, `libText`, `libAdd`, `libDel`, `libDefaults`, `libRename`, `compose`, `botExport`, `summary`).
- **Wartezustand:** `setIdle(true)` (Titelbild/Optimierung/Standby) startet Server, `ping`, `idleFill` (fehlende Töne vorab erzeugen: fester Teil, bekannte Namen, Länder wenn eingeschaltet); Spielstart beendet das sofort.
- **Test:** Hörtest (`takesTest`: Qualität/Zufall/Satzzeichen/Betonung/Stimmen), `scanSaved` (Tonhöhen-Spitzen löschen), Bot-Test (`botName`). Nichts davon mit echter Stimme **[unbekannt]**.

## 7. Spiel/Grafik (Hauptschleife, Rendering, Assets, Eingabe)
- **Hauptschleife:** `frame()` in `src/game.js` (`requestAnimationFrame`) → `adaptive` (Qualität senken bei Ruckeln in zwei Stufen: `liteLvl` 1 = ohne Wolken/Bodendetail, 80 % Auflösung; 2 = 64 %; `globe.setLite(level)`), `frameBody()` (Zeit `dt` ≤ 0,05 s; Runden-Logik, `globe.update`, `hitFx.update`, `fx.update`). Frame-Begrenzung `fpsCap`; **Nur-Ton-Modus** (`soundOnly`) überspringt alles. Fehler im Frame werden gemeldet (`giftWarn`), die nächste Schleife läuft weiter. [Code; Nur-Ton-Modus **[gemessen]**: 0 Zeichenaufrufe]
- **Rendering:** WebGL-Canvas `#globe` (three.js), 2D-Canvas `#front` (Effekte), HTML-Elemente für HUD (`#hud`, Klassen `.rk .bn .duel .monbar .rs` …). Einblendungen sind per `src/layout.js` frei verschiebbar (`translate`/`scale`). Sonderereignisse blenden HUD-Teile über die Klasse `#hud.special` aus (CSS in `src/round.js`).
- **Assets:** `assets/` (Texturen `earth.jpg`, `relief.jpg`, `seafloor.jpg`, Länder-Geometrie `geo_f32.bin`/`geo_u32.bin`, `countries.min.json`, Modelle, Standard-Töne, Standard-Bilder `extras-default/`); Nutzer-Dateien in `extras/`, `monsters/`, `musik/`, `toene/` (Dateien werden in den Programmordner **kopiert**).
- **Eingabe:** nur Chat (und Testfeld/Demo im Einstellungsfenster); ein Mausklick auf das Spielbild zählt als Like, solange das Titelbild auf Likes wartet. [Code]
- **Ton:** `src/audio.js`, Effekt-Bus mit Begrenzer; Sprache läuft über den Effekte-Regler (Regler 0 = stumm, auch für die Stimme) [gemessen: Schnellstart-Prüfzeile]; „Spielrauschen“ (`keepAlive`, Standard aus) hält das Programm für LIVE Studio als Tonquelle sichtbar.

- **Grafikschleife ab Build 68:** Ruhende Länder behalten ihren letzten Animationszustand. Höhenänderungen, Fokus, Blinken, Puls und Vergrößerung aktivieren die Berechnung wieder. Die lokalen Matrizen der festen Landteile bleiben erhalten, die Weltmatrizen werden bei Änderungen der Landgruppe oder des Globus (etwa beim Schütteln) nachgeführt. Die HUD-Klassen für Monster und Zerstörung werden nur bei Zustandsänderung gesetzt. Die optionale 3D-Auflösung 75 % (Build 70) ändert nur die Zeichenpuffer des Globus und der vorderen 3D-Ebene. Die CSS-Größe und das übrige HUD bleiben gleich.

## 8. Datenmodell (Dateien; keine Datenbank)
Basis: `userDir(name)` in `main.js` = Programmordner (bei gepackter exe: zwei Ebenen über der exe, also der Projektordner; sonst `__dirname`; `WR_DATADIR` überschreibt). [Code, gemessen in Testkopie]
| Pfad | Format/Inhalt |
|---|---|
| `einstellungen/config.json` | alle Einstellungen: u. a. `xopts` (172 Felder), `optFlags`/Schalter, `tabsLayout`, `layout`, `winGame/winSettings/winOverlay`, `musicVol`, `sfxVol`, `cloudOff`, `extraScale`, `botNames`, `autoBig`, `sounds`, `user` (TikTok-Name; **privat**). Neu seit `cd18cc1`; beim ersten Start aus dem alten Electron-Datenordner kopiert. Daneben `.bak`, `.broken-*` |
| `konto/konto.json` | `{ "<uid | n:<Name> | bot-N>": { n, pts, last } }`; echte TikTok-Nutzer = Schlüssel aus ≥5 Ziffern |
| `stimme/` | `protokoll.txt`, `namen.json` (bekannte Namen), `*.pcm` (Ton-Cache `<Schlüssel>-<Stimme>-<Qualität>.pcm`), `bausteine/…`, `test/…`, `versionen/*.wav` (Hörtest), `fehler.log`; gesamt in `.gitignore` |
| `stats/` | je Kalendertag eine JSON-Datei (echte Zuschauer/Geschenke), Testrunden nur im Speicher; Lesen/Schreiben über `safefile.js` (Sicherung, `.broken-…`), Pfad über `WR_DATADIR` |
| `spielverlauf/` | je Spiel eine Datei `<UTC-Zeit>.jsonl` (eine JSON-Zeile je Ereignis: `start`, `roundStart`, `chat` (`src`, `res`), `gift`, `pts` (`why`), `cmd`, `roundEnd`, `end`). Nur Spiele mit Geschenken und ≥ 1 Minute; Aufräumen nach `xopts.histDays` Tagen (Standard 7) |
| `export/` | `tabs-anordnung.txt`, `einstellungen.json`, `umstellen*.json/txt` (alles in `.gitignore`) |
| `extras/`, `monsters/`, `musik/`, `toene/` | Nutzer-Bilder, Monster-Dateien, Musik, eigene Töne (werden eingeordnet; `_originale`, `_sonstiges`) |
| `leistung/`, `messung/` | Leistungsberichte (Einstellungsblock FPS) und `tools/bench.js`-Ergebnisse |
| `botnames.json` | 100 Namen, davon die ersten 20 benutzt (`BOT_NAMES = slice(0, 20)`), umbenennbar über Konfig `botNames` |
| `buildinfo.json` | `{build, time}`; `tools/stamp.js` zählt bei jedem `pack` hoch |

## 9. Routing / Navigation / Backend-API
- Kein Router, keine HTTP-Routen im Programm. Navigation = Reiter im Einstellungsfenster. Es gibt **keinen** eigenen Server; einzige Netzzugriffe: TikTok (Bibliothek), Profilbilder (nur Hosts `tiktokcdn.com`, `tiktokcdn-eu.com`, `tiktokcdn-us.com`, `tiktokv.com`, `ttwstatic.com`, `byteimg.com`, nur `https`), lokaler Sprachserver. [Code]
- „API“ = IPC-Kanäle (`ipcMain.handle`/`on`) und die Nachrichten `ctl` (Typen im Spiel behandelt: `botNames botReset command cover coverEdit coverSel doom endRound kontoClear kontoGive kontoReq kontoTest layout layoutEdit layoutHidden likes likesSkip live liveEdit monAdd monGift monPct monReset monSyncReq music musicToggle newRound opts pause perf picSound picSoundMap previewItems reloadExtras restartGame sfxTest show showExtra sound voice voiceMark vol warm wheel xopts cloudOff` [gemessen per `grep`]; Typen im Einstellungsfenster behandelt: `botStat cmdResult coverNo coverPos endCd extraScaleChanged fps frozen giftWarn kontoTop layoutChanged likeWait monState musicEnded musicState perfReport perfTick pickExtra ready roundEnded roundStarted scene shown status voiceLog warmDone warmProg wheelIcons`). Schutz: nur lokale Fenster der eigenen App; keine Anmeldung. Kanäle im Überblick: Konfiguration (`config:*`, `tabs:export`, `cfg:applyOverride`), Fenster (`gamewin:*`, `win:arrange`, `window:*`, `overlay:*`), Musik/Töne/Bilder (`music:*`, `sound:*`, `picsnd:*`, `extras:*`, `covers:*`, `clouds:*`, `monsters:*`, `maw:*`, `wheel:templates`, `folder:*`), Statistik/Leistung (`stats:*`, `perf:*`, `sim:viewers`, `warm:countries`), Sprache (`voice:*`), Konto (`konto:load`, `konto:save`), Chat (`chat:start/stop`, `avatar:get`).
- Auth, Rollen, Sitzungen, Zahlung, Mailversand: **trifft nicht zu** (Desktop-App ohne Konten; Zuschauer-„Konten“ sind Spielstände, keine Anmeldung).

## 10. Hintergrunddienste und Timer
Hauptprozess: `setInterval(applyOverride, 2000)`, `snapSoon` (1,5 s nach Speichern) und `setTimeout(snapSoon, 8000)` nach dem Start, `voice.js`: `srvWatch` (alle 5 s beim Start), `idleFill`, `ping`, `setTimeout(saveKnown, 3000)`; Bibliothekszwischenspeicher 5 s. Spiel: Bot-/Simulations-Motoren, `monFlash`-Erinnerung (`setInterval` 60 s), Konto-Speichern 2,5 s nach Änderung, `kontoPush` 0,4 s. Einstellungsfenster: Schnellstart-Prüfung alle 12 s (`voicelib.js`), Konto-Anfrage alle 20 s (`konto.js`), Server-Lampe alle 3 s (`control.js`). [Code]

## 11. Konfiguration und Laufmodi
- **Normal:** gepackte `WorldRise.exe` (`Spiel starten.cmd`) – Daten im Projektordner. **Entwicklung:** `electron .` im Projektordner (`npm start` = bündeln + `electron .`). **Test:** Entwicklungsstart mit `WR_HIDDEN=1 WR_MUTE=1 WR_DATADIR=<Ordner> WR_NOCLAMP=1` und `--user-data-dir=<Ordner>` (Fenster außerhalb des Bildschirms, ohne Ton, eigene Datenordner); in diesem Modus existiert `window.__wr` (Test-Haken: `stats`, `doom`, `timeUp`, `round`, `acct`, `queue`, `focus`, `summon`, `handleMessage`, `scores`, `bonus`, `cloudOffApplied`). **Demo/Optimierung:** Demo-Zuschauer, Bots, Simulation (Reiter „Test und Bots“), „Optimierungs-Lauf“ im Einstellungsfenster. **Mobil:** `tools/build-android.js` (nicht geprüft). [Code; Testmodus **[gemessen]**]
- Umgebungsvariablen: siehe RUNBOOK.md.

## 12. Abhängigkeiten zwischen den Kernmodulen
`game.js` → importiert `globe`, `round`, `hitfx`, `wheel`, `blackfx`, `fx`, `audio`, `layout`, `botdata`, `giftart`, `clock`; `round.js` → `fx.js`; `voice.js` ← `main.js` (init, Aufrufe) und `safefile.js`; `main.js` → `safefile.js`, `voice.js`, `tiktok-live-connector`; `control.js` ← lädt zuerst, danach `voicelib.js` und `konto.js` (greifen auf Globale von `control.js` zu: `toast`, `busyRun`, `DEMO_USERS`, `cfgReady`); `voicelib.js`/`konto.js` lösen sich nicht ohne `control.js`. [Code]

## 13. Tests je Bereich
- **Es gibt keine automatischen Tests im Repository** (kein `npm test`, kein Test-Ordner, keine CI; `.github` nicht vorhanden) **[gemessen: Dateiliste]**.
- Vorhanden: `tools/bench.js` (Messprogramm; in dieser Dokumentationsrunde **nicht ausgeführt**), frühere Prüfberichte `pruefung/Pruefbericht-2026-11-19.md`, `pruefbericht/Pruefbericht_2026-11-22*.md`.
- Die Prüfungen vom 22.11. liefen mit Wegwerf-Skripten (CDP-Steuerung der Testkopie), die **nicht** im Repository liegen. Verfahren: RUNBOOK.md „Testkopie steuern“.
- **Nicht getestet:** echte TikTok-LIVE-Verbindung, echte Sprachstimme (Qualität der Störerkennung, Klang), Maus-Bedienung der Oberfläche, Android-Fassung, Dauerbetrieb über Stunden, Grafikspeicher bei laufendem Sprachserver (nur die Messroutine existiert).

## 14. Technische Annahmen und Randfälle
- Echte TikTok-Spieler haben eine numerische ID (≥5 Ziffern); alles andere gilt als Bot/Test (Konto-Schlüssel, Top-10-Filter).
- `localhost:3000` ist der Sprachserver-Port; Rechner mit 4 GB Grafikspeicher (Hinweis im UI): Server standardmäßig nur im Wartezustand.
- Namen werden für die Stimme bereinigt (`cleanName`: nur lateinische Buchstaben, höchstens 20 Zeichen, Sperrliste `voiceBlock`).
- Das Spiel ignoriert `ctl`-Nachrichten, bis `globe/hud/fx/hitFx` existieren; Einstellungen kommen nach „ready“ erneut.
- Beschädigte Dateien: siehe `safefile.js` (Abschnitt 3).

**Overlay ab Build 73:** Electron reicht das Ziehen auf der freien Leistenfläche als native Fensterbewegung an Windows weiter. Lampenbereich und Knöpfe sind davon ausgenommen. Der Doppelklick auf die Lampe klappt die Leiste ein oder aus. Der neue Befehl overlayWheel geht über den Hauptprozess direkt ans Spiel. Nur aktive Zerstörungsmonster können dabei gewählt werden.

**Schnellsteuerung ab Build 76:** Ein separates, inhaltsgeschütztes Overlay-Fenster für die Rundendauer erhält Position und Auswahl über den Hauptprozess. Das Einstellungsfenster aktualisiert die vorhandene Rundendauer. Der Spielprozess speichert die Dauer der laufenden Runde separat. FPS-Nachrichten versorgen die Meldungsleiste, solange sie offen ist. Die Reihenfolge ihrer Knöpfe liegt als overlayOrder in config.json.

**Golem-Effekt ab Build 77:** Ein zeitlich gedämpfter, kameraorientierter Stauchungs-Transform des gesamten globeRoot wird bei Golem-Landung und Schlägen mit dem bestehenden Wackeln kombiniert. Die Intensität wird über xopts.golemSquash gesteuert. Manuelle Show im Bereitschaftsmodus nutzt testShow mit Zustands- und Rundenschutz.

- Sprecher (ab Build 130): `opts.x.modOn` = Inworld-Moderator (`src/moderator.js`, Sätze und, über `newvoice.js`/`voice.js` `sayNew`, auch Länder, Bot-Namen, Begrüßungen), `opts.x.igOn` = In-Game-Moderator (alte Stimme; Standard `!modOn`). Tonpakete aus `sendNew` tragen `nv:true`; `pumpVoice` in `src/game.js` entscheidet danach. `src/moderator.js` nutzt `realNow`/`realTimeout` aus `src/clock.js`, weil `performance.now`/`setTimeout` die Spieluhr sind (stehen bei Pause).
