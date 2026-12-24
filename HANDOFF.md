# World Rise – Aktuelle Übergabe

## 24.12.2026 · Claude Code · Build 159 · Lautstärke-Zeile, fehlende Musik, graue Knöpfe

`dist` = 159 (übernommen, buildinfo geprüft), Rückfall `dist-old` = 158, nicht gestartet. Geräte bleiben auf 154. **Zu wissen:** Lautstärken nur noch über `window.__ton` (`stumm(k)`, `set(k, v)`, `still()`; k = `m`, `s`, `mod`) und `window.__tonZeile()` in `control.js` anfassen. `music.missing` nennt Titel ohne Datei; `listFor` lässt sie aus. Neue Gründe für graue Rad-Knöpfe in `overlayWheelWhy` (`src/game.js`) eintragen. `musik/` ist nicht in Git (eigene Musik des Benutzers), nur „Monster Trivia Rampage.mp3“ ist von früher noch drin. **Offen:** Ansicht und Ton beim Benutzer; „Focus Atmosphere.mp3“ (Musik zum Ende) fehlt weiter, die Datei wurde nicht gefunden (Suche nicht vollständig); **Entscheidung des Benutzers:** Dank-Banner während eines Flugobjekts (siehe Build 158), nicht freigegeben.

## 23.12.2026 · Claude Code · Build 158 · Monster-Geschenk erst ab halber Spielzeit

`dist` = 158 (übernommen, buildinfo geprüft), Rückfall `dist-old` = 157, nicht gestartet. Vom Benutzer so gewünscht: Ein Monster-Geschenk (Corgi → Schlund) wirkt immer erst nach der Hälfte der Spielzeit; geht es in dieser Runde nicht, dann in der nächsten nach der Hälfte, höchstens eines pro Runde (`monWaiting`, `monWaitingCheck`, `monsterGiftCheck` in `src/game.js`). Die Liste liegt nur im Speicher. Das bezahlte Chat-Wort „monster“ und das Glücksrad durch Rosen kommen weiter sofort. **Offen:** Ansicht im echten Stream; **Entscheidung des Benutzers:** Dank-Banner sind unsichtbar, solange ein Flugobjekt zu sehen ist (`#hud.special .bn`), nicht freigegeben; übrige Punkte im Prüfbericht vom 23.12., Punkte 2 bis 11.

## 23.12.2026 · Claude Code · Build 156 · 15 Behebungen aus dem Prüfauftrag

Ersetzt durch Build 158. Bericht: `pruefbericht/Pruefbericht_2026-12-23.md`. Zu wissen: `document.body.inert` sperrt das Einstellungsfenster, bis `cfgReady` fertig ist; Zahlenfelder werden zentral in der Capture-Phase von `change` begrenzt (`min`/`max` im HTML gelten); `statsOf(null)` meldet eine abgebrochene Runde; `onFail` bei `summonMonster`/`giftEvent` bucht Punkte zurück; für jede neue Dateiübernahme `freeFile`/`refused`/`tooBig` in `main.js` benutzen. **Offen:** Ansicht durch den Benutzer im echten Stream. Geräte bleiben auf 154, bis der Benutzer es sagt.

## 23.12.2026 · Claude Code · Build 155 · neues Einstellungsfenster

`dist` = 155 (übernommen, buildinfo geprüft), Rückfall `dist-old` = 154, nicht gestartet. Geräte bleiben auf 154; das Handy-CSS in `tools/build-android.js` ist vorbereitet. **Neue Einstellung einbauen:** Feld in `control.html`, dazu eine Zeile in `einstellungen-liste.js` (`Nummer | Feld | Name | Suchwörter | Build`, erste Ziffer = Bereich; die Build-Nummer erzeugt das Zeichen „Neu“). Vergebene Nummern nie ändern, der Benutzer bekommt Anweisungen wie „Such 802“. Neue Blöcke in `bereiche` eintragen, nicht mehr in Tab „1“ (den gibt es nicht mehr). `einstellungen-ui.js` arbeitet nur mit Kopien der echten Felder; `__einNr('111')` springt, `__einSuche('ton')` sucht (für Tests). Konfig-Schlüssel: `openBlk`, `favoriten`, `aenderungen`, `neuGesehen`, `tabsLayoutVor155`. **Offen:** Ansicht durch den Benutzer am PC; Ziehen mit echter Maus; danach auf „Bau“ die APK für A17, POCO F3 und Tablet. Prüfungen im BUILD_LOG.

## 23.12.2026 · Claude Code · Build 154 · Sparmodus für schwache Handys, Länder-Fehler aus 152 behoben

`dist` = 154, Rückfall `dist-old` = 152 (**enthält den Fehler „Länder als blaue Fläche nach einem Monster“**), nicht gestartet. APK gleicher Stand auf SM-A176B und auf dem alten Handy d5868a0 (POCO F3, Sparmodus dort automatisch aus) und auf dem Tablet (Redmi Pad 2). **Schwäche der Automatik:** Sie urteilt nur nach Arbeitsspeicher; das Tablet hat 8 GB, aber eine schwache Grafikeinheit und läuft ohne Sparmodus mit rund 27 statt 55 FPS; dort steht er deshalb jetzt auf „Immer an“. Sparmodus: `weak=1`, `WEAK` in `src/globe.js`, Auswahl `#optWeak`, kleine Bilder in `tools/mobile/klein`. Wer `globeRoot` bewegt, braucht nichts zu beachten: `passRootOn()` läuft vor jedem Zeichnen. A17: 38–49 FPS bei Wärmestufe 2, rund 26–36 FPS warm; das Handy drosselt. **Offen:** echte Runde mit TikTok und Ton am A17, FPS am PC mit LIVE Studio. **Ideen, nicht freigegeben:** Text- und HUD-Effekte am Handy sparen, Globus-Bilder am PC halb so groß.

## 22.12.2026 · Claude Code · Handy-APK Stand Build 152 auf dem Galaxy A17

Installiert auf SM-A176B (`..\worldrise-android\android\app\build\outputs\apk\debug\app-debug.apk`); `WorldRise-debug.apk` ist noch die alte Fassung als Rückfall. Altes Handy und Tablet unverändert. Gruppieren bringt dort nur wenig (17–19 → 19–22 FPS), Bremse ist die Grafikeinheit. Sparstufe 1 (`setLite(1)`) bringt rund 30–36 FPS, Länderwände weglassen rund 22–32. **Nächster Schritt, noch nicht freigegeben:** eigene Sparstufe für schwache Handys, billigere Länderwände, kleinere Globus-Bilder, 5–7-s-Hänger nach dem Start untersuchen.

## 22.12.2026 · Claude Code · Build 152 · Länder gruppenweise zeichnen

`dist` = 152, Rückfall `dist-old` = 151, nicht gestartet. `batch` in `src/globe.js`: Ein ruhendes Land (`e.settled`) wird mit seiner Region gezeichnet, `e.resting` zeigt es an; `batch.sync()` läuft in jedem `update`. Wer ein Land dauerhaft anders zeichnen will, muss `e.settled = false` setzen. Vergleich mit der alten Zeichenweise: `WR.globe.batchCountries(false)`. Messwerte im BUILD_LOG. **Offen:** Ansicht und FPS im Stream. **Nächste Ideen, noch nicht freigegeben:** Globus-Bilder halb so groß (gemessen 758 → 495 MB Grafikspeicher), einfachere Grenzlinien aus der Ferne, Wolken als fertiges Bild.

## 13.12.2026 · Claude Code · Build 151 · Behebungen aus dem Prüfauftrag

Build 151 übernommen (`dist` = 151, Rückfall `dist-old` = 150), nicht gestartet. Bericht: `pruefbericht/Pruefbericht_2026-12-13.md` (11 Behebungen, offene Entscheidungen dort). **Offen:** Benutzer hört Follow-Dank, langen Ländernamen und ein Land auf Deutsch; APK erst mit dem nächsten Handy-Bau.

## 12.12.2026 · Claude Code · Build 150 · Deutsch ohne alte Stimme, neu aufnehmen

`dist` = 150, Rückfall `dist-old` = 149. `germanOnly()` in `voice.js`; `nv:make(ids, lang, redo)`, `nv:redo`, `nv:state`; `xoNow()` in `main.js` puffert die Stimm-Einstellungen 1 s. **Offen:** Benutzer wählt die neue Stimme und nimmt alles auf („Deutsch: fehlende Teile“).

## 12.12.2026 · Claude Code · Build 149 · deutsche Stimmen

`dist` = 149 (übernommen, buildinfo geprüft), Rückfall `dist-old` = 148. Neu: `xopts.modVoiceDe` (leer = englische Stimme), Stimmenliste in `config.modVoicesDe`, `voiceFor()` in `modlines.js` bestimmt die Stimme je Sprache; Abfrage `lang_code="de"` in `inworld.js` (Filter laut Inworld-Doku, mit echtem Konto nicht geprüft). **Offen:** Benutzer holt die Stimmen, wählt per Test-Knopf eine aus und nimmt erst dann alle Sätze auf.

## 12.12.2026 · Claude Code · Build 148 · Moderator auf Deutsch

`dist` = 148, Rückfall `dist-old` = 147. Einstellungen `xopts.modLang` (`en`/`de`) und `xopts.modDe` (eigene deutsche Texte, Wörterbuch Englisch → Deutsch); Standardübersetzungen in `modlines-de.js`; deutsche Aufnahmen in `stimme/inworld/<Stimme>_de`. Das Handy bekommt Sprache und Sätze mit der nächsten APK. **Offen:** Benutzer nimmt erst ein paar Sätze auf und hört, ob Theodore Deutsch gut spricht (Aufruf hat keinen Sprachparameter, mit echtem Inworld nicht geprüft). Dieser Commit enthält auch die bis dahin nicht committeten Builds 142–147.

