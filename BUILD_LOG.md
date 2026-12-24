# World Rise – Build-Protokoll

Neueste Einträge zuerst. Nach jedem Build-Versuch einen Eintrag schreiben und
den tatsächlichen Prüf- und Übernahmestand nachtragen.

## 2026-12-24 – Claude Code – Build 159 (drei Lautstärke-Regler in einer Zeile, fehlende Musikdateien, Hinweis an grauen Knöpfen)

- **Status:** übernommen (`dist` = 159, buildinfo geprüft, app.asar 200,8 MB), Rückfall `dist-old` = 158 (buildinfo geprüft), nicht gestartet. Handy-APK nicht gebaut (Geräte bleiben auf 154).
- **Lautstärke:** Musik, Effekte und Maskottchen stehen als drei Regler mit je einem Lautsprecher nebeneinander: Block 600, Startseite, Menü unter „Ton“, Overlay-Menü. Alles läuft über `window.__ton` / `window.__tonZeile` in `control.js`; der Maskottchen-Regler (neu: 606) bedient die Felder 638 und 639. „Ton“ schaltet jetzt auch das Maskottchen stumm und stellt beim nächsten Klick alles genau wieder her. Stumm wirkt mitten im Satz (`vol()` in `src/moderator.js`).
- **Behoben:** Nach dem Ziehen eines Reglers auf 0 brachte der Lautsprecher nur 1 % zurück (gemerkt wird jetzt der letzte ruhende Wert).
- **Musik:** `musicPath` in `main.js` findet einen Titel auch im Ordner `musik/`; `musicInfo().missing` nennt fehlende Dateien (rote Zeile in 605, Meldung, Ampel „Ton“). Statt Stille spielt ein vorhandener Titel. Wird eine fehlende Datei unter demselben Namen neu hinzugefügt, bekommt der alte Eintrag sie zurück (`musicTake`), die Einstellungen bleiben.
- **Graue Knöpfe:** `overlayWheelWhy` in `src/game.js` liefert den Grund, warum Glücksrad und Monster ruhen (Hinweis beim Darüberfahren, Meldung beim Klick, auch im Overlay).
- **Behoben:** „Neue Runde“ während des Titelbilds ging verloren, das Spiel blieb im Wartemodus (`startWish`, `titleFade` in `src/game.js`).
- **Datei:** „Deep Focus Ambient (Instrumental).mp3“ auf Wunsch des Benutzers nach `musik/` kopiert. `musik/` steht jetzt in `.gitignore`.
- **Geprüft am gepackten Programm** (unsichtbar, stumm): Regler und Lautsprecher an allen vier Stellen, Neustart im stummen Zustand, 1063 und 700 px Breite; Musikliste des Benutzers im Wartemodus und in der Runde; fehlende, wieder hinzugefügte und im Betrieb gelöschte Datei; graue Knöpfe im Wartemodus, in der Runde, bei Pause, während des Rads und im Ergebnisbild; „Neue Runde“ nach 4 s; Stummschalten mitten im Satz mit nachgestelltem Sprachdienst. Keine Skriptfehler.
- **Geprüft nur am Quellstand:** „Neue Runde“ nach 1 s und 8 s.
- **Nicht geprüft:** hörbarer Ton, echtes Inworld, echtes TikTok, sichtbares Fenster, Handys und Tablet.

## 2026-12-23 – Claude Code – Build 158 (Monster-Geschenk immer erst ab halber Spielzeit)

- **Status:** übernommen (`dist` = 158, buildinfo geprüft, app.asar 200,8 MB), Rückfall `dist-old` = 157 (buildinfo geprüft), nicht gestartet. Handy-APK nicht gebaut (Geräte bleiben auf 154).
- **Neu:** `monsterGiftCheck` in `src/game.js` merkt ein Geschenk in der ersten Hälfte einer Runde vor (`monHalf`, `no: -1` = darf noch in dieser Runde kommen), `monWaitingCheck` löst es bei halber Restzeit aus. Banner „COMES AT HALF TIME“ oder „COMES NEXT ROUND“. Texte in Block 220 (`control.html`), Hinweis am Test-Knopf (`control.js`). Gilt für alle drei Geschenk-Zuordnungen. Unverändert sofort: Glücksrad durch Rosen und das mit Punkten bezahlte Chat-Wort „monster“.
- **Geprüft am gepackten Programm** (unsichtbar, stumm, Runde 24 s): frühes Geschenk wartet und kommt in derselben Runde bei 11,2 bis 12,0 s Rest; zweites frühes Geschenk eine Runde später; „Neue Runde“ vor der Hälfte; Geschenk in der zweiten Hälfte sofort; Ergebnisbild; Test-Knopf; Statistik und Santa-Erstattung unverändert. Keine Skriptfehler. Gepackte Dateien gleich dem Quellstand.
- **Geprüft am Quellstand:** Runde vor der Hälfte beendet, bezahltes Wort „monster“ sofort, Banner mit langem Namen passt ins Bild (Bildschirmfoto).
- **Dabei aufgefallen, nicht geändert:** Solange ein Flugobjekt (Mond, UFO, Weihnachtsmann) zu sehen ist, sind alle Banner unsichtbar, auch Dank-Banner (`#hud.special .bn` in `src/round.js`). Sie werden danach nicht nachgeholt.
- **Nicht geprüft:** echtes TikTok-Geschenk, sichtbares Fenster, Ton, volle 180-s-Runde, Handys und Tablet.

## 2026-12-23 – Claude Code – Build 157 (Monster-Geschenk in der nächsten Runde nachholen)

- **Status:** übernommen (`dist` = 157, buildinfo geprüft, app.asar 200,8 MB), Rückfall `dist-old` = 156 (buildinfo geprüft), nicht gestartet. Handy-APK nicht gebaut (Geräte bleiben auf 154).
- **Neu:** Warteliste `monWaiting` in `src/game.js` (`monKeep`, `monWaitingCheck`, `summonBanner`): Ein Geschenk, dessen Monster gerade nicht kommen kann, wird gemerkt und ab einer späteren Runde ausgelöst, sobald die Restzeit höchstens `durationSec / 2` ist. Höchstens eines pro Runde, ältestes zuerst. Auch wenn „Neue Runde“ den Ruf unterbricht. Hilfetext in `control.html` (Block 220).
- **Geprüft am Quellstand** (unsichtbar, stumm, Runde 24 s): Ergebnisbild, Wartemodus, während des Schlunds, „Neue Runde“ während des Rufens: jeweils bei 11,9 bis 12,0 s Restzeit in der nächsten Runde. Zwei Geschenke: eins je Runde. Gegenprobe: ohne Vormerkung kein Monster; Geschenk in freier Runde ruft weiter sofort.
- **Geprüft am gepackten Programm:** Ergebnisbild und Glücksrad, normales Geschenk mit Dank und Punkten, Statistik 5 von 5, Santa-Erstattung, Rad mit 2/1/0 Monstern, Krake/Golem/Wurm bis zur neuen Runde. Keine Skriptfehler. Gepackte Dateien gleich dem Quellstand.
- **Nicht geprüft:** echtes TikTok-Geschenk, sichtbares Fenster, Ton, volle 180-s-Runde, Handys und Tablet. Die Warteliste liegt nur im Speicher: Beim Schließen des Programms verfällt sie.

## 2026-12-23 – Claude Code – Build 156 (15 Behebungen aus dem Prüfauftrag)

- **Status:** übernommen (`dist` = 156, buildinfo geprüft, app.asar 200,8 MB), Rückfall `dist-old` = 155 (buildinfo geprüft), nicht gestartet. Handy-APK nicht gebaut (Geräte bleiben auf 154, Benutzer: „Noch nicht“).
- **Bauversuche:** Der erste brach beim Packen ab (`EPERM` beim Umbenennen eines Zwischenordners in `%TEMP%\electron-packager`), Ursache nicht geklärt. Der Packschritt allein lief beim zweiten Mal durch, gleiche Buildnummer.
- **Änderungen:** Statistik bei abgebrochener Runde, Schließen und Wartezustand (`statsOf` in `src/game.js`, `statsRoundEnd` in `main.js`); Sperre bis zum Laden der Einstellungen, zentrale Prüfung der Zahlenfelder, Übernahme des offenen Feldes beim Schließen (`control.js`); Punkte zurück bei ausgefallenem Auftritt (`onFail`); Entwurf der Moderator-Sätze (`moderator-ui.js`, `localStorage` `mlDraft`); freie Dateinamen und Meldungen bei abgelehnten Dateien (`freeFile`, `refused`, `tooBig`); Figuren-Ordner bleibt beim Verschieben; Rad mit weniger als zwei Monstern; `stats:deleteDay` mit ehrlicher Antwort; beschädigte Datei nur einmal beiseite (`safefile.js`); Umlaute; zwei Hilfetexte. Einzelheiten: `pruefbericht/Pruefbericht_2026-12-23.md`.
- **Geprüft am gepackten Programm** (unsichtbar, stumm, getrennte Daten): Statistik 5 von 5 Geschenken, 25 Zahleneingaben, Punkte zurück, Bilder und Meldungen, Schließen und Neustart mit offenem Feld und Entwurf, Danke-Warnung, Rad mit 2/1/0 Monstern, Krake/Golem/Wurm bis zur neuen Runde, 24 Prüfungen von Suche und Startleiste. Keine Skriptfehler. Gepackte Dateien gleich dem Quellstand. Startzeit wie Build 155 (Spiel bereit nach 12,6 bis 16,5 s gegen 14,1 s, kleine Stichprobe).
- **Nur am Quellstand geprüft:** langsames und fehlgeschlagenes Laden, Dateidialoge (nachgestellt), Tag löschen, beschädigte Dateien, Figuren-Ordner, Leistungsbericht, 270 Einstellungen, übrige sechs Monster, Punkteregeln, Spielende.
- **Nicht geprüft:** sichtbares Fenster, echte Maus, echtes TikTok, echtes Inworld, hörbarer Ton, Handys und Tablet mit diesem Stand.

## 2026-12-23 – Claude Code – Build 155 (neues Einstellungsfenster)

- **Status:** übernommen (`dist` = 155, buildinfo geprüft, app.asar 200,7 MB), Rückfall `dist-old` = 154, nicht gestartet. Handy-APK nicht gebaut (Geräte bleiben auf 154).
- **Neu:** neun Bereiche links statt Tabs, Startleiste, Suche mit festen Nummern, „Anordnen“, Startseite mit Ampel, Favoriten und „Zuletzt geändert“, Gruppe „Alte Stimme“, Erklärungen hinter „?“, Zeichen „Neu“. Dateien: `einstellungen-liste.js` (Bereiche, Blöcke, Nummern, Suchwörter, Icons), `einstellungen-ui.js` (Suche, Startseite, Favoriten, Änderungsliste), `control.html`, `control.js`, `tools/build-android.js`, Texte in `src/game.js` und `voicelib.js`.
- **Umstellung:** einmalig `layoutThemed3`; die Anordnung davor steht in `tabsLayoutBackup` (Knopf „Vorherige Anordnung“) und dauerhaft in `tabsLayoutVor155`. Einstellungswerte bleiben unverändert.
- **Behoben:** `export/einstellungen.json` enthielt den Inworld-Schlüssel lesbar. Er wird nicht mehr hineingeschrieben (`snapNow` in `main.js`); die vorhandene Datei wird beim nächsten Programmstart überschrieben.
- **Entfernt:** zweiter Spielverlauf-Block (`history2`), doppelte Bot-/Pausen-Knöpfe und die alte Suche im Zahnrad-Tab.
- **Geprüft** (gepacktes Programm, unsichtbar, stumm, getrennte Daten, 58 Einzelprüfungen): Werte nach der Umstellung gleich, alle 59 Blöcke genau einmal vorhanden, Umlegen/Umbenennen/eigener Bereich/Neustart, Standard und vorherige Anordnung, Schalter direkt im Treffer, Enter springt, Favorit, Rundendauer, Lautstärke, Bots, Moderator, Zurücknehmen, Ton/Neue Runde/Pause/Beenden, Sprünge aus dem Spiel, Export ohne Schlüssel. Jede Nummer angesprungen: 524 und 853 sind nur bei passender Auswahl sichtbar (Hinweis erscheint), 904/905 gibt es nur am Handy.
- **Handy-Ansicht** nur am PC nachgebildet (390 und 844 Punkte breit), nicht auf einem Gerät.
- **Hinweis:** Ein Test hat mit dem erfundenen Namen „testname“ mehrfach echtes TikTok gefragt (kein Live-Raum); für solche Tests `WR_FAKETIKTOK` nehmen.
- **Nicht geprüft:** sichtbares Fenster, Ziehen mit echter Maus (nur nachgestellte Zieh-Ereignisse), echtes TikTok, echtes Inworld, hörbarer Ton.

## 2026-12-23 – Claude Code – Builds 153 und 154, Handy-APK Stand 154 (Sparmodus für schwache Handys)

- **Fehler aus Build 152 behoben:** Länder konnten nach einem Monsterauftritt als blaue Fläche unter dem Meer liegen (Grenzen und Namen blieben sichtbar). Ursache: Wackelt der Globus in Schritten, die nicht gezeichnet werden (Vorwärmen der Monster), löscht `lookAt()` der Formwolken die Marke `matrixWorldNeedsUpdate` von `globeRoot`; die ruhenden Ländergruppen behielten die alte Lage. Behoben mit `rootMark`/`passRootOn()` vor jedem Zeichnen. Nachweis am PC: mit Formwolken nach dem Golem 279 von 297 Teilen verschoben (Stand 152), 0 von 298 (neu); am A17 vorher sichtbar, nachher weg. **Der Rückfall `dist-old` (152) enthält den Fehler.**
- **Sparmodus** (`weak=1` in der Spieladresse, `WEAK` in `src/globe.js`): Globus-Bilder aus `tools/mobile/klein` → `assets/klein`, einfaches Meer, 7.000 statt 26.000 Sterne, keine Schleierwolken, Grenzlinien ohne runde Enden, höchstens 60 Bilder/s. Auswahl `#optWeak` (`weakMode` auto/on/off, auto = höchstens 4 GB laut `navigator.deviceMemory`), nur in der Handy-App.
- **Für alle Geräte:** Länderwände enden knapp unter dem Meeresspiegel; Meteore, Formwolken, Ringe und Flugzeugstreifen in einem statt zwei Durchgängen; Rad-Symbole ohne Rücklesen aus dem Grafikspeicher und mit Pausen dazwischen.
- **Hänger nach dem Start:** kam vom Entpacken/Hochladen der großen Globus-Bilder (rund 3,9 s) und von den Rad-Symbolen (rund 2 s), nicht vom Flaggen-Vorladen (frühere Vermutung war falsch). Bilder werden jetzt beim Laden hochgeladen.
- **Gemessen PC** (Messkopie, ms pro Bild, 152 → neu, vor dem Durchgangs-Umbau): Welt 3,38 → 2,73; Deutschland 4,91 → 3,64; Brasilien 3,71 → 2,87; Luxemburg 3,13 → 2,34; Japan 4,78 → 3,57.
- **Gemessen A17** (Bots, Ton aus): Runde in der Weltansicht 38–49 FPS bei Wärmestufe 2, längster Hänger 1,2 s. Warm (Stufe 3): 26–36 FPS mit Länderflügen. Gleicher Lauf warm, Weltansicht, je 24 s: Sparmodus aus 22,9, an 30,7 FPS. Start: Hänger höchstens 1,4 s statt 5–7 s. Speicher 814 MB statt 1,1–1,2 GB (Zwischenstand vor der Bildraten-Grenze).
- **Geprüft:** Bildvergleich in 17 Ansichten gegen 152 (höchstens 0,0095 % der Bildwerte weichen ab), Build 154 versteckt mit Golem, Explosion, Wiederaufbau, Rundenende und neuer Runde, 0 Fehler; Auswahl Aus/Automatisch am Gerät; APK-Prüfsumme auf dem Gerät gleich; app.asar 200 MB.
- **Nicht geprüft:** echtes TikTok, Ton am Gerät, Betrieb mit TikTok LIVE Studio, sichtbares Windows-Fenster.
- **Status:** 153 nicht übernommen (enthielt den Länder-Fehler). 154 übernommen (`dist` = 154, Rückfall `dist-old` = 152), nicht gestartet. APK auf SM-A176B installiert, danach auch auf dem alten Handy d5868a0 (POCO F3, 8 GB): Prüfsumme gleich, Einstellungen noch da, Kurzstart stumm ohne Fehler, Sparmodus automatisch aus, 72 FPS im Wartezustand (10 s gemessen). Danach auf Wunsch auch auf dem Tablet ha75ce9hheirjn79 (Redmi Pad 2, 8 GB): Prüfsumme gleich, alle 42 Datendateien unverändert, Kurzstart stumm ohne Fehler. Wartezustand: Sparmodus aus 26,5 und 28,6 FPS, an 55,4 FPS (je 10–12 s); danach auf Wunsch auf „Immer an“ gestellt, nach Neustart der App noch an, 54 FPS.

## 2026-12-22 – Claude Code – Handy-APK Stand Build 152, Messung auf dem Galaxy A17

- **Bau:** `npm run sync`, `gradlew assembleDebug` (177 MB). Installiert auf SM-A176B, Prüfsumme auf dem Gerät gleich. Altes Handy und Tablet nicht angefasst. Quellstand = Build 152, keine Spieländerung.
- **Gemessen** (Gerät, Wartezustand mit Bots, Zeichenfläche 648x1152, Ton aus): alte App 17,1 und 18,9 FPS; neue App eingelaufen 18,7 und 21,5 FPS. In der neuen App abwechselnd je 3 s, drei Runden: normal 18,6/12/21,3; Länder einzeln 14/12,3/18,6; ohne Länderwände 21,7/24,6/32,3; Sparstufe 1 29,6/35,9/33,9; Sparstufe 2 33,8/41,9/33,9. Die Werte schwanken stark.
- **Bremse:** Grafikeinheit (Mali-G68). Zeichenbefehle kosten in der Weltansicht statt 17–28 ms noch 9–12 ms Prozessorzeit, das ganze Bild aber weiter rund 50–75 ms.
- **Speicher:** App rund 1,1–1,2 GB, alt und neu gleich (Formdaten +12 MB).
- **Schon vorher da:** Kurz nach dem Start steht das Bild einmal 5–7 s, in alter und neuer App. Ursache nicht untersucht (Verdacht: Flaggen-Vorladen nach 6 s).
- **Nicht geprüft:** laufende Runde mit TikTok, Monster, Ton und Ansicht am Gerät.

