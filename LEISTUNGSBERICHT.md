# World Rise – Leistung beim TikTok-LIVE vom 24. November 2026

## Wo die Ruckler auftraten

Zwischen Programmstart gegen 16:38 und dem Ende um 16:58 liegen 88 Zehn-Sekunden-Einträge mit Zustand „play“ vor. Ihr mittlerer Abschnittswert beträgt 37,9 FPS. 30 Abschnitte lagen unter 30 FPS, in 79 Abschnitten meldete die Grafikkarte mindestens 98 % Auslastung. Die Zuordnung „Land“, „Globus“ oder „Monster“ ist jeweils eine Momentaufnahme am Abschnittsende. Die Messung erfasst das Spielbild und die gesamte Grafikkarte. Sie erfasst keine ausgelieferten TikTok-Videoframes.

Um 16:46:49 lagen der Abschnitt bei 8 FPS, das schlechteste Einzelbild bei 815 ms und der belegte Grafikspeicher bei 3875 MB auf einer RTX 3050 Ti Laptop mit 4096 MB. Gegen 16:57 trat ein weiterer Einbruch mit 19 FPS bei einer Länderansicht auf. Den Testbildschirm zu optimieren reicht daher allein nicht aus. Ob Daten aus dem Grafikspeicher ausgelagert wurden, ist aus dem Log nicht ersichtlich.

## Änderungen in Build 99

| Bereich | Beobachtung und Änderung |
|---|---|
| Globus | Bei längeren Einbrüchen reduzierte die Automatik bislang Wolken und Bodendetails. Sie senkt jetzt außerdem die internen 3D-Abmessungen um je 20 %. Bei der eingestellten Grundauflösung von 75 % ergibt das 60 % beziehungsweise rund 36 % weniger 3D-Pixel gegenüber der bisherigen 75-%-Stufe. Texte bleiben in Fensterauflösung. Die Automatik kehrt bei anhaltend guter Bildrate zurück. Die Pixelersparnis ist kein garantierter FPS-Gewinn. |
| Optimierungslauf | Die Monsterprobe führte 12 Simulationsschritte pro Gruppe aus und zeichnete alle 12. Beim Wiederaufbau waren es 8. Jetzt zeichnet jede Gruppe das letzte Bild. Bewegungen und Zerstörung laufen in allen Zwischenschritten weiter. Dies entlastet vor allem den OPT-Test. |
| Sprache | Die unveränderliche Länderdatei wurde sogar bei wiederholten Variantenabfragen neu gelesen und geparst. Der Hauptprozess hält die Liste jetzt im Speicher. Gespeicherte Ländernamen mit ausgewählter Aufnahme werden direkt an das Spiel übergeben, ohne auf laufende Sprachgenerierung zu warten. Bei Kamerawechsel oder Pause darf eine veraltete Ansage weiterhin entfallen. |
| Overlay | Pro Statusaktualisierung wurde die Einstellungsdatei dreimal gelesen. Jetzt reicht ein Lesevorgang. Der Bot-Schalter erlaubt einen Test ohne Bot-Punkte, Bot-Rosen und Bot-Sprachausgaben. Bereits verbuchte Punkte bleiben bestehen. |
| Messung | Bei gesetztem Bildlimit wird die Bildrate jetzt nach dem Überspringen von Zeichenzyklen ermittelt. Die Live-Sitzung hatte kein Bildlimit. |

## Welche Optionen für den nächsten Stream sinnvoll sind

1. Im Zahnrad die vorhandenen 75 % 3D-Auflösung und die automatische Leistungsanpassung eingeschaltet lassen. Die zusätzliche Reduktion greift unter Last von selbst.
2. Den OPT-Lauf vor der Übertragung abschließen. Der Durchlauf lädt Grafiken und kompiliert Shader und kann selbst die stärkste Last des Starts erzeugen.
3. Für einen Vergleich mit echten Zuschauern die Bots über den neuen Hauptschalter ausschalten. Bot-Nachrichten lösen dieselben Kamerafahrten, Länderbeschriftungen und Punkteanimationen aus wie Zuschaueraktionen. Die Zahl der Bots allein erklärt die 99 % GPU-Last nicht.
4. Sprachserver wie gewünscht anlassen. Gespeicherte Länderansagen brauchen keine neue Synthese. Erzeugung neuer Sprachvarianten und Sprach-Hörtests vor dem Live durchführen. Sollen neue Zuschauernamen während der Runde weiter erzeugt werden, diese Funktion beim Leistungstest eingeschaltet lassen.
5. Ohne öffentlichen Stream zunächst in LIVE Studio eine lokale Probeaufnahme mit denselben Quellen und derselben Ausgabeauflösung machen. Gleiche Länderfolge, Monster und Punktedichte wiederholen. Durchschnitt, langsamste 1 % der Bilder und Bilder über 50 ms vergleichen. Auch die fertige Aufnahme auf Stottern und hörbare Ländernamen prüfen.