## 12.12.2026 · Claude Code · Build 147 · Ausblenden und Ebenen je Animation

`dist` = 147, Rückfall `dist-old` = 145. `src/figur.js` neu aus MASKOT CHAT (`actions.<name>.hidden` und `.layers`). **Achtung:** Build 146 war unvollständig gepackt (app.asar 48 statt 200 MB, `inworld.js` und viele `node_modules` fehlten, Start mit Fehlerfenster) und wurde verworfen. Ursache ungeklärt; vor dem Übernehmen Größe und Start in versteckter Testkopie prüfen.

## 12.12.2026 · Claude Code · Build 145 · Figur live aus MASKOT CHAT

`dist` = 145, Rückfall `dist-old` = 144. `main.js` `liveFigureDir` (gewählt `moderatorMascot.figureDir`, sonst `MASKOT CHAT/outputs/MaskotChat/Daten/Figuren/<Name>` oberhalb des Spiels, sonst `assets/figur`), IPC `mascot:figure/figurePick/figureAuto`; `src/mascot-figur.js` prüft alle 1,5 s den Dateistand und lädt neu. `src/figur.js` = MASKOT CHAT `web/figur.js` (neu: `actions.<name>.hats`, Zufallswahl). Geprüft in versteckter Testkopie: Fund, Ordnerwahl, Neuladen im Lauf, Helm per `hats`. Nicht geprüft: sichtbares Spiel, der Dialog „Ordner wählen“. Geänderte Bilddateien mit gleichem Namen werden erst nach Neustart neu gelesen.

## 12.12.2026 · Claude Code · Build 144 · neue Kopfbedeckungen

`dist` = 144 (übernommen, Spiel war geschlossen), Rückfall `dist-old` = 143. `assets/figur/Globus/` neu aus MASKOT CHAT (`figuren/Globus`), Auswahl `mascotHat` in `control.html`, `config.moderatorMascot.hat`, `wearHat()` in `src/mascot-figur.js`. Geprüft in versteckter Testkopie: Helm, Cowboyhut, Jubel. Nicht geprüft: sichtbares Spiel.

## 12.12.2026 · Claude Code · Build 143 · Animationen ansehen

`dist` = 143 (übernommen, Spiel war geschlossen), Rückfall `dist-old` = 142. Neu im Maskottchen-Block (Tab „Stimme“): aufklappbarer Bereich mit 47 Knöpfen; Nachricht `mascotPlay` → `mascot.preview(name)` in `src/mascot-figur.js`. Geprüft in versteckten Testkopien (Entwicklung und gepackt) über echte Klicks im Einstellungsfenster. Offen: Ansicht durch den Benutzer im sichtbaren Spiel; die offenen Punkte von Build 142 (Mund mit echter Stimme, Bildrate, Verschieben im Pausenmodus) bleiben.

## 12.12.2026 · Claude Code · Build 142 · Figuren-Abspieler

`dist` = 142 (übernommen, Spiel war geschlossen), Rückfall `dist-old` = 141. Neu: `src/mascot-figur.js`, `src/figur.js`, `assets/figur/Globus/`; `src/game.js` wählt per Proxy zwischen altem Maskottchen und Figur (`config.json` `moderatorMascot.figure`, Schalter im Einstellungsfenster, Standard aus). Spiel-Momente: `mascot.moment('wheel'|'pick_<monster>'|'almost'|'winner')`. Geprüft nur in versteckten Testkopien (Entwicklung und gepackt). **Offen:** Ansicht und Mund mit echter Stimme im laufenden Spiel, Bildrate (Figur zeichnet ca. 30 Bilder/s, nicht gemessen), Verschieben/Größe im Pausenmodus, Klick auf den neuen Schalter. Quelle der Figuren und des Renderers: `D:\.CODEX NEU APPS\MASKOT CHAT` (`figur.js` dort ändern, dann nach `src/figur.js` kopieren; neue Fassung des Globus: `figuren\Globus` nach `assets/figur/Globus` kopieren). Nächster Schritt: Benutzer schaltet die Figur ein und sieht sie im Spiel an.

## 11.12.2026 · Claude Code · Handy-Version umgebaut

APK (156 MB) auf Handy d5868a0, Tablet weiter alt. Neue Aufnahmen kommen mit `npm run sync` in `..\worldrise-android` mit (`pack-voice.js` kopiert `stimme/inworld/<modVoice>`). Offen: Hörprobe, Bots im längeren Spiel. Die APK enthält Namen: nicht weitergeben.

## 11.12.2026 · Claude Code · Handy-APK Stand Build 141

Handy d5868a0 mit neuer APK aktualisiert (installiert, gestartet). Tablet weiter alt. Offen: Hörprobe/Ansicht am Handy durch den Benutzer.

## 11.12.2026 · Claude Code · Build 141

Build 141 liegt in `dist-next` (Spiel lief), installiert ist 140. Duellbalken: Standard 72 % der Bildbreite (`src/round.js`), im Verschiebemodus Breite per Größen-Ziehpunkt (`src/layout.js`, Sonderfall `duel`). Nächster Schritt: Spiel schließen → Übernahme prüfen (buildinfo 141).

## 11.12.2026 · Claude Code · Build 140

Windows 140 installiert, Rückfall `dist-old` = 139. `gaze()` in `src/mascot.js` (Blickrichtung zu `.bg-num`, nur Countdown). Offen: Ansicht im echten Spiel.

## 11.12.2026 · Claude Code · Build 139

Windows 139 installiert, Rückfall `dist-old` = 138. Nur `src/mascot.js`: Augengröße `cd30` (Zahl 2). Offen: Ansicht und Hörprobe des Countdowns im echten Spiel.

## 11.12.2026 · Claude Code · Build 138

Windows 138 installiert, Rückfall `dist-old` = 137. Nur CSS in `control.html`: Leiste `#ovEmb` in eigener Zeile (`header#top` mit `flex-wrap`, `#topL` `display:contents`). Offen: Ansicht durch den Benutzer, Hörprobe der Zahlen (Build 137).

## 11.12.2026 · Claude Code · Build 137

Windows 137 installiert (Spiel war geschlossen), Rückfall `dist-old` = 136; Handy-APK weiter Stand 130. Neu: Leiste `#ovEmb` (control.html/js), `ovPush` sendet an `ctlWin`, `ov:popup` mit `fromCtl`; Zahlen: `trim` in `sayPartsOf`, `quick`/`warm` in `src/moderator.js`; Mimik `cd5…cd1` mit `cd17–cd32`. Offen: Hörprobe der Zahlen (Takt, Lautstärke), Lage der Auswahlfenster an der eingebauten Leiste, Ansicht der Leiste im echten Fenster.

## 11.12.2026 · Claude Code · Build 136

Build 136 liegt in `dist-next` (Spiel lief), installiert ist 135. Fehler behoben: `mod:linesInfo` ignorierte `COUNT`, daher „fehlen: 0“ und keine Aufnahme der Zahlen. Nächster Schritt: Spiel schließen → Übernahme prüfen; Benutzer drückt „Fehlende Teile aufnehmen“ (6 Teile), dann Hörprobe.

## 11.12.2026 · Claude Code · Build 135

Windows 135 installiert (Spiel war geschlossen; Build 134 ist darin enthalten). Handy-APK weiter Stand 130. Neu: `assets/mascot/cd01–cd16.webp`, Mimik `cd5…cd1`/`go` in `SHOW_LOOKS` (`src/mascot.js`), Auslöser in `src/game.js` neben `moderator.count/letsGo`. Offen: Benutzer nimmt im Tab „Sätze“ die 6 Zahlen-Teile auf, Hörprobe und Ansicht im echten Spiel. Nach dem Wunsch des Benutzers kommen Maskottchen-Bildaufträge künftig immer als 4x4-Bilderblatt (siehe Gedächtnis).

## 11.12.2026 · Claude Code · Build 134

Build 134 liegt in `dist-next` (das Spiel lief, Übernahme steht aus; installiert ist 133, Rückfall `dist-old` = 132). Handy-APK weiter Stand 130. Neu: `showHoldUntil` wird in `specialBegin` fest gesetzt (vorher wirkungslos), `moderator.count/letsGo` mit `COUNT` in `modlines.js`. Offen: Benutzer schließt das Spiel (dann Übernahme prüfen: `dist\WorldRise-win32-x64\resources\app.asar` → buildinfo 134), nimmt die 6 Zahlen-Teile im Tab „Sätze“ auf, Hörprobe. Außerdem wartet der Benutzer mit neuen Maskottchen-Bildern (4x4-Bilderblatt, Prompt gegeben) – Einbau erst nach „Bau“.

## 11.12.2026 · Claude Code · Build 133

Windows 133 installiert, Rückfall `dist-old` = 132; Handy-APK weiter Stand 130. Neu: `winner_cap`/`winner` in `modlines.js` (Auslöser in `endRound`, ersetzt dort `end` wenn es einen Sieger gibt), Aufnahmegruppe `capitals`, `voiceStale`/`voiceDropped` (Diagnose), Maskottchen-Auftritt nur bei `focusId == null` (Weihnachtsmann ausgenommen). Offen: Benutzer nimmt „Hauptstädte“ und „Moderator“ im Tab „Sätze“ auf (fehlende Hauptstädte werden live nachgesprochen); Hörprobe; Ursache der einen verschluckten Länderansage über das Diagnosefeld prüfen.

