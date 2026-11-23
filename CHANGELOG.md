# CHANGELOG – World Rise

Quelle: `git log` (176 Commits, 16.11.2026 bis 22.11.2026), Branch `main`. Neueste zuerst, nach Tagen gruppiert, mit Commit-Kürzel. Es gibt **keine Versionsnummern-Pflege**: `package.json` steht durchgehend auf `0.1.0`; sichtbar ist nur der Build-Zähler `buildinfo.json` (`tools/stamp.js`, zählt bei jedem `npm run pack`/`pack:next`), im Fenster als „Version N · gebaut TT.MM. HH:MM“. Der Zähler steht jetzt bei **55** (22.11. 22:53). Der Zähler ist nicht an Commits gekoppelt (nur der Commit `7c108bc` „Build 7“ nennt eine Nummer), die Historie der Nummern ist darum **lückenhaft/nicht rekonstruierbar**. Die Commit-Texte sind anfangs deutsch/englisch gemischt, ab 20.11. überwiegend englisch, ab 22.11. wieder deutsch.

## Aktueller Zustand (Startpunkt)
- **Letzter Commit:** `cd18cc1` (22.11.2026, „Pruefung: sicheres Schreiben …“), Arbeitsbaum zu Beginn der Dokumentation sauber und mit `origin/main` gleich (`git status -sb`).
- **Build:** Zähler 55; `dist\WorldRise-win32-x64\WorldRise.exe` am 22.11. 22:54 gebaut [gemessen].
- **Teststand:** keine automatischen Tests im Repository. Letzter Gesamtlauf in der Testkopie (22.11.): Chat, Geschenke, alle Sonderereignisse, Monster, Sprachbausteine (Ersatz-Server), Begrüßung, Layout, Rundenende → 0 Fehler in beiden Fenstern; Syntaxprüfung aller Dateien fehlerfrei [gemessen]. Nicht geprüft: echte Stimme, echte TikTok-Verbindung, Android (siehe KNOWN_ISSUES.md).
- Prüfberichte: `pruefung/Pruefbericht-2026-11-19.md`, `pruefbericht/Pruefbericht_2026-11-22.md`, `…_Behebung.md`.

