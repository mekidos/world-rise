@echo off
rem Starts World Rise. A new version that was built while the game was running (folder dist-next) is put in place first.
rem Every step is checked. If one fails, the previous state is restored and the existing version is started: nothing is deleted before the change has worked.
cd /d "%~dp0"
tasklist /fi "imagename eq WorldRise.exe" | find /i "WorldRise.exe" >nul
if not errorlevel 1 (
  echo Das Spiel laeuft schon. Erst beenden, dann diese Datei erneut starten.
  pause
  exit /b
)
if not exist "dist-next\WorldRise-win32-x64\WorldRise.exe" goto start
echo Neue Version wird eingesetzt ...
set "HAD_PREV="
if exist "dist-old" (
  if exist "dist-old-prev" rmdir /s /q "dist-old-prev" 2>nul
  if exist "dist-old-prev" goto fail_early
  move "dist-old" "dist-old-prev" >nul
  if errorlevel 1 goto fail_early
  set "HAD_PREV=1"
)
if exist "dist\WorldRise-win32-x64" (
  move "dist\WorldRise-win32-x64" "dist-old" >nul
  if errorlevel 1 goto fail_old
)
move "dist-next\WorldRise-win32-x64" "dist\WorldRise-win32-x64" >nul
if errorlevel 1 goto fail_new
rem success: only now the leftovers are removed
rmdir /s /q "dist-old-prev" 2>nul
rmdir /s /q "dist-next" 2>nul
goto start

:fail_new
echo FEHLER: Die neue Version konnte nicht eingesetzt werden. Die bisherige Version wird wiederhergestellt.
if exist "dist-old" (
  if not exist "dist\WorldRise-win32-x64" move "dist-old" "dist\WorldRise-win32-x64" >nul
)
if defined HAD_PREV if exist "dist-old-prev" if not exist "dist-old" move "dist-old-prev" "dist-old" >nul
echo Die neue Version bleibt im Ordner dist-next und wird beim naechsten Start erneut versucht.
goto start

:fail_old
echo FEHLER: Die bisherige Version liess sich nicht zur Seite legen (ist sie noch in Benutzung?). Es bleibt alles, wie es war.
if defined HAD_PREV if exist "dist-old-prev" if not exist "dist-old" move "dist-old-prev" "dist-old" >nul
goto start

:fail_early
echo FEHLER: Die alte Sicherung (dist-old) liess sich nicht zur Seite legen. Es bleibt alles, wie es war.
goto start

:start
if defined WR_NOSTART exit /b 0
start "" "dist\WorldRise-win32-x64\WorldRise.exe"