## 11.12.2026 · Claude Code · Build 132

Windows 132 installiert, Rückfall `dist-old` = 131; Handy-APK weiter Stand 130. Neue Stimme (`nv`-Pakete) läuft über `playModPcm` auf dem Moderator-Kanal (nicht mehr Effekte). Pause: `src/moderator.js` wartet/stoppt (`isPaused`), Test ausgenommen. `pick_<Monster>` beim Radstopp. Regler/Kästchen `quickMod`/`quickModMute` oben in `control.html`. Offen: Benutzer nimmt die 27 neuen Rad-Sätze auf; Hörprobe; Maskottchen-Angst-Mimik und Overlay-Regler am echten Gerät prüfen.

## 11.12.2026 · Claude Code · Build 131

Windows 131 installiert, Rückfall `dist-old` = 130; Handy-APK weiter Stand 130. Neue Anlässe in `modlines.js` (`come_*`, `doom_*`, `burst`, `rebuild`, `wheel`, `show_*`, `city`), Auslöser in `src/game.js` (`moderator.event(...)`), Vorrang in `priOf`. Schalter `modMute` (Moderator stumm), Overlay-Popup mit Regler `mod`. Offen: Benutzer muss im Tab „Sätze“ die neuen Teile aufnehmen (256 feste Teile, 8.063 Zeichen insgesamt, davon ca. 50 schon vorhanden); Hörprobe; `rebuild`, Rad, Stadt und Overlay-Regler nur im Code geprüft.

## 11.12.2026 · Claude Code · Build 130

Windows 130 installiert, Rückfall `dist-old` = 129; APK auf dem Handy d5868a0 installiert (Tablet absichtlich alt). Neue Schalter `modOn` = Inworld-Moderator und `igOn` = In-Game-Moderator (alte Stimme; ohne gespeicherten Wert gilt: an, wenn `modOn` aus). `newvoice.on()` = `modOn`; `voiceNew`/`voiceNewAuto` entfallen. Ursache des Moderator-Hängens: Spieluhr (`performance.now`, `setTimeout` in `src/clock.js`) steht bei Pause; Moderator nutzt `realNow`/`realTimeout`. Offen: Hörprobe im echten Spiel mit Länder-/Bot-Ansagen in Theodore (nur Einzeltest, keine echte Inworld-Antwort), Handy-Hörprobe, Klang der zusammengesetzten Sätze.

## 11.12.2026 · Claude Code · Build 129

Windows 129 installiert, Rückfall `dist-old` = 128. Satz-Editor: Block `modlines` im Tab „Sätze“ (`moderator-ui.js`), Daten im Einstellungsfeld `modLines` (JSON `{Anlass:[Sätze]}`, leer = Standard aus `modlines.js`), Prüfung `modlines.check`, IPC `mod:linesInfo` und `mod:preview`. Aufnahme-Gruppen jetzt `mod`, `countries`, `intro`, `cintro`, `botnames`, `botgreet`. APK gebaut, NICHT installiert (Handy nicht verbunden): später `adb -s d5868a0 install -r ../worldrise-android/WorldRise-debug.apk`; das Tablet ist absichtlich noch alt. Offen: echte Inworld-Aufnahme und Hörprobe.


## 10.12.2026 · Claude Code · Build 128

Windows 128 installiert, Rückfall `dist-old` = 127. Neue Tab-Ordnung (`DEFAULT_TABS` in `control.js`, einmalig `layoutThemed2`, alte Anordnung in `tabsLayoutBackup`), Bot-Tab mit Hauptschalter (`#botMode` setzt `botsOn` + `botScope`, neu `botVoice`), Block `voicerec` mit Gruppen aus `voice.newVoiceGroups()`. Moderator: `modlines.js` + IPC `mod:sayParts` (gespeicherte Teile, Name wird einmal aufgenommen; Schalter `modSaved`). APK auf dem Handy d5868a0 (Display war gesperrt, nicht angesehen), Tablet absichtlich alt. Offen: echte Inworld-Aufnahme und Hörprobe, Ansicht der neuen Tabs durch den Benutzer. Die Bot-Texte nennen „25 Bots“, die Tabelle zeigt 20: prüfen.


## 10.12.2026 · Claude Code · Build 127

Windows 127 installiert. APK wurde danach mit Build 128 auf dem Handy installiert. Offene Entscheidungen im Prüfbericht.

## 03.12.2026 · Claude Code · Prüfauftrag: 8 Behebungen im Quellstand (nicht gebaut, nicht committet)

Bericht: `pruefbericht/Pruefbericht_2026-12-03.md`. Installiert ist weiter Build 126 ohne diese Änderungen. Nächster Schritt nach „Bau“: Windows-Paket und APK, BUILD_LOG, Commit.

## 03.12.2026 · Claude Code · Build 126 (übernommen)

Windows 126 ist übernommen. Als Nächstes nimmt der Benutzer die Sätze selbst auf (Knopf im Block AI Moderator) und prüft den Klang; erst dann APK neu bauen, damit das Handy die neue Stimme bekommt. Inworld-Nutzungsbedingungen zum Speichern sind nicht geprüft.

## 03.12.2026 · Claude Code · Build 125

Windows 125 und APK installiert. Offen: Prüfung durch den Benutzer (Demo-Fenster, Ansagen, Rosen). Länder haben keinen Schlusssatz; der wäre eine neue Funktion.

## 03.12.2026 · Claude Code · Build 124: Ansagen bei Andrang

Windows 124 und APK installiert. Offen: Hörprobe auf Handy und PC durch den Benutzer; einmal beobachtete fehlende Ansage bei Andrang (nicht reproduziert).

## 03.12.2026 · Claude Code · Handy: Demo und Geschenk-Auswahl

Nur `tools/mobile/index.html`, APK installiert, Windows weiter Build 123. Offen: Prüfung auf dem Handy durch den Benutzer. Solange die Demo läuft, beginnt auch nach einem Rundenende im Wartezustand wieder eine Runde.

Stand 03.12.2026 · Claude Code · Build 123 installiert, Android-App gleich. Maskottchen-Plätze (`cfg.places`, Reiter 1), Länder nie doppelt. Offen: Ansicht durch den Benutzer, Monster-Platz ungetestet. Rückfall `dist-old` = Build 122.

Stand 03.12.2026 · Claude Code · Android-App neu installiert: Verschieben bei Pause und Sprache aus Aufnahmen (`tools/pack-voice.js`, `tools/mobile/mobile-voice.js`, Logik an `voice.js` angelehnt: bei Änderungen dort mitziehen). Am Handy geprüft: drei Ansagen abgespielt, Maskottchen und Zeitanzeige per Wischen (adb) verschoben und zurückgesetzt. Maskottchen-Position wird erst beim Weiterspielen gespeichert. Offen: Hörprobe durch den Benutzer. Die APK enthält Aufnahmen mit Namen: nicht weitergeben. Windows unverändert 122.

Stand 03.12.2026 · Claude Code · Android-App (Stand Build 122) auf dem Handy des Benutzers installiert; dort gestartet und geprüft (Demo-Länderwahl, Rad, Golem, Explosion, Siegerbild; keine Fehler im Protokoll). Nicht geprüft: Ton, Bildrate, Einstellungsfenster am Gerät. Neue `window.api`-Funktionen ohne Prüfung durch die Seite in `tools/mobile/mobile-api.js` (`pcOnly`) ergänzen. Bau: siehe RUNBOOK. Windows unverändert Build 122.

Stand 03.12.2026 · Claude Code · Build 122 installiert. Explosions-Effekte in `src/boomfx.js` (Schalter `opts.x.boomDust/Wave/Cracks/Fire/Flags/Nebula/Hole`). Offen: Bildrate während der Explosion im echten Spiel messen, Ansicht im Stream. Rückfall `dist-old` = Build 121.

Stand 03.12.2026 · Claude Code · Build 121 installiert. Warte-Szenen (`SCENES`, Testhilfe `testScene`), Schlaf nach 90 s, `NAP` = 30 s ohne Spiel. Offen: Ansicht durch den Benutzer. Rückfall `dist-old` = Build 120.

Stand 03.12.2026 · Claude Code · Build 120 installiert. Maskottchen: UFO-Wut, größere Hüte, schneller Schlaf ohne Spiel (`IDLE_SLEEPY`/`IDLE_ASLEEP`, `isIdle`). Offen: Ansicht durch den Benutzer. Rückfall `dist-old` = Build 119.

Stand 03.12.2026 · Claude Code · Build 119 installiert. Neue Maskottchen-Animationen (`src/mascot.js`; `NATIVE`/`PAIR` für die Handbilder, Schlafzeiten `SLEEPY_AFTER`/`ASLEEP_AFTER`, `testQuiet`/`testHand` für Tests). Offen: Ansicht durch den Benutzer im Spiel und Stream. Rückfall `dist-old` = Build 118.

Stand 02.12.2026 · Claude Code · Build 118 installiert. Fehlende Maskottchen-Reaktionen behoben (zwei Uhren: `performance.now()` = Spieluhr, in `src/mascot.js` sonst `realNow`). Protokollierung entfernt. Offen: Bestätigung durch den Benutzer im echten Spiel. Rückfall `dist-old` = Build 117.