## 23.11.2026
- **Wartemodus mit Ereignissen:** Solange das Spiel auf den ersten Ländernamen oder auf ▶ wartet, zeigt es alle 30 Sekunden ein anderes Ereignis: Weihnachtsmann, Ufo, Kühe, Astronaut, Eindringlinge, Held, Katze und die Monster (nie dasselbe zweimal hintereinander, das erste nach etwa 8 Sekunden). Die Monster folgen denselben Schaltern wie das Glücksrad. Es wird kein Land angezeigt und nichts gewertet; sobald das Spiel startet, enden die Ereignisse. Ein Schalter im Reiter „1“ (Block „Wartemodus: Ereignisse“) schaltet das ab.
- **„Double Points“** wird außerhalb einer laufenden Runde immer zurückgesetzt und kann nicht mehr hängen bleiben.
- **Monster per Geschenk:** Ruft ein Geschenk (z. B. der Corgi) sofort ein Monster, bekommt der Spender dafür keine Punkte mehr (weder Konto noch Land). Ein großes Banner zeigt, wer das Monster gerufen hat. Hinweis „Monster = Geschenk“ und die rote Ansage „… is being summoned!“ waren bisher unsichtbar und sind jetzt zu sehen, etwas früher.
- **Start immer im Wartemodus:** Der Schalter „Auto-Start“ ist weg. Das Spiel beginnt, wenn ein echter Zuschauer einen Ländernamen schreibt, über das Testfeld oder mit ▶ im Overlay. Bots, Simulation und Demo starten es nicht.
- **Bot-, Simulations- und Testkonten** werden bei jedem Programmstart auf 0 gesetzt. Echte Zuschauer behalten ihre Punkte.
- **Overlay:** schlanke Leiste ohne Titel, halb so hoch, „Viewer / Round / Playtime“, immer im Vordergrund. Doppelklick auf die Leiste verkleinert sie auf den Lampen-Bereich, ein weiterer Doppelklick stellt sie wieder her. Der Umschalter waagerecht/senkrecht und der Demo-Knopf sind entfernt.
- **Krone im Duell-Balken** sitzt jetzt in der Mitte zwischen oberem und unterem Rand.
- **Spielverlauf überarbeitet:** Es werden nur Spiele aufgezeichnet, in denen Geschenke gegeben wurden und die mindestens eine Minute liefen. Die Liste ist nach Tagen gruppiert (je Tag Summen), hat Suche und Filter „nur echte Zuschauer“ und ist auch im Reiter „Auswertung“ zu finden. Löschen: einzelnes Spiel, ganzer Tag, älter als N Tage, alles; Spiele älter als N Tage (Standard 7) werden von selbst gelöscht.
- **Overlay: Spiel starten und Demo:** Zwei neue Knöpfe im Overlay: ▶ startet eine neue Runde (im Wartemodus also das Spiel), 🎭 schaltet die Demo-Zuschauer an und aus. Das Pause-Symbol ist grün, solange eine Runde läuft, grau im Wartemodus (noch keine Runde, auch keine Bots) und rot, wenn das Spiel angehalten ist.
- **Knöpfe im Meldungs-Overlay (nur für dich):** Das Overlay hat vier runde Symbol-Knöpfe: Zuschauer-Simulation, Bots, Pause/Weiter und „Runde beenden“. Grün heißt an bzw. läuft, rot aus bzw. angehalten, jeder Klick wechselt. Das Overlay ist für Bildschirm- und Fensteraufnahmen unsichtbar (Inhaltsschutz), im Stream erscheinen die Knöpfe also nicht.
- **Kleine Schalter im Einstellungsfenster:** Die großen Schiebeschalter sind jetzt kleine runde Symbole: grünes Häkchen = an, rotes Kreuz = aus. Ein Klick wechselt.
- **Spielverlauf zum Nachlesen:** Jedes Spiel wird mit Chat, Geschenken, Punkte-Buchungen und Rundenergebnissen aufgezeichnet, auch von Bots und der Zuschauer-Simulation (getrennt markiert: echt, Bot, Simulation, Test). Die letzten 20 Spiele bleiben nach dem Beenden erhalten. Im Reiter „1“ gibt es den Block „Spielverlauf“: Liste der Spiele, je Spiel Übersicht, Geschenke nach Art, größte Geber, Punkte-Buchungen je Spieler (woher kommen die Punkte), Runden und durchsuchbarer Chat. Dazu ein Knopf „Spielerkonten zurücksetzen“. Die Dateien liegen im Ordner „spielverlauf“ neben dem Programm.
- **Übergabetest abgeschlossen:** Der Benutzer hat das Claude-Schild im Spielfenster gesehen. Das vorübergehende Schild wurde anschließend entfernt.
- **Übergabetest (zweiter Teil):** Das Schild oben rechts im Spielfenster lautet jetzt ÜBERGABETEST · CLAUDE (vorher CODEX), damit der Wechsel sichtbar ist. Spielregeln und Fenstertitel sind unverändert. Neue Fassung (Build 59) liegt in dist-next.

## 23.11.2026
- **Bots in der Top-10-Spielerliste:** Im Block „Bot-Spieler (virtuelle Zuschauer)“ gibt es jetzt denselben Schalter wie im Block „Spielerkonto“ (beide zeigen immer den gleichen Stand, Standard aus). Eingeschaltet stehen Bots auf der Rückseite der großen Liste, damit die Drehung mit Bots ausprobiert werden kann.
- **Große Länderliste am Rundenende:** Während sie sich vergrößert, blenden sich bei jedem Land die kleinen Profilbilder der Spieler ein, die diesem Land die meisten Punkte gegeben haben (bis zu fünf, wie in der Liste „Top Countries and their Best Players“). Die zweite Liste bleibt vorerst bestehen.