## 2026-12-22 – Claude Code – Build 152 (Länder gruppenweise zeichnen)

- **Ursache:** Jedes der 244 Länder wurde einzeln in drei Teilen gezeichnet, über 800 Zeichenaufrufe pro Bild. In der Weltansicht bremste dadurch der Prozessor. Nah am Land kosteten die unsichtbaren Innenseiten der Länderwände fast die Hälfte der Grafikzeit.
- **Geändert:** `src/globe.js`: `batch` zeichnet ruhende Länder in höchstens 48 Regionen (Höhe je Land in `stateTex`); aktive Länder (Puls, Flagge, Fokus, Sieger) und Spaßländer zeichnen sich weiter selbst. Regionen hinter dem Horizont fallen weg, Wände nur noch von außen, Landflächen vor Wänden und Meer.
- **Gemessen** (Messkopie, RTX 3050 Ti, 75 % Auflösung, zwei Durchgänge, alt → neu, ms pro Bild): Welt 7,6/7,0 → 3,4; Deutschland 6,1 → 5,0; Brasilien 6,1/7,3 → 3,7/3,8; Luxemburg 4,2/4,1 → 3,1/3,2; Japan 6,7 → 4,8. Zeichenaufrufe Welt 816 → 180. Laden des Globus rund 0,3 s länger, JS-Speicher +8 MB.
- **Geprüft:** Bildvergleich alt/neu in 17 Ansichten (Welt, Pol, erhöhte Länder, Krone, Nahansichten, Puls, leuchtende Grenzen, politische Farben, Nacht, Sieger): höchstens 0,006 % der Bildwerte weichen sichtbar ab. Gepackter Build versteckt mit Bots: Golem, Explosion, Wiederaufbau, Rundenende, neue Runde, 0 Fehler im Spielfenster. app.asar 200 MB.
- **Nicht geprüft:** sichtbares Fenster, Betrieb mit TikTok LIVE Studio, die übrigen Monster. (Handy: siehe Eintrag darüber.)
- **Status:** übernommen (`dist` = 152, Rückfall `dist-old` = 151), nicht gestartet.

## 2026-12-13 – Claude Code – Build 151 (Behebungen aus dem Prüfauftrag)

- **Geändert:** `src/game.js`, `src/moderator.js`, `voice.js`, `main.js`, `newvoice.js`, `moderator-ui.js`, `control.js`, `tools/pack-voice.js`. Einzelheiten: `pruefbericht/Pruefbericht_2026-12-13.md`.
- **Geprüft:** Quellstand in versteckten Testkopien (nachgebautes Inworld und TikTok), alle 11 Fehler nach der Behebung nicht mehr auslösbar; gepackter Build: Stimmenwahl, Test-Knopf, Neustart. app.asar 200 MB.
- **Nicht geprüft:** echtes Inworld und TikTok, hörbarer Ton, sichtbares Fenster, Handy (APK nicht gebaut).
- **Status:** übernommen (`dist` = 151, Rückfall `dist-old` = 150), nicht gestartet.

## 2026-12-12 – Claude Code – Build 150 (Deutsch ohne alte Stimme, neu aufnehmen)

- **Ursache:** Deutsche Aufnahme brach ab (Länder ab „Russia“, Hauptstädte, Länder-Einleitungen fehlten); ohne Einleitung fiel `country()` auf die alten englischen Aufnahmen zurück, auch bei ausgeschalteter alter Stimme.
- **Geändert:** `voice.js`, `newvoice.js`, `main.js`, `preload.js`, `moderator-ui.js`, `control.html`, `src/game.js`, `src/moderator.js`, `tools/mobile/mobile-api.js`.
- **Dabei behoben:** Die Aufnahme-Übersicht las für jeden Satzteil die Einstellungsdatei und alle Tondateien und blockierte das Programm mehrere Sekunden.
- **Geprüft:** versteckte Testkopie mit nachgebautem Inworld: Länder auf Deutsch nie mit alter Aufnahme, Zahl neu aufnehmen und ändern, „alles neu“ mit Abbruch (429) und Fortsetzen, Englisch wie bisher; gepackter Build: Stimmenwahl und Test. app.asar 200 MB.
- **Nicht geprüft:** echtes Inworld, sichtbares Spiel, Handy (APK nicht gebaut).
- **Status:** übernommen (`dist` = 150, Rückfall `dist-old` = 149), nicht gestartet.

## 2026-12-12 – Claude Code – Build 149 (deutsche Stimmen, Sprachschalter beim Test)

- **Geändert:** `inworld.js`, `modlines.js`, `newvoice.js`, `main.js`, `src/moderator.js`, `moderator-ui.js`, `control.html`, `tools/pack-voice.js`, `tools/build-android.js`.
- **Geprüft:** versteckte Testkopie (Entwicklung und gepackt) mit nachgebautem Inworld: deutsche Stimmen in der Auswahl, Test-Knopf auf Deutsch mit gewählter Stimme, Aufnahmen in `<Stimme>_de`, Englisch weiter mit der englischen Stimme, Auswahl bleibt nach Neustart. app.asar 200 MB.
- **Nicht geprüft:** echte Stimmenliste und Klang bei Inworld, sichtbares Spiel, Handy (APK nicht gebaut).
- **Status:** übernommen nach dem Schließen des Spiels (`dist` = 149, Rückfall `dist-old` = 148), buildinfo geprüft, nicht gestartet.

## 2026-12-12 – Claude Code – Build 148 (Moderator auf Deutsch)

- **Geändert:** `modlines.js`, neu `modlines-de.js`, `newvoice.js`, `voice.js`, `main.js`, `preload.js`, `src/moderator.js`, `src/game.js`, `moderator-ui.js`, `control.html`, `tools/pack-voice.js`, `tools/mobile/mobile-voice.js`.
- **Geprüft:** versteckte Testkopie (Entwicklung und gepackt) mit nachgebautem Inworld: deutsche Fassungen im Editor, Ändern und Übernehmen, Aufnahme (deutsche Texte, Ordner `Theodore_de`), eine Runde auf Deutsch mit Zahlen; alte Gegenprobe (Englisch) bestanden. `npm run sync` in `worldrise-android` lief durch (APK nicht gebaut). app.asar 200 MB.
- **Nicht geprüft:** Klang der deutschen Aufnahmen bei Inworld, sichtbares Spiel, Handy.
- **Status:** übernommen (`dist` = 148, Rückfall `dist-old` = 147), nicht gestartet.

## 2026-12-12 – Claude Code – Build 147 (Ausblenden und Ebenen)

- **Geändert:** `src/figur.js`.
- **Build 146 verworfen:** Paket unvollständig (48 MB, `inworld.js` fehlte, Startfehler); war kurz in `dist`, Spiel lief nicht. 145 wiederhergestellt, neu gebaut.
- **Geprüft:** Paketinhalt gegen 145 (nichts fehlt), versteckte Testkopie (ausgeblendeter Mund, Konfetti hinter dem Globus), Größe nach Übernahme.
- **Start:** dist/WorldRise-win32-x64/WorldRise.exe (nicht gestartet).

## 2026-12-12 – Claude Code – Build 145 (Figur live aus MASKOT CHAT, Hüte je Animation)

- **Geändert:** `main.js`, `preload.js`, `src/mascot-figur.js`, `src/figur.js`, `control.html`, `moderator-ui.js`.
- **Geprüft:** `node --check`, `npm run bundle` (nur bekannte Warnung), `pack:next`, versteckte Testkopie (Ordner gefunden, anderer Ordner gewählt, Änderung an figur.json im laufenden Spiel sichtbar), Buildnummer 145 im Paket.
- **Start:** dist/WorldRise-win32-x64/WorldRise.exe (nicht gestartet).

## 2026-12-12 – Claude Code – Build 144 (neue Kopfbedeckungen der Figur)

- **Geändert:** `assets/figur/Globus/` (neue Hüte, Astronautenhelm, Krone), `control.html` und `moderator-ui.js` (Auswahl `mascotHat`), `src/mascot-figur.js` (`wearHat`).
- **Geprüft:** `node --check`, `npm run bundle` (nur bekannte Warnung in `game.js`), `pack:next`, versteckte Testkopie mit eigenem Datenordner (Helm, Cowboyhut, Jubel), Buildnummer 144 im Paket.
- **Start:** dist/WorldRise-win32-x64/WorldRise.exe (nicht gestartet).

## 2026-12-12 – Claude Code – Build 143 (Animationen der Figur ansehen)

- Anlass: Benutzer konnte die neuen Animationen im Spiel schwer auslösen; Wunsch: eine Option im Maskottchen-Block, die alle Animationen zeigt.
- Geändert: `control.html` (aufklappbarer Bereich „Animationen der Figur ansehen“ unter dem Schalter „Figur aus MASKOT CHAT“, 47 Knöpfe in den Gruppen Neu, Spiel, Monster, Warten, Gesten), `moderator-ui.js` (Knöpfe senden `{ type: 'mascotPlay', name }`), `src/game.js` (leitet an `mascot.preview` weiter, nur der Figuren-Abspieler hat es), `src/mascot-figur.js` (`preview(name)`: spielt mit höchstem Vorrang, zeigt die Figur dafür mindestens 6 s auch ohne Moderator; ein Klick vor dem Laden der Figur wird nachgeholt).
- Prüfungen: `node --check`; versteckte Testkopie im Entwicklungsmodus und mit dem gepackten Build aus `dist-next`: im Einstellungsfenster Schalter angeklickt und Knöpfe `denken` (sofort nach dem Schalter, wurde nach dem Laden nachgeholt) und `Siegerehrung` angeklickt; im Spiel liefen `idle` bzw. `winner`, Figur sichtbar ohne Moderator. Bildschirmfoto des neuen Bereichs angesehen. Nicht geprüft: Ansicht im sichtbaren Spiel durch den Benutzer.
- Status: mit `Spiel starten.cmd` (WR_NOSTART=1) übernommen: `dist` = 143, Rückfall `dist-old` = 142. Spiel nicht gestartet.

## 2026-12-12 – Claude Code – Build 142 (Figuren-Abspieler, Windows)

- Anlass: Benutzer will in MASKOT CHAT gebaute Figuren (Ordner `figur.json` + Bildteile) im Moderator-Maskottchen von World Rise einsetzen. Quellstand: Commit `d789a61` plus die ungesicherten Änderungen dieses Eintrags.
- Neu: `src/mascot-figur.js` (Abspieler mit derselben Schnittstelle wie `createMascot`; spielt Aktionen der Figur unter den WorldRise-Namen: visit/doom/after/hero/herodoom, cd5..cd1/go, santa/ufo/cows/astronaut/invaders/cat, gift/rose, crown, joy, Szenen bored..cross/idle, sleepy/asleep, dazu wheel, pick_<Monster>, almost, winner; Mund folgt der Lautstärke über `liveMouth`), `src/figur.js` (Kopie von `MASKOT CHAT\src\MaskotChat\web\figur.js`, dort um `liveMouth` erweitert), `assets/figur/Globus/` (Figur, 171 Bilder, 6,1 MB).
- Geändert: `src/game.js` (zwei Abspieler hinter einem Proxy `mascot`; Wahl über `config.json` `moderatorMascot.figure`; `mascot.moment(...)` neben `moderator.event` für wheel, pick_*, almost, winner), `src/mascot.js` (leere `moment()`), `moderator-ui.js` und `control.html` (Schalter „Figur aus MASKOT CHAT statt Globus-Maskottchen“). Standard bleibt das alte Maskottchen.
- Prüfungen: `node --check` aller geänderten Dateien ohne Fehler; `npm run bundle` (nur die bekannte Warnung in `src/game.js` Zeile 687); versteckte Testkopie (Entwicklungsmodus und gepackter Build aus `dist-next`, eigener Datenordner, stumm): Figur lädt, zeichnet etwa 30 Bilder pro Sekunde, Aktionen cd5, go, rose, wheel, pick_kraken, almost, joy, santa, ufo spielen und sind im Bild richtig; Schreck bei Monster geht vor Geschenk-Reaktion. Nicht geprüft: echter Spielbetrieb mit Stimme (Mundbewegung nach der Lautstärke), Leistung bei laufendem Spiel (Bildrate), Platzieren und Verschieben der Figur im Pausenmodus, Wirkung der Einstellung im Fenster per Mausklick.
- Status: `dist-next` gebaut und mit `Spiel starten.cmd` (WR_NOSTART=1) am gewohnten Pfad übernommen: `dist` = 142, Rückfall `dist-old` = 141. Spiel nicht gestartet.

## 2026-12-11 – Claude Code – Handy-Version umgebaut (nur privat, mit Bots, Moderator immer an)

- Anlass: Benutzer: Handy nur zum privaten Spielen mit den Bots, Bots immer an, alle Moderator-Sätze der PC-Version sollen gesprochen werden, TikTok-Reste raus. Ursache der Stille: `pack-voice.js` packte nur die alten Aufnahmen; die Inworld-Teile (`stimme/inworld/Theodore`, 599 Dateien, 55 MB) fehlten, und `api.modSayParts` gab es am Handy nicht.
- Geändert: `tools/pack-voice.js` (kopiert alle Teile der Moderator-Stimme nach `voice/inworld/<Hash>.pcm`, Liste in `manifest.json` unter `mod`), `tools/mobile/mobile-voice.js` (`modSayParts`: Hash = sha1 des Textes in Kleinschrift, erste 20 Zeichen, wie am PC; setzt die Teile mit 0,12 s Pause zu einer WAV zusammen, `trim` schneidet die Stille ab; fehlendes Teil = `missing`), `tools/mobile/mobile-api.js` (`force()`: `modOn`, `modSaved`, `modVoice=Theodore`, `botsOn`, `botScope=always` immer gesetzt, `igOn` aus; Blöcke `giftmon` und `konto` ausgeblendet), `tools/mobile/index.html` (Nachbildung der TikTok-Oberfläche entfernt, Knopf „TikTok-Oberfläche“ versteckt und die Oberfläche fest aus).
- Status: APK gebaut (156 MB) und auf dem Handy d5868a0 installiert. Tablet unverändert.
- Geprüft am Handy (Fernzugriff auf die App): Einstellungen erzwungen; `modSayParts` liefert „Five!“, „Germany.“ und „Let's go!“; eine Runde mit Rundenende: Zahlen 5 bis 1, „Let's go!“ und zwei Moderator-Sätze wurden laut Protokoll abgespielt; Bildschirmfoto der Oberfläche angesehen (keine TikTok-Nachbildung mehr). Nicht geprüft: Klang, Lautstärke, Länderansagen mit Namen, Bots im längeren Spiel.

## 2026-12-11 – Claude Code – Handy-APK auf Stand Build 141

- Auf Zeichen des Benutzers (Handy d5868a0 angeschlossen): `npm run sync` und `gradlew assembleDebug` (JDK 21) in `..\worldrise-android`, APK per `adb -s d5868a0 install -r` installiert (Success), App gestartet, läuft (Prozess vorhanden). Im Protokoll nur die bekannte Meldung „Error injecting safe area CSS“ des Capacitor-Starts.
- Tablet ha75ce9hheirjn79 blieb absichtlich unberührt (kein Zeichen vom Benutzer). Nicht geprüft: Ton, Anzeige am Gerät, ob die Handy-Version die Moderator-Funktionen (Zahlen, Winner-Sätze) nutzt: sie hängt von `tools/mobile` ab, das seit Build 129 nicht geändert wurde.

## 2026-12-11 – Claude Code – Build 141: Duellbalken schmaler und in der Breite einstellbar

- Anlass: Benutzer: Duellbalken auf 80 % der Breite kürzen; Breite beim Verschieben selbst einstellbar.
- Geändert: `src/round.js` (`.duel` links/rechts 14 % statt 5 %: 72 % statt 90 % der Bildbreite), `src/layout.js` (für `duel` bedeutet der Größenwert nur die Breite: `left/right = 50 − 36·s` %, Höhe und Schrift bleiben; Kappung 0,2–1,38, also bis 100 % der Bildbreite; Ziehpunkt und Mausrad im Pausen-/Verschiebemodus wirken dadurch auf die Breite).
- Status: Windows 141 liegt in `dist-next`, weil das Spiel lief; installiert ist 140.
- Geprüft (Testkopie): Standard 339 von 471 px = 72 %; s = 1,38 → 468 px (99 %); s = 0,5 → 170 px; s = 4 wird gekappt; Höhe unverändert 28 px. Nicht geprüft: Ziehen mit der Maus im Verschiebemodus und Anzeige im echten Spiel; ein bereits gespeicherter Wert für den Duellbalken (falls vorhanden) wirkt nun als Breite statt als Größe.

## 2026-12-11 – Claude Code – Build 140: Maskottchen schaut auf die Countdown-Zahl

- Anlass: Benutzer: bei der Zahl 2 Blick nach unten links; Wunsch: Blick auf die laufende Zahl, sonst nach oben links.
- Geändert: `src/mascot.js` (`gaze()`: misst die Richtung vom Maskottchen zum Element `.bg-num` und wählt unter den Augenbildern mit Richtung; gilt nur für die Zahlen `cd5…cd1`).
- Status: Windows 140 am gewohnten Pfad installiert (buildinfo 140, Spiel geschlossen), Rückfall `dist-old` = 139.
- Geprüft (Testkopie, Bilder des Countdowns): bei allen Zahlen schauen die Augen nach oben zur Zahl (die Zahl steht oben in der Bildschirmmitte). Nicht geprüft: andere Lagen der Zahl (zum Beispiel anderes Fensterformat) und der Eindruck im echten Spiel.

## 2026-12-11 – Claude Code – Build 139: Augengröße bei der Zahl 2

- Anlass: Benutzer: Bei der Zahl 2 sahen die Augen vergrößert/doppelt aus. Befund per Bildaufnahme: die Augen (`cd30`) wurden in Standardgröße (Faktor 1,8, fast dreimal zu groß) gezeichnet, weil die Größenregel in `src/mascot.js` nur `cd31`/`cd32` abdeckte.
- Geändert: `src/mascot.js` (Regel `cd3[0-2]` an beiden Stellen).
- Status: Windows 139 am gewohnten Pfad installiert (buildinfo 139, Spiel geschlossen), Rückfall `dist-old` = 138. Handy-APK unverändert.
- Geprüft (Testkopie, Bilder des Maskottchens im Countdown): Zahlen 4, 3, 2, 1 mit richtiger Augengröße. Nicht geprüft: Wirkung im echten Spiel.