Stand 02.12.2026 · Claude Code · Build 117 installiert (buildinfo geprüft). Offener Fehler: laut Benutzer keine Reaktion bei Santa/UFO/Kühen, nicht nachstellbar. Nach seinem Test `messung/spiel_<Datum>.log`, Zeilen `MASKOTTCHEN`, lesen; danach Protokollierung wieder entfernen. Rückfall `dist-old` = Build 116.

Stand 02.12.2026 · Claude Code · Build 116 installiert. UFO-Reaktion des Maskottchens dreistufig; mit echtem UFO-Auftritt in der Testkopie geprüft. Offen: Ansicht im Stream. Rückfall `dist-old` = Build 115.

Stand 02.12.2026 · Claude Code · Build 115 installiert. Maskottchen: `cheer()` beim Neuaufbau, `event(kind)` für harmlose Auftritte (`SHOW_LOOKS` in `src/mascot.js`). Offen: UFO über echten Auftritt, Ansicht im Stream. Rückfall `dist-old` = Build 114.

Stand 02.12.2026 · Claude Code · Build 114 installiert. Maskottchen reagiert auf Geschenke (`mascot.react` in `onGiftInner`), Monster und Superheld (`getThreat` in `src/game.js`), Gesten-Rotation und Leerlauf-Gesten, Größe 25–400 % mit Eckpunkt. Geprüft nur in unsichtbarer Testkopie; offen: echte Geschenke/Stream ansehen, Superheld als Besuch. Rückfall `dist-old` = Build 113.

Stand 02.12.2026 · Claude Code · Build 113 installiert. Neues Maskottchen aus Einzelteilen (`assets/mascot/`, `src/mascot.js`, Stimmungen über `mascot.mood(kind)`), verschiebbar bei Pause. Geprüft nur in unsichtbarer Testkopie; offen: Ansicht mit echter Stimme, Pfeiltasten/Doppelklick. Hinweis an den Benutzer: `voicePartCountry` ist bei ihm aus (darum nur Ländername). Rückfall `dist-old` = Build 112.

Stand 02.12.2026 · Claude Code · Build 112 installiert (nach dem Schließen des Spiels übernommen, buildinfo geprüft). Schalter `moderatorMascot.oldVoice` („Maskottchen spricht mit der alten Stimme“): Maskottchen + Schild auch ohne Inworld, Mund folgt `playPcm` über `voiceAnalyser` (`src/audio.js`). AI Moderator an hat weiter Vorrang (alte Stimme stumm). Geprüft in unsichtbarer Testkopie mit künstlicher PCM; offen: echte VibeVoice-Stimme ansehen. Rückfall `dist-old` = Build 111.

Stand 02.12.2026 · Claude Code · Build 111 installiert. 18 Hauptstadt-Bilder (`assets/capitals`, KI aus Magnific; Kiew zeigt eher eine allgemeine Kirche als die Sophienkathedrale). Maskottchen `src/mascot.js` + `src/mascot-audio.js` (config.json `moderatorMascot`, nur mit AI Moderator). Animations-Optimierung nach Messung: Überschrift glow/neon/shine und Dank-/Double-Banner per Opacity-Lichtschicht statt animiertem Schatten/Filter, `fx.js: updatePins` schreibt nur Geändertes; Monster mit Auftauch- und Atemstufe (`globe.js: updateMonster`, `MON.k`). Messung: glow Stil-Arbeit 315 → ~35 ms/s. Offen: Maskottchen-Ziehen, Monster-Auftauchen im echten Spiel ansehen, echte Inworld-Stimme. Messskripte nur im Scratchpad (nicht im Projekt). Rückfall `dist-old` = Build 110.

Stand 02.12.2026 · Claude Code · Build 110 installiert. AI Moderator (Inworld TTS-2 Flash) parallel zum alten Sprachassistenten: `inworld.js` (Hauptprozess, Schlüssel `inworldApiKey` in config.json, Tagesbudget 500.000 Zeichen in `einstellungen/moderator-usage.json`), `src/moderator.js` (Sätze, Warteschlange, 3-s-Abstand, Vorrang), `moderator-ui.js` + Block „AI Moderator“ in Reiter 1, `src/audio.js: playMp3`. Schalter `modOn` (aus = altes System wie bisher), `modVoice`, `modVol`. Berlin-Bild jetzt 48 KB und 50 % Breite. Nur mit nachgebautem Server getestet (Ablauf, Fehler, Grenze, MP3-Wiedergabe); offen: echter Schlüssel (Modell-ID am Streaming-Endpunkt und die 8 Stimmennamen sind nicht bestätigt, Knopf „Stimmen bei Inworld prüfen“), Klang, Stummschalten des alten Systems zur Laufzeit. Test-Hilfe: `WR_INWORLD_URL` (nur mit `WR_DATADIR`). Rückfall `dist-old` = Build 109.

Stand 01.12.2026 · Claude Code · Build 109 installiert. Hauptstadt-Karte zeigt jetzt ein Bild, wenn das Land in `assets/capitals/list.json` steht (bisher nur DE, `assets/capitals/de.webp`, 640x360, 22 KB, KI-Bild aus dem kostenlosen Magnific-Zugang: 20 Bilder pro Tag, Neustart 00:00 UTC). Weitere Länder: Bild als `<iso2>.webp` ablegen und den Code in list.json eintragen, dann neu bauen. Probe-Knopf in Reiter 1 / „Wartemodus: Ereignisse“ (nur im Wartemodus). Geprüft in unsichtbarer Testkopie mit Bildschirmfoto; im echten Spiel noch nicht angesehen. Rückfall `dist-old` = Build 108.

Stand 01.12.2026 · Claude Code · Build 108 installiert. Neues Wartemodus-Ereignis „Hauptstadt“ (`cityShow` in `src/game.js`, Schalter `waitCity` in Reiter 1): Flug zu einem Land, Karte mit Hauptstadt, Flagge und Einwohnerzahl, dann zurück; ohne Bilder. Geprüft in unsichtbarer Testkopie (Texte, Flagge, Rückkehr der Kamera), aber noch nicht im echten Spiel angesehen. Rückfall `dist-old` = Build 107. Hintergrund: Der Benutzer bekommt auf TikTok LIVE den Hinweis, der Stream werde nicht empfohlen (Richtlinien); Ursache unbekannt, Verdacht Bots/Wartemodus; Recherche ergab keine feste TikTok-Liste (Safety Center in der App nennt den Grund). Nächster Schritt laut Benutzer: wirkt die Karte, dann ein paar Länder mit KI-Bildern testen. Offen aus Build 107 bleibt die Prüfung der adaptiven Qualität im echten Spiel.

Stand 30.11.2026 · Claude Code · Build 107 installiert. Große Siegerflaggen werden auf die letzten 6 begrenzt (`src/globe.js`), die adaptive Qualität hat zwei Stufen (80 % und 64 % Auflösung, `setLite(level)`, `src/game.js: adaptive`, Schalter „adaptive“ standardmäßig aus). Grundlage war ein fremder Leistungsbericht („WORLD RISE FEHLER.txt“): nachgeprüft, nur Befund 1 (Flaggen) und der Auflösungsteil von 6/10 wurden umgesetzt; Label-Texturen, Sterne, Wolken-Aufräumen und GPU-Speicherabfrage stimmen nicht oder sind schon erledigt. Messung in der Testkopie: 90 Siegerflaggen, Texturen vorher 200→371 (weiter steigend), nachher 185→286 (flach). Übernahme mit `Spiel starten.cmd` und `WR_NOSTART=1` gelang (dist-old war nach dem PC-Neustart wieder frei); Rückfall `dist-old` = Build 106. Offen: automatisches Umschalten bei echtem Ruckeln und echten GPU-Speicher im laufenden Spiel prüfen (FPS-Block, Reiter „Auswertung“, Schalter „adaptive“ in „Einstellungen dieses Fensters“); Sicherungen aufgeräumt: nur `dist-old` (Build 106), `dist-sicherung-build105-vor106` und `-build104-vor105` sind noch da; die Testpakete `dist-pruefung-*` wurden auf Wunsch des Benutzers gelöscht; künftig nach jedem Build nur die letzten zwei Sicherungen behalten. Vor Weitergabe an Codex: AGENTS.md lesen.

Stand 27.11.2026 · Codex · Build 106 installiert. Sprachtest speichert jeden erzeugten Abschnitt unter stimme/freitext-abschnitte mit SHA-256-Schlüssel aus Text, Stimme, Qualität und Server. Bei Fehler drei Versuche, danach „Weiter erzeugen“; vorhandene Teile werden auch nach Neustart wiederverwendet und nur kompletter Text wiedergegeben. Stimmen-/Serveränderung verhindert falsche Wiederverwendung. Änderungen voice.js, control.js und control.html; Paket in dist-pruefung-build106. Isolierter Pakettetest mit simuliertem Sprachserver: Fehler bei Teil 16, erste 15 gespeichert, nach Neustart nur 16 bis 20 erzeugt, vollständige Wiedergabe und Replay; kein echter VibeVoice-Hörtest. Build 106 am gewohnten EXE-Pfad installiert und per Hash und Buildnummer geprüft. Build 105 unter dist-sicherung-build105-vor106 gesichert. Nächster Schritt: Mit echtem Sprachserver prüfen, insbesondere den vom Nutzer gemeldeten Teil 16.

