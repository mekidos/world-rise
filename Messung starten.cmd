@echo off
rem Messprogramm: misst, wie fluessig World Rise laeuft (allein, mit Sprachserver, mit Sprachserver unter Last). Dauert etwa 6 Minuten.
rem Vorher das Spiel und andere Grafikprogramme schliessen. Das Ergebnis steht im Ordner "messung".
cd /d "%~dp0"
node tools\bench.js %*
echo.
pause
