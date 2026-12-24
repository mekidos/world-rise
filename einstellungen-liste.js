// The list behind the settings window: areas, blocks and every single setting with its fixed number, a short name and everyday words for the search.
// Rules: a number is never given twice and never changed (instructions like "Such 802" must stay right), also when its block is moved to another area.
// First digit = the area the setting belongs to by default. New settings get the next free number of their area and, in the last column, the build in which they came ("Neu").
// Line of a block:   nr | @block | title | what is inside | words        Line of a setting:   nr | where | name | words | build
// where: x:key = [data-xo], f:key = [data-flag], #id, or a CSS selector
window.EINST = {
  bereiche: [
    { id: 'b1', nr: 1, name: 'Start', icon: 'start', blocks: ['chat', 'round', 'waitev'] },
    { id: 'b2', nr: 2, name: 'Zuschauer und Geschenke', icon: 'geschenk', blocks: ['konto', 'giftmon', 'roses', 'ideas'] },
    { id: 'b3', nr: 3, name: 'Globus', icon: 'globus', blocks: ['sceneBands', 'borders', 'sat', 'hit', 'landfx', 'globeev', 'details', 'cloudpics', 'boomfx'] },
    { id: 'b4', nr: 4, name: 'Monster und Glücksrad', icon: 'monster', blocks: ['doom', 'wheelfx', 'wheelicons', 'monbar', 'golemelastic'] },
    { id: 'b5', nr: 5, name: 'Anzeigen und Bilder', icon: 'bild', blocks: ['layout', 'covers', 'rknew', 'duel2', 'texts', 'avatar', 'custominfo', 'picedit'] },
    { id: 'b6', nr: 6, name: 'Ton und Stimme', icon: 'ton', blocks: ['music', 'sounds', 'audioout', 'moderator', 'modlines', 'voicerec'], alt: { name: 'Alte Stimme (Sprachserver)', blocks: ['voice', 'voice_server', 'voice_wer', 'countryvoices', 'voice_hoertest', 'freeVoiceTest', 'voice_aufraeumen'] } },
    { id: 'b7', nr: 7, name: 'Bots', icon: 'bot', blocks: ['botmain', 'botrun', 'botgift', 'botland', 'botvoices', 'voice_bots', 'bottest'] },
    { id: 'b8', nr: 8, name: 'Test und Auswertung', icon: 'kurve', blocks: ['test', 'showall', 'demoset', 'fps', 'livestats', 'chatlog', 'history'] },
    { id: 'b9', nr: 9, name: 'Programm', icon: 'zahnrad', blocks: ['leistung', 'gear', 'overlay'] }
  ],
  // where a setting now stands only in the head of the window (or on the start page) and not in a block
  text: `
100 | @chat | TikTok-Chat | Nutzername eintragen und mit deinem LIVE verbinden | verbindung stream live account konto
101 | #user | TikTok-Nutzername | benutzername username account name kanal tiktok
102 | #chatBtn | Chat verbinden oder trennen | verbinden trennen verbindung live stream anmelden
110 | @round | Runde | Dauer der Runde, Endbild und Neuaufbau, Runde starten und beenden | rundenzeit spielzeit
111 | #roundMin | Dauer einer Runde | rundendauer laenge minuten zeit lang spielzeit timer uhr
112 | #resultsSec | Dauer des Endbilds | endbild ergebnis siegerehrung pause zwischen runden
113 | x:resultsExtra | Endbild zusätzlich länger zeigen | podest konto laenger
114 | #doomSec | Neuaufbau nach der Explosion | zusammensetzen globus zerstoert sekunden wiederaufbau
115 | #newRoundBtn | Neue Runde starten | spiel starten runde beginnen los start
116 | #endRoundBtn | Runde jetzt beenden | stopp spiel beenden abbrechen
117 | #pauseBtn | Spiel einfrieren (Pause) | pause anhalten stoppen fortsetzen
120 | @waitev | Wartemodus: Ereignisse | Was der Globus zeigt, solange noch keine Runde läuft | leerlauf warten pause
121 | x:waitEvents | Im Wartemodus Ereignisse zeigen | leerlauf automatisch
122 | x:waitCity | Hauptstadt-Karte im Wartemodus | hauptstadt staedte einwohner karte
123 | #cityTest | Probe: Hauptstadt-Karte | test hauptstadt deutschland
190 | #seiteAmpel | Prüfung vor dem Stream | ampel bereit check alles in ordnung stream pruefen | 155
191 | #seiteFav | Meine Favoriten | stern lieblings wichtig | 155
192 | #seiteLog | Zuletzt geändert | rueckgaengig verlauf zuruecknehmen aenderung versehentlich | 155

200 | @konto | Spielerkonto: Punkte, Befehle, Top 10 | Zuschauer sammeln Punkte und lösen sie im Chat ein | guthaben coins muenzen
201 | x:kontoOn | Spielerkonto benutzen | punkte sammeln einloesen
202 | x:kontoList | Endbild: die 10 besten Spieler zeigen | top10 bestenliste rangliste spieler
203 | x:kontoBots | Auch Bots in der Top 10 zeigen | bestenliste test spieler
204 | x:kontoCoin | Punkte je Coin eines Geschenks | muenzen geschenk wert
205 | x:kontoCountry | Punkte für einen richtigen Ländernamen | land raten
206 | x:kontoFirst | Zusatzpunkte beim ersten richtigen Namen | bonus
207 | x:kontoSantaWord | Chat-Befehl: Weihnachtsmann | befehl santa kosten
208 | x:kontoMonsterWord | Chat-Befehl: zufälliges Monster | befehl kosten
209 | #kontoGive | Test: 500 Punkte an einen Spieler | verschenken testen
210 | #kontoClear | Alle Konten leeren | loeschen zuruecksetzen punkte
211 | #kontoBots | Test: Bots verteilen Geschenke | testen
220 | @giftmon | Geschenke: Rosen, Monster und Ereignisse | Welches Geschenk löst was aus, Rosen bis zum Glücksrad | gift schenken
221 | #monNeed | Rosen bis zum Glücksrad | rose anzahl mon
222 | x:monGift1Name | Geschenk ruft ein Monster | corgi loewe monster ausloesen zuordnung
223 | x:giftEv1Name | Geschenk löst ein Ereignis aus | ufo santa ausloesen zuordnung
224 | [data-gmrose="1"] | Test: Rosen schenken | rose testen
225 | #gmReset | MON-Leiste leeren | zuruecksetzen rosen
230 | @roses | Rosen-Bonus | Punkte je Münze und ab wann gedankt wird | geschenke punkte
231 | f:roseBonus | Geschenke geben Punkte | bonus rosen land
232 | #rosePts | Punkte pro Münze | coin wert rose
233 | x:thanksMin | Danke-Banner erst ab so vielen Münzen | dank bedanken geschenk
240 | @ideas | Spielideen | Doppelte Punkte, Combo, Kapitän, Duell, Podest | regeln extras spielregeln
241 | f:lastMinute | Letzte 30 Sekunden: doppelte Punkte | double ende
242 | f:combo | Combo Breaker | drei zuschauer doppelt
243 | f:captain | Kapitän mit Krone | bester spieler land
244 | f:newLeader | „NEW LEADER“ bei neuem Platz 1 | fuehrung wechsel banner
245 | f:howTo | Spielanleitung vor jeder Runde | erklaerung anleitung how to play regeln
246 | f:thanks | Dank für Geschenke einblenden | danke banner bedanken
247 | f:duel | Duell-Balken: Platz 1 gegen Platz 2 | vs kampf
248 | f:podium | Podest der 3 besten Spieler | sieger treppchen siegerehrung

300 | @sceneBands | Globus: obere und untere Fläche | Farbige Flächen oder Bilder über und unter dem Globus | rand balken hintergrund kamera
301 | x:sceneBandsOn | Obere und untere Fläche aktivieren | rand balken
302 | x:sceneBandTop | Fläche oben: Höhe, Farbe, Bild | oben hintergrund
303 | x:sceneBandBottom | Fläche unten: Höhe, Farbe, Bild | unten hintergrund
304 | x:sceneBandShift | Globus hoch oder runter schieben | position verschieben hoehe
305 | x:sceneBandSmallRender | Kleinere 3D-Zeichenfläche (Test) | leistung schneller fps
306 | #sceneBandsReset | Größen und Position zurücksetzen | standard
310 | @borders | Ländergrenzen: Stärke, Farbe, Leuchten | Linien zwischen den Ländern | grenze linie umriss
311 | x:bdW | Linienstärke der Grenzen | dicke dick duenn grenze
312 | x:bdColor | Farbe der Grenzen | grenze linie
313 | x:bdGlow | Leuchtstärke der Grenzen | leuchten neon grenze
320 | @sat | Farbsättigung der Länder | Kräftige oder blasse Farben | bunt farbe
321 | x:landSat | Farbsättigung | bunt kraeftig blass farben laender
330 | @hit | Punkte-Effekte | Was passiert, wenn ein Land Punkte bekommt | hoehe land hebt
331 | #optHeight | Wenn ein Land Punkte bekommt | hoehe heben wachsen
332 | #optHit | Zusatzeffekt bei Punkten | effekt treffer
340 | @landfx | Effekte am Land | Rand, Blitz, Farbwelle, Lichtsäule, Atmen | leuchten
341 | x:lfx_rim | Rand blinkt auf | leuchtend umriss
342 | x:lfx_flash | Weißer Blitz über dem Land | blitzen
343 | x:lfx_wave | Bunte Farbwelle | regenbogen ringe
344 | x:lfx_beam | Lichtsäule auf das Land | strahl
345 | x:lfx_breathe | Das Land atmet | schwellen
350 | @globeev | Ereignisse auf dem Globus | Mond, Satelliten, UFO, Astronaut, Weihnachtsmann, Kühe (beim Start einer Runde und wenn niemand tippt) | himmel weltall
351 | f:moon | Mond kreist um die Erde | mond himmel
352 | f:sats | Satelliten | weltall umlaufbahn
353 | f:ufo | UFO entführt eine Kuh | alien
354 | f:astronaut | Astronaut schwebt vorbei | weltall
355 | f:santa | Weihnachtsmann mit Rentierschlitten | santa schlitten rentier
356 | f:invaders | Kleine Außerirdische | invasoren alien invaders
357 | f:cows | Mutterschiff mit Kühen | kuh raumschiff ufo
360 | @details | Himmel und Extras | Wolken, Ländernamen, Sternschnuppen, Flugzeuge, Krone für Platz 1 | wetter extra details
361 | f:cl_shapes | Formwolken (Tiere und Symbole) | wolke
362 | f:cl_veil | Schleierwolken | wolke
363 | f:cl_heap | Haufenwolken | wolke
364 | f:cl_storm | Sturmwirbel | wolke wetter hurrikan
365 | #optCloudAmt | Wie viel Himmel die Wolken bedecken | wolke menge dichte
366 | #optShapeN | Wie häufig Formwolken erscheinen | wolke anzahl
367 | #optLabels | Ländernamen mit Flagge auf dem Globus | beschriftung schild namen flaggen
368 | #optMeteors | Sternschnuppen | meteor himmel
369 | f:planes | Flugzeuge mit Kondensstreifen | flieger
370 | #optIcon | Symbol für Platz 1 | krone einhorn rakete rangliste
375 | @cloudpics | Formwolken (Editor) | Eigene Bilder als Wolken | wolke bild bearbeiten
376 | #cloudAdd | Eigene Wolke hinzufügen | wolke bild datei
380 | @boomfx | Globus-Explosion: Effekte | Sternenstaub, Schockwelle, Feuer, Schwarzes Loch | zerstoerung explodieren
381 | x:boomDust | Sternenstaub | explosion funkeln
382 | x:boomWave | Schockwelle | explosion ring
383 | x:boomCracks | Glühende Risse | explosion lava
384 | x:boomFire | Brennende Trümmer | explosion feuer
385 | x:boomFlags | Flaggen wirbeln durchs All | explosion
386 | x:boomNebula | Bunte Nebelwolke | explosion nebel
387 | x:boomHole | Schwarzes Loch beim Neuaufbau | explosion

400 | @doom | Monster auswählen | Welche Monster auf dem Rad stehen, jedes einzeln ausprobieren | kraken golem wurm schlund frost
401 | f:wheelShow | Glücksrad vor dem Monster | rad zeigen
402 | f:wh_kraken | Kraken (Auge mit Tentakeln) | monster krake auge
403 | f:wh_golem | Golem | monster stein
404 | f:wh_worm | Riesenwurm | monster wurm
405 | f:wh_maw | Schlund | monster mund maul
406 | f:wh_frost | Frost-Kristallwesen | monster eis
407 | f:wh_meteor | Meteor | monster komet
408 | f:wh_station | Death Star (Kampfstation) | monster todesstern station laser
409 | f:wh_hero | Superheld | monster held
410 | f:wh_cat | Lucky Cat | monster katze gluecks
411 | #doomAllOn | Alle Monster einschalten | an
412 | #doomAllOff | Alle Monster ausschalten | aus
413 | #doomThree | Zufällig nur 3 Monster | auswahl
414 | #doomSpin | Glücksrad jetzt drehen | rad starten test
420 | @wheelfx | Glücksrad: Auftritt und Hintergrund | Wie das Rad erscheint, Dauer, Ton, Hintergrund-Effekte | rad wheel of doom
421 | f:wfx_alarm | Rad: Alarm vorher | warnung rot
422 | f:wfx_drop | Rad fällt vom Himmel | auftritt
423 | f:wfx_roll | Rad rollt herein | auftritt
424 | f:wfx_portal | Rad kommt aus einem Wirbel | auftritt portal
425 | f:wfx_avatars | Profilbilder am Rand des Rads | avatar
426 | f:wfx_pop | Rad springt auf | auftritt zoom
427 | f:wx_ring | Rad-Effekt: Schockwellen-Ringe | gold
428 | f:wx_stars | Rad-Effekt: Sternenregen | sterne
429 | f:wx_sparks | Rad-Effekt: Regenbogen-Fontänen | funken
430 | f:wx_skulls | Rad-Effekt: Totenköpfe | schaedel
431 | f:wx_fireworks | Rad-Effekt: Feuerwerk | raketen
432 | f:wx_nova | Rad-Effekt: Supernova | lichtblitz
433 | f:wx_coins | Rad-Effekt: Goldmünzenregen | muenzen
434 | f:wx_pillars | Rad-Effekt: Lichtsäulen | regenbogen
435 | f:wx_rainbow | Rad-Effekt: Regenbogen-Wirbel | ringe
436 | x:wheelSpin | Wie lange dreht sich das Rad? | dauer sekunden
437 | x:wheelSound | Ton des Rads | ticken fanfare
438 | x:wheelBackgroundMode | Hintergrund-Effekte: Reihenfolge | zufall schwarz
439 | f:bf_pkg | Hintergrund: Show-Paket | empfehlung
440 | f:bf_rays | Hintergrund: Lichtstrahlen | strahlen
441 | f:bf_warp | Hintergrund: Hyperraum-Sterne | sterne
442 | f:bf_spot | Hintergrund: Scheinwerfer | licht
443 | f:bf_lights | Hintergrund: Lauflichter | casino
444 | f:bf_rings | Hintergrund: Schockwellenringe | ringe
445 | f:bf_embers | Hintergrund: Glutfunken | feuer
446 | f:bf_storm | Hintergrund: Wetterleuchten | blitze gewitter
447 | f:bf_rim | Hintergrund: Globus-Umriss | lichtrand
448 | f:bf_names | Hintergrund: Zuschauernamen | namen
449 | f:bf_haze | Hintergrund: farbiger Nebel | atem
450 | f:bf_fire | Hintergrund: Feuer | flammen
451 | f:bf_lasers | Hintergrund: Laser-Show | strahlen
452 | f:bf_meteors | Hintergrund: Meteorschauer | feuerball
453 | f:bf_tunnel | Hintergrund: Zeittunnel | ringe
454 | f:bf_disco | Hintergrund: Disco | glitzer
455 | f:bf_plasma | Hintergrund: Plasma-Blitze | strom
460 | @wheelicons | Glücksrad-Symbole austauschen | Eigene Bilder für die Felder des Rads | rad icon bild
470 | @monbar | MON-Balken | Der Balken, der das Glücksrad auslöst: Text, Ton, Größe, Test | mon leiste rosen anzeige
471 | f:monBar | MON-Balken im Spiel zeigen | leiste rosen
472 | x:monCaption | Text im MON-Balken | beschriftung

474 | f:monReset | Balken beginnt jede Runde bei 0 | zuruecksetzen
475 | [data-sndplay="rose"] | Ton für eine Rose | rosenton klang
476 | [data-monadd="1"] | Test: Balken füllen | testen
480 | @golemelastic | Golem: Gummiball-Effekt | Wie stark der Globus federt | wackeln
481 | x:golemSquash | Stärke des Federns | golem gummi intensitaet

500 | @layout | Einblendungen: an, aus und anordnen | Welche Teile im Bild zu sehen sind, Anordnungen speichern | hud anzeige ausblenden layout
501 | #lvList | Einblendungen an- und ausschalten | hud timer liste ausblenden
502 | x:gameOverSound | Ton bei GAME OVER | klang ende
503 | #layPresets | Anordnung speichern und laden | presets vorlage positionen
504 | #layReset | Alle Einblendungen zurücksetzen | standard position
510 | @covers | Titelbild und Abschlussbild | Bild am Anfang und am Ende, Warten auf Likes, automatisches Spielende | cover startbild endbild
511 | x:titleOn | Titelbild zeigen | startbild anfang cover
512 | x:titleLikes | Titelbild bleibt, bis genug Likes da sind | likes herzen warten
513 | x:titleLikesNeed | Likes bis zum Start | anzahl herzen
514 | x:titleSec | Anzeigedauer des Titelbilds | sekunden
515 | x:titleHead | Titelbild: großer Text | ueberschrift titel
516 | x:titleSub | Titelbild: Text unten | willkommen
517 | x:titleFont | Titelbild: Schrift, Größe, Farbe, Ort | schriftart
518 | x:coverOrder | Mehrere Titelbilder: Reihenfolge | zufall abwechseln
519 | #cvTitleImg | Titelbild ersetzen | bild austauschen datei
520 | #cvTitleShow | Titelbild jetzt zeigen | probe
521 | #cvEditT | Titelbild: Texte mit der Maus verschieben | position
522 | x:endOn | Das Spiel endet von selbst | automatisch schluss ende abschluss stream
523 | [data-for="endBy"] | Wann endet das Spiel? | spielzeit runden schluss
524 | [data-for="endMinutes"] | Spielzeit bis zum Ende | stunden minuten schluss
525 | x:endRounds | Anzahl Runden bis zum Ende | schluss
526 | x:endSec | Abschlussbild bleibt | sekunden dauer
527 | x:endHead | Abschlussbild: großer Text | ueberschrift
528 | x:endSub | Abschlussbild: Text unten | danke
529 | x:endFont | Abschlussbild: Schrift, Größe, Farbe, Ort | schriftart
530 | #cvEndImg | Abschlussbild ersetzen | bild austauschen datei
531 | #cvEndShow | Abschlussbild jetzt zeigen | probe
532 | #cvEditE | Abschlussbild: Texte mit der Maus verschieben | position
533 | #likesRestart | Spiel von vorne starten | neustart titelbild
540 | @rknew | Top-Liste: Aussehen und Drehung | Die Länder-Rangliste: Größe, Drehung, Hintergrund, Rahmen | rangliste top countries platzierung
541 | [data-for="rkStyle"] | Alte oder neue Top-Liste | version rangliste
542 | x:rkX | Kippen und Drehen (X, Y, Z) | neigung winkel perspektive 3d
543 | x:rkSpin | Dauerdrehung der Liste | rotieren
544 | x:rkScale | Größe der Top-Liste | rangliste groesser kleiner
545 | x:rkBgOn | Hintergrund hinter der Liste | farbverlauf deckkraft
546 | x:rkFrameOn | Rahmen um die Liste | neon rand
547 | #rkOk | Top-Liste: Änderungen speichern | bestaetigen dauerhaft
548 | #rkReset | Top-Liste zurücksetzen | standard original
550 | @duel2 | Duell-Balken: Zusätze | Comeback-Bonus, Flamme, Unterstützer | vs kampf
551 | f:duelBonus | Comeback-Bonus | duell doppelte punkte
552 | f:duelHot | Kopf-an-Kopf-Flamme | duell feuer
553 | f:duelFans | Die drei besten Unterstützer | duell profilbild
554 | f:duelSwap | Führungswechsel im Duell | vs flaggen
560 | @texts | Texte und Kamera | Hinweise im Bild, Textlängen, Text-Effekte, Kamera | schrift beschriftung
561 | x:hintTypeText | Hinweistext oben | type your country laufend
562 | x:hintStopText | Text oben bei Spielende | stop typing
563 | x:gameOverText | Text bei GAME OVER | ende
564 | x:letsGoText | Text bei LET’S GO | start
565 | #optHeader | Effekt des Textes am oberen Rand | gluehen neon regenbogen
566 | #optGoOut | So verschwindet LET’S GO | animation
567 | #optOverOut | So verschwindet GAME OVER | animation
568 | #optCam | Kamera: Land oder Region zeigen | zoom ansicht naehe
569 | x:nameLenPill | Wie viele Zeichen von Namen | namenslaenge lange namen kuerzen abschneiden
570 | @avatar | Profilbild-Größe im Spiel | Größe und Leuchtring der Profilbilder | avatar foto
571 | #avPct | Größe des Profilbilds | avatar groesser kleiner
572 | #avTest | Beispiel zeigen | probe avatar
573 | #avPre | Profilbild-Größen speichern und laden | presets vorlage
574 | x:avRingW | Leuchtring um das Profilbild | rahmen farbe dicke
580 | @custominfo | Eigene Einblendung: Text und Bild | Dein Hinweis im Spielbild | werbung text logo wasserzeichen
581 | x:customInfoOn | Eigene Einblendung anzeigen | hinweis
582 | x:customInfoText | Text der eigenen Einblendung | hinweis
583 | #customInfoPick | Bild der eigenen Einblendung | logo datei
584 | x:customInfoWidth | Eigene Einblendung: Größe, Farbe, Ort | position
590 | @picedit | Bilder (Editor) | Bilder im Spiel austauschen, eigene Bilder, Monsterdateien | grafik foto ersetzen
591 | f:mypic | Eigene Bilder fliegen durchs Bild | foto
592 | #picAdd | Eigenes Bild hinzufügen | foto datei
593 | #mawSize | Schlund: Bildgröße | monster datei
594 | x:mawLead | Schlund: Brüllen und Test | ton monster
595 | x:stationDelay | Death Star: Ton und Test | station kampfstation

600 | @music | Musik und Lautstärke | Musiktitel, Lautstärke von Musik, Effekten und Maskottchen | sound lied song
601 | #musicVol | Lautstärke Musik | laut leise lauter leiser regler
602 | #sfxVol | Lautstärke Effekte | laut leise lauter leiser regler toene geraeusche
603 | #musicBtn | Musiktitel hinzufügen | lied song mp3 datei
604 | #musicToggle | Musik pausieren | anhalten stoppen
605 | #mtList | Wann welcher Titel läuft | musik wiederholen lied datei fehlt
606 | #modQ | Lautstärke Maskottchen | moderator stimme laut leise lauter leiser regler stumm | 159
610 | @sounds | Eigene Töne | Töne im Spiel austauschen und einzeln lauter oder leiser stellen | sound klang geraeusch
611 | [data-sndplay="monwarn"] | Ankündigungs-Geräusch vor dem Monster | unheimlich
612 | [data-sndplay="ufofly"] | Ton: Mutterschiff und Kühe | ufo kuh
613 | [data-sndplay="catsnd"] | Ton: Katze | miau
614 | [data-sndplay="santasnd"] | Ton: Weihnachtsmann | santa
615 | details.sg | Alle Spieltöne einzeln austauschen | punkt rose rundenende jubel glueckrad monster explosion
616 | #sndOpenDir | Ordner mit eigenen Tönen | dateien
620 | @audioout | Tonausgabe prüfen | Zeigt, ob das Spiel gerade Ton ausgibt | pegel hoeren stumm obs live studio kein ton
630 | @moderator | Moderator und Maskottchen | Sprecher an und aus, Stimme, Sprache, Lautstärke, Maskottchen | inworld ansager sprecher ki stimme in-game-moderator
631 | x:modOn | Moderator einschalten (Inworld) | sprecher ansage stimme inworld
632 | x:igOn | Alte Stimme als Notnagel | in-game-moderator ersatz
633 | #modKey | Inworld-Schlüssel | api key zugang schluessel passwort
634 | #modLangQuick | Sprache des Moderators | deutsch englisch sprache
635 | x:modVoice | Englische Stimme | sprecher theodore
636 | #modVoiceDeSel | Deutsche Stimme | sprecher deutsch
637 | #modTest | Moderator testen | probe hoeren mikrofon
638 | x:modVol | Lautstärke Moderator | laut leise lauter leiser stimme maskottchen
639 | x:modMute | Moderator stumm schalten | ruhe still leise maskottchen
640 | #mascotOn | Maskottchen zeigen | figur globus gesicht mascot
641 | #mascotOld | Maskottchen spricht mit der alten Stimme | mund
642 | #mascotFig | Figur aus MASKOT CHAT benutzen | maskottchen
643 | #mascotHat | Kopfbedeckung der Figur | hut muetze helm maskottchen
644 | #mascotDirPick | Ordner der Figur | maskottchen
645 | #mascotSize | Größe des Maskottchens | figur groesser kleiner
646 | #mascotThresh | Maskottchen: Mund-Empfindlichkeit | lippen
647 | #mascotHome | Maskottchen: Position zurücksetzen | platz
648 | [data-mp="set"] | Maskottchen: eigene Plätze | siegerehrung wartemodus monsterangriff ort
649 | [data-mplay="idle"] | Animationen der Figur ansehen | maskottchen bewegung gesten
650 | @modlines | Moderator-Sätze | Alle Sätze auf Deutsch und Englisch ansehen, ändern, aufnehmen | text ansage begruessung countdown dank folgen
651 | x:modLang | Sprache der Sätze | deutsch englisch
652 | #mlApply | Geänderte Sätze übernehmen | speichern
653 | #mlRecDe | Deutsch: fehlende Teile aufnehmen | aufnahme
654 | #mlRec | Englisch: fehlende Teile aufnehmen | aufnahme
655 | #mlRedoDe | Deutsch: alles neu aufnehmen | aufnahme kosten
656 | #mlRedo | Englisch: alles neu aufnehmen | aufnahme kosten
657 | #mlReset | Alle Sätze auf Standard zurück | original
660 | @voicerec | Sätze aufnehmen (Stimme speichern) | Aufnahmen für Länder, Hauptstädte, Bot-Namen und Begrüßungen | aufnahme inworld speichern
661 | #nvMake | Markierte Sätze aufnehmen | laendernamen hauptstaedte
662 | x:modSaved | Gespeicherte Sätze zuerst benutzen | kosten sparen
669 | #altStimme | Alte Stimme (Sprachserver) | vibevoice sprachausgabe alt frueher
670 | @voice | Alte Stimme: Schnellstart und Bausteine | Begrüßung testen, Einleitung, Namen, Schlusssatz | sprachausgabe begruessung
671 | x:voiceVol | Lautstärke der alten Stimme | laut leise
672 | x:voiceIntroOn | Gespeicherte Bausteine benutzen | alte stimme
673 | x:voiceThanksFollow | Echten Followern danken | follower folgen dank abonnent
674 | x:voiceBotThanks | Bots virtuell folgen lassen | follower dank
675 | x:voicePartIntro | Teile der Begrüßung: Einleitung, Schlusssatz | begruessen
676 | x:voicePartCountry | Ländereinleitung sprechen | land ansage
677 | x:voiceBotCountryMode | Bot-Länderansagen: wie oft | land vorlesen
678 | @voice_server | Alte Stimme: Sprachserver | Starten, stoppen, Autostart, Adresse | server vibevoice
679 | #voiceSrvStart | Sprachserver starten | server an
680 | x:voiceServerAuto | Sprachserver: Auto-Start | server automatisch
681 | x:keepAlive | Spielrauschen für LIVE Studio | rauschen stille ton obs
682 | x:voiceLiveGen | Neue Namen live erzeugen | server
683 | x:voiceUrl | Adresse und Ordner des Sprachservers | server
684 | x:voiceName | Alte Stimme auswählen | sprecher server
685 | x:voiceServerReadyTone | Signalton, wenn der Sprachserver läuft | server bereit
686 | @voice_wer | Alte Stimme: Wer wird begrüßt? | Neue Spieler, Rückkehrer, Ländernamen | begruessung willkommen
687 | x:voiceFollow | Spieler begrüßen | begruessung willkommen hallo
688 | x:voiceCountries | Ländernamen sprechen | land ansage
689 | x:voiceBack | „Willkommen zurück“ | rueckkehrer
690 | @countryvoices | Alte Stimme: Ländernamen | Drei Fassungen je Land anhören und auswählen | land varianten aussprache
691 | @voice_hoertest | Alte Stimme: Hörtest und Qualität | Fassungen vergleichen | tonhoehe versionen
692 | @freeVoiceTest | Alte Stimme: eigene Sätze testen | Text eintippen und vorlesen lassen | freitext
693 | @voice_aufraeumen | Alte Stimme: gespeicherte Töne löschen | Aufräumen | speicher platz

700 | @botmain | Bot-System: Ein / Aus | Aus, nur im LIVE oder immer; Bot-Stimmen | kuenstliche zuschauer roboter
701 | #botMode | Bots: Aus, nur im LIVE, immer | bot spieler aktiv roboter kuenstlich
702 | x:botVoice | Bot-Stimmen | bots sprechen ansage
710 | @botrun | Bots: Tempo und Pausen | Wie schnell und wie oft die Bots schreiben | geschwindigkeit
711 | [data-for="botLevel"] | Wie lebhaft die Bots sind | tempo ruhig normal intensitaet schneller langsamer
712 | x:botLow | Bots nur, wenn wenig los ist | zuschauer grenze
713 | x:botFill | Füllmodus: sofort still bei echten Nachrichten | stille
714 | x:botQueue | Bremse: wartende Länder | bots warteschlange
715 | x:botPauseOn | Bots machen Pausen | pause
720 | @botgift | Bots: Rosen und MON-Leiste | Bots schenken Rosen, Obergrenze | geschenke
721 | x:botMon | Bots schenken Rosen | mon geschenke
722 | x:botMonCapOn | Obergrenze für Bot-Rosen | mon hoechstens
730 | @botland | Bots: Länder und Wellen | Welche Länder die Bots tippen | land auswahl
731 | x:botBigOnly | Nur große Länder | klein inseln
732 | x:botMinArea | Mindestgröße der Länder | flaeche
733 | x:botBalance | Ausgleich zwischen den Ländern | gerecht
734 | x:botWave | Wellen: Ansturm auf zwei Länder | duell
735 | x:botCountries | Eigene Länderliste für die Bots | land auswahl
740 | @botvoices | Bot-Namen und Profilbilder | Namen ändern, Aufnahmen auswählen | avatar bot aussprache
750 | @voice_bots | Alte Stimme: Test mit Bots | Bot-Begrüßungen ausprobieren | begruessung
751 | x:voiceBots | Namen der Bots ausprobieren | begruessung
752 | x:voiceBotsSpeak | Bot-Namen aussprechen | begruessung
760 | @bottest | Testlauf-Statistik und Bot-Auswertung | Was die Bots gemacht haben | zaehler
761 | #btReset | Zähler und Testrunden löschen | bots zuruecksetzen

800 | @test | Test ohne TikTok | Nachricht oder Geschenk vortäuschen, Demo, Selbsttest | probieren simulieren
801 | #testMsg | Test-Nachricht schreiben | chat land tippen
802 | #demoBtn | Demo starten oder stoppen | vorfuehren simulation zuschauer
803 | #demoSpeed | Demo-Tempo | schneller langsamer
804 | #giftBtn | Test-Geschenk | rose schenken
805 | #selfTestBtn | Selbsttest vor dem Stream | pruefen check bereit
806 | #demoQuiet | Demo-Kommentare stoppen | ruhe
810 | @showall | Alle Einblendungen ansehen (Test) | Jede Einblendung einzeln ins Bild holen und verschieben | hud vorschau
811 | #saClean | Nur der Globus | sauber leer ohne anzeigen
812 | #saEnd | Ansicht beenden | zurueck
820 | @demoset | Demo-Einstellungen | Rosen und Geschenke in der Demo | simulation
821 | #demoMon | Demo-Zuschauer schenken Rosen | mon
822 | #demoFav | Lieblingsland der Demo-Zuschauer | land
823 | #demoGift | Demo-Zuschauer verschenken Geschenke | gift
830 | @fps | Bildrate (FPS) | Messen, wie flüssig das Spiel läuft | leistung ruckeln ruckelt fluessig
831 | x:fpsOn | Bildrate messen | fps leistung ruckeln
832 | #fpsRecordStart | Messung mit Bericht | fps test aufzeichnen
833 | #fpsBenchFull | 3-Minuten-Test | fps vergleich benchmark
834 | #fpsRecordOpen | Berichte öffnen | fps ordner
840 | @livestats | Live-Zähler | Zuschauer, Nachrichten und Geschenke dieser Runde | zuschauerzahl viewer
850 | @chatlog | Chat-Protokoll und Statistik | Was geschrieben wurde, Tage, Einnahmen | verlauf nachrichten
851 | #tabStats | Statistik nach Tagen | kalender einnahmen muenzen geld verdienst
852 | #clearLog | Chat-Protokoll leeren | loeschen
853 | #rate | Wert pro Münze | geld dollar euro verdienst
860 | @history | Spielverlauf | Letzte Spiele nachlesen | vergangene spiele runden ergebnisse verlauf
861 | x:histDays | Spielverlauf: nach Tagen löschen | aufbewahren alt

900 | @leistung | Leistung und Bildqualität | Schärfe, Bildrate, Vorbereitung, Messung | sparmodus ruckelt ruckeln langsam fps grafik haengt
901 | x:renderScale | 3D-Auflösung | schaerfe unscharf qualitaet grafik ruckelt schneller
902 | x:adaptive | Automatische Qualität | ruckelt ruckeln langsam wolken schaerfe
903 | x:fpsCap | Bildraten-Grenze | fps begrenzen strom ruckelt live studio
904 | #optQuality | Bildqualität (Handy und Tablet) | ruckelt schaerfe
905 | #optWeak | Sparmodus für schwache Handys | ruckelt handy tablet schwach
906 | x:autoWarm | Grafik beim Start vorbereiten | optimierung optimization laden ruckelt opt
907 | #hdrWarm | Grafik jetzt vorbereiten | optimierung optimization opt starten
908 | #perfOn | Leistungsmessung | bericht fps ruckelt
909 | x:soundOnly | Nur-Ton-Modus | ohne globus luefter
920 | @gear | Fenster | Größe von Spielfenster und Einstellungen, Anordnung | bildschirm gross klein fenstergroesse
921 | #winArrangeBig | Beide Fenster nebeneinander | anordnen gross
922 | #winW | Größe des Einstellungsfensters | breite hoehe
923 | #gwW | Größe des Spielfensters | breite hoehe pixel aufloesung
924 | #einBlk | Immer nur einen Block offen lassen | aufklappen zuklappen | 155
925 | #hdrArr | Blöcke anordnen | verschieben umbenennen bereich sortieren reihenfolge | 155
926 | #hdrMove | Teile im Spielbild verschieben | position hud einblendung verschieben ziehen
930 | @overlay | Meldungs-Overlay | Kleines Zusatzfenster für LIVE Studio | leiste lampe zuschauer fenster obs
931 | #ovOn | Overlay-Fenster anzeigen | leiste lampe herausziehen
`,
  // everyday words -> words of the list (written without umlauts, "ä" = "ae")
  gleich: {
    ruckelt: 'leistung fps qualitaet', ruckeln: 'leistung fps qualitaet', haengt: 'leistung ruckelt', laggt: 'leistung ruckelt', lag: 'leistung ruckelt', langsam: 'leistung tempo ruckelt', fluessig: 'leistung fps', schneller: 'tempo leistung', scharf: 'schaerfe', unscharf: 'schaerfe',
    lauter: 'lautstaerke', leiser: 'lautstaerke', laut: 'lautstaerke', leise: 'lautstaerke', volume: 'lautstaerke', sound: 'ton toene', klang: 'ton', stumm: 'stumm lautstaerke', lied: 'musik', song: 'musik',
    follower: 'folgen follower', follow: 'folgen follower', folgen: 'follower folgen', abo: 'follower', danke: 'dank', bedanken: 'dank', gift: 'geschenk', gifts: 'geschenk', roboter: 'bot', bots: 'bot', zuschauer: 'zuschauer', viewer: 'zuschauer',
    laenge: 'dauer', lang: 'dauer', zeit: 'dauer', wielange: 'dauer', timer: 'timer dauer', anfang: 'start', beginnen: 'starten', loslegen: 'starten', stoppen: 'beenden', stop: 'beenden', schluss: 'ende beenden', aufhoeren: 'beenden',
    account: 'nutzername', benutzername: 'nutzername', username: 'nutzername', name: 'name nutzername', login: 'verbinden', anmelden: 'verbinden', mikrofon: 'moderator tonausgabe', mikro: 'moderator tonausgabe', sprecher: 'moderator stimme', sprechen: 'stimme moderator', ansage: 'moderator stimme', ansager: 'moderator',
    groesser: 'groesse', kleiner: 'groesse', gross: 'groesse', klein: 'groesse', bunt: 'farbe', farben: 'farbe', schriftart: 'schrift', font: 'schrift', foto: 'bild', logo: 'bild einblendung', icon: 'symbol', handy: 'handy sparmodus', tablet: 'tablet sparmodus',
    rad: 'gluecksrad', wheel: 'gluecksrad', wolke: 'wolken', krake: 'kraken', deathstar: 'death station', todesstern: 'death station', kuh: 'kuehe', santa: 'weihnachtsmann', alien: 'ufo ausserirdische', rangliste: 'liste top', bestenliste: 'top liste', einnahmen: 'statistik muenze', verdienst: 'statistik muenze', geld: 'statistik muenze',
    rueckgaengig: 'zuletzt', verschieben: 'verschieben anordnen', key: 'schluessel', api: 'schluessel', begruessen: 'begruessung', willkommen: 'begruessung', maskotchen: 'maskottchen', mascot: 'maskottchen', figur: 'maskottchen figur', optimierung: 'vorbereiten', opt: 'vorbereiten'
  },
  egal: 'der die das den dem ein eine einen einer mein meine meinen ich will wie wo was ist sind kann man bitte an aus ein ausschalten einschalten anschalten abschalten ausmachen anmachen aendern einstellen umstellen einstellung einstellungen finden suchen such suche zeig zeigen im in von vom fuer zum zur und oder mit bei auf nicht mehr machen mach the of'
};