## 22.11.2026 (33 Commits)
- **Reparaturauftrag (Build 57):** Konto-Speichern mit Höchstintervall und Speichern beim Schließen, Pakete ohne lokale Daten, Tagesstatistik sicher gelesen/geschrieben, `Spiel starten.cmd` mit Rückfall, Verbindungsversuche mit eigener Kennung, Statistikpfad über `WR_DATADIR`, Testdaten-Löschen trennt kein Geschenk mehr. Protokoll: `pruefbericht/Reparaturauftrag_2026-11-22_Protokoll.md`. Android ausgenommen.
- `cd18cc1` **Prüfung:** sicheres Schreiben mit Sicherung und Wiederherstellung (`safefile.js`), Löschen mit Rückfrage, Wolkenliste beim Start, Schlusssatz-Feld zurück, Alt-Code der Sprache entfernt, Effekte-Prüfzeile, Bots nicht in der Top 10, Schlitten-Symbol ohne Bild, Einstellungen in eigenem Ordner `einstellungen/`, Fehler bei der „Fertig“-Meldung der Bausteine.
- `d556fe1` Sonderereignisse blenden das HUD sanft aus, Weihnachtsmann-Zeit exakt, Dank-Banner nur für bekannte Geschenke, „Gift Points“-Banner entfernt, Rangliste dreht um 180° auf die Spieler-Rückseite, „volle Breite“ an der Stelle des Blocks, Pfeil nach unten.
- `6e9f133` Auftritt-Sperre gegen Zoom beim Monster, große Liste am Rundenende, Winkel der Spitzenführer-Einblendung, Begrüßung beim ersten gültigen Land, Lautstärke angleichen, **Spielerkonto** mit Befehlen `santa`/`monster` und Top 10.
- `3ae844c`, `44f77a7`, `24ab6e9`, `8567e57`, `a83298b`, `7dcbe7b` **Sprachbausteine:** Reiter Einleitung/Name/Schlusssatz/Länder-Einleitung/Zusammensetzen, je 3 Varianten, Zahl-Klick erzeugt neu, Bot-Namen änderbar, Schnellstart-Prüfliste, Einstellungsdatei `export/einstellungen.json` und Fern-Umstellung `export/umstellen.json`, Abschnitte und Suche im Reiter „Ton und Sprache“.
- `c0b1c9c`, `e1ddb27`, `52f59f7`, `5b2f94c`, `1f35e12`, `9e830d6`, `acc0c60` Hörtest (Qualität, Zufall, Satzzeichen, Betonung, Stimmen), Störgeräusch-Erkennung mit automatischer Wiederholung, „Schnell“ entfernt, Nur-Ton-Modus, Rand auf Stille.
- `68f9eb0` Spielrauschen als Schalter, Server-Prüfung mit Wiederholungen; `9e830d6` freie Sätze im Hörtest; `89c5918` Auto-groß beim Start, Fortschritt bei Löschknöpfen, drei Auswahlstufen, Schriftregler verschiebt keinen Block mehr; `7ed9cc8` Löschen ohne Einfrieren, Länder-Töne löschen, nur noch 20 Bots, „Willkommen zurück“.
- `258a547`, `7714c8f`, `59366f2` MON-Leiste nur mit Rosen, Rosen ticken einzeln, Hinweisleiste „Monster = Geschenk“, Geschenk ruft Monster (Corgi = Schlund), Top-Länder-Liste groß vor der Abschlusstabelle.
- `d12460a`, `94580fc`, `7775a8f`, `f5a0faa`, `7b863bf`, `34b96f0` Einstellungsfenster: Extra-Töne je Bild mit Verzögerung, FPS-Block, Blöcke nach Themen sortiert (einmalig, mit Sicherung), Schalter grün/rot, Reiter-Anordnung als Datei, volle Breite/Schriftgröße je Block.

## 21.11.2026 (42 Commits)
- **Sprachausgabe als Experiment** beginnt (`5cf2b81`, 10:32): VibeVoice-Anbindung, Begrüßung, Ländernamen; danach den ganzen Tag: gespeicherte Töne je Stimme/Qualität, Namen vorab erzeugen, Wartezeit-Vorerzeugung, Server starten/stoppen aus den Einstellungen, Lampe, Qualitätsstufen, Rauschen am Anfang erkennen (`2961317`), Hörtest und Auswahlregeln ruhig/lebhaft (`9b0f9b0`, `fb2f5be` am 22.11. 00:18).
- Bots und Zuschauer-Simulation (Intensität, Pausen, MON-Stufen, Test-Tab; `921cc6b`, `5c62802`), Duell-Balken: Comeback-Bonus, Kopf-an-Kopf-Flamme, Fans, Führungswechsel (`807ef11`); Top-Countries-Liste in zweiter Fassung mit 3D-Drehung, Rahmen, Hintergrund (`2a09919`); Grenzlinien-Block; Goldrand für den Führenden.
- `807ef11`: neue Fassung baut in `dist-next`, solange das Spiel läuft; `4f672a7` Versionsnummer in beiden Fenstern; `6c62957` Standby: erster gültiger Ländername startet das Spiel; `f9ace73` Titel-/Abschlussbild als Film; `c24239a` Messprogramm `tools/bench.js`, Bots auf 25.
- `e547681` Länder-Namen zuerst, kein Zoom während Monster-Auftritten, FPS-Anzeige, Begrenzung auf 100 Zuschauer, Überlast-Wächter.

