# World Rise – Zusammenarbeit mit Codex und Claude Code

- Vor der Arbeit HANDOFF.md lesen und mit git status --short und git log -5 --oneline den tatsächlichen Stand prüfen. Vorhandene Änderungen des anderen Agenten berücksichtigen und erhalten.
- CHANGELOG.md enthält die Änderungshistorie. PROJECT_CONTEXT.md erklärt das Spiel, ARCHITECTURE.md den Aufbau und RUNBOOK.md die Bedienung, den Bau und die Tests.
- Bei jeder abgeschlossenen Änderung am Spiel CHANGELOG.md um einen kurzen Eintrag ergänzen. Aus Sicht des Spielers beschreiben, was neu ist oder jetzt anders funktioniert.
- Vor der Übergabe HANDOFF.md aktualisieren. Datum, Agent, Ergebnis, wichtige Dateien, tatsächlich ausgeführte Tests, offene Prüfungen und nächsten Schritt festhalten. Bei einem Zwischenstand dazuschreiben, dass die Arbeit noch läuft. Einen neuen Windows-Build nur als geprüft melden, wenn genau dieser Build getestet wurde.
- Codex und Claude Code im selben Arbeitsordner abwechselnd einsetzen. Bei paralleler Arbeit getrennte Git-Branches und Arbeitsordner verwenden und den Stand nach dem Zusammenführen abgleichen.
- Tests mit künstlichen Daten und getrenntem Datenordner ausführen. Lokale Spielerkonten, Einstellungen, Statistiken und Zugangsdaten gehören nicht in Übergaben oder Commits.

## Windows-Build übergeben

- Der Benutzer startet World Rise normalerweise direkt über dist/WorldRise-win32-x64/WorldRise.exe. Der Pfad bleibt fest.
- Nach Spieländerungen den Build zunächst in dist-next erstellen und dort prüfen. Wenn WorldRise.exe geschlossen ist, den geprüften Build selbst vor der Übergabe an den normalen EXE-Pfad übernehmen und die Buildnummer dort nachprüfen. Das Spiel für die Übernahme nicht automatisch starten. Die bisherige Fassung als Rückfall behalten.
- Spiel starten.cmd kann mit WR_NOSTART=1 nur für die Übernahme ausgeführt werden. Danach immer die tatsächlich installierte Buildnummer prüfen. Falls die Sicherungsrotation scheitert, bestehende Sicherungen behalten und beim Verschieben einen neuen eindeutigen Sicherungsordner verwenden. Bei einem fehlgeschlagenen Wechsel die vorherige Fassung wiederherstellen.
- Falls World Rise noch läuft, den vorbereiteten Build in dist-next belassen und den Benutzer kurz bitten, das Spiel zu schließen. Danach die Übernahme abschließen. Im Normalfall braucht der Benutzer nur seine gewohnte EXE.

## Pflicht nach jedem Build

- Vor Beginn den letzten Eintrag im BUILD_LOG.md und die aktuelle HANDOFF.md lesen. Quellstand, vorbereiteten Build und tatsächlich installierte Fassung abgleichen.
- Unmittelbar nach jedem Build-Versuch einen Eintrag oben in BUILD_LOG.md ergänzen, auch bei Fehlschlag oder einem erneuten Bau ohne Spieländerung. Festhalten: Datum, Agent, Buildnummer (soweit vergeben), Quellstand, Änderungen im Spiel und betroffene Dateien, Prüfungen samt Ergebnis und Status des Pakets.
- Nach der Prüfung oder Übernahme denselben Eintrag auf den tatsächlichen Status bringen. Angeben, ob der Build fehlgeschlagen, vorbereitet oder am gewohnten EXE-Pfad übernommen ist. Offene Prüfungen und den nächsten Schritt in HANDOFF.md übernehmen.
- CHANGELOG.md bei Spieländerungen ergänzen. Kurz aus Spielersicht beschreiben, was neu ist. BUILD_LOG.md führt die Historie je Bau, HANDOFF.md hält den aktuellen Stand für den nächsten Agenten fest.
- Die Aktualisierung dieser Dateien gehört zum Bauauftrag und erfolgt vor der Rückmeldung an den Benutzer.
