# World Rise – Build-Protokoll

Neueste Einträge zuerst. Nach jedem Build-Versuch einen Eintrag schreiben und
den tatsächlichen Prüf- und Übernahmestand nachtragen.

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