## 20.11.2026 (44 Commits)
- Monster: Schlund komplett neu (Film-Kopf, berechnete Fangarme), Golem als Steingorilla (Blender-Modell, `tools/blender`), Auge, Wurm, Meteor an zufälligen Stellen, Superheld, Lucky Cat, Kampfstation; Glücksrad-Übergänge und 10 Effekte auf dem Schwarzbild (`blackfx.js`).
- Formwolken (eigener Block, Herz-Symbol), Sounds ersetzen/Probe/Test, Weihnachtsmann mit Glitzerspur und Rentieren, Mutterschiff mit Kühen, Titelbild wartet auf Likes (`190315b`), Geschenke starten Ereignisse (`715af99`), Spielende per Minuten/Runden.
- Bots im Spiel (100 Bots, Auffüll-Modus, Bremse, Pausen, `4003c7c`), derselbe Spieler darf ein Land bis zu 10-mal nennen (10…1 Punkte).
- Fenster-Voreinstellungen, Startanordnung (`d14e56f`, `1b22232`), Siegerpodest nach Ländern, Meldungs-Overlay (`c2df0bf`).

## 19.11.2026 (22 Commits)
- Prüfbericht vom 19.11. (`a5563d6`: „Prüfung: Einstellungen nach Neuladen, Rad mit <2 Monstern, Android-Bau mit eigenem Symbol …“).
- DOOM-Tab (Monster-Tests, Extras), Geschenk-Konto bleibt über Runden (`8f521fd`), Titel-/Abschlussbild (KI-Bild, Schriften, Farbe), Optimierungs-Lauf (`fa82eff`, `b7b071e`, `9fbc4e8`), Schlund-Kopf als Film (`2af3bd2`), zweites UFO für die Kühe (`f023d88`), Weihnachtsmann als Bild.

## 18.11.2026 (26 Commits)
- Mutterschiff, Krone, Fahnenschwenker, Glücksrad-Auswahl, MON-Leiste (nur 2 s sichtbar), Geschenke als Münzpunkte, Danke-Banner mit Geschenk-Symbolen, Statistik pro Tag, Test-Ansicht „nur Globus“, Leistungsmessung (`38ee4e3`).
- Android-Fassung: Bildqualität, Eingabezeile, Bilder vom PC mitnehmen (`3e24da8`, `dc3731f`, `f6325a9`).
- Kritischer Fehler behoben (`4c5e02b`): Danke-Banner wurde wegen eines verschluckenden Kommentars nicht eingefügt.

## 17.11.2026 (8 Commits)
- Einstellungsfenster: Reiter mit verschiebbaren Blöcken, Spalten, eigene Breite je Block (`c688e25` … `a61fa94`); Combo-Breaker, Duell-Balken, Formwolken, neu gebaute Monster (`141c020`); Glücksrad, Meteor, Kampfstation-Vorstufe, Game over nach Zerstörung (`bb1524f`).

## 16.11.2026 (1 Commit)
- `c5df0a8` Erstes Commit: „World Rise: chat-controlled globe game for TikTok LIVE“ (Electron + three.js, Karten-Daten aus Natural Earth, README).

## Hinweise zur Historie
- Die Zählung der Commits pro Tag (gemessen mit `git log`): 16.11.: 1 · 17.11.: 8 · 18.11.: 26 · 19.11.: 22 · 20.11.: 44 · 21.11.: 42 · 22.11.: 33.
- Die Historie ist dicht, aber Commit-Texte listen oft mehrere Änderungen; einzelne Funktionen lassen sich über `git log -S"<Name>"` finden (nicht für jede einzelne Zeile geprüft).
- Ältere Programmteile (ChatFlap-Testprogramm, aus dem Chat-Anbindung und Musik übernommen wurden; `main.js` „First start: take over username and music from the ChatFlap test program“) stehen **nicht** in dieser Historie.