Stand 27.11.2026 · Codex · Build 105 installiert. Der Testblock für eigene Sätze teilt Texte an Satz- und Wortgrenzen in kurze Abschnitte (höchstens acht Wörter, 75 Zeichen außer einzelnen längeren Wörtern), erzeugt sie seriell und spielt erst nach vollständiger Erzeugung die zusammengesetzte Aufnahme ab. 200 ms Pause zwischen Abschnitten, Fortschrittsanzeige, Replay; Fehler nennt die fehlgeschlagene Abschnittsnummer und spielt kein unvollständiges Ergebnis ab. Dateien voice.js, control.js, control.html, preload.js. Paket in dist-pruefung-build105 mit getrennten Daten und simuliertem Sprachserver geprüft: Sechs Sätze und gespeicherter Text (20 Abschnitte) unverfälscht übertragen, ein vollständiger PCM-Block und Replay, Fehler bei zweitem Abschnitt ohne Teilwiedergabe und Server-aus-Meldung. Kein Test mit echtem VibeVoice und kein Hörtest. Build 105 am normalen EXE-Pfad installiert und per Hash und Buildnummer geprüft; Build 104 unter dist-sicherung-build104-vor105 gesichert. Nächster Schritt: Nutzer startet die übliche EXE und prüft den eigenen Text mit dem echten Sprachserver.

Stand 27.11.2026 · Codex · Build 104 installiert. Tab 1 hat den Block „Sprachausgabe: eigene Sätze testen“, Textfeld für bis zu 1000 Zeichen, Erzeugen/Abspielen und erneutes Abspielen. Text wird in xopts gespeichert, letzter Ton ist nur während des Programmlaufs im Speicher. Nutzung benötigt aktiven Sprachserver und Effekttöne; Ton wird über vorhandenen Spiel-Audio-Pfad gesendet. Dateien control.html, control.js, preload.js, main.js, voice.js. Getrennter Pakettest mit simuliertem Sprachserver: Text, PCM im Spielfenster, Replay, gespeicherter Text und Fehler bei ausgeschaltetem Server geprüft. Kein Hörtest mit echtem Sprachserver. Build 103 unter dist-sicherung-build103-vor104. Nächster Schritt: Nutzer testet eigene Sätze mit echtem Server.

Stand 27.11.2026 · Codex · Build 103 installiert. Auswertung / Bildrate (FPS) hat zwei automatische 3-Minuten-Vergleichstests mit oder ohne kleineren 3D-Puffer. Beide aktivieren temporär vorhandene Flächenhöhen, geben feste Bot-Länderliste je Sekunde ein, starten nach 30 Sekunden das Rad mit Golem, verkürzen Ergebnisphase und wiederholen. Nach 180 Sekunden wird ein FPS-Bericht mit Variante gespeichert, GAME OVER gezeigt und Wartemodus aktiviert. Testmodus sperrt TikTok-LIVE und erzeugt keine Testkonten, Spielverläufe oder Rundenstatistiken; Darstellung/Flächeneinstellungen werden nicht dauerhaft verändert. Änderungen in control.html, control.js, src/game.js. Test mit getrennten Daten: kleiner Modus über UI volle 180 Sekunden, Golem, Bots, erneute Runde, Bericht und Wartemodus erfolgreich, normaler Modus beschleunigt ebenso. Kein echter TikTok-LIVE-Test. Build 102 unter dist-sicherung-build102-vor103 gesichert. Nächster Schritt: Nutzer beide Tests bei vergleichbarer Umgebung ausführen lassen und neue Berichte auswerten.

Stand 26.11.2026 · Codex · Build 102 installiert. Tab Globus / „Globus: obere und untere Fläche“ enthält den Schalter „Kleinere 3D-Zeichenfläche (Test, bei aktiven Flächen)“. Standard aus; Benutzer kann mit existierender Messung vergleichen und zurückschalten. src/globe.js verwendet bei aktivem Schalter einen auf die freie Höhe reduzierten WebGL-Zeichenpuffer, angepassten Kamerabildausschnitt und Bildschirmkoordinaten. Siegerfront wird weiterhin in voller Höhe gezeichnet. Bei ausgeschalteten Flächen bleibt alte Darstellung. Dateien control.html, src/game.js, src/globe.js. Pakettest in getrennten Daten: bei 18 % oben und 12 % unten 1920 auf 1344 Pixel, gleiche projizierte Position bei angehaltener Kamera, zurück auf 1920; Bild/Farbe und Aus-Zustand geprüft. Kein Test mit LIVE Studio, keine Sichtprüfung aller Monster und Siegeranimationen. Build 101 unter dist-sicherung-build101-vor102. Nutzer führt Vergleichsmessungen aus.

Stand 25.11.2026 · Codex · Build 101 installiert. Auswertung / Bildrate (FPS) bietet Start, roten Stopp und Berichte öffnen. Bestehende Leistungsmessung speichert in leistung eine Datei pro Lauf mit Sekundenverlauf, Tätigkeiten und Zusammenfassung. Letzter Bericht wird während der Messung und beim Stopp aktualisiert; kurzer Lauf erzeugt eigene Datei. Dateien control.html, control.js, src/game.js, main.js. Pakettest mit getrennten Daten: Start, Stopp, Verlauf und zwei unabhängige Berichte geprüft. Build 100 gesichert unter dist-sicherung-build100-vor101. Nächster Schritt: Nutzer führt seinen Test aus und meldet, dass er beendet ist. LIVE Studio und echte Streambedingungen ungetestet.

Stand 25.11.2026 · Codex · Build 100 installiert. Globus-Tab enthält neuen Block „Globus: obere und untere Fläche“ mit Schalter, getrennten Höhen und Farben, getrennten Bildern und Kameraverschiebung. Bilder werden unter extras/globusflaechen kopiert. WebGL-Scissor begrenzt den 3D-Zeichenbereich, Kamera-Viewoffset erhält Projektionen. Aus-Zustand ist Standard. Dateien game.html, control.html/js, preload.js, main.js, src/game.js und src/globe.js. Build 99 unter dist-sicherung-build99-vor100 gesichert. Tests mit separaten Daten: Ein/Aus, Farben, 18/12 Prozent, projizierte Kameraverschiebung und PNG-Datenübertragung. Kein LIVE-Studio-FPS-Vergleich und kein echter Dateidialogtest. Nächster Schritt: Nutzerbildwahl und Darstellung im laufenden Spiel prüfen.

Stand 24.11.2026 · Codex · Build 99 installiert. Bot-Hauptschalter im Zahnrad oben und im Overlay, englische Optimierungsanzeige, adaptive 3D-Pixelzahl und weniger Zwischenbilder in Monsterproben. Länderaufnahmen umgehen die Synthese-Warteschlange. Änderungen in control.html/js, overlay.html, src/game.js, src/globe.js, src/round.js, voice.js, main.js. Paket mit separaten Daten geprüft: beide Schalter synchron und künstliche Länderaufnahme am Spielfenster empfangen. Auswertung siehe LEISTUNGSBERICHT.md. Sicherung dist-sicherung-build97-vor99. Offen: vergleichbare lokale Aufnahme mit LIVE Studio und Hörtest im Stream.

Stand 24.11.2026 · Codex · Build 97 installiert

- **Installiert:** Build 97 am normalen EXE-Pfad, Build 96 unter `dist-sicherung-build96-20261124-141009` gesichert. Nach Übernahme nicht automatisch gestartet. Vorbestehende Änderungen und Nutzerdateien erhalten.
- **Länder-Einleitung:** Gewichtungszeilen zeigen getrennte Prozentanteile für Punkte und ohne Punkte, berechnet nur aus jeweils aktiven aufgenommenen Zeilen. Eine einzige aktive Tour-Zeile zeigt 100 %; Regler ist auch für Tour-only-Zeilen nutzbar.
- **MON-Balken:** `src/round.js` behält beim Ausblenden der Hinweis-/Ankündigungsvariante deren Klasse bis nach der Ausblendung bei, sodass Totenköpfe während des Fades nicht zurückblitzen.
- **Sprachserver:** Nutzer hat ausdrücklich gewünscht, dass er bei aktiviertem Autostart auch während laufender Runde aktiv bleibt, damit neue Namen live erzeugt werden. `voice.js` lässt Auto-Start unabhängig vom Spielzustand laufen und versucht bei unerwartetem Prozessende begrenzt erneut; manuelles Stoppen beendet ihn weiterhin. Einmalige Migration `voiceAutoAllV97` setzt für die vorhandene Auto-Einstellung `voiceServerWaitingOnly=false`; die bestehende Option zur Live-Namensgenerierung bleibt unverändert. Der Schalter für den leisen Signalton bei Server-Bereitschaft liegt unter Zahnrad / Einstellungen dieses Fensters (`voiceServerReadyTone`).
- **Sprachvarianten:** `countryvoices.js`, `botvoices.js` erlauben mehrere Varianten nacheinander anzuklicken; vorhandene backendseitige `libChain` erzeugt sie seriell. Orange während Warteschlange/Arbeit, lila nach Erfolg; Bot-Status wird mit Sprachbausteine-Namentabelle synchronisiert. `voicelib.js` unterstützt mehrere gleichzeitig vorgemerkte Varianten.
- **Eigene Einblendung:** Tab 1 / `Eigene Einblendung: Text und Bild`: ein-/ausschalten, Text und Bild, Größe, Textfarbe und Position. Bildauswahl kopiert Datei nach `extras/einblendungen`, Aus-Auswahl-entfernen löscht die Datei nicht. `custominfo.js`, `main.js`, `preload.js`, `src/game.js`.
- **Tests:** Build 97 getrennt: Prozent 100 %, MON-Fade ohne Totenköpfe, eigene Text-/Bildanzeige und Dateierhalt. Je drei Länder-, Bot- und Satzvarianten via künstlichem WebSocket-Server nacheinander erzeugt, orange/lila und Botansichten-Synchronisation geprüft. Künstlicher Server: Auto-Start auch nach Wechsel in laufendes Spiel, Migration, Signalton an und aus geprüft. Paket-/Quellvergleich, installierte Buildnummer. Kein echter TikTok-, VibeVoice- oder Originalton-Test; eigener Bild-Dialog nicht mit Benutzerdateien getestet.
- **Nächster Schritt:** Nutzer startet normale EXE und prüft echten Sprachserver, seine Aufnahmen und die eigene Einblendung im Spiel.