// ---------- worked out from the list above (used by control.js and einstellungen-ui.js) ----------
(() => {
  const E = window.EINST, P = d => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + d.replace(/~([^~]+)~/g, '<path d="$1"/>') + '</svg>';
  const I = {
    start: '~M3 11l9-8 9 8~~M5 9.5V20h5v-6h4v6h5V9.5~', geschenk: '~M4 11h16v9H4z~~M3 7h18v4H3z~~M12 7v13~~M12 7c-4 0-5-4-2.5-4S12 7 12 7s0-4 2.5-4S16 7 12 7~', globus: '<circle cx="12" cy="12" r="9"/>~M3 12h18~~M12 3c3 3 3 15 0 18~~M12 3c-3 3-3 15 0 18~',
    monster: '~M5 20V11a7 7 0 0114 0v9l-2.3-2-2.3 2-2.4-2-2.4 2-2.3-2z~<circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/>', bild: '~M3 5h18v14H3z~<circle cx="8.5" cy="10" r="1.5"/>~M4 18l5.5-5 3.5 3 3-2.5 4.5 4~', ton: '~M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z~~M15.5 9a4 4 0 010 6~~M18 6.5a8 8 0 010 11~',
    bot: '~M5 9h14v10H5z~~M12 9V5~<circle cx="12" cy="4" r="1"/><circle cx="9.5" cy="13.5" r="1"/><circle cx="14.5" cy="13.5" r="1"/>~M2.5 13v3~~M21.5 13v3~', kurve: '~M4 4v16h16~~M7.5 15l3.5-4 3 2.5L19.5 7~', zahnrad: '<circle cx="12" cy="12" r="3"/>~M12 3v3~~M12 18v3~~M3 12h3~~M18 12h3~~M5.6 5.6l2.2 2.2~~M16.2 16.2l2.2 2.2~~M5.6 18.4l2.2-2.2~~M16.2 7.8l2.2-2.2~',
    ordner: '~M3 6h6l2 2.5h10V19H3z~', spielen: '~M7 4.5l12 7.5-12 7.5z~', pause: '~M8 5v14~~M16 5v14~', stopp: '~M6 6h12v12H6z~', stumm: '~M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z~~M16 9.5l5 5~~M21 9.5l-5 5~', rad: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.5"/>~M12 3.5v7~~M12 13.5v7~~M3.5 12h7~~M13.5 12h7~',
    schieben: '~M12 3v18~~M3 12h18~~M9.5 5.5L12 3l2.5 2.5~~M9.5 18.5L12 21l2.5-2.5~~M5.5 9.5L3 12l2.5 2.5~~M18.5 9.5L21 12l-2.5 2.5~', mehr: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', ordnen: '~M4 5h7v6H4z~~M13 5h7v4h-7z~~M13 11h7v8h-7z~~M4 13h7v6H4z~', fenster: '~M3 5h18v14H3z~~M3 9h18~', server: '~M4 4h16v6H4z~~M4 14h16v6H4z~~M7.5 7h1~~M7.5 17h1~', funke: '~M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8z~',
    chat: '~M4 5h16v11H10l-5 4v-4H4z~', uhr: '<circle cx="12" cy="13" r="8"/>~M12 9v4l3 2~~M9.5 2.5h5~', sprecher: '~M9 5a3 3 0 016 0v6a3 3 0 01-6 0z~~M5.5 11a6.5 6.5 0 0013 0~~M12 17.5V21~', stern: '~M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z~', zurueck: '~M4 9h11a5 5 0 010 10h-4~~M8 5L4 9l4 4~', haken: '~M4 12.5l5 5L20 6.5~', runter: '~M6 9l6 6 6-6~'
  };
  E.icon = n => P(I[n] || I.ordner);
  E.farben = { b1: '#6bb8ff', b2: '#ff8fb8', b3: '#4bd0a0', b4: '#c39bff', b5: '#ffb35c', b6: '#ffd84a', b7: '#7fd0ff', b8: '#8fe07a', b9: '#b0b0cc' };
  E.liste = []; E.block = {};
  for (const line of E.text.split('\n')) {
    const p = line.split('|').map(s => s.trim()); if (!/^\d{3}$/.test(p[0])) continue;
    const e = { nr: p[0], wo: p[1], name: p[2] };
    if (p[1][0] === '@') { e.block = p[1].slice(1); e.was = p[3] || ''; e.worte = p[4] || ''; e.neu = +p[5] || 0; e.istBlock = true; E.block[e.block] = e; }
    else { e.worte = p[3] || ''; e.neu = +p[4] || 0; e.sel = p[1].startsWith('x:') ? '[data-xo="' + p[1].slice(2) + '"]' : p[1].startsWith('f:') ? '[data-flag="' + p[1].slice(2) + '"]' : p[1]; }
    E.liste.push(e);
  }
  E.nr = new Map(E.liste.map(e => [e.nr, e]));
  E.sofort = new Set(['115', '116', '117', '123', '414', '520', '531', '572', '637', '802', '804', '805', '907', '921']);      // buttons that may be pressed right in the search result
})();
