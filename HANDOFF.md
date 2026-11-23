# World Rise – Aktuelle Übergabe

Stand 23.11.2026 · Claude Code

- **Ergebnis:** Zweiter Übergabetest ausgeführt. Das Schild in game.html (ID handoffTestBadge) lautet jetzt ÜBERGABETEST · CLAUDE. Sonst nichts am Spiel geändert.
- **Windows:** Build 59 liegt als vorbereitete Fassung in dist-next. Spiel starten.cmd setzt sie beim nächsten normalen Start ein (die bisherige Fassung kommt nach dist-old).
- **Geprüft:** Paket gebaut (npm run pack:next). game.html wurde aus dem app.asar von dist-next gelesen und enthält den Text ÜBERGABETEST · CLAUDE. Die GUI wurde nicht gestartet, Spiel starten.cmd wurde für diese Fassung nicht ausgeführt.
- **Offen:** Der Benutzer startet Spiel starten.cmd und sieht nach, ob oben rechts CLAUDE steht.
- **Vor dem nächsten echten Stream:** Temporäres Schild (handoffTestBadge in game.html) entfernen und neu bauen.
- **Vorgeschichte:** Reparaturen vom 22.11. stehen im CHANGELOG.md und in pruefbericht/Reparaturauftrag_2026-11-22_Protokoll.md. Android war davon ausgenommen. Eine echte TikTok-Verbindung wurde nicht geprüft.
