# World Rise – Aktuelle Übergabe

- **Neu von Claude Code (Build 63).** Spielverlauf: Aufzeichnung je Spiel in spielverlauf/*.jsonl (letzte 20), Block „Spielverlauf“ im Reiter 1 (control.js, control.html), IPC history:* in main.js. Build 63 liegt am gewohnten Pfad dist/WorldRise-win32-x64/WorldRise.exe, Rückfall Build 62 in dist-sicherung-build62. dist-old ist nicht verschiebbar (Zugriff verweigert, nur Rest von Build 56), Spiel starten.cmd bricht deshalb bei einer künftigen Übernahme ab: dist-old von Hand prüfen oder löschen (Rückfrage beim Benutzer). Offen: Sichtprüfung des Blocks im echten Spiel.

Stand 23.11.2026 · Claude Code

- **Neu von Claude Code.** Der Schalter für Bots in der Top 10 steht zusätzlich im Bot-Block und wird mit dem Schalter im Spielerkonto synchronisiert (a22e9f9). Beim Vergrößern der großen Länderliste am Rundenende erscheinen je Land bis zu fünf Profilbilder der besten Spieler (ed42f89). Details im CHANGELOG.md.
- **Windows.** Build 62 liegt am gewohnten EXE-Pfad dist/WorldRise-win32-x64/WorldRise.exe. Die vorbereitete Fassung wurde übernommen, ohne das Spiel zu starten. Die bisherige Fassung 60 wurde mit einem eindeutigen Namen in dist-old gesichert. Ältere Sicherungen wurden beibehalten.
- **Geprüft.** Hauptdateien und Spiel-Bundle aus dem vorbereiteten Paket entsprechen den lokalen Dateien. Nach der Übernahme wurden die EXE und Buildnummer 62 am normalen Pfad geprüft. Sichtprüfung der beiden Neuerungen steht aus.
- **Startweg.** Der Benutzer startet direkt die gewohnte EXE. Die Regeln in AGENTS.md verlangen, geprüfte neue Builds vor der Übergabe zu übernehmen, sobald die EXE geschlossen ist.
- **Vorgeschichte.** Der Wechseltest zwischen Codex und Claude Code war erfolgreich. Der Benutzer sah Build 59 mit dem Claude-Schild und bestätigte anschließend dessen Entfernung in Build 60.
- **Build-Protokoll.** BUILD_LOG.md hält ab Build 62 Änderungen, Prüfungen und Paketstatus je Bau fest. AGENTS.md und CLAUDE.md machen die Aktualisierung zum Teil jedes Build-Auftrags.