## 2026-12-11 – Claude Code – Build 138: Overlay-Leiste in eigener Zeile (Überlappung behoben)

- Anlass: Benutzer: Die Leiste aus Build 137 überlappte bei ca. 1275 px Fensterbreite die Knöpfe (Ton, Pause, Verschieben, OPT, Start). Ursache: gleiche Kopfzeile, zu wenig Platz; in meinem Test nur eine Breite geprüft.
- Geändert: nur `control.html` (CSS): `header#top` umbricht, `#topL` ist `display:contents`, Reihenfolge Titel / Knöpfe / Leiste, Leiste `flex:1 1 100%` in eigener Zeile unter dem Namen und umbricht in sich.
- Status: Windows 138 am gewohnten Pfad installiert (buildinfo 138, Spiel geschlossen), Rückfall `dist-old` = 137. Handy-APK unverändert.
- Geprüft (Testkopie, Fensterbreiten 1275 / 1000 / 800 px, jeweils Bildschirmfoto und Rechteck-Messung): keine Überlappung von Leiste und Knöpfen, keine Teile außerhalb der Leiste, kein Querlauf. Nicht geprüft: sehr viel schmalere Fenster, Skalierung des Benutzers.

## 2026-12-11 – Claude Code – Build 137: alle Zahlen gesprochen, Finger-Handschuh, Overlay-Leiste fest im Einstellungsfenster

- Anlass: Benutzer: nur 5, 3 und 1 wurden gesprochen; Wunsch: alle Zahlen, Handschuh zeigt die Zahl mit den Fingern; Overlay fest unter dem Namen des Spiels, daneben der Knopf zum Herausziehen.
- Ursache der fehlenden Zahlen: die gespeicherten Aufnahmen dauern 0,85–1,07 s, davon 0,39–0,49 s Stille am Ende (gemessen); `quick` übersprang jede zweite Zahl, solange die vorige noch „lief“.
- Geändert: `main.js` (`sayPartsOf`: `trim` schneidet die Stille am Ende ab; `ovPush` sendet die Leistendaten auch an das Einstellungsfenster; `ov:popup` akzeptiert die Leiste im Einstellungsfenster, Auswahlfenster klappen dort auf), `src/moderator.js` (`quick` lässt eine neue Zahl die vorige ablösen, Zwischenspeicher, `warm()` lädt die 6 Aufnahmen vor), `src/game.js` (`moderator.warm()` beim Rundenende), `src/mascot.js` (Bilder `cd17–cd32`; `cd5…cd1` zeigen 5…1 Finger, passende Augen und Münder), `assets/mascot/cd17.webp…cd32.webp` (aus dem zweiten Bilderblatt), `control.html`/`control.js` (Leiste `#ovEmb` unter dem Titel mit Lampe, Zuschauer, Rundenzeit, Spielzeit, FPS und den 8 Knöpfen; Knopf „Herausziehen“ = `hdrOv`; `__ovAct` gemeinsam mit dem Overlay-Fenster).
- Status: Windows 137 am gewohnten Pfad installiert (buildinfo 137, Spiel war geschlossen), Rückfall `dist-old` = 136. Handy-APK unverändert (Stand 130).
- Geprüft (Testkopie, Attrappe mit 0,5 s Ton + 0,5 s Stille): alle fünf Zahlen und „Let's go!“ gesprochen; Leiste vorhanden, Daten kommen an; Ton-Fenster öffnet sich an der Leiste; Pause-Knopf pausiert (mit laufender Runde); „Herausziehen“ öffnet das Overlay-Fenster; Regression Build 130 (13 Punkte); keine Fehler. Bildschirmfoto der Leiste angesehen.
- Nicht geprüft: echter Klang und Takt mit den echten Aufnahmen, Lage der Auswahlfenster auf dem echten Bildschirm (Skalierung), Reihenfolge-Ziehen der Knöpfe (nur im Overlay-Fenster).

## 2026-12-11 – Claude Code – Build 136: Zahlen-Teile werden im Satz-Editor mitgezählt