# World Rise – Aktuelle Übergabe

Stand 24.11.2026 · Codex · Build 96 installiert

- **Installiert:** Build 96 am normalen EXE-Pfad; Build 95 unter `dist-sicherung-build95-20261124-123556` gesichert. Spiel nach Übernahme nicht automatisch gestartet. Vorbestehende uncommittete Änderungen und Nutzerdateien erhalten.
- **Länderansagen:** In der Sprachbausteine-Tabelle hat jede Länder-Einleitung zusätzlich `Ohne Punkte`. Dies nutzt ein getrennt gespeichertes `tour`-Flag, auch wenn die Zeile für Punkte deaktiviert ist; vorausgesetzt ist eine ausgewählte vorhandene Aufnahme. Bei automatischer Kamerafahrt nach Erreichen des Landes wird ein passender Satz und Ländername angefordert; Token und `stopPcm` verhindern Wiedergabe beim falschen Land oder nach Unterbrechung/Pause. Die Tour wartet bei bereits laufender Ansage begrenzt auf ihr Ende. Bisherige Gewichtung und An-/Aus-Zustände für Punkte bleiben erhalten.
- **Punkte-Länder:** Nutzerwunsch „jedes Punkte-Land“ wird beim ersten Start einmalig auf `voiceBotCountryMode=every` gestellt (`countryAlwaysV96`); danach frei umstellbar. Bestehende Ansagen synchronisieren sich weiterhin mit Länderanzeige und können bei raschen Wechseln/anderer Sprache entfallen, statt falsch zugeordnet zu werden. Echte Zuschauer unverändert.
- **Botnamen:** Block `Bot-Namen und Profilbilder` in Tab 1 hat jetzt Filter, drei Varianten mit Auswahl/Abspielen/Neuerzeugung, Sammelerzeugung fehlender Varianten und Abbruch. Bestehende Botaufnahmen und Einstellungen werden beibehalten.
- **GAME OVER:** Im Block `Einblendungen: anordnen, ein- und ausschalten` gibt es Schalter und Auswahl/Probe/Zurück für den eigenen Sound `gameover`; stiller Standard, vorhandene andere Töne unverändert. Bei allen drei `hud.gameOver`-Aufrufstellen wird der Ton bei aktiviertem Schalter ausgelöst.
- **NEW LEADER:** Benutzereinstellung `optFlags.newLeader` war an, `layHidden` leer. Das Banner erscheint bei Überholen eines bereits existierenden Führenden, nicht bei der erstmaligen Führungsübernahme oder Gleichstand. Test mit Germany 10/Japan 20 zeigte NEW LEADER. Schalter im Block `Spielideen` / Dropdown `Spielideen`.
- **Tests:** Build 96 mit getrennten Daten gestartet: 20 Botzeilen mit je drei Aufnahmefeldern, neue Optionen inkl. einer für Punkte deaktivierten Tour-Zeile; Punkte und Tour erzeugten jeweils eine Sprach-Nachricht bei unverändertem Punktestand 10. Künstlicher GAME-OVER-Ton wurde tatsächlich gestartet. Künstlicher WebSocket-Sprachserver erzeugte eine Bot-Namensvariante; PCM-Test bewies Trennung von Punkte-/Tour-Sätzen und gespeicherte Gewichtungen. Paket-/Quellvergleich und installierte Buildnummer. Kein echter TikTok-Stream oder Hörtest mit Nutzertönen.
- **Nächster Schritt:** Nutzer startet normale EXE, aktiviert z. B. bei Satz 2 den Haken `Ohne Punkte`, fügt im Einblendungen-Block einen GAME-OVER-Ton hinzu und testet Bot-Neuerzeugung und Ansagen mit eigenen Aufnahmen.

# World Rise – Aktuelle Übergabe

Stand 24.11.2026 · Codex · Build 95 installiert

- **Status:** Build 95 am normalen EXE-Pfad installiert und Buildnummer geprüft; Build 94 unter `dist-sicherung-build94-20261124-105932` gesichert. Nach Übernahme nicht automatisch gestartet. Vorbestehende nicht committete Änderungen und Benutzerdaten erhalten.
- **Wichtig:** Build während laufendem Spiel bewusst außerhalb von `dist-next` geprüft, weil der laufende Build bei Programmende sonst ungeprüft automatisch übernehmen und alte Sicherungen rotieren kann.
- **Funktion:** In Sprachbausteine / Länder-Einleitung werden aktive Zeilen mit individuellen Gewichten ausgewählt; Anzeige zeigt rechnerischen Anteil relativ zu aktiven, aufgenommenen Zeilen. Bot-Länderansagen bieten „Mit Abstand und Länderauswahl“ (bisher) oder „Bei jedem Punkte-Land“ (ohne Bot-Abstand und n-te-Land-Regel). Echte Zuschauer und Bot-Begrüßungsabstand bleiben unverändert. Ansagen bleiben an aktuelle Anzeige und Pause gebunden; keine Ansage bei bloßer Kamerafahrt.
- **Dateien:** voice.js, voicelib.js, control.html, src/game.js; bestehende nicht committete Änderungen und Nutzerdaten erhalten.
- **Geprüft:** Build 95 mit getrenntem Datenordner gestartet: Gewichte 70/20 ergeben Anzeige 77,8/22,2 %, Test-PCM erhalten; Modus jedes Land, Abstand 30 Sekunden und jedes vierte Land geprüft. Gewichtsauswahl mit künstlichen PCM-Daten und kontrolliertem Zufall 70/20/10 geprüft; Paket-/Quellvergleich. Kein echter TikTok-Stream und kein Hörtest mit Nutzeraufnahmen.
- **Nächster Schritt:** Benutzer startet normale EXE, stellt bei Sprachbausteine / Länder-Einleitung die Gewichtungen und bei Bot-Länderansagen den gewünschten Modus ein und prüft seine Originaltöne.

# World Rise – Aktuelle Übergabe

Stand 24.11.2026 · Codex · Build 94

- **Installiert:** Build 94 unter `dist/WorldRise-win32-x64/WorldRise.exe`, Build 93 gesichert unter `dist-sicherung-build93-20261124-102541`. Nach Übernahme nicht automatisch gestartet. Vorbestehende nicht committete Änderungen und Nutzerdaten erhalten.
- **Länderfahrt:** `src/game.js` zeigt während der automatischen Fahrt zum führenden Land dessen aktuellen Punktestand unter dem Landesnamen; die Fahrt selbst vergibt keine Punkte. Anzeige wird bei Tourende oder Unterbrechung ausgeblendet.
- **Sprachbausteine:** `voicelib.js` wertet die Bestätigung beim Ändern eines Textes oder Botnamens korrekt aus. Bestätigen speichert und entfernt bestehende Varianten wie angekündigt; Abbrechen lässt Text und Aufnahmen erhalten.
- **Sprachserver:** `voice.js` hält Startstatus einschließlich Startzeit und Fehler; `main.js` und `preload.js` stellen ihn bereit, `control.js` zeigt auch bei automatischem Start den Status. Ein laufender Start wird beim Stopp ungültig; Autostart respektiert die Einstellung nur im Wartezustand. Einschalten von Auto-Start kann bei erlaubtem Zustand direkt starten.
- **Prüfungen:** Build 94 mit getrennten Daten: Textänderung mit Bestätigen und Abbrechen inklusive Test-PCM geprüft; Tour zeigte 10 m bei unveränderten 10 Punkten. Künstlicher lokaler Server: Autostart, sichtbarer Startstatus, Übergang zu „läuft“ und anschließendes Stoppen geprüft. Paket-/Quellvergleich und installierte Buildnummer geprüft. Kein echter Sprachserver oder echter TikTok-Stream getestet.
- **Nächster Schritt:** Benutzer startet normale EXE und prüft seine Länderfahrt, Satzänderung sowie den echten Sprachserver im eigenen Betrieb.

# World Rise – Aktuelle Übergabe

Stand 24.11.2026 · Codex · Build 93

