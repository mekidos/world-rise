# World Rise – Zusammenarbeit mit Codex und Claude Code

- Vor der Arbeit HANDOFF.md lesen und mit git status --short und git log -5 --oneline den tatsächlichen Stand prüfen. Vorhandene Änderungen des anderen Agenten berücksichtigen und erhalten.
- CHANGELOG.md enthält die Änderungshistorie. PROJECT_CONTEXT.md erklärt das Spiel, ARCHITECTURE.md den Aufbau und RUNBOOK.md die Bedienung, den Bau und die Tests.
- Bei jeder abgeschlossenen Änderung am Spiel CHANGELOG.md um einen kurzen Eintrag ergänzen. Aus Sicht des Spielers beschreiben, was neu ist oder jetzt anders funktioniert.
- Vor der Übergabe HANDOFF.md aktualisieren. Datum, Agent, Ergebnis, wichtige Dateien, tatsächlich ausgeführte Tests, offene Prüfungen und nächsten Schritt festhalten. Bei einem Zwischenstand dazuschreiben, dass die Arbeit noch läuft. Einen neuen Windows-Build nur als geprüft melden, wenn genau dieser Build getestet wurde.
- Codex und Claude Code im selben Arbeitsordner abwechselnd einsetzen. Bei paralleler Arbeit getrennte Git-Branches und Arbeitsordner verwenden und den Stand nach dem Zusammenführen abgleichen.
- Tests mit künstlichen Daten und getrenntem Datenordner ausführen. Lokale Spielerkonten, Einstellungen, Statistiken und Zugangsdaten gehören nicht in Übergaben oder Commits.