## Weitere Stellen aus dem Code, nach Nutzen für den nächsten Test

| Priorität | Kandidat | Was prüfen oder abschalten |
|---|---|---|
| Hoch | GPU-Konkurrenz durch Spiel, LIVE Studio und Live-Synthese | Dieselbe Runde zuerst allein, anschließend mit Aufnahme und dann während einer Namensgenerierung messen. Erst dann lässt sich die Last den Programmen zuordnen. |
| Hoch | Monster, Eisnebel und transparente Partikel | Viele durchsichtige Flächen können dieselben Pixel mehrfach überzeichnen. Die gleiche Monstersequenz mit und ohne zusätzliche Partikelschichten vergleichen. Eine adaptive Partikelgrenze wäre der nächste Eingriff, falls die Sequenz dabei messbar gewinnt. |
| Hoch | Erste Verwendung von Flaggen, Texturen und Shadern | Erstes und zweites Auftreten desselben Landes beziehungsweise Monsters vergleichen. Das unterscheidet Ladepausen von dauerhaft aufwendiger Darstellung. |
| Mittel | Siegerpokal und Siegerflagge | Während der Siegeransicht wird eine zusätzliche 3D-Szene gezeichnet und in ein zweites Canvas kopiert. Falls gerade die Auswertung ruckelt, Kopierkosten separat messen. |
| Mittel | Länderbeschriftungen, Münzen, Avatare und Banner | Pro aktiver Punkteanimation bewegt der Renderer mehrere HTML-Elemente. Bei dichtem Chat Rendering und Layout messen. Weniger gleichzeitig sichtbare Details könnten helfen. |
| Mittel | Glücksrad und Hintergrundeffekte | Einzelnen Effekt gegen Show-Paket messen. Das Paket kombiniert sichtbare Effekte. Die Kosten hängen von der Auswahl und der Bildgröße ab. |
| Mittel | GPU-Speicher über mehrere Runden | Texturen und Geometrien werden aufgebaut und teilweise wiederverwendet. Wiederholt dieselben Monster und Länder aufrufen und den Bestand nach jeder abgeschlossenen Runde vergleichen. Ein Anstieg während des ersten Durchlaufs beweist kein Leck. |
| Niedriger | Einstellungen, Messprotokolle, Audio und Datenhaltung | Der Einstellungsprozess nutzt Timer und synchrone Dateizugriffe. Für weitere Änderungen prüfen, ob langsame Frames mit Dateioperationen zusammenfallen. Statistiken, Spielerkonten oder Musik pauschal zu deaktivieren wäre durch die Messung nicht begründet. |

Das Windows-Energieschema hieß beim lokalen Test „Silent“. Der tatsächliche Hersteller-Modus im Notebook lässt sich daraus allein nicht bestimmen. Für Vergleichsmessungen Netzbetrieb, Lüfterprofil, Aufnahme und Fenstergröße gleich halten.

## Lokale Funktions- und Geschwindigkeitsprüfung

Je 15 Sekunden nach 25 Sekunden Aufwärmen, getrennte Daten, ohne LIVE Studio oder Sprachserver. Der frühere Quellstand lief mit Electron, Build 99 als gepackte EXE. Früher 76,1 FPS, p95 20,9 ms, 4 von 1143 Bildern über 50 ms. Build 99 113,1 FPS, p95 14,0 ms, 1 von 1696 Bildern über 50 ms, schlechtestes Bild 90 ms. Unterschiedliche Szenen und Texturanzahlen sowie der kurze Messzeitraum erlauben keine prozentuale Leistungszusage. Die Schalter wurden in beiden Richtungen über Zahnrad und Overlay geprüft, eine künstliche gespeicherte Länderaufnahme mit passender Kennung im Spielfenster empfangen. Der Test lief stumm. Die hörbare Synchronität in einer echten Aufnahme bleibt offen.
