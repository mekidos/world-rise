@echo off
rem Starts World Rise. A new version that was built while the game was running (folder dist-next) is put in place first.
cd /d "%~dp0"
tasklist /fi "imagename eq WorldRise.exe" | find /i "WorldRise.exe" >nul
if not errorlevel 1 (
  echo Das Spiel laeuft schon. Erst beenden, dann diese Datei erneut starten.
  pause
  exit /b
)
if exist "dist-next\WorldRise-win32-x64\WorldRise.exe" (
  echo Neue Version wird eingesetzt ...
  rmdir /s /q "dist-old" 2>nul
  if exist "dist\WorldRise-win32-x64" move "dist\WorldRise-win32-x64" "dist-old" >nul
  move "dist-next\WorldRise-win32-x64" "dist\WorldRise-win32-x64" >nul
  rmdir /s /q "dist-next" 2>nul
)
start "" "dist\WorldRise-win32-x64\WorldRise.exe"