- Anlass: Benutzer: „Feste Teile: 295 · fehlen: 0“, die Zahlen (Five bis One, Let's go!) wurden nicht gesprochen. Ursache: `mod:linesInfo` in `main.js` zählte nur die Teile der Sätze, nicht `COUNT`; die Anzeige zeigte „fehlen: 0“ und der Benutzer nahm nichts auf.
- Geändert: `main.js` (`mod:linesInfo` zählt `COUNT` mit: jetzt 301 Teile, vor der Aufnahme 6 fehlend).
- Status: Windows 136 liegt in `dist-next` (buildinfo 136 geprüft), weil das Spiel lief; installiert ist 135. Übernahme nach dem Schließen des Spiels.
- Geprüft (Testkopie, Attrappe): Anzeige 301/301 fehlen vor der Aufnahme, nach „Moderator“-Aufnahme 0 fehlen. Nicht geprüft: echte Aufnahme und Stimme.

## 2026-12-11 – Claude Code – Build 135: Maskottchen-Mimik für Countdown und „Let's go!“

- Anlass: Der Benutzer lieferte ein 4x4-Bilderblatt (Augen, Münder, Hände) für den Countdown. Das Blatt war schon transparent.
- Geändert: `assets/mascot/cd01.webp` bis `cd16.webp` (aus dem Blatt zugeschnitten, ca. 290 KB; 01–08 Augen, 09–12 Münder, 13–16 Hände), `src/mascot.js` (Teile laden, Zeichnung der Münder und Hände, `SHOW_LOOKS` `cd5` bis `cd1` und `go`; die Fäuste beim „Go“ erscheinen links und rechts neben dem Globus), `src/game.js` (`mascot.event('cd'+sec)` bei jeder Zahl, `mascot.event('go')` beim Start; nur wenn der Inworld-Moderator an und nicht stumm ist).
- Status: Windows 135 am gewohnten Pfad installiert (buildinfo geprüft, Spiel war geschlossen), Rückfall `dist-old` = 134 (inzwischen = 133 durch die Rotation; siehe Ordner). Handy-APK unverändert (Stand 130).
- Geprüft (unsichtbare, stumme Testkopie): Bilder des Maskottchens während des Countdowns aufgenommen und angesehen: Zahlen 5 bis 1 mit eigener Mimik, beim Start Stern-Augen, Schrei-Mund und Fäuste. Nicht geprüft: im echten Spiel zusammen mit der Stimme, Zeitgefühl.

## 2026-12-11 – Claude Code – Build 134: Zoom-Sperre bei Ereignissen, gesprochener Countdown, „Let's go!“

- Anlass: Benutzer: Das Spiel zoomte auf ein Land, während der Astronaut noch flog; der Moderator soll den Countdown 5 bis 1 auf Englisch mitzählen und beim Start „Let's go!“ vor dem Rundensatz sagen.
- Ursache Zoom: `specialBegin` setzte `showHoldUntil = Math.min(showHoldUntil, jetzt + Dauer)`; mit dem Startwert 0 ergab das immer 0, die Sperre griff nie. Jetzt feste Zuweisung; auch die Länder-Rundfahrt (`idleTour`) wartet darauf.
- Geändert: `src/game.js` (Sperre, `moderator.count(sec)` bei der großen Zahl, `moderator.letsGo()` vor dem Start-Satz nach der Ergebnisanzeige, Testhilfen `__wr.st/focus/holdLeft` nur im Testmodus), `src/moderator.js` (`quick`/`count`/`letsGo`: nur gespeicherte Aufnahme, nichts live, schneidet keinen laufenden Satz ab, verwirft wartende Sätze), `modlines.js` (`COUNT`: 6 feste Teile, jetzt 301).
- Status: Windows 134 liegt in `dist-next` (buildinfo geprüft), weil WorldRise.exe lief; Übernahme beim Beenden des Spiels bzw. nach dem Schließen. Installiert ist weiter 133. Handy-APK unverändert (Stand 130).
- Geprüft (unsichtbare, stumme Testkopie, Inworld-Attrappe): Astronaut: Sperre 16,5 s, keine Zoomfahrt während des Flugs; Zahlen Five bis One im Sekundentakt, danach „Let's go!“, danach „A new round begins!“; keine Fehler. Ein erster Lauf mit 3-Sekunden-Attrappe übersprang Zahlen (Attrappe zu lang, kein Fehler).
- Nicht geprüft: Klang, echte Aufnahmen (Zahlen müssen im Tab „Sätze“ aufgenommen werden), Verhalten im echten Spiel.

## 2026-12-11 – Claude Code – Build 133: Siegerehrung mit Land und Hauptstadt, Fragezeichen nur bei Totalansicht, Diagnose verworfener Ansagen

- Anlass: Benutzer: einmal wurde ein Land nicht gesprochen; das Fragezeichen des Maskottchens kam bei Zoom auf ein Land, obwohl der Besucher nicht zu sehen war; Wunsch: Siegerland und Hauptstadt ansagen (englisch, 5 Varianten).
- Befund Land: alle 244 Länder-Aufnahmen vorhanden und unauffällig (kürzeste 0,8 s, Pegel normal); wahrscheinlich wurde die Ansage verworfen (Land/Token/Pause). Ursache nicht bewiesen.
- Geändert: `modlines.js` (neue Anlässe `winner_cap` mit {country} und {capital}, `winner` ohne Hauptstadt, je 5 Sätze; Platzhalter {capital}; jetzt 49 Anlässe, 295 feste Teile), `src/moderator.js` (Platzhalter, Vorrang 4, Haltezeit 14 s, Hauptstadt als Live-Teil „Name.“), `src/game.js` (`endRound`: bei Sieger `winner`, sonst `end`; `voiceStale`/`voiceDropped` schreiben den Grund verworfener Länderansagen ins Diagnosefeld; Maskottchen-Auftritt nur bei Totalansicht oder Weihnachtsmann), `voice.js` (Aufnahmegruppe „capitals“, 197 Hauptstädte), `main.js` (Länderkatalog mit Hauptstadt, Vorschau), `moderator-ui.js` (zwei Anlässe im Editor).
- Status: Windows 133 übernommen (buildinfo geprüft), Rückfall `dist-old` = 132. Handy-APK unverändert (Stand 130).
- Geprüft (unsichtbare, stumme Testkopie): Editor 48 Überschriften; Gruppe „Hauptstädte“ fordert 197 Aufnahmen an; Rundenende mit Sieger sprach „Round winner: … Capital city: …“ (Hauptstadt live aufgenommen); keine Fehler; Regression Build 130 (13 Punkte). Lauf des Build-132-Tests: zwei Zeitpunkte (Test-Satz, Pause mitten im Satz) schwankten wegen zufälliger Bot-Sätze davor, kein Fehler im Code gefunden.
- Nicht geprüft: Klang, Fragezeichen bei Zoom im echten Spiel (nur Code), Hauptstadt-Satz für ein Land ohne Hauptstadt, Länderansage-Verwerfen im echten Spiel.

## 2026-12-11 – Claude Code – Build 132: eigener Moderator-Kanal, Stille bei Pause, Rad-Satz, Regler oben

- Anlass: Beim Benutzer standen Musik und Effekte auf 0 %. Die Länder-/Bot-Ansagen der neuen Stimme liefen über den Kanal „Effekte“ (`playPcm` → `bus.sfxGain`) und waren still, das Maskottchen bewegte den Mund trotzdem (Analyser vor der Lautstärke).
- Geändert: `src/audio.js` (`playModPcm`: Aufnahmen der neuen Stimme über `modPre`/`modGain`, Lautstärke = Moderator), `src/game.js` (`v.nv` → `playModPcm`, still bei `modMute` und Pause; `pick_<Monster>` beim Anhalten des Rades; `__wr.modSpeaking` nur im Testmodus), `src/moderator.js` (Pause: wartet und stoppt einen laufenden Satz nach höchstens 200 ms, der Test-Knopf ist ausgenommen; Vorrang für `pick_`), `modlines.js` (9 neue Anlässe `pick_*` mit je 3 Sätzen: jetzt 47 Anlässe, 250 Sätze, 283 feste Teile), `moderator-ui.js` (Anlässe im Editor), `src/mascot.js` (bei Angst folgt der Mund der Sprache), `control.html` / `control.js` (Regler „Moderator“ und Kästchen „Moderator stumm“ neben Musik und Effekte oben).
- Status: Windows 132 übernommen (buildinfo geprüft), Rückfall `dist-old` = 131. Handy-APK unverändert (Stand 130).
- Geprüft (unsichtbare, stumme Testkopie, Inworld-Attrappe, Effekte 0 %): neue Stimme (Bot-Begrüßung) klingt auf dem Moderator-Kanal; stumm schweigt auch sie; Regler und Kästchen oben speichern; Pause: neuer Satz wird nicht gesprochen, ein laufender Satz stoppt sofort (< 0,7 s), der Test-Knopf spricht auch in der Pause; Rad mit Kraken: `wheel`-Satz, `pick_kraken`, Zerstörung, Platzen, Neuaufbau und Rundenende wurden gesprochen; Editor 46 Überschriften; Regression Build 130 (13 Punkte); keine Fehler im Protokoll.
- Nicht geprüft: Klang, echte Inworld-Antwort, Maskottchen-Mimik bei Angst im laufenden Spiel (nur Code), Overlay-Regler (Popup).

## 2026-12-11 – Claude Code – Build 131: neue Moderator-Sätze, Stumm-Schalter, Moderator-Regler im Overlay

- Neu in `modlines.js`: 28 neue Anlässe (Auftritt und Zerstörung je Monster inkl. Superheld und Glückskatze, `burst`, `rebuild`, `wheel`, Besucher `show_santa/ufo/cows/astronaut/invaders`, `city` mit {country}) und mehr Sätze für die alten Anlässe: zusammen 220 Sätze, 256 feste Teile (8.063 Zeichen). `MAXN` 12 → 30. `LEGACY`: ein gespeicherter Anlass, der noch genau den alten Standard enthält, nimmt die neuen Standardsätze (bei dir: alle 10 alten Anlässe).
- Geändert: `src/moderator.js` (Vorrang `priOf`, Haltezeit `keepOf`, `modMute`, `applyLevel` für die Lautstärke während eines Satzes), `src/audio.js` (`setModLevel`), `src/game.js` (Auslöser: `runShow` → `come_*`/`show_*`, `doom` → `doom_*`, Platzen → `burst`, Neuaufbau → `rebuild`, Rad → `wheel`, `cityShow` → `city`, `xopts` → Lautstärke live), `moderator-ui.js` (alle Anlässe im Editor), `control.html` / `control.js` (Schalter `modMute`, Overlay-Aktionen `soundVolume` mit `mod` und `modMute`, Zustand `mod`/`modMute` ans Overlay), `main.js` (Popup erlaubt `mod`/`modMute`, Popup höher), `overlay-sound.html` (Regler „Moderator“, Kästchen „Moderator stumm“).
- Status: Windows 131 übernommen (buildinfo geprüft), Rückfall `dist-old` = 130. Handy-APK nicht neu gebaut (der Moderator läuft dort nicht); sie bleibt Stand Build 130.
- Geprüft (unsichtbare, stumme Testkopie aus dem Quellordner, Inworld-Attrappe, alte unveränderte `modLines`): Editor zeigt 220 Sätze, Begrüßung 12; Aufnahme fragt genau die 256 festen Teile an; Besucher Santa, Auftritte Kraken/Superheld/Katze, Zerstörung Kraken und Platzen sprechen je einen Satz aus der richtigen Liste; stumm: kein Satz, Einstellung gespeichert; Regressionstests von Build 130 (13 Prüfpunkte) bestehen; keine Fehler im Protokoll.
- Nicht geprüft: Neuaufbau-Satz (`rebuild`) im Test nicht erreicht, weil dort kein Land Punkte hatte und das Spiel diesen Zweig überspringt; Wheel-, Rad- und Stadt-Sätze nur im Code; Overlay-Regler und Stumm-Kästchen (Popup nur auf Syntax geprüft); Klang und echte Inworld-Antwort.

## 2026-12-11 – Claude Code – Build 130: Inworld-Moderator und In-Game-Moderator, Moderator hing bei Pause

- Anlass: Der Test-Knopf sprach nur den ersten von drei Sätzen; Länder und Bot-Namen blieben stumm, solange der AI Moderator an war. Ursache des Hängens: `src/moderator.js` maß die 3-Sekunden-Pause mit `performance.now()` und `setTimeout`, beide sind die Spieluhr (`src/clock.js`) und stehen bei Pause (Likes-/Titelwarten, Endzähler, manuelle Pause) still. Jetzt `realNow`/`realTimeout` (neu exportiert in `clock.js`).
- Geändert: `src/moderator.js` (echte Uhr, Zeitgrenzen 15 s Aufnahme / 25 s live / 40 s Wachhund, Diagnose-Schritte `onStep`, wartet, solange eine Länder-/Bot-Ansage wirklich spricht, `pending()`), `src/game.js` (`igOn()`, `voicePlaying`, Länder-/Bot-Ansagen: `v.nv` braucht den Inworld-Moderator, alte Stimme braucht den In-Game-Moderator, Ansagen warten höchstens 8 s auf einen laufenden Moderator-Satz, Schild „Inworld Moderator“, Viewer-Begrüßung der alten Stimme entfällt bei Inworld an), `voice.js` (`sendNew` mit `nv`, `sayNew` ohne `modOn`-Sperre, neue Zuschauernamen werden standardmäßig aufgenommen, `say()` macht ohne In-Game-Moderator nichts), `newvoice.js` (`on()` = `modOn`; damit nimmt auch der Handy-Bau die neuen Aufnahmen), `main.js` (einmalig `igOnV130`: `igOn` = Inworld aus), `control.html` / `moderator-ui.js` (Namen, Schalter `igOn`, Anzeige `#modSteps`, alte Schalter `voiceNew`/`voiceNewAuto` entfernt).
- Status: Windows 130 übernommen (buildinfo geprüft), Rückfall `dist-old` = 129. APK mit den neuen Aufnahmen (325 Aufnahmen, 12,9 MB) gebaut und auf dem Handy d5868a0 installiert, Tablet unverändert.
- Geprüft (unsichtbare, stumme Testkopie aus dem Quellordner, Inworld-Attrappe): Umstellung `igOn` (Inworld an → aus, aus → an); Statustexte für alle vier Kombinationen; Namen ohne „AI Moderator“; alte Schalter weg; Test-Knopf mit drei Sätzen und sichtbaren Diagnose-Schritten; Hängen bei angehaltener Spieluhr behoben (Spieluhr stand nachweislich still, drei Sätze liefen durch); `voice.country` mit aufgenommenem Land → `nv`, fehlend + In-Game aus → nichts, fehlend + In-Game an → alte Stimme. Nicht gegen den alten Stand wiederholt (Ursache aus dem Code und aus einem zeitweise hängenden Lauf abgeleitet).
- Nicht geprüft: echte Inworld-Antwort und Klang; ob `nv`-Länder/Bot-Namen im laufenden Spiel hörbar richtig ablaufen und sich mit Moderator-Sätzen vertragen (nur Code und Einzeltest); Handy-Oberfläche.

## 2026-12-11 – Claude Code – Build 129: Satz-Editor, 20 Bots, getrennte Gruppen

- Geändert: `modlines.js` (`effective`, `check`, Platzhalter-Regeln), `src/moderator.js` (nimmt `modLines` aus den Einstellungen), `voice.js` (Gruppen `botnames` und `botgreet` statt `bots`, Moderator-Gruppe aus bearbeiteten Sätzen), `main.js` (`mod:linesInfo`, `mod:preview`, gemeinsame `sayPartsOf`), `preload.js`, `moderator-ui.js` (Editor), `control.html` (Block `modlines`, Hinweis „genau 20 Bots“), `control.js` (Tab „Sätze“, einmalige Umstellung `saetzeTab`), `tools/mobile/mobile-api.js` (`modlines` auf dem Handy aus).
- Status: Windows 129 übernommen (buildinfo und `modlines.js` im Paket geprüft), Rückfall `dist-old` = 128. APK gebaut, aber NICHT installiert: das Handy war nicht mehr verbunden.
- Geprüft (unsichtbare, stumme Testkopie aus dem Quellordner, Inworld-Attrappe): Tab „Sätze“ vorhanden; 30 Sätze, 50 feste Teile; ungültiger Platzhalter wird gemeldet und nicht gespeichert; Löschen des letzten Satzes gesperrt; Änderung gespeichert, nur die 3 neuen Teile aufgenommen; Moderator nutzt den bearbeiteten Satz (gespeichert: nur Name neu; live: neuer Satz); Anhören; Zurücksetzen; altes Layout ohne den Tab bekommt ihn einmal; Neustart ohne Doppelung. Bild des Tabs angesehen. Nicht am fertigen Paket getestet.
- Nicht geprüft: echte Inworld-Antwort und Klang, Handy-Oberfläche.


## 2026-12-10 – Claude Code – Build 128: neue Tab-Ordnung, Bot-Tab, Sätze aufnehmen

- Neu `modlines.js` (Moderator-Sätze, Zerlegung in feste Teile / Name / Land). Geändert: `control.js` (neue `DEFAULT_TABS`, einmalige Umstellung `layoutThemed2` mit Sicherung in `tabsLayoutBackup`, Bot-Schalter mit drei Stellungen), `control.html` (Block `bots` geteilt in `botmain`, `botrun`, `botgift`, `botland`; neuer Block `voicerec`), `moderator-ui.js` (Aufnahme-Gruppen), `src/moderator.js` (gespeicherte Teile zuerst), `src/game.js` (Schalter `botVoice`), `voice.js` (`newVoiceGroups`), `main.js` (`mod:sayParts`, `nv:plan` mit Gruppen, `nv:make` mit Auswahl), `preload.js`, `tools/mobile/mobile-api.js` (Block `voicerec` auf dem Handy aus).
- Status: Windows 128 übernommen (buildinfo und `modlines.js` im Paket geprüft), Rückfall `dist-old` = 127. APK gebaut und auf dem Handy (d5868a0) installiert; das Tablet bleibt auf Wunsch unverändert. Das Handy-Display war gesperrt: App gestartet, aber nicht angesehen.
- Geprüft (unsichtbare, stumme Testkopie aus dem Quellordner, eigener Datenordner, Inworld-Attrappe): 13 Tabs, jeder der 58 Blöcke genau einmal; Bot-Schalter Aus/Live/Immer setzt `botsOn`/`botScope` und wird gespeichert; Gruppe „Moderator“ 50 Sätze, jeder genau einmal angefragt (LINEAR16), zweiter Lauf 0 Anfragen; `mod:sayParts` mit Namen: nur der Name neu, zweites Mal 0; fehlender fester Teil: Fehler ohne Anfrage; WAV gültig; Moderator-Begrüßung im Spiel: nur der Name angefragt, mit `modSaved` aus der ganze Satz live (MP3); Umstellung eines alten Layouts: Sicherung vorhanden; Bilder von Bot- und Stimme-Tab angesehen. Nicht am fertigen Paket getestet.
- Nicht geprüft: echte Inworld-Antwort (Format, Klang, Kosten, Nutzungsbedingungen zum Speichern), Klang der zusammengesetzten Sätze, Handy-Oberfläche, `botVoice` im laufenden Spiel (nur Code), Länder-Gruppe in der Moderator-Wiedergabe mit echtem Land.


## 2026-12-10 – Claude Code – Build 127: Behebungen aus dem Prüfbericht

- Geändert: `main.js` (Overlay-Zustand beim Beenden), `src/game.js` (Begrüßung weicht im Andrang), `voice.js`/`newvoice.js` (alte Stimme als Rückfall, keine Aufnahme bei Moderator an, Groß-/Kleinschreibung, feste Stimme je Durchlauf), `tools/mobile/index.html` (Schnellwörter). Bericht: `pruefbericht/Pruefbericht_2026-12-03.md`.
- Status: Windows 127 übernommen (buildinfo geprüft), Rückfall `dist-old`. Android-APK gebaut, aber NICHT installiert: kein Handy angeschlossen.
- Geprüft: die Behebungen einzeln unsichtbar am PC (siehe Bericht), nicht am fertigen Paket.

## 2026-12-03 – Claude Code – Build 126: alte Ansagen in der Inworld-Stimme aus gespeicherten Aufnahmen

- Neu `newvoice.js`; geändert `voice.js`, `inworld.js` (LINEAR16 auf Wunsch), `main.js`, `preload.js`, `control.html`, `moderator-ui.js`, `tools/pack-voice.js`, `tools/build-android.js`. Aufnahmen in `stimme/inworld/<Stimme>/` (nicht in Git, nicht im Paket).
- Status: Windows 126 übernommen (buildinfo geprüft), Rückfall `dist-old`. Android-APK installiert (noch mit alter Stimme, weil nichts aufgenommen ist).
- Geprüft mit lokaler Inworld-Attrappe und künstlichem Datenordner: jeder Satz nur einmal angefragt, Länderansage aus den Dateien, neuer Name nur bei eingeschalteter Automatik; Einstellungsfeld in versteckter Testkopie vorhanden. Nicht geprüft: echte Inworld-Antwort im LINEAR16-Format, Klang, Handy-Paket mit neuen Aufnahmen.

## 2026-12-03 – Claude Code – Build 125: ganze Ansage als Regel, Demo-Fenster, Rosen-Herzen, kürzere Rundenpause

- Geändert: `src/game.js` (Kurzansage erst ab mehr als 5 wartenden Ländern bis höchstens 2 warten; Kamera wartet bis 12 s auf die Ansage; `resultsSec` 10), `control.js`/`control.html` (Endbild 10 s, einmalige Umstellung gespeicherter 15 s; Demo-Regler bis 10 s), `tools/mobile/index.html` (▶ öffnet Fenster; Takt bis 10 s), `src/mascot.js` (Rose = Katzen-Animation mit Herzen).
- Status: Windows 125 installiert (buildinfo geprüft), Rückfall `dist-old`. Android-APK neu installiert.
- Geprüft (unsichtbar am PC, Handy-Web-Teil): Endbild-Feld 10; Fenster per Klick, Takt 10 s; einzelne Länder mit ganzem Satz; bei 9 wartenden Ländern Namen, ab 2 Wartenden wieder ganzer Satz; Rosen-Animation im Bild. Nicht geprüft: Handy selbst, Ton, PC mit Sprachserver, Pause am echten Rundenende.

## 2026-12-03 – Claude Code – Build 124: bei Andrang nur der Ländername

- Geändert: `src/game.js` (`crowded()`: wartet ein weiteres Land, nur der Name; gilt bis 10 s Ruhe; Begrüßungen/Dank entfallen solange; Kamera wartet bis zu 5 s auf das Ende der Ansage), `voice.js`, `preload.js`, `main.js`, `tools/mobile/mobile-voice.js` (Parameter `short`).
- Status: Windows 124 installiert (buildinfo geprüft), Rückfall `dist-old`. Android-APK neu installiert.
- Geprüft (unsichtbar am PC, Handy-Web-Teil): einzelnes Land mit ganzem Satz bis zum Ende; fünf Länder auf einmal nur Namen; danach wieder ganzer Satz. In einem von zwei Andrang-Läufen fehlte bei einem Land die Ansage, im Wiederholungslauf nicht (Ursache offen). Nicht geprüft: Ton auf dem Handy, PC mit Sprachserver.

## 2026-12-03 – Claude Code – Android: ruhigere Demo, Demo startet das Spiel, 5 Beispielgeschenke

- Geändert nur `tools/mobile/index.html`: Demo schreibt standardmäßig alle 4 s (langer Druck: 0,5 bis 5 s); läuft die Demo und das Spiel wartet auf den Start, wird nach 1,5 s eine Runde begonnen; 🎁 öffnet Finger Heart, Perfume, Doughnut, Hand Heart, Corgi; während des Banners eines eigenen Geschenks sind Chat und Schnellleiste ausgeblendet.
- Status: APK gebaut und per `adb install -r` installiert. Windows unverändert (Build 123).
- Geprüft (unsichtbar am PC, Handy-Web-Teil): Demo startet die Runde, Länder werden angeflogen; alle 5 Geschenke zeigen ein Banner (Corgi bei Standardeinstellung „SUMMONED THE MAW“). Auf dem Handy selbst nicht geprüft.

## 2026-12-03 – Claude Code – Build 123: Länder nie doppelt, eigene Plätze fürs Maskottchen

- Geändert: `src/game.js` (Bots nie dasselbe Land nacheinander, `getSituation`, `mascotPlace`), `control.js` (Demo ebenso), `src/mascot.js` (`places`: ceremony/wait/monster, weicher Flug, Position wird sofort beim Loslassen gespeichert), `control.html`/`moderator-ui.js` (Reiter 1), `tools/mobile/index.html`.
- Status: Windows 123 installiert (buildinfo geprüft), Rückfall `dist-old` = 122. Android-App neu installiert.
- Geprüft: unsichtbar am PC (Handy-Web-Teil): Demo 36 Länder ohne Wiederholung; Plätze Siegerehrung und Wartemodus gespeichert und angeflogen. Fertiges Windows-Paket: Start, Knöpfe vorhanden. Nicht geprüft: Monster-Platz, Bot-Spieler im Lauf, Bedienung am Handy und im Windows-Spiel.

## 2026-12-03 – Claude Code – Android: Verschieben und Sprache aus Aufnahmen

- Geändert: `tools/mobile/index.html` (bei Pause/Bearbeiten gibt die Bildverschiebe-Fläche die Finger frei), neu `tools/mobile/mobile-voice.js` und `tools/pack-voice.js` (gespeicherte Aufnahmen und Sprach-Schalter vom PC), `tools/build-android.js`, `mobile-api.js`, `voice.js` (nur zwei Zusatzfunktionen `_setHost`, `_mobile` fürs Packen). Windows nicht neu gebaut (bleibt 122).
- Paket: 325 Aufnahmen, 13 MB; keine Einstellungsdatei, kein Schlüssel. Per `adb install -r` installiert.
- Geprüft (unsichtbar am PC): drei Ansagen nach getippten Ländern abgespielt; Maskottchen bei Pause ziehbar, im Spiel nicht. Danach am entsperrten Handy geprüft: drei Ansagen abgespielt, Maskottchen und Zeitanzeige verschiebbar. Nicht geprüft: Hörprobe.

## 2026-12-03 – Claude Code – Android-App auf Stand Build 122

- Quellstand: Spiel unverändert (Windows bleibt Build 122). Geändert: `tools/build-android.js` (alle in den Seiten geladenen Skripte werden mitgenommen; Inworld-Felder auf dem Handy ausgeblendet), `tools/mobile/mobile-api.js` (fehlende PC-Funktionen ohne Wirkung, Spielerpunkte auf dem Gerät, Maskottchen standardmäßig an, PC-Blöcke ausgeblendet).
- Bau: `gradlew assembleDebug` mit `JAVA_HOME` auf JDK 21 erfolgreich; `npm run apk` scheitert hier (`gradlew.bat` nicht gefunden).
- Status: per `adb install -r` auf dem angeschlossenen Handy installiert (App-Daten bleiben).
- Geprüft: Web-Teil unsichtbar am PC (Start, Demo, alle Reiter, Maskottchen, Hauptstadt-Karte) ohne Skriptfehler. Auf dem Handy geprüft: Start, Länderknopf, Rad, Golem, Explosion, Siegerbild; keine Fehler im Protokoll. Nicht geprüft: Ton, Bildrate, Einstellungsfenster am Gerät.

## 03.12.2026 · Windows Build 122

- **Bau und Änderungen:** Claude Code. Globus-Explosion: neues Modul `src/boomfx.js` (Sternenstaub, Schockwellen-Ringe,
  rotes Glühen der Risse + glühende Trümmer, brennende Trümmer mit Schweif, Flaggen der Top-8, Nebelwolke, schwarzes Loch
  beim Neuaufbau), angebunden in `src/globe.js` (`explode`, `updateBoom`, `setCracks`, `restore`, `setBoomFx`) und
  `src/game.js` (`boomFxSync`). Schalter im neuen Block „Globus-Explosion: Effekte“ in Reiter 1 (`opts.x.boom*`, Standard an).
- **Geprüft:** unsichtbare Testkopie: `globe.blast()` im Wartemodus und Golem-Zerstörung, Bildschirmfotos über 10 s plus
  Neuaufbau; alle Effekte sichtbar, keine JS-Ausnahmen. Nebel nach erstem Test abgeschwächt (überstrahlte). Nicht geprüft:
  Bildrate während der Explosion, Stream.
- **Status:** am gewohnten EXE-Pfad übernommen (buildinfo 122). Rückfall `dist-old` = Build 121.

## 03.12.2026 · Windows Build 121

- **Bau und Änderungen:** Claude Code. Maskottchen: zehn Warte-Szenen (`SCENES` in `src/mascot.js`, neue Teile in
  `assets/mascot/`); Schlaf erst nach 90 s Ruhe (Gähnen ab 82 s), ohne laufendes Spiel trotz Auftritten ein Nickerchen
  von 30 s; eigene Leerlauf-Geste setzt den Schlaf-Zähler nicht mehr zurück.
- **Geprüft:** unsichtbare Testkopie: alle zehn Szenen als Bild; Wartemodus mit vorgespulter Ruhezeit: Szenen laufen,
  Schlaf bei 90 s, nach 36 s wieder wach; keine JS-Ausnahmen. Echte 90 s Wartezeit und Stream nicht abgewartet.
- **Status:** am gewohnten EXE-Pfad übernommen (buildinfo 121). Rückfall `dist-old` = Build 120.

## 03.12.2026 · Windows Build 120

- **Bau und Änderungen:** Claude Code. Maskottchen: Weihnachtsmütze, Partyhut, Krone größer und höher; UFO-Entführung jetzt
  mit Wut (rot gefärbter Globus, Dampf, Fäuste; neue Teile in `assets/mascot/`); ohne laufendes Spiel Gähnen nach 5 s,
  Schlaf nach 10 s, Auftritte wecken nur kurz (`isIdle` aus `src/game.js`). `src/mascot.js`, `src/game.js`.
- **Geprüft:** unsichtbare Testkopie: Bilder der Zeichenfläche (Wutphasen, Hüte, Schlaf); Wartemodus 45 s: schläft ein,
  wacht bei Monster und UFO auf, schläft weiter; keine JS-Ausnahmen. Titelbild-Zustand nicht einzeln geprüft, Stream nicht.
- **Status:** am gewohnten EXE-Pfad übernommen (buildinfo 120). Rückfall `dist-old` = Build 119.

## 03.12.2026 · Windows Build 119

- **Bau und Änderungen:** Claude Code. Maskottchen: schwebt ständig leicht; Weihnachtsmann mit Mütze und winkenden Händen;
  aufsteigende Herzen bei Weihnachtsmann und Katze; Handschuhe je Bild richtig gespiegelt; wackelnde Zunge; blinkendes
  rotes Antennenlicht bei Monster/Zerstörung; 16 neue Teile (`assets/mascot/`): müde/gähnen ab 60 s Ruhe, Schlaf ab 90 s,
  Sonnenbrille ab und zu, Partyhut + Konfetti beim Jubel, Krone bei Führungswechsel, Schulterzucken, Hand vor die Stirn,
  Fingertippen, Abklatschen. `src/mascot.js`, `src/game.js` (`mascot.crown()`).
- **Geprüft:** unsichtbare Testkopie, Bilder der Zeichenfläche (Hände, Zunge, Antenne, Mütze, Krone, Schlaf), Herzen
  gezählt, keine JS-Ausnahmen. Nicht geprüft: Schweben als Bewegung, Stream, CPU-Last.
- **Status:** am gewohnten EXE-Pfad übernommen (buildinfo 119). Rückfall `dist-old` = Build 118.

## 02.12.2026 · Windows Build 118

- **Bau und Änderungen:** Claude Code. Fehler behoben: Maskottchen-Reaktionen waren nach Spielpausen (auch Likes-/Titelbild)
  um die Pausendauer verkürzt oder fehlten. Ursache: `performance.now()` ist die anhaltbare Spieluhr (`src/clock.js`), die
  Zeichenschleife bekommt die echte Zeit. Gesten laufen jetzt auf `realNow`, Auftritte/Jubel auf der Spieluhr
  (`src/mascot.js`, `src/clock.js`). Protokollierung aus Build 117 entfernt.
- **Geprüft:** unsichtbare Testkopie nach 20 s Pause: Santa, Kühe, UFO, Astronaut, Invasoren, Geschenkgeste (Herz), Jubel;
  keine JS-Ausnahmen. `npm test` gibt es in diesem Projekt nicht. Stream nicht geprüft.
- **Status:** am gewohnten EXE-Pfad übernommen (buildinfo 118). Rückfall `dist-old` = Build 117.

## 02.12.2026 · Windows Build 117

- **Bau und Änderungen:** Claude Code. Nur Protokollierung zur Fehlersuche (Benutzer: bei Weihnachtsmann, UFO und Kuh-Abwurf
  keine Maskottchen-Reaktion). Zeilen `MASKOTTCHEN …` in `messung/spiel_<Datum>.log`: Knopf/Schnellsteuerung, `runShow` mit
  Zustand und Aufrufer, Auftritt, tatsächlich gezeigte Augen (mit Überlagerung/Sprechen), sichtbare Bilder im Spiel, Jubel.
  `src/game.js`, `src/mascot.js`. Am Verhalten ist nichts geändert.
- **Geprüft:** Testkopie mit Kopie der Einstellungen (ohne Schlüssel), unsichtbar: alle fünf Auftritte reagierten und stehen im
  Protokoll. Der gemeldete Fehler ließ sich nicht nachstellen.
- **Status:** siehe HANDOFF (Übernahme geprüft). Rückfall `dist-old` = Build 116.

## 02.12.2026 · Windows Build 116

- **Bau und Änderungen:** Claude Code. Maskottchen bei der UFO-Entführung dreistufig, passend zum Bild: fragend mit Fragezeichen,
  erschrocken mit Händen an den Wangen, danach winkend mit Tränen (`SHOW_LOOKS.ufo` in `src/mascot.js`, Dauer 5,6 s in `runShow`).
- **Geprüft:** Testkopie, unsichtbar, echter UFO-Auftritt über `runShow`: alle drei Stufen, keine JS-Ausnahmen. Stream nicht.
- **Status:** am gewohnten EXE-Pfad übernommen, installiert Build 116 (buildinfo geprüft). Rückfall `dist-old` = Build 115.

## 02.12.2026 · Windows Build 115

- **Bau und Änderungen:** Claude Code. 18 weitere Bildteile (`assets/mascot/`) aus dem Blatt des Benutzers. `src/mascot.js`:
  Jubel beim Zusammensetzen des Globus (`cheer`, beide Hände hoch, Freudenaugen, Hüpfen), Reaktionen auf Weihnachtsmann, UFO,
  Kühe, Astronaut, Invasoren, Katze (`event`); Herz wird unten nicht mehr abgeschnitten; keine Angst mehr bei harmlosen
  Auftritten und keine Trauer mehr nach dem Neuaufbau. `src/game.js`: Aufrufe in `runShow` und beim `globe.rebuild`.
- **Geprüft (Testkopie, unsichtbar, stumm):** Santa, Kühe, Astronaut, Invasoren, Katze über `runShow`; UFO nur Gesicht
  (`mascot.event` direkt, `runShow('ufo')` startete in der Testkopie nicht); Jubel nach Zerstörung durch den Schlund, danach
  normal; keine JS-Ausnahmen. Nach der letzten Herz-Positionsänderung nicht erneut getestet. Echter Stream nicht geprüft.
- **Status:** am gewohnten EXE-Pfad übernommen (buildinfo 115 geprüft). Rückfall `dist-old` = Build 114.

## 02.12.2026 · Windows Build 114

- **Bau und Änderungen:** Claude Code. Maskottchen: 12 weitere Bildteile aus dem Blatt des Benutzers (`assets/mascot/eyesScared`,
  `eyesCry`, `eyesDizzy`, `eyesEmpty`, `pupil`, `mouthWobble`, `mouthScream`, `mouthClench`, `sweat`, `sweat3`, `handCover`,
  `handCheeks`). `src/mascot.js`: Geschenke lösen ohne gesprochenen Satz eine Dank-Reaktion aus (`mascot.react`, Herz; war vorher
  nur an einen Moderator-Satz gebunden, mit der alten Stimme also nie); Gesten nach „am längsten nicht gezeigt“, bei normalen
  Sätzen immer eine Hand, Herz nur bei Dank; im Leerlauf alle 12–25 s Winken/Klatschen/Daumen/Victory. Reaktion auf Monster über
  `getThreat` (`globe.monsterKind/monsterActive`, `round.doomed`): Ankündigung/Besuch nervös, Zerstörung Angstgesicht mit Händen,
  Schweiß, rotem Antennenlicht und starkem Wackeln in alle Richtungen, danach traurig mit Tränen; Superheld: Pupillen kreisen in
  leeren Augen, zwischendurch Spiralaugen. Größe 25–400 % (Regler, Mausrad, neuer grüner Eckpunkt im Pausenmodus).
  `moderator-ui.js`: Fehler aus Build 113 behoben (las bei jeder Steuernachricht `m.o`).
- **Geprüft (Testkopie, unsichtbar, stumm, eigener Datenordner):** Test-Rose → Herz, zweite Rose → Daumen; Leerlauf 30 s → drei
  verschiedene Gesten; Schlund per Geschenk-Aufruf → nervös, dann Angst mit Händen, danach traurig; Superheld-Zerstörung →
  kreisende Pupillen, Spiralaugen; Größenpunkt mit Maus (kleiner 62 %, größer 400 %, Regler im Steuerfenster folgt);
  Bildschirmfotos; keine JS-Ausnahmen. Nicht geprüft: Superheld als harmloser Besuch, echte Geschenke, echter Stream, CPU-Last.
- **Status:** am gewohnten EXE-Pfad übernommen, installiert Build 114 (buildinfo und 45 Bildteile im app.asar geprüft). Rückfall
  `dist-old` = Build 113. Spiel nicht gestartet.

## 02.12.2026 · Windows Build 113

- **Bau und Änderungen:** Claude Code. Neues Maskottchen aus den Bildern des Benutzers (ChatGPT): `assets/mascot/` (Globus, 12
  Augenpaare, 12 Münder, 8 Hände, 308 KB; blauer Streifen der zwei geschlossenen Münder in Umrissfarbe geändert).
  `src/mascot.js` neu: Mundformen nach Lautstärke, Stimmung je Satz (Augen, Handgeste, Abschlusslächeln) ohne direkte
  Wiederholung, Blinzeln in drei Stufen, Blicke, Hüpfen/Nicken. `src/game.js` und `src/moderator.js` melden die Art des Satzes
  (`mascot.mood`). Verschieben jetzt auch bei pausiertem Spiel (vorher nur im Bearbeiten-Modus, `layout.isLive` fehlte), liegt
  über den grünen Rahmen; Mausrad = Größe, Pfeiltasten, Doppelklick = Standard.
- **Geprüft (Testkopie, unsichtbar, stumm, eigener Datenordner, künstliche Sprach-PCM):** wechselnde Mundformen, Augen, Hände;
  Bildschirmfotos; im Live-Verschiebemodus echtes Maus-Ziehen und Mausrad, Speicherung in config.json; keine JS-Ausnahmen.
  Nicht geprüft: Pfeiltasten, Doppelklick, echte VibeVoice-Stimme, echter Stream, CPU-Last.
- **Status:** am gewohnten EXE-Pfad übernommen, installiert Build 113 (buildinfo und Bilder im app.asar geprüft). Rückfall
  `dist-old` = Build 112. Spiel nicht gestartet.

## 02.12.2026 · Windows Build 112

- **Bau und Änderungen:** Claude Code. Neuer Schalter „Maskottchen spricht mit der alten Stimme“ (Reiter 1, Block „AI Moderator“,
  config.json `moderatorMascot.oldVoice`): Das Maskottchen und das Schild „AI Moderator“ sind dann auch ohne Inworld sichtbar, der
  Mund folgt der alten Sprachausgabe (auch Bot-Begrüßungen, Länderansagen, Folgen-Dank). `src/audio.js` (Messpunkt `voiceAnalyser`
  vor der Lautstärke in `playPcm`, `voiceSpeaking`), `src/mascot-audio.js` (beide Kanäle, lauterer zählt), `src/mascot.js`
  (`oldVoice`, `oldVoiceShown`), `src/game.js` (Schild), `control.html`, `moderator-ui.js`. Ist der AI Moderator an, bleibt die
  alte Stimme wie bisher stumm.
- **Geprüft (Testkopie, unsichtbar, stumm, eigener Datenordner):** Schalter an → Maskottchen und Schild sichtbar, Wert in config.json;
  künstliche Sprach-PCM über ctl `voice`: 133 Gesichts-Neuzeichnungen in 3,2 s gegenüber 14 in 3 s still, Nicken aktiv; Schalter
  aus → ausgeblendet; AI Moderator an → alte Stimme still (0 Neuzeichnungen). Nicht geprüft: echte VibeVoice-Stimme, echter Stream.
- **Status:** gebaut nach `dist-next` (buildinfo 112 und Bundle im app.asar geprüft). WorldRise.exe lief beim Bau; nach dem
  Schließen durch den Benutzer am gewohnten EXE-Pfad übernommen (`Spiel starten.cmd`, `WR_NOSTART=1`), installiert Build 112
  (buildinfo im app.asar geprüft). Rückfall `dist-old` = Build 111. Spiel nicht gestartet.

## 02.12.2026 · Windows Build 111

- **Bau und Änderungen:** Claude Code, auf Wunsch des Benutzers („alles in einem Rutsch“).
  (1) 17 weitere Hauptstadt-Bilder (KI, Magnific, kostenloser Tageszugang): RU, GB, FR, ES, IT, UA, RO, AT, PL, HU,
  CZ, BE, NL, SE, GR, PT, DK, je 1024x576 WebP, 19–57 KB (`assets/capitals/`, Liste `list.json`, zusammen 18 Länder,
  ca. 700 KB). (2) Maskottchen des AI Moderators: neue Dateien `src/mascot.js` (Canvas 2D, Globus mit Gesicht und
  Antenne, Blinzeln alle 3–7 s für 150 ms, Atmen 1,00–1,02, Nicken ±2° beim Sprechen, Lächeln in Pausen; der Globus
  wird einmal vorgezeichnet, das Gesicht nur bei sichtbarer Änderung neu; Atmen/Nicken als CSS-Transform; Schleife
  stoppt, wenn aus) und `src/mascot-audio.js` (AnalyserNode auf dem Moderator-Kanal, schnell auf, langsamer zu);
  `src/audio.js` (`modAnalyser`, `modSpeaking`, Messpunkt vor der Lautstärke), `src/game.js` (Einbindung, Ziehen im
  Bearbeiten-Modus, `ctl {type:'mascot'}`), Einstellungen im Block „AI Moderator“ (`control.html`, `moderator-ui.js`),
  gespeichert in config.json `moderatorMascot` { on, size, thresh, x, y }. (3) Animationen, nach Messung:
  Überschrift-Effekt „glow“ (Standard) und „neon“ ohne animierten text-shadow (Lichtschicht `.hglow` mit Opacity),
  „shine“ ohne animierten filter (Transform + weiße Kopie per Opacity); Dank-Banner und Double-Points-Banner ohne
  animierten box-shadow/filter (Lichtschicht `::before` mit Opacity); `src/fx.js: updatePins` schreibt nur Geändertes
  und liest die HUD-Größe nicht mehr jedes Bild (ResizeObserver); alle Monster bekommen zwei Stufen dazu
  (Auftauchen mit Überschwingen in 0,5 s, leichtes Atmen ±1,2 %; `src/globe.js: updateMonster`).
- **Gemessen (Testkopie, unsichtbar, ohne Bildratenbremse, Runde mit Bots, 20–25 s, CDP Performance.getMetrics):**
  „glow“ vorher Stil-Berechnung 315 ms/s, Hauptthread 865 ms/s, 90 fps; nachher 29–37 ms/s, 517–603 ms/s,
  104–110 fps. Mit ständigem Dank-Banner vorher 96 fps, nachher 126 fps; Stil-Läufe 222 → 110–126 pro s.
  Neon/Shine/Rainbow/Wave waren vorher schon unauffällig (33–52 ms/s). Die Messwerte schwanken um etwa ±10 %.
- **Geprüft:** Bildschirmfotos (Glow hell/dunkel, Shine, Dank-Banner, Maskottchen sprechend/still, Kraken); alle 6
  zerstörenden Monster bis GAME OVER ohne Konsolenfehler; AI-Moderator-Test erneut (3 MP3 abgespielt, Fehler,
  Tagesgrenze, Stimmenprüfung). Nicht geprüft: Maskottchen-Ziehen mit der Maus, CPU-Anteil des Maskottchens allein,
  Aussehen der Monster-Auftauchstufe im Einzelbild, echtes Spiel und echter Stream, echte Inworld-Stimme.
- **Status:** am gewohnten EXE-Pfad übernommen (`Spiel starten.cmd`, `WR_NOSTART=1`); installiert Build 111 (buildinfo,
  18 Hauptstadt-Bilder und Bundle im app.asar geprüft). Rückfall `dist-old` = Build 110. Spiel nicht gestartet.

## 02.12.2026 · Windows Build 110

- **Bau und Änderungen:** Claude Code, auf Wunsch des Benutzers (Vorgabe „AI-Moderator mit Inworld TTS-2 Flash“).
  (1) Hauptstadt-Bild Berlin größer: 1024x576 WebP, 48 KB (`assets/capitals/de.webp`), Anzeige 50 % der
  Fensterbreite (`src/round.js`, `.bn .cpic`). (2) AI Moderator: neue Dateien `inworld.js` (Hauptprozess: Aufruf
  `POST https://api.inworld.ai/tts/v1/voice:stream`, Modell `inworld-tts-2-flash`, MP3 24 kHz, Antwort zeilenweise
  JSON mit Base64-Ton, 15 s Zeitlimit; Schlüssel aus config.json `inworldApiKey`; Tagesbudget 500.000 Zeichen in
  `einstellungen/moderator-usage.json`; Stimmenprüfung über `GET /voices/v1/voices`), `src/moderator.js`
  (englische Sätze, Warteschlange: höchstens ein Satz alle 3 s, je Art nur der neueste, Vorrang Geschenke >
  Begrüßung > Spielereignisse > Ruhe, Ruhe-Satz nach 30–60 s), `moderator-ui.js` (Einstellungsblock).
  Geänderte Dateien: `main.js` (IPC `mod:*`, MEMBER-Ereignis an das Spiel, `config:load` gibt den Schlüssel
  nicht heraus), `preload.js`, `src/audio.js` (`playMp3`, eigener Kanal mit eigener Lautstärke, Musik wird
  abgesenkt, laute Effekte senken die Stimme kurz), `src/game.js` (Ereignisse, alter Sprachassistent stumm
  wenn an, Hinweis „AI Moderator“ unten rechts), `control.html`/`control.js` (Block „AI Moderator“ in Reiter 1).
  Abweichungen von der Vorgabe: kein `tools/control_body.html` und kein `npm test` im Projekt (Block steht in
  `control.html`); `moderator-ui.js` liegt im Hauptordner wie die anderen Skripte des Einstellungsfensters.
- **Geprüft (Testkopie, unsichtbar, stumm, eigener Datenordner, nachgebauter Inworld-Server, kein echter
  Schlüssel):** ohne Schlüssel Warnung und „kein Schlüssel“; Schlüssel speichern (Feld danach leer, nur die
  letzten 4 Zeichen sichtbar, `config:load` enthält ihn nicht); Anfrage mit `Basic`-Kopf, Stimme, Modell, MP3,
  24000 Hz; Test-Knopf: 3 Sätze im Abstand von etwa 3 s, alle 3 MP3 im Spiel dekodiert und abgespielt;
  Begrüßung (doppelter Name nur einmal, Emoji entfernt), Punkte echter Zuschauer, Rundenende; Serverfehler 500:
  Anzeige „Fehler“, Spiel läuft weiter, stumm; Tagesgrenze: stumm mit Warnung; Stimmenprüfung; Hinweis „AI
  Moderator“ an/aus; Anzeige des aktiven Systems. Nicht geprüft: echte Inworld-Verbindung (ob das Modell
  `inworld-tts-2-flash` am Streaming-Endpunkt angenommen wird und ob es die 8 Stimmennamen gibt), Klang,
  das Stummschalten des alten Sprachassistenten zur Laufzeit (nur im Code), Geschenk-, Führungswechsel- und
  „fast gewonnen“-Sätze zur Laufzeit, echtes TikTok.
- **Status:** am gewohnten EXE-Pfad übernommen (`Spiel starten.cmd`, `WR_NOSTART=1`); installiert Build 110
  (buildinfo.json, `inworld.js`, `moderator-ui.js`, `assets/capitals/de.webp` im app.asar geprüft). Rückfall
  `dist-old` = Build 109. Spiel nicht gestartet.

## 01.12.2026 · Windows Build 109

- **Bau und Änderungen:** Claude Code, auf Wunsch des Benutzers. Erstes Hauptstadt-Bild: Brandenburger Tor
  (KI-Bild aus Magnific, kostenloser Tageskontingent-Zugang, Variante 2 „blaue Stunde“), verkleinert auf
  640x360 WebP, 22 KB: `assets/capitals/de.webp`. Liste der Länder mit Bild: `assets/capitals/list.json`
  (`["DE"]`). Die Hauptstadt-Karte zeigt das Bild über dem Banner (`src/round.js: banner` mit `o.pic`, CSS
  `.bn .cpic`, 30 % der Fensterbreite); geladen erst mit der Karte, entfernt mit ihr (kein dauerhafter
  Grafikspeicher). Länder ohne Bild unverändert. Neuer Knopf „Probe: Hauptstadt-Karte Deutschland“
  (Reiter 1, Block „Wartemodus: Ereignisse“, `control.html`/`control.js`; nur im Wartemodus) und
  `cityShow(iso)` in `src/game.js`.
- **Geprüft (Testkopie, unsichtbar, stumm, eigener Datenordner):** Knopf im Einstellungsfenster gedrückt:
  Flug nach Deutschland, Karte „CAPITAL OF GERMANY · 83 MILLION PEOPLE / Berlin“, Bild geladen (640x360),
  Bildschirmfoto angesehen (Bild über dem Banner, unterhalb des Ländernamens). Frankreich ohne Bild: Karte
  wie bisher. Danach Karte und Bild entfernt. Nicht geprüft: im echten Spiel und im Stream.
- **Status:** am gewohnten EXE-Pfad übernommen (`Spiel starten.cmd`, `WR_NOSTART=1`); installiert Build 109
  (buildinfo.json und `assets/capitals` im app.asar geprüft). Rückfall `dist-old` = Build 108. Spiel nicht gestartet.

## 01.12.2026 · Windows Build 108

- **Bau und Änderungen:** Claude Code, auf Wunsch des Benutzers. Neues Ereignis „Hauptstadt“ im Wartemodus
  (`src/game.js: cityShow`, in `SHOWS` als `city`): die Kamera fliegt zu einem zufälligen Land, eine Karte
  (vorhandenes Banner `hud.banner`, Art „event“) zeigt „CAPITAL OF <Land> · <Einwohnerzahl>“, den Namen der
  Hauptstadt und die Flagge; danach zurück auf den ganzen Globus. Ohne Bilder (kein zusätzlicher Speicher);
  jedes Land kommt einmal, bevor sich eines wiederholt (gemischter Beutel). Keine Punkte, kein Land in der
  Wertung. Schalter `waitCity` (Reiter 1, Block „Wartemodus: Ereignisse“, `control.html`), Standard an;
  wirkt nur zusammen mit dem Schalter „Im Wartemodus automatisch Ereignisse zeigen“ (`waitEvents`).
- **Geprüft (Testkopie, unsichtbar, stumm, eigener Datenordner):** Wartemodus erzwungen, Ereignis dreimal
  ausgelöst: Flug, Karte mit richtigem Text (z. B. „CAPITAL OF ICELAND · 361 THOUSAND PEOPLE“ / Reykjavík)
  und Flagge (flag-icons-SVG), nach etwa 5,6 s zurück auf Höhe 6,4 (ganzer Globus), Karte weg. Das
  Ereignis kommt auch im automatischen Wartemodus-Ablauf (`waitKinds` enthält `city`). Nicht geprüft:
  Aussehen im echten Spiel (nur Text und Zustände gelesen, kein Bild angesehen), Lesbarkeit bei langen
  Ländernamen auf dem Handy-Format, Verhalten bei laufender Sprachausgabe.
- **Status:** am gewohnten EXE-Pfad übernommen mit `Spiel starten.cmd` und `WR_NOSTART=1`; installiert:
  Build 108 (buildinfo.json aus dem app.asar geprüft). Rückfall: `dist-old` = Build 107. Das Spiel wurde
  nicht gestartet.
- **Nächster Schritt:** Hauptstadt-Karte im laufenden Spiel ansehen; danach ein paar Länder mit KI-Bildern
  testen (Entscheidung des Benutzers); die Einwohnerzahl ist die des Landes, nicht der Stadt.

## 30.11.2026 · Windows Build 107

- **Bau und Änderungen:** Claude Code, auf Wunsch des Benutzers nach einem fremden
  Leistungsbericht (Datei „WORLD RISE FEHLER.txt“, 10 Befunde, nachgeprüft). (1) Große
  Siegerflaggen (1024 px, ca. 4 MB je Stück) werden auf die letzten 6 begrenzt; ältere
  werden freigegeben (`src/globe.js: flagTexture`, `hiFlags`). (2) Adaptive Qualität
  hat zwei Stufen: Stufe 1 wie bisher (ohne Wolken und Bodendetail, 80 % Auflösung),
  Stufe 2 zusätzlich 64 %; Rückweg stufenweise (`src/globe.js: setLite(level)`,
  `src/game.js: adaptive`, Text in `control.html`). Der Schalter „adaptive“ bleibt
  standardmäßig aus. Weitere Befunde (Labels, Sterne, Wolken-Aufräumen,
  GPU-Speicherabfrage) stimmen nicht oder sind erledigt und wurden nicht geändert.
- **Geprüft (Testkopie, unsichtbar, stumm):** Messung mit 90 verschiedenen
  Siegerflaggen nach dem Vorladen: vorher 200 auf 371 Texturen und weiter steigend,
  nachher 185 auf 286 und flach. Stufen: 1080x1920 (0), 864x1536 (1), 691x1229 (2),
  zurück stufenweise, `true/false` wie bisher. Nicht geprüft: das automatische Umschalten
  durch echte niedrige Bildraten (nur die Stufen von Hand), echter GPU-Speicher (die
  unsichtbare Testkopie meldet ihn nicht sinnvoll).
- **Status:** am gewohnten EXE-Pfad übernommen mit `Spiel starten.cmd` und
  `WR_NOSTART=1`; die Sicherungsrotation lief diesmal ohne Fehler (nach dem Neustart
  des PCs ist `dist-old` wieder frei). Rückfall: `dist-old` = Build 106. Installiert:
  Build 107 (buildinfo.json und game.bundle.js aus dem app.asar geprüft). Das Spiel
  wurde nicht gestartet. Danach auf Wunsch des Benutzers 31 alte Ordner
  `dist-sicherung-*` gelöscht (rund 17 GB), die letzten zwei bleiben. Ebenso die vier Testpakete
  `dist-pruefung-*` (Builds 95, 96, 105, 106).

## 27.11.2026 · Windows Build 106

Codex. Sprachtest speichert erfolgreich erzeugte Abschnitte und setzt bei Fehlern fort. Änderungen in voice.js, control.js und control.html. Isoliertes Paket dist-pruefung-build106 getestet: erzwungener Fehler bei Teil 16 nach drei Versuchen, 15 Teile dauerhaft gespeichert, kein unvollständiger Ton; nach Programmneustart nur Teile 16–20 erzeugt, Gesamtton und Replay an das Spiel übergeben. Test mit künstlichem Sprachserver und getrennten Daten; echter VibeVoice-Hörtest offen. Nach Schließen von World Rise am normalen EXE-Pfad installiert. Build 105 gesichert unter dist-sicherung-build105-vor106, Paket-Hash und installierte Buildnummer geprüft.

## 27.11.2026 · Windows Build 105

Codex. Eigene längere Texte werden in kurze Abschnitte geteilt und zusammenhängend wiedergegeben. Änderungen in voice.js, preload.js, control.js und control.html. Isoliertes Paket in dist-pruefung-build105 erfolgreich gebaut und mit getrennten Daten und simuliertem Sprachserver getestet. Sechs Sätze sowie der gespeicherte lange Text vollständig in 20 Abschnitten übertragen, Wiedergabe und Replay, Abbruch bei Fehler in Abschnitt 2 ohne unvollständige Wiedergabe und Server-aus-Meldung geprüft. Echter Sprachserver und akustischer Hörtest offen. Nach Schließen von World Rise am normalen EXE-Pfad installiert. Build 104 unter dist-sicherung-build104-vor105 gesichert. Installierten Paket-Hash und Buildnummer geprüft.

## 27.11.2026 · Windows Build 104

Codex. Neuer Block „Sprachausgabe: eigene Sätze testen“ in Tab 1, mit Textfeld, Erzeugung und erneutem Abspielen. Änderungen in control.html, control.js, preload.js, main.js und voice.js. Installiert am normalen EXE-Pfad; Build 103 gesichert unter dist-sicherung-build103-vor104. Paket-Hash und Buildnummer geprüft. Pakettest mit getrennten Daten und simuliertem Sprachserver: vollständiger Text über WebSocket, PCM im Spielfenster, erneute Wiedergabe, gespeicherter Text und Hinweis bei ausgeschaltetem Server. Kein Hörtest mit echtem Sprachserver oder TikTok LIVE.

## 27.11.2026 · Windows Build 103

Codex. Automatische Vergleichstests mit und ohne kleinere 3D-Zeichenfläche in control.html, control.js, src/game.js. Build 103 installiert am normalen EXE-Pfad. Build 102 gesichert unter dist-sicherung-build102-vor103. Installiertes Paket und Hash geprüft. Getrennter Paketcodetest: beide Grafikvarianten, Bot-Eingaben, Glücksrad und Golem, automatische Folgerunde und Wartemodus; kleiner Modus über UI ganze 180 Sekunden getestet, Bericht mit Dauer 180 und Sekundenverlauf gespeichert, Grafikpuffer danach zurückgestellt. Beschleunigte Vergleichsvariante ebenfalls durchgelaufen. In Testdaten keine Spieler-, Spielverlaufs- oder Statistikdateien erzeugt. Kein echter TikTok-LIVE-Test.

## 26.11.2026 · Windows Build 102

Codex. Umschaltbare kleinere 3D-Zeichenfläche in control.html, src/game.js und src/globe.js. Installiert am normalen EXE-Pfad, Build 101 unter dist-sicherung-build101-vor102 gesichert. Paket-Hash und installierte Buildnummer geprüft. Test mit getrennten Daten: 18 % oben, 12 % unten, Bild und Farben, Kamera an gleicher Stelle im Pausezustand, 3D-Puffer von 1920 auf 1344 Pixel und zurück. Kein LIVE-Studio-FPS-Vergleich; Sichtprüfung von Monster und Siegeransicht offen.

## 25.11.2026 · Windows Build 101

Codex. FPS-Aufzeichnung mit Start und Stopp in Auswertung, Sekundenverlauf und Bericht. Änderungen in control.html, control.js, main.js, src/game.js. Installiert am normalen EXE-Pfad, Build 100 gesichert unter dist-sicherung-build100-vor101, Paket-Hash und installierte Buildnummer geprüft. Pakettest mit getrennten Daten: Start, FPS-Status, Stop, Sekundenverlauf und zwei getrennte Dateien einschließlich eines kurzen Tests geprüft. Keine Prüfung während TikTok-LIVE.

## 25.11.2026 · Windows Build 100

Codex. Paketierung der Globusflächen gestartet. Änderungen in game.html, control.html, control.js, preload.js, main.js, src/game.js und src/globe.js. Installiert am gewohnten EXE-Pfad, Sicherung dist-sicherung-build99-vor100, installierte Buildnummer und Paket-Hash geprüft. Getrennter Test: Ein/Aus, 18 % oben, 12 % unten, Farben, 5 % Kameraverschiebung und Testbild im Spielfenster geprüft. Kein Dialogtest mit Benutzerbildern und keine FPS-Messung mit LIVE Studio.

## 24.11.2026 · Windows Build 99

Codex. Paketierung nach Build 98 mit englischen Optimierungshinweisen, gemeinsamer Konfigurationslesung pro Overlay-Aktualisierung, serverseitiger Bot-Sperre und FPS-Messung nach dem Bildlimit. Paket in getrenntem Profil getestet. Beide Bot-Schalter und Länder-PCM-Übertragung erfolgreich. 113,1 FPS im kurzen Offline-Test. Installiertes app.asar per SHA256 mit Testpaket verglichen, Build 99 aus installiertem Paket gelesen, Build 97 gesichert. Kein TikTok-Test.

## 24.11.2026 · Windows Build 98

Codex. Zwischenpaket in dist-next erfolgreich gebaut. Bot-Schalter, englische Testanzeige, adaptive 3D-Auflösung, weniger Warm-up-Zeichnungen und direkte Ausgabe aufgenommener Ländernamen. Beide Schalter in separater Paketinstanz erfolgreich getestet. 15-s-Test ohne LIVE Studio: 93,6 FPS, p95 20,8 ms, 11 Bilder über 50 ms. Durch Build 99 abgelöst.

## 24.11.2026 · Windows Build 97

- **Bauversuch:** Codex. Getrennte Prozentanzeige für Punkte und Kamerafahrten, MON-Hinweis ohne Zurückblenden, Autostart läuft auf Nutzerwunsch auch im Spiel, schaltbarer Server-Bereit-Ton, einzelne Sprachvarianten seriell warteschlangenfähig mit Feedback, eigener Text-/Bildblock in Tab 1. Betroffene Dateien: voice.js, main.js, preload.js, src/audio.js, src/round.js, src/game.js, control.html, control.js, voicelib.js, countryvoices.js, botvoices.js, custominfo.js.
- **Vorprüfung:** Getrennter Quellstart: getrennte Prozentanzeige 100 %, MON-Hinweis bleibt während Ausblendung sichtbar, eigene Einblendung ein/aus und mit Testbild, drei nacheinander geklickte Varianten erzeugt und orange/lila markiert; künstlicher Server startet automatisch und bleibt beim Zustandswechsel an, Signalton ausgelöst.
- **Status:** Build 97 mit getrennten Testdaten geprüft: getrennte Anteile zeigen bei einer Tour-Zeile 100 %; MON-Hinweis bleibt bis zum Ende des Ausblendens aktiv; Text/Bild-Einblendung und Dateierhalt geprüft; je drei Länder-, Botnamen- und Satzvarianten mit künstlichem Sprachserver nacheinander erzeugt (orange während Arbeit, lila nach Abschluss, Bot-Status synchron). Simulierter Autostart mit zuvor aktiviertem Nur-Wartezustand blieb auch im Spiel an; Signalton an und aus geprüft. Paket/Quelle verglichen, am normalen EXE-Pfad übernommen; Build 96 unter dist-sicherung-build96-20261124-141009 gesichert, Buildnummer geprüft. Kein Test mit echtem VibeVoice, TikTok oder Originalaufnahmen.

## 24.11.2026 · Windows Build 96

- **Bauversuch:** Codex. Botnamen-Übersicht mit Erzeugen, Auswählen und Abspielen aller Varianten; getrennte Länder-Einleitung für Kamerafahrt ohne Punkte; Punkte-Ansage für Bots standardmäßig bei jedem Punkte-Land; eigener GAME-OVER-Ton im Einblendungen-Block. Dateien: botvoices.js, control.html, control.js, voice.js, voicelib.js, preload.js, main.js, src/audio.js, src/game.js.
- **Vorprüfung:** Getrennter Test: neue Bot-Variante über künstlichen Sprachserver erzeugt; Punkte/Tour mit unterschiedlichen künstlichen Aufnahmen und unabhängigem Haken; Länderansage bei Punktevergabe sowie Tour ohne zusätzliche Punkte; Führungswechsel zeigt NEW LEADER. UI, Syntax und Bundle geprüft.
- **Status:** Build 96 im getrennten Datenordner geprüft: 20 Botzeilen mit je drei Aufnahme-/Auswahl-/Abspielmöglichkeiten, Punkt-/Tour-Schalter mit Erhalt inaktiver Zeile, automatischer Modus bei jedem Punkte-Land. Integrierter Test: Bot-Punkteansage und anschließende Tour-Ansage bei unverändertem Punktestand; künstlicher GAME-OVER-Ton startete bei der Einblendung. Künstlicher Sprachserver erzeugte eine Bot-Namensvariante; Test-Führungswechsel zeigte NEW LEADER. Paketdateien mit Quellstand verglichen und am normalen EXE-Pfad übernommen; Build 95 unter dist-sicherung-build95-20261124-123556 gesichert, installierte Buildnummer geprüft. Keine echten TikTok- oder Hörtests mit Nutzertönen.

## 24.11.2026 · Windows Build 95 – zweiter Bauversuch

- **Bauversuch:** Codex. Inhalt wie erster Versuch; Paketierung über Electron-Packager-API mit derselben Ignore-Regel. Das laufende Spiel bleibt unangetastet; Paket zunächst in dist-pruefung-build95, damit es nicht vor der Prüfung automatisch eingesetzt wird.
- **Status:** Paket in dist-pruefung-build95 erstellt und mit getrennten Daten gestartet: zwei Modi geprüft (jedes Land: ohne Bot-Abstand; Intervall: jedes vierte, 30 Sekunden); zwei Testeinleitungen auf 70/20 gewichtet, Anzeige 77,8 %/22,2 %, Testaufnahmen erhalten. Deterministische 70/20/10-Grenzen und echte Auswahl mit künstlichen PCM-Daten geprüft. Paket mit Quellstand verglichen. Am normalen EXE-Pfad übernommen, Buildnummer 95 nachgeprüft; Build 94 unter dist-sicherung-build94-20261124-105932 gesichert. Keine echten TikTok- oder Originalton-Tests.

## 24.11.2026 · Windows Build 95 – erster Bauversuch

- **Bauversuch:** Codex. Gewichtete Länder-Einleitungen und wählbarer Bot-Ansagemodus; Dateien voice.js, voicelib.js, src/game.js, control.html. Vorbestehende Änderungen und Benutzerdaten erhalten.
- **Vorprüfung:** Isolierte Tests für gewichtete Auswahl, Erhalt der PCM-Dateien und Umschaltung zwischen jeder Punktevergabe und Abstand erfolgreich.
- **Status:** Paketierung fehlgeschlagen: Windows-CMD interpretierte die Zeichen der Ignore-Regel als Befehle. Kein Paket übernommen; erneuter Bau mit sicherer Argumentübergabe folgt.

## 24.11.2026 · Windows Build 94

- **Bauversuch:** Codex. Automatische Länderfahrt zeigt vorhandenen Punktestand unter dem Landesnamen; Bestätigen/Abbrechen beim Ändern von Sprachbausteinen korrigiert; Sprachserver-Autostart mit abfragbarem Startstatus und Statusanzeige verbunden. Dateien: src/game.js, voicelib.js, voice.js, control.js, preload.js, main.js. Vorbestehende Änderungen erhalten.
- **Vorprüfung:** Quellstart mit getrennten Daten: bestätigter Text gespeichert und alte Testaufnahme entfernt; Abbrechen erhält Text und Aufnahme. Länderfahrt zeigte 10 m bei unveränderten 10 Punkten. Künstlicher Server: automatischer Start, Anzeige „Server startet“ und anschließend „Server läuft“, Testserver beendet. Syntax und Bundle erfolgreich.
- **Status:** Build 94 im getrennten Datenordner geprüft: bestätigte Satzänderung gespeichert und alte Testaufnahme entfernt; Abbrechen erhält Satz und Aufnahme. Länderfahrt zeigte 10 m bei unverändertem Punktestand 10. Künstlicher lokaler Server startete automatisch; Anzeige wechselte von „Server startet“ zu „Server läuft“, Testserver gestoppt. Paketdateien mit Quellstand abgeglichen und am normalen EXE-Pfad übernommen; Build 93 unter dist-sicherung-build93-20261124-102541 gesichert, installierte Buildnummer geprüft. Kein Test mit echtem Sprachserver oder TikTok Live.

## 24.11.2026 · Windows Build 93

- **Bauversuch:** Codex. Statuszeilen berichtigt, Profilbilder in Sprachbausteine/Namen, MON-Text vergrößert, Frost-Nebel und Glitzern, vorhandener Frost-Ton beim Auftritt, Drag-and-drop in Tonliste und abgesicherter Dateiimport. Dateien: voicelib.js, control.html, control.js, main.js, src/round.js, src/globe.js, src/game.js. Vorbestehende Änderungen erhalten.
- **Vorprüfung:** Isolierter Quellstart: 20 Bilder in der Namenstabelle, beide Statuszeilen an, Drag-and-drop ordnet Testdatei in getrenntem Tonordner zu, Frost-Auftritt löst freeze einmal aus. Syntax und Bundle erfolgreich.
- **Status:** Build 93 mit getrenntem Datenordner gestartet: 20 Profilbilder in der Namensliste, beide eingeschalteten Statusmeldungen, synthetischer Drop auf Tonknopf mit bytegenau kopierter Testdatei und einmaliger Frost-Auftrittston-Auslöser geprüft. Frost-Auftritt im Screenshot geprüft, Paketdateien mit Quelle abgeglichen. Am normalen EXE-Pfad übernommen; Build 92 in dist-sicherung-build92-20261124-090020 gesichert, installierte Buildnummer geprüft. Kein hörbarer Test mit dem echten Frostton und kein TikTok-Live-Test.

## 24.11.2026 · Windows Build 92

- **Bauversuch:** Codex. Inhalt von Build 91, zusätzlich src/round.js: Rosenanimation auch beim unveränderten Standardtext initialisieren. Vorhandene Änderungen erhalten.
- **Status:** Build 92 im getrennten Datenordner gestartet: 20 Botbilder, Simulation entfernt, MON mit acht Schädeln, führenden Leerzeichen sowie Rosen auch im Standardtext, Frost-Auftritt, Video-Hover mit tatsächlich abgespieltem MP4, Overlay-Popups und globaler Musikregler geprüft. Paketdateien mit Quelle verglichen. Am normalen EXE-Pfad übernommen, Buildnummer 92 verifiziert; Build 91 unter dist-sicherung-build91-20261124-082215 gesichert. Frost-Zerstörung bis Rundenende war zuvor an Build 91 geprüft; echter Sprachserver, echtes TikTok und Hörtest mit Originaltönen offen.

## 24.11.2026 · Windows Build 91

- **Bauversuch:** Codex. Inhalt von Build 90, control.html: Sicherheitsrichtlinie erlaubt lokale Videovorschauen aus hinzugefügten Dateien; Einstellungsfelder bleiben beim Umbruch lesbar. Vorhandene Änderungen erhalten.
- **Status:** Paket isoliert geprüft: Testvideo spielte ab, Overlay-Lautstärke und Rundenauswahl sowie Frost-Zerstörung bis Rundenende getestet; am regulären EXE-Pfad übernommen. Anschließend Initialisierung der Rosenanimation beim unveränderten Standardtext korrigiert; wird durch Build 92 ersetzt. Kein echter Sprachserver, TikTok-Stream oder Hörtest mit Originaltönen.

## 24.11.2026 · Windows Build 90

- **Bauversuch:** Codex. Inhalt von Build 89, zusätzlich control.html/control.js: übrige Hinweise und Filter der entfernten Zuschauer-Simulation aus der Oberfläche entfernt, historische Simulationseinträge bleiben als Testdaten lesbar. Bestehende nicht committete Änderungen erhalten.
- **Vorprüfung:** Build 89 isoliert: Videokarte, Overlay-Popups, Lautstärke und Frost-Zerstörung bis Rundenende; Syntax control.js.
- **Status:** In dist-next erstellt und isoliert getestet. Videokarte und Overlay vorhanden, Video-Wiedergabe durch Content-Security-Policy blockiert; nicht übernommen, Fehler wird in Build 91 korrigiert. Kein echter Sprachserver, TikTok-Stream oder Hörtest mit Originaltönen.

## 24.11.2026 · Windows Build 89

- **Bauversuch:** Codex. Inhalt wie Build 88; zusätzlich main.js: Paketwechsel beim Beenden nur aus dem normalen dist-Verzeichnis, nicht aus dist-next. Quellstand enthält vorhandene nicht committete Änderungen.
- **Vorprüfung:** Tests aus Build 88; Syntaxprüfung main.js.
- **Status:** Getrennt getestet und am regulären EXE-Pfad übernommen; Build 87 unter dist-sicherung-build87-20261124-081409 gesichert. Anschließend verbliebene alte UI-Hinweise zur entfernten Zuschauer-Simulation entdeckt; Build 90 ersetzt diese Fassung. Kein echter Sprachserver, TikTok-Stream oder Hörtest mit Originaltönen.

## 24.11.2026 · Windows Build 88

- **Bauversuch:** Codex, Quellstand mit vorhandenen nicht committeten Änderungen; 2D-Frostwächter, Zuschauer-Simulation entfernt, Bot-Übersicht, MON-Rosenton und Darstellung, Videovorschau, Sprachserver und Overlay. Betroffene Dateien: src/game.js, src/globe.js, src/round.js, src/audio.js, main.js, preload.js, voice.js, voicelib.js, control.html, control.js, overlay.html, overlay-time.html, overlay-sound.html, botavatars.js, botvoices.js und assets/frost-guardian.png.
- **Vorprüfung:** Getrennter Datenordner: 20 Bot-Profile, Simulation nicht sichtbar, acht Totenköpfe und Rosen/Leerzeichen; Frost-Zerstörung führt zum Rundenende; Lautstärke- und Runden-Popups, Testvideo-Karte; Autostart-Fehlerfall. Syntax und Bundle erfolgreich.
- **Status:** Build in dist-next erstellt und isoliert gestartet; Oberfläche, Bot-Liste, MON und Frost-Auftritt geprüft. Nicht übernommen: Schutz gegen Paketwechsel aus dem Test-Build ergänzt; wird durch Build 89 ersetzt. Echter Sprachserver, echtes TikTok, Originaltöne und reale Videos nicht getestet.

## 24.11.2026 · Windows Build 87

- **Bauversuch:** Codex. Enthält Build 86 und Ergänzungen zur wirksamen Entfernung von Einzeleffekten auch im Show-Paket sowie zusätzliche Prüfung des aktuell gezeigten Landes. Dateien aus Build 86 sowie src/blackfx.js.
- **Geprüft:** Isolierter Build 87: entfernte Optionen, editierter MON-Text mit eingefügter Rose, geänderter Hinweis und GAME OVER, Einstellungs-Sprungpunkt, Löschen und Fortbestand der entfernten Effekte nach Neuladen. Künstliche Audiodaten im gestarteten Spiel: veraltete Länderansage verworfen, aktuelle gestartet, bei Pause gestoppt und während Pause nicht gestartet. Gesonderter Test: im Show-Paket ausgelöschte Einzeleffekte ausgeschlossen; Länderaufnahme mit Token und Bot-Folgen-Dank. Paketdateien und installierte Buildnummer abgeglichen. Kein hörbarer Test mit echten Aufnahmen oder Live-TikTok.
- **Status:** Build 87 am üblichen EXE-Pfad installiert; Build 85 in dist-sicherung-build85 gesichert.

## 24.11.2026 · Windows Build 86

- **Bauversuch:** Codex. Länderansagen an sichtbares Land und Pause gebunden; MON-Text und Rose, Hinweis-/Game-Over-Texte und Sprungpunkte im Pause-Layout, entfernbare Land- und Hintergrundeffekte, Radoptionen vereinfacht, Klangoption Golem/Frost entfernt. Dateien: control.html, control.js, src/game.js, src/audio.js, src/layout.js, src/round.js, voice.js, preload.js, main.js.
- **Zwischenstand:** Isolierter Build 86: UI, MON-Text, Spielhinweise, Sprungpunkt und Länderstopp bei Pause geprüft. Nachgebessert: ein entfernter Hintergrundeffekt darf auch im Show-Paket nicht mehr erscheinen. Dieser Build wird ersetzt und nicht übernommen.
- **Status:** Zwischenbau, nicht übernommen.

## 24.11.2026 · Windows Build 85

- **Bauversuch:** Codex. Sprachoberfläche vereinfacht, Störungsprüfung auf Normal festgelegt, Bot-Länderhäufigkeit, zusammengeführte Glücksrad- und Geschenkblöcke, Hintergrund-Modi, Blocknamen, individuelle Effektlautstärke und nicht löschendes Entfernen der Titel-/Abschlussbilder. Dateien: control.html, control.js, main.js, src/game.js, src/audio.js, voice.js, voicelib.js.
- **Geprüft:** Isolierter Build 85: zusammengeführte Blöcke, Entfernen alter Felder, Doppelbelegung Corgi mit Auflösung auf Ereignis, Umbenennen mit Enter und Blur samt Speichern, Testbild ausblenden ohne Dateilöschung und Wiederherstellungsknopf, individueller Sound-Pegel 33 % und gespeicherter Wert 47 %. Gezielte Tests: jeder dritte Bot-Länderaufruf bei unbeeinflussten echten Zuschauern, drei Hintergrund-Modi, vorhandene Ländervarianten. JavaScript-Syntax und Paketabgleich. Kein echter TikTok-Stream, hörbarer Originalton oder Sichtprüfung der Radanimationen.
- **Status:** Build 85 am normalen EXE-Pfad installiert; Build 84 in dist-sicherung-build84 gesichert.

## 23.11.2026 · Windows Build 84

- **Bauversuch:** Codex. Neuer Block „Ländernamen – Sprachvarianten“ in Tab 1: Suche, Buchstabenfilter, drei Varianten je Land, Anhören, Erzeugen und Auswahl fürs Spiel. Dateien: control.html, control.js, countryvoices.js, voice.js.
- **Geprüft:** Syntax; künstliche Daten und simulierter Sprachserver: bestehende einzelne Länderaufnahme als Variante 1 erkannt, neue Variante erzeugt, ausgewählt und wiedergegeben, Auswahl im Spiel verwendet und Originaldatei erhalten. Bei den Nutzerdaten sind alle 244 Einzelaufnahmen für die aktuell eingestellte Stimme vorhanden.
- **Paketprüfung:** Isolierter Build 84 gestartet: alle 244 Länder, Suche „Germany“, drei Variantenfelder und alphabetischer B-Filter; Paketdateien und installierte Buildnummer geprüft. Neuerzeugung und Auswahl mit künstlichen Tönen und simuliertem Sprachserver getestet. Keine echte Sprachserver-Neuerzeugung oder hörbarer Test mit Originalaufnahmen.
- **Status:** Build 84 am gewohnten EXE-Pfad installiert; Build 83 in dist-sicherung-build83 gesichert.

## 23.11.2026 · Windows Build 83

- **Bauversuch:** Codex. Bot-Begrüßung und Bot-Länderansage mit eigenem Abstand; Schalter für Einleitung, Schlusssatz und Ländereinleitung; Serverzustand und Steuerung im Meldungs-Overlay. Dateien: control.html, control.js, src/game.js, voice.js, main.js, preload.js, overlay.html, overlay-server.html.
- **Geprüft:** Syntax; isolierte Tests mit künstlichen Tönen für zusammenhängende Begrüßung, Schalter, getrennte Bot-Abstände und Vorrang anderer Sprache. Bau und Prüfung laufen.
- **Paketprüfung:** Isolierter Build 83 gestartet: neue Schalter und Regler sichtbar, Server-Popup geöffnet und Autostart mit den Einstellungen synchronisiert, bestehendes Monster-Popup geprüft. Paketdateien und installierte Buildnummer abgeglichen. Kein echter Sprachserver-Start/Stopp, kein hörbarer End-to-End-Test mit Originaltönen und keine echte TikTok-Verbindung.
- **Status:** Build 83 am gewohnten EXE-Pfad installiert; Build 82 in dist-sicherung-build82 gesichert.

## 23.11.2026 · Windows Build 82

- **Bauversuch:** Codex. Einstellbarer Abstand 10–120 Sekunden für Bot-Folgen-Dank; priorisierte übrige Sprache und separater echter Follow-Auslöser. Dateien: control.html, voice.js, src/game.js, main.js.
- **Geprüft:** JavaScript-Syntax; künstliche Wiedergabe mit kontrollierter Zeit: Pause ab Satzende, andere Sprache dazwischen, Abschalten; getrennte Sprachprüfung: Name und Dank, einmaliger Bot-Follow und unabhängiger echter Follow-Schalter.
- **Paketprüfung:** Isolierter Build 82 gestartet, Regler 10–120 Sekunden mit Standard 30 sichtbar, Paketdateien mit Quellcode abgeglichen. Keine hörbare Prüfung mit echten Aufnahmen und kein echter TikTok-Follow.
- **Status:** Build 82 am normalen EXE-Pfad installiert; Build 81 in dist-sicherung-build81 gesichert.

## 23.11.2026 · Windows Build 81

- **Bauversuch:** Codex. Bot-Folgen-Dank setzt den ausgewählten gespeicherten Bot-Namen vor den gespeicherten Dankessatz (`voice.js`). Ein künstlicher Test mit getrenntem Datenordner prüfte Reihenfolge und einmalige Auslösung.
- **Geprüft:** Syntaxprüfung; mit künstlichen PCM-Dateien in getrenntem Datenordner: ausgewählter Bot-Name vor Dankessatz und pro Bot einmalige Auslösung. Paketdatei mit Quellcode verglichen, isolierter Build 81 gestartet und Sprachsteuerung sichtbar; installierte Buildnummer 81 geprüft. Hörbare Ausgabe mit den echten Aufnahmen nicht geprüft.
- **Status:** Build 81 am gewohnten EXE-Pfad installiert; Build 80 liegt als Rückfall in dist-sicherung-build80.

## 23.11.2026 · Windows Build 80

- **Bauversuch:** Codex, `npm run pack:next` gestartet. Sprachblöcke getrennt; Folgen-Dank für Bots, lila Markierung für neu erzeugte Varianten, Monster-/Ereignisauswahl im Overlay. Dateien: control.html, control.js, voice.js, voicelib.js, src/game.js, main.js, preload.js, overlay.html, overlay-monster.html.
- **Geprüft:** JavaScript-Syntax und installierte Buildnummer; isolierte Windows-Testkopie mit sieben Sprachblöcken, Bot-Schalter, Overlay-Monsterknopf und Popup mit neun Monstern und fünf Ereignissen. Bestehende Prüfung für Pause, Rad, 55 Rosen und MON-Hinweis erfolgreich. Keine echte TikTok-Verbindung, hörbare Bot-Ausgabe, TTS-Neuerzeugung oder Auswahl einzelner Monster/Ereignisse praktisch geprüft.
- **Status:** Build 80 am normalen EXE-Pfad installiert; Build 79 in dist-sicherung-build79 gesichert. Spiel nach Übernahme nicht gestartet.

## 23.11.2026 · Windows Build 79

- **Bau und Änderungen:** Codex. Enthält sämtliche Änderungen aus Build 78
  sowie eine Korrektur, durch die sich das Meldungs-Overlay bei jedem neuen
  Spielstatus sofort aktualisiert (Pausieren/Fortsetzen, Glücksrad-Sperre).
  Dateien: main.js zusätzlich zu den Build-78-Dateien.
- **Geprüft:** Syntaxprüfung der geänderten JavaScript-Dateien. Build 79 in einer isolierten Windows-Testkopie gestartet: Pause/Fortsetzen mit Status und Symbol, roter Knopf zum Rundenende, Sperrstrich am Glücksrad, Folgen-Dank-Reiter, getrennte Sichtbarkeit von LET’S GO/GAME OVER, Corgi-Hinweis, ausgeblendete MON-Leiste auch nach Ende des Hinweises sowie 55 Testrosen bis zum Glücksrad geprüft. Paket-Buildnummer 79 und installierte Buildnummer nach Übernahme abgeglichen.
- **Status:** Build 79 am gewohnten EXE-Pfad installiert. Vorherige Build-77-Fassung liegt in dist-sicherung-build77. Das Spiel wurde nach der Übernahme nicht automatisch gestartet. Echter TikTok-LIVE-Follow und tatsächliche Sprachausgabe sind nicht geprüft.

## 23.11.2026 · Windows Build 78

- **Bau und Änderungen:** Codex. Testgeschenke „Rose“ zählen jetzt im
  Test-ohne-TikTok-Feld in die MON-Leiste und können mit der eingestellten
  Schwelle das Glücksrad auslösen. Nach dem Einblenden des Corgi-/Monster-
  Geschenks bleibt die Totenkopf-MON-Leiste bis zur nächsten Runde
  verborgen. Neue Sprachbaustein-Kategorie „Folgen-Dank“ mit fünf editierbaren
  Sätzen und drei Varianten je Satz; echte TikTok-Follows können einen
  aktivierten Dankessatz abspielen. „Zusammensetzen“ wurde aus der Oberfläche
  entfernt. Overlay: pausierter Zustand, Play-/Pause-Symbol, roter Knopf zum
  Rundenende und roter Sperrstrich beim deaktivierten Glücksrad. Gewinnerleiste:
  bis zu fünf beitragende Profile (Bots eingeschlossen), bester Spieler größer
  mit Krone, Punkte rechts. „LET’S GO“ und „GAME OVER“ lassen sich getrennt
  ein-/ausblenden. Alte Layouts und Presets werden beim Laden übernommen.
  Dateien: main.js, voice.js, voicelib.js, control.html, control.js,
  overlay.html, src/game.js, src/round.js, src/layout.js.
- **Bauversuch:** `npm run pack:next` erfolgreich; Build 78 wurde durch Build 79
  ersetzt, weil die Statusanzeige des Overlays zusätzlich sofort aktualisiert
  werden muss.
- **Status:** Zwischenstand, nicht übernommen.

## 23.11.2026 · Windows Build 77

- **Bau und Änderungen:** Codex. „Nur Auftritt“ funktioniert auch im
  Bereitschaftsmodus; Ereignisse starten in der Übersicht ohne unnötige
  Kamerafahrt. Golem-Aufprall staucht den Globus federnd entlang der
  Aufprallrichtung, bei Landung und Schlägen. Stufenloser Regler 0–100 %
  im Block „Golem: Gummiball-Effekt“ ganz oben in Tab 1, Standard 50 %.
  Dateien: src/game.js, src/globe.js, control.html, control.js.
- **Geprüft:** Isolierte gestartete Windows-Testkopie: Regler 50 % im Tab 1,
  manueller Golem-Auftritt im Bereitschaftsmodus und Ende des Auftritts,
  Zerstörungsanimation bis zur Explosion. Berechnung separat geprüft:
  0 % neutral, 100 % verändert die Matrix, Rückkehr zur Ausgangsform.
  Paketdateien und installierte Buildnummer geprüft. Physisches Empfinden
  der Wirkung und weitere Monster im Live-Betrieb noch offen.
- **Status:** Build 77 am gewohnten EXE-Pfad installiert. Rückfall Build 76
  in dist-sicherung-build76.


## 23.11.2026 · Windows Build 76

- **Bau und Änderungen:** Codex. Schnellregler unter dem Lautsprecherknopf
  im Einstellungsfenster; FPS und Tätigkeit in der Meldungsleiste; frei
  verschiebbare, gespeicherte Reihenfolge der Steuerknöpfe; Popup mit
  3/5/8 Minuten für die nächste Runde. Dateien: control.html, control.js,
  main.js, preload.js, overlay.html, overlay-time.html, src/game.js.
- **Geprüft:** In isolierter Windows-Testkopie FPS mit Zustand, Musikregler
  und bestehender Regler synchron (37 %), Maus-Ziehen eines Symbols und
  gespeicherte Reihenfolge, Popup mit 3/5/8 Minuten, unveränderte laufende
  Dauer und neue Runde mit gewählter Dauer. Syntaxprüfung, Paketabgleich,
  Buildnummer und EXE nach Übernahme geprüft. Der Mausweg vom Startknopf
  ins Popup, Effektregler, echter Neustart mit gespeicherter Reihenfolge und
  Klangkontrolle wurden nicht separat praktisch getestet.
- **Status:** Build 76 am gewohnten EXE-Pfad übernommen.
  Rückfall: dist-sicherung-build73.


## 23.11.2026 · Windows Build 75

- **Bau und Änderungen:** Codex. Schnellsteuerung für Lautstärke und
  nächste Rundendauer, FPS/Tätigkeit sowie umsortierbare Overlay-Symbole.
- **Geprüft:** In isolierter Windows-Testkopie FPS, Lautstärke-Synchronisierung,
  Dauer-Popup und Ablauf der aktuellen und nächsten Runde erfolgreich.
- **Status:** Zwischenbau. Markierung der aktuellen Dauer und Verschieben
  eines vorübergehend deaktivierten Symbols in Build 76 nachgebessert.


## 23.11.2026 · Windows Build 74

- **Bau:** Codex. Schnellsteuerung für Lautstärke, FPS und Rundendauer sowie
  umsortierbare Overlay-Symbole. Während der Prüfung wurde die Abgrenzung
  der laufenden Rundendauer nachgebessert.
- **Status:** Zwischenbau, nicht installiert; durch Build 75 ersetzt.


## 23.11.2026 · Windows Build 73

- **Bau und Änderungen:** Codex, Basis 4607a60 mit weitergeführtem Build 70.
  Windows übernimmt das Ziehen auf der freien Overlay-Fläche. Doppelklick
  auf den Lampenbereich klappt ein oder aus. 🎡 startet in laufenden Runden
  das echte Glücksrad und wählt zufällig unter den aktivierten
  Zerstörungsmonstern. Dateien: overlay.html, main.js, src/game.js.
- **Geprüft:** Paketabgleich und gestartete isolierte Windows-Fassung.
  Kompakt- und Normalbreite wurden wieder erreicht (720 → 131 → 720
  CSS-Pixel), die angezeigte Höhe variierte um einen Pixel und wuchs beim
  Ausklappen nicht weiter. 🎡 im Wartemodus deaktiviert. In einer laufenden
  Runde mit nur Meteor aktiv und globaler Rad-Anzeige aus startete 🎡
  trotzdem das Rad und der Globus explodierte. Kandidatenfilter separat
  geprüft. Das Ziehen per physischer Maus bleibt zur Sichtprüfung offen.
- **Status:** Build 73 am normalen EXE-Pfad bestätigt. Rückfall:
  dist-sicherung-build70. Normale Benutzerinstanz nicht gestartet.


## 23.11.2026 · Windows Build 72

- **Änderung:** Codex, zweiter Versuch für die Overlay-Größe. Fenstergrenzen
  beim Doppelklick mit unveränderter Höhe an Electron übergeben.
- **Geprüft:** Paketabgleich und simulierte Größenänderung bestanden. Im
  gestarteten Paket wuchs die Anzeige beim Ausklappen trotzdem von 39 auf
  42 CSS-Pixel. Aus diesem Grund native Bewegung in Build 73.
- **Status:** Vergleichsbuild, nicht übernommen.


## 23.11.2026 · Windows Build 71

- **Bau und Änderungen:** Codex, Overlay-Ziehen mit fester Fenstergröße und
  Glücksrad für Zerstörungsmonster (main.js, preload.js, overlay.html, src/game.js).
- **Geprüft:** Paketabgleich, Monsterfilter und simuliertes Ziehen bestanden.
  Im gestarteten Testfenster änderte sich beim Doppelklick die Anzeigehöhe
  um einen CSS-Pixel. Deshalb setzt die nächste Fassung nur die Breite.
- **Status:** Vergleichsbuild, durch Build 72 ersetzt.


## 23.11.2026 · Windows Build 70

- **Bau und Änderungen:** Codex, Basis 4607a60. Optimierungen aus Build 68
  plus wählbare 3D-Auflösung im Zahnrad-Reiter (100 % oder 75 %).
  75 % zeichnet 810 × 1440 statt 1080 × 1920 Pixel, bei gleicher Fenstergröße.
  Dateien: src/globe.js, src/game.js, control.html, buildinfo.json.
- **Geprüft:** Syntax und esbuild; Paketdateien gegen Quellstand abgeglichen.
  In der gestarteten Windows-Testkopie über das Einstellungsfenster mehrfach
  umgeschaltet. Beide Canvas-Auflösungen, unveränderte Anzeigegröße,
  Speicherung sowie Rundenstart, Länderwertung (Germany), sichtbarer
  Länderanflug und funktionierender WebGL-Kontext geprüft.
- **FPS (kurze Messfenster im selben Prozess im Wartemodus):** 75,1 → 94,1
  und 83,0 → 86,8 FPS bei 100 % → 75 %. 95. Perzentil der Framezeit:
  19,8 → 14,1 ms und 17,6 → 16,8 ms. Bei 100 % ist kein verlässlicher
  Gewinn gegenüber Build 67 nachgewiesen. Test ohne LIVE Studio, echte
  Zuschauer und Sprachserver. Schwere Szenen brauchen getrennte Messungen.
- **Status:** Build 70 am gewohnten EXE-Pfad übernommen und dort bestätigt.
  Rückfall: dist-sicherung-build67. Die normale Benutzerinstanz wurde nicht geöffnet.


## 23.11.2026 · Windows Build 69

- **Bau und Änderungen:** Codex, Basis 4607a60. Optimierungen aus Build 68 plus
  konservatives Auslassen ruhender Länder, die vollständig hinter dem Meer
  liegen (src/globe.js). Auflösung und Bildrate-Limit wurden nicht geändert.
- **Status:** Windows-Paket erstellt, geprüft und nicht übernommen. Rund 50–60 Zeichenaufrufe weniger in den verglichenen Szenen, aber in diesem Durchgang niedrigere FPS. Das Auslassen verdeckter Länder wurde in Build 70 wieder entfernt.

## 23.11.2026 · Windows Build 68

- **Bau und Änderungen:** Codex, Basis 4607a60. Ruhende Länder behalten ihren
  Animationszustand, feste Landteile und Gruppen berechnen ihre Position nur
  bei Änderungen, unveränderte HUD-Klassen werden nicht erneut gesetzt
  (src/globe.js, src/game.js).
- **Geprüft:** Start und WebGL im Paket, Wartemodus, Start einer Runde,
  Eingabe Germany mit Wertung. Bei identischem Ablauf kein verlässlicher
  Gewinn bei den durchschnittlichen FPS.
- **Status:** Vergleichsbuild, nicht übernommen. Durch Build 69 ersetzt.


## 23.11.2026 · Windows Build 67

- **Bau und Änderungen:** Claude Code. Wartemodus mit Ereignissen: nach dem Start
  zeigt das Spiel im Wartemodus alle 30 Sekunden ein anderes Ereignis (Weihnachtsmann,
  Ufo, Kühe, Astronaut, Eindringlinge, Held, Katze und die Monster). Die Monster
  folgen denselben Schaltern wie das Glücksrad (Ereignisschalter und „wh_“-Schalter),
  die übrigen den Schaltern ihrer Einblendungen. Nie dasselbe zweimal hintereinander,
  erstes Ereignis nach 8 Sekunden, kein Land wird angezeigt, nichts wird gewertet. Ein
  Spielstart beendet die Ereignisse. Die Einblendung „Double Points“ wird beim Wechsel
  in den Wartemodus und außerhalb einer laufenden Runde zusätzlich zurückgesetzt.
  Neuer Schalter „Ereignisse im Wartemodus“ im Block „Wartemodus: Ereignisse“ (Reiter 1).
  Dateien: src/game.js (waitEv, waitEventTick, standby, startRound, runShow0),
  control.html, control.js.
- **Geprüft (Testkopie, unsichtbar, stumm):** Wartemodus erzeugt nach etwa 8 s das erste
  Ereignis (Kraken, Screenshot geprüft, kein Land angezeigt), sieben Ereignisse in
  Folge ohne Wiederholung hintereinander (kraken, invaders, astronaut, cat, golem, ufo,
  hero), nach „Neue Runde starten“ läuft die Runde, keine Konsolenfehler.
  Nicht geprüft: Abstand von genau 30 s über längere Zeit (nur über das Zurücksetzen des
  Zählers), echter Start durch einen TikTok-Zuschauer, Ursache des im Screenshot
  gemeldeten Dauerzustands „Double Points“ (nicht nachgestellt, nur abgesichert).
- **Status:** am gewohnten EXE-Pfad übernommen (Spiel war geschlossen), von Hand, weil
  Spiel starten.cmd an dist-old scheitert. Fassung 66 liegt in dist-sicherung-build66
  (zusätzlich -build65 bis -build62). Installiert: Build 67 (buildinfo.json und
  control.html aus dem app.asar geprüft). Das Spiel wurde nicht gestartet, Sichtprüfung
  steht aus.

## 23.11.2026 · Windows Build 66

- **Bau und Änderungen:** Claude Code. (1) Geschenk, das ein Monster ruft: keine
  Punkte für Konto und Land, großes Banner mit Namen des Gebers. Hinweis und Ansage
  in der MON-Leiste waren durch die Regel „#hud.doomed .monbar“ unsichtbar und sind
  jetzt sichtbar, früher eingeblendet. (2) Auto-Start entfernt, das Spiel startet
  immer im Wartemodus; dort starten nur echte Zuschauer, das Testfeld oder der
  Knopf ▶. (3) Konten von Bots, Simulation und Test beim Programmstart auf 0.
  (4) Krone im Duell-Balken mittig. (5) Overlay: ohne Titelleiste, halb so hoch,
  Texte Viewer/Round/Playtime, immer im Vordergrund, Doppelklick verkleinert, kein
  Umschalter senkrecht, Demo-Knopf entfernt. (6) Spielverlauf: nur Spiele mit
  Geschenken und mindestens 1 Minute, nach Tagen gruppiert, Suche, Löschen je Spiel,
  Tag, älter als N Tage, alles, automatisches Aufräumen (7 Tage), derselbe Block
  zusätzlich im Reiter Auswertung. Dateien: src/game.js, src/round.js, main.js,
  preload.js, overlay.html, control.html, control.js.
- **Geprüft (Testkopie, unsichtbar, stumm):** Corgi ruft den Maw, Banner und
  Ansage sichtbar, kein Konto-Eintrag für den Geber; Krone per Pixelvergleich
  zentriert; Overlay-Größe, Doppelklick, Verschieben; Verlauf: 5 s mit Geschenk keine
  Datei, nach 70 s eine Datei, Liste in beiden Blöcken gleich, Suche, „Heute
  löschen“; Konten: Bot- und Testkonten weg, echtes Konto bleibt. Nicht geprüft: Start
  im Wartemodus (die Testkopie startet im Testmodus sofort), echter TikTok-Zuschauer,
  Wirkung von setAlwaysOnTop('screen-saver') über Vollbildprogrammen.
- **Status:** am gewohnten EXE-Pfad übernommen (Spiel war geschlossen), von Hand,
  weil Spiel starten.cmd an dist-old scheitert. Fassung 65 liegt in
  dist-sicherung-build65 (zusätzlich -build64, -build63, -build62). Installiert:
  Build 66 (buildinfo.json und overlay.html aus dem app.asar geprüft). Das Spiel
  wurde nicht gestartet, Sichtprüfung steht aus.

## 23.11.2026 · Windows Build 65

- **Bau und Änderungen:** Claude Code. Overlay: neuer Knopf „Spiel starten“
  (wie „Neue Runde starten“) und Knopf „Demo“ (wie „Demo starten“). Das Pause-Symbol
  zeigt jetzt drei Zustände: grün = Runde läuft, grau = Wartemodus (keine Runde),
  rot = angehalten. Dateien: overlay.html, main.js, control.js, src/game.js
  (Test-Hilfe __wr.standby). Details in CHANGELOG.md.
- **Geprüft:** Testkopie (WR_DATADIR, unsichtbar, stumm): im Wartemodus ist
  Pause grau, „Spiel starten“ bringt die Runde auf play, Demo schaltet grün/rot,
  Pause wechselt rot und wieder grün, keine Konsolenfehler.
- **Status:** am gewohnten EXE-Pfad übernommen (Spiel war geschlossen), von Hand,
  weil Spiel starten.cmd an dist-old scheitert. Fassung 64 liegt in
  dist-sicherung-build64 (zusätzlich -build62, -build63). Installiert: Build 65
  (buildinfo.json und overlay.html aus dem app.asar geprüft). Das Spiel wurde nicht
  gestartet, Sichtprüfung steht aus.

## 23.11.2026 · Windows Build 64

- **Bau und Änderungen:** Claude Code. Meldungs-Overlay mit vier Symbol-Knöpfen
  (Simulation, Bots, Pause, Runde beenden; grün = an/läuft, rot = aus/angehalten),
  das Overlay ist per Inhaltsschutz von Aufnahmen ausgenommen. Im
  Einstellungsfenster sind alle Schalter jetzt kleine runde Symbole (grünes Häkchen
  oder rotes Kreuz). Dateien: overlay.html, main.js, preload.js, control.js,
  control.html. Details in CHANGELOG.md.
- **Geprüft:** Testkopie (WR_DATADIR, unsichtbar, stumm): Knopfklicks im Overlay
  schalten botsOn und simOn im Einstellungsfenster um und die Farben folgen;
  Pause wechselt (einmal ging ein Klick in einer schnellen Folge nicht durch, bei
  Wiederholung alle Wechsel korrekt); „Runde beenden“ führt von play nach results;
  Symbolschalter 22 px, rot/grün; keine Konsolenfehler. Der Inhaltsschutz wurde nur
  gesetzt, eine echte Aufnahme (OBS, LIVE Studio) wurde nicht geprüft.
- **Status:** am gewohnten EXE-Pfad übernommen (Spiel war geschlossen).
  Spiel starten.cmd brach wieder wegen dist-old ab (Zugriff verweigert, auch nach dem
  Neustart). Manuell: Fassung 63 nach dist-sicherung-build63, dist-next nach dist.
  Installiert: Build 64 (buildinfo.json und overlay.html aus dem app.asar geprüft).
  Sicherungen: dist-sicherung-build62 und dist-sicherung-build63. Das Spiel wurde
  nicht gestartet, Sichtprüfung steht aus.

## 23.11.2026 · Windows Build 63

- **Bau und Änderungen:** Claude Code. Spielverlauf: Chat, Geschenke,
  Punkte-Buchungen und Runden jedes Spiels werden aufgezeichnet (auch Bots und
  Simulation, markiert), neuer Block „Spielverlauf“ im Reiter 1. Dateien:
  src/game.js, main.js, preload.js, control.html, control.js, package.json,
  .gitignore. Details in CHANGELOG.md.
- **Quellstand:** Basis ist der Commit nach Build 62 (siehe git log).
- **Geprüft:** In einer Testkopie (WR_DATADIR, unsichtbar, stumm) mit künstlichem
  echtem Zuschauer, Bot und Simulation: Datei im Ordner spielverlauf, Chat mit
  Herkunft und Ergebnis, Buchungen mit Grund (country, gift:Swan), Rundenende,
  Liste und Detailansicht im Block, keine Konsolenfehler. Paket (dist-next): keine
  Einträge zu spielverlauf oder konto im app.asar, Block history in control.html.
- **Status:** am gewohnten EXE-Pfad übernommen (Claude Code, nach Schließen des
  Spiels). Spiel starten.cmd brach sicher ab, weil sich dist-old (enthält nur noch
  „resources“, Build 56) nicht verschieben ließ („Zugriff verweigert“, auch von
  Hand nicht). Deshalb wurde die Fassung 62 in dist-sicherung-build62 gesichert und
  dist-next nach dist verschoben. Geprüft: buildinfo.json im app.asar von dist ist
  Build 63, die Sicherung ist Build 62, kein spielverlauf im Paket. Das Spiel wurde
  nicht gestartet, Sichtprüfung im echten Spiel steht aus.

## 23.11.2026 · Windows Build 62

- **Bau und Änderungen:** Claude Code. Zusätzlicher Top-10-Schalter im Bot-Block
  und Profilbilder der besten Spieler in der großen Länderliste. Commits
  a22e9f9 und ed42f89. Details in CHANGELOG.md.
- **Übernahme:** Codex. Das vorbereitete Paket wurde an den normalen EXE-Pfad
  übernommen. Build 60 blieb als Rückfall gesichert.
- **Geprüft:** Hauptdateien und Spiel-Bundle im Paket stimmen mit den lokalen
  Dateien überein. Buildnummer 62 und EXE am normalen Pfad nachgewiesen.
  Sichtprüfung der beiden Änderungen steht aus.
- **Start:** dist/WorldRise-win32-x64/WorldRise.exe.
