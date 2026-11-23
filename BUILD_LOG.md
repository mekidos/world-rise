# World Rise – Build-Protokoll

Neueste Einträge zuerst. Nach jedem Build-Versuch einen Eintrag schreiben und
den tatsächlichen Prüf- und Übernahmestand nachtragen.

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