- **Installiert:** Build 93 unter `dist/WorldRise-win32-x64/WorldRise.exe`. Build 92 als `dist-sicherung-build92-20261124-090020` erhalten. Nach Übernahme nicht automatisch gestartet. Vorbestehende nicht committete Änderungen und alle Nutzerdateien bleiben erhalten.
- **Frostwesen:** Beim Erscheinen, sowohl Besuch als auch Zerstörung, wird der vorhandene Ton `freeze` einmal ausgelöst. Der vom Benutzer gewählte `toene/freeze__frost.mp3` bleibt zugeordnet; kein zusätzlicher Roar und keine mehrfachen Wiederholungen beim Einfrieren. `src/globe.js` ergänzt animierten Eisnebel und funkelnde Sprites um das 2D-Wesen.
- **Sprache / MON:** Schnellstart-Status für Live-Namensgenerierung und Länderansagen zeigt tatsächlichen An-/Auszustand und passende Hinweise. Die vorhandene Tabelle Sprachbausteine / Name (Bots) zeigt die korrekten Profilbilder neben den Nummern, auch bei Filterung und umbenannten Standardbots. MON-Text von 2,5 auf 2,8 vw erhöht.
- **Eigene Töne:** Die Tonzeilen akzeptieren Drag-and-drop auch auf den Datei-Knopf. Töne werden in `toene` kopiert. Falls Kopieren fehlschlägt, bleibt die bisherige Zuordnung erhalten und eine Meldung erscheint; kein stiller Rückfall auf die Originaldatei.
- **Geprüft:** Build 93 im getrennten Datenordner: 20 Profilbilder in der richtigen Tabelle, Statuszeilen bei eingeschalteten Optionen, synthetischer Dateidrop mit bytegenauer Kopie in Testordner, Frost-Auftritt lieferte einmal `freeze`, Bildausgabe des Auftritts angesehen. Exakter Paketvergleich, installierte Buildnummer. Kein Hörtest mit Originaldatei oder echter TikTok-Stream; ausgeschaltete Statusvarianten per Code geprüft.
- **Nächster Schritt:** Normale EXE starten und Frost-Auftritt mit eigenem Ton und Nebeleffekten optisch/akustisch prüfen.

# World Rise – Aktuelle Übergabe

Stand 24.11.2026 · Codex · Build 92

- **Installiert:** Build 92 unter `dist/WorldRise-win32-x64/WorldRise.exe`; Build 91 unter `dist-sicherung-build91-20261124-082215`, Build 87 unter `dist-sicherung-build87-20261124-081409`. Nach der Übernahme nicht automatisch gestartet. Quellstand enthält viele vorbestehende, nicht committete Änderungen; Benutzermedien und Töne erhalten.
- **Frost:** `assets/frost-guardian.png` ist ein aus dem bestätigten Entwurf abgeleiteter transparenter 2D-Ausschnitt; `src/globe.js` animiert Auftritt, Atembewegung und Ausblenden, zoomt heraus und verwendet die vorhandenen 3D-Eissplitter. Harmloser Auftritt und Zerstörung bleiben unterscheidbar. Isolierter Build 92: Figur sichtbar; Build 91: vollständige Zerstörung führte zum Rundenende. Optik im tatsächlichen Stream noch vom Benutzer prüfen.
- **Zuschauer-Simulation:** Laufzeit, Block, Overlay-Icon und Schnittstellen entfernt; alte Bot-Einstellung `botScope=test` wird als normaler Bot-Betrieb behandelt. Historische Einträge bleiben erhalten und werden als Test angezeigt. Normale Bots sowie Bot-Folgen-Dank bleiben bestehen.
- **Sprache:** Autostart ist nicht mehr an einzelne Sprachschalter gebunden, gleichzeitige Startanfragen werden zusammengefasst, Fehler gemeldet und Statuszeile zeigt aus/läuft korrekt. Option „nur im Wartezustand“ beendet den Server weiterhin während der Runde. Test nur mit absichtlich fehlendem Server, kein Start des echten VibeVoice-Servers.
- **MON / Ton:** eigener Sound `rose`, migriert beim ersten Soundladen einen vorhandenen eigenen Punkt-Ton als Ausgangspunkt; getrennt änderbar bei MON und eigener Tonliste. Acht Totenköpfe, Zähler rechts, führende Leerzeichen, animierte Rosen.
- **Medien / Overlay:** Videos laden beim Hover und spielen stumm als Vorschau; `media-src` erlaubt Daten-URLs. Hinzugefügte Titel- und Abschlussmedien haben sichtbares X (Datei bleibt erhalten). Einstellungen umbrechend und Zufallsauswahl breiter. Overlay: Lautsprecher mit globalem Stummknopf und Hover-Lautstärkereglern; neues Neue-Runde-Symbol und Beenden im Zeitmenü.
- **Bots:** Tab 1 `Bot-Namen und Profilbilder` mit vorhandenen 20 Namen, Bildern und drei abspielbaren Sprachvarianten. `botavatars.js` stammt aus `src/botavatars-ui.js` und `src/botdata.js`; nach Änderungen der Avatar-Definition mit esbuild neu erzeugen.
- **Prüfungen:** Build 92 mit getrenntem Testdatenordner gestartet; Botliste, MON mit 8 Schädeln und Standard-/mehrfachen Rosen, Frost-Auftritt, MP4-Hover (laufend, readyState 4), Overlay-Ton und Rundenauswahl geprüft; exakter Paket-/Quellvergleich, installierte Buildnummer geprüft. Bei Build 91 tatsächliche Frost-Zerstörung bis zum Rundenende geprüft. Fünf Header-Effekte wurden in vorheriger Prüfung technisch aktiviert; Pfeile blinken separat und in Pause stehen Animationen still. Kein echter TikTok-Test, kein Hörtest mit Originaltönen, keine vollständige Sichtprüfung aller Effekte oder wirklicher VibeVoice-Autostart.
- **Nächster Schritt:** Benutzer startet die normale EXE und prüft Frost-Auftritt, Sound und Sprachserver im eigenen Betrieb.

# World Rise – Aktuelle Übergabe

Stand 24.11.2026 · Codex · Build 87

- **Installiert:** Build 87 am gewohnten EXE-Pfad; Build 85 in `dist-sicherung-build85`. Build 86 war ein nicht übernommener Zwischenbau. Spiel nach Übernahme nicht automatisch gestartet.
- **Länderansagen:** `src/game.js` versieht den Anzeigemoment mit einem Token und verwirft verspätete/abweichende oder pausierte Länderansagen. `voice.js`, `preload.js` und `main.js` reichen das Token durch. `stopPcm('country')` stoppt Länderstimme beim Pausieren/Ende der Anzeige. Die pausierbare Spieluhr stoppt auch den Bot-Abstand. Verzögerte Töne werden verworfen, sobald die Anzeige nicht mehr passt.
- **Texte / Sprungpunkte:** MON-Titel und Rose unter MON-Balken, Hinweistexte mit Pfeilen und GAME OVER/LET’S GO unter Texte und Kamera. Pause-Bearbeitungsrahmen haben Einstellungs-Punkte; `layoutSettings` öffnet den zugeordneten Settings-Block. Viele dynamische Anzeigen führen zu ihren bestehenden Einstellungen; nur die genannten Texte bekamen neue Textfelder.
- **Effekte:** wfx_seq/wfx_zoom und Hintergrundmodus „alle“ sind aus der UI entfernt; alte Einstellung „alle“ wird zu Zufall migriert. Individuelle schwarze Hintergrundeffekte und Landeffekte lassen sich mit X aus UI und Spiel ausschließen. Ausschlüsse bleiben in `removedEffects` gespeichert und werden auch im Show-Paket beachtet. Die Implementierungen verbleiben im Quellcode; ohne manuelle Änderung der Daten oder Rückfall gibt es keine Wiederherstellung in der UI. Show-Paket selbst bleibt. „Brüllen (Golem, Frost)“ aus der Tonliste entfernt; andere Nutzungen desselben Roar-Sounds bleiben erhalten.
- **Geprüft:** Isolierte Build-87-UI mit entfernter Auswahl, MON-Text/Rose, Hinweis/GAME OVER, Sprungpunkt, Effektentfernung und Persistenz beim Reload. Künstliche Audiodaten im gestarteten Spiel: falscher Länder-Token verworfen, aktueller gestartet, beim Pausieren gestoppt und während Pause unterdrückt. Test des Show-Pakets mit ausgeschlossenen Effekten und der Token-Weitergabe. Paketvergleich und installierte Buildnummer. Kein hörbarer Test mit Originalaufnahmen oder echtes TikTok.
- **Nächster Schritt:** Benutzer startet die normale EXE und prüft das Timing mit seinen Aufnahmen, die optische Platzierung der Sprungpunkte und seine Wunschtexte. Frühere Übergaben folgen unten.

# Vorherige Übergabe

Stand 24.11.2026 · Codex · Build 85

- **Installiert:** Build 85 am üblichen EXE-Pfad, Build 84 in `dist-sicherung-build84`. Spiel nach Übernahme nicht gestartet.
- **Sprache:** Gezeigte Textfelder für Willkommen-zurück, Namenssperrliste, manuelle Namensliste, alter Bot-Live-Belastungstest sowie Block „Ganze Sätze“ aus der Oberfläche entfernt. Ersatztexte laufen mit eingebauten Standards weiter; Störungsprüfung fest auf Normal. Neuer Regler `voiceBotCountryEvery` 1–100 bestimmt jede n-te Bot-Länderanzeige; Mindestabstand weiter einstellbar. Echte Zuschauer sind davon ausgenommen.
- **Glücksrad/Geschenke:** Radauftritt und schwarzer Hintergrund zusammen in `wheelfx`, Hintergrundmodus zufällig (verhindert unmittelbare Wiederholung), der Reihe nach oder alle. Geschenk-Ereignisse und Monsterzuordnungen in `giftmon` kombiniert; bestehende gespeicherte Regeln bleiben erhalten. Bei Überschneidung zeigt die Oberfläche die bisherige Monster-Priorität und zwei Knöpfe, um die andere Regel abzuschalten. Bei Benutzerdaten ist Corgi doppelt belegt; der Benutzer entscheidet per Knopf.
- **Weitere Änderungen:** Blocktitel mit Stift änderbar, persistent in `blockTitles`. Einzelton-Lautstärke 0–200 % in `soundLevels` wird im Audiobus angewandt. Titel-/Abschlussbild-X blendet Bild in `coverHidden` aus, Datei bleibt erhalten; Knopf zeigt ausgeblendete Bilder wieder an. `covers:del` löscht keine Dateien mehr.
- **Geprüft:** Syntax und isolierter Windows-Build 85: zusammengeführte Blöcke, Doppelbelegung auf Ereignis aufgelöst, Umbenennen per Enter/Blur gespeichert, Testbild bleibt physisch erhalten und kann wieder angezeigt werden, Einzelton-Pegel im Audiobus und Speicherung, entfernte Elemente fehlen. Gezielte Codeprüfungen: jeder dritte Bot-Aufruf und echter Zuschauer, Zufall/Reihenfolge/alle Hintergründe, Länderaufnahme-Regression. Paketdateien und installierte Buildnummer abgeglichen. Kein echter TikTok-Live-Test, kein Hörtest mit Originaltönen und keine Sichtprüfung der tatsächlichen Radanimationen.
- **Nächster Schritt:** Benutzer startet normale EXE, löst im gemeinsamen Geschenkblock den Corgi-Konflikt nach Wunsch auf und prüft Töne und Rad optisch/hörbar. Frühere Übergaben folgen.

# Vorherige Übergabe

Stand 23.11.2026 · Codex · Build 84

- **Installiert:** Build 84 am üblichen EXE-Pfad; Build 83 gesichert in `dist-sicherung-build83`. Spiel nach Übernahme nicht automatisch gestartet.
- **Ländernamen:** Neuer Block `countryvoices` in Tab 1, `countryvoices.js` bietet Suche, alphabetischen Buchstabenfilter, drei Varianten, Anhören, einzelne Neuerzeugung, Auswahl und fehlende Varianten gesammelt erzeugen/abbrechen. Auswahl wird in `voice.js` bei Länderansagen für echte Zuschauer und Bots verwendet. Vorhandene einzelne `cn-*`-Dateien werden bei der aktuellen Stimme und Qualität als Variante 1 erkannt; separate Variantendateien und Auswahl unter `stimme/laender-varianten`, Originaldateien bleiben erhalten. Gespeicherte ganze Ländersätze sind keine einzelnen Namensaufnahmen und werden nicht als Varianten ausgegeben.
- **Nutzerdaten:** Benutzer hat während der Umsetzung Länder erzeugt; es wurden 244 von 244 vorhandenen individuellen `cn-*`-Aufnahmen bei aktuell eingestellter Stimme und Qualität gezählt. Diese Originaldateien wurden nicht verändert.
- **Geprüft:** Getrennter synthetischer Test mit simuliertem Sprachserver: alte Aufnahme als Variante 1, Variante 2 erzeugen/wählen/abspielen, Spielverwendung, Original erhalten, ungültige ID abgewiesen. Isolierter Build 84: 244 Zeilen, Germany-Suche, drei Variantenfelder, Filter B, Syntax und Paketabgleich; installierte Buildnummer geprüft. Tatsächliche TTS-Neuerzeugung und hörbare Originalaufnahme nicht geprüft.
- **Nächster Schritt:** Benutzer startet normale EXE, öffnet Tab 1 / „Ländernamen – Sprachvarianten“ und hört eine vorhandene Variante an. Frühere Übergaben mit offenen Punkten folgen.

# Vorherige Übergabe

Stand 23.11.2026 · Codex · Build 83

- **Installiert:** Build 83 am normalen EXE-Pfad; Build 82 in `dist-sicherung-build82`. Spiel nach Übernahme nicht gestartet.
- **Sprachsteuerung:** Einleitung, Schlusssatz und Ländereinleitung sind bei den Sprachbausteinen einzeln schaltbar. Für Bots gibt es Abstände für ganze Begrüßungen (Einleitung/Name/Schlusssatz bleiben zusammen), Länderansagen und Folgen-Dank. Regler 10–120 Sekunden, Standard 30; andere Sprache hat Vorrang. Echte Follows behalten ihren Auslöser. Bot-Zuordnung der Länderansage wird mit dem Ereignis weitergegeben.
- **Sprachserver im Overlay:** Mikrofon links bei den Symbolen; rot aus, orange startet, grün läuft; Klick startet/stoppt, Hover-Menü bietet Start/Stopp und Autostart, synchron mit Settings. Status verwendet dieselbe Serverprüfung wie die Settings.
- **Geprüft:** Syntax, isolierte künstliche PCM-Tests für Gruppierung, Schalter, getrennte Abstände, Vorrang anderer Sprache und echten Follow-Schalter. Isolierte Build-83-Testkopie: Sprachfelder, Servermenü und Synchronisierung des Autostarts, Monster-Popup. Paket mit Quellcode und installierte Buildnummer abgeglichen. Echter Serverstart/-stopp, hörbare Originalaufnahmen und echtes TikTok sind noch nicht getestet.
- **Nächster Schritt:** Benutzer startet normale EXE und prüft optisch sowie hörbar im eigenen Betrieb. Vorherige Übergaben mit früheren offenen Punkten folgen unten.

# Vorherige Übergabe

Stand 23.11.2026 · Codex · Build 82

- **Installiert:** Build 82 am gewohnten EXE-Pfad; Build 81 in `dist-sicherung-build81` gesichert. Nicht automatisch gestartet.
- **Bot-Folgen-Dank:** Regler 10–120 Sekunden (Standard 30) direkt unter dem Bot-Folgen-Schalter im Sprachbausteine-Block. Gespeicherter Name und Dank sind eine Wiedergabe; Warteschlange wartet nach deren Ende die gewählte Zeit. Andere Sprache hat Vorrang, Ausschalten verwirft wartende Bot-Ansagen. Anpassung des Abstands wirkt auf wartende Ansagen.
- **Echte Follows:** `main.js` übergibt nun ausdrücklich `false` an `followThanks`; vorher wurde der übergebene Name irrtümlich als Bot-Markierung interpretiert. Echte Follows nutzen den eigenen Schalter und nicht den Bot-Abstand; kein Name hinzugefügt.
- **Geprüft:** Syntax; isolierte Tests mit künstlichen PCM-Daten und kontrollierter Zeit für Satzende, Abstand, andere Sprache, Ausschalten, einmaligen Bot-Follow und echten Follow-Schalter; isolierte Build-82-Oberfläche mit Standard und Grenzen des Reglers; Paket und installierte Buildnummer. Kein hörbarer Test mit Originalaufnahmen und kein echter TikTok-Follow.
- **Nächster Schritt:** Benutzer startet die normale EXE und hört die Abstände mit Bots an. Frühere offene Punkte stehen in den nachfolgenden Übergaben.

# Vorherige Übergabe

Stand 23.11.2026 · Codex · Build 81

- **Installiert:** Build 81 am üblichen Pfad `dist\WorldRise-win32-x64\WorldRise.exe`; Build 80 in `dist-sicherung-build80`. Das Spiel wurde nach der Übernahme nicht gestartet.
- **Bot-Folgen-Dank:** `voice.js` spielt die ausgewählte, gespeicherte Bot-Namensvariante vor einem aktivierten, gespeicherten Folgen-Dank-Satz. Falls der Name fehlt, folgt der Dank allein. Schalter wie bisher unter Ton und Sprache / Sprachbausteine. Einmal pro Bot und Programmstart. Echte Follows sind unverändert.
- **Geprüft:** Mit künstlichen PCM-Dateien und getrenntem Datenordner Reihenfolge und einmalige Auslösung; Syntaxprüfung, Paketabgleich, gestartete isolierte Build-81-Fassung, installierte Buildnummer. Keine hörbare Prüfung mit den Originalaufnahmen oder echtem TikTok.
- **Nächster Schritt:** Benutzer startet die normale EXE und hört den Bot-Folgen-Dank an. Vorherige offene Punkte siehe Übergabe Build 80 unten.

# Vorherige Übergabe

Stand 23.11.2026 · Codex · Build 80

- **Installiert:** Build 80 am üblichen Pfad `dist\WorldRise-win32-x64\WorldRise.exe`, Build 79 liegt in `dist-sicherung-build79`. Nach Übernahme nicht automatisch gestartet.
- **Overlay:** Monster-Knopf mit Popup für neun Monster und fünf Ereignisse. Monster nutzt die bestehende Zerstörung, Ereignisse nutzen den vorhandenen Auftritt. Auswahl ist nur verfügbar, wenn das Glücksrad startbereit ist.
- **Sprache:** Sieben einzeln verschiebbare Blöcke; der bestehende Block Sprachbausteine behält seine Position. Dort liegen Schalter für echten Folgen-Dank und den neuen Bot-Folgen-Dank. Er verwendet gewählte gespeicherte Folgen-Dank-Töne, einmal je Bot und Programmstart. Erfolgreich einzeln neu erzeugte Varianten erhalten für die Sitzung einen lila Rahmen.
- **Geprüft:** Syntax, Paket und installierte Buildnummer; isolierte Testkopie: sieben Sprachblöcke, Schalter, Overlay-Popup und Anzahl seiner Elemente, dazu bestehende Rose-/Rad-/MON- und Overlay-Prüfungen. Nicht praktisch geprüft: Auswahl einzelner Monster/Ereignisse, echte TikTok-Follows, hörbare Bot-Folgen-Dank-Wiedergabe und Neugenerierung mit Sprachserver. Diese Abläufe und das tatsächliche Layout bitte als nächste Schritte prüfen.
- **Quellstand:** enthält bestehende uncommittete Änderungen. Betroffen: control.html, control.js, voice.js, voicelib.js, src/game.js, main.js, preload.js, overlay.html, overlay-monster.html, buildinfo.json. Änderungen sind nicht committed.
