@echo off
setlocal
cd /d "%~dp0"
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 with SQLite is required.
  pause
  exit /b 1
)
node server.cjs --open
set "TUNTUN_EXIT=%errorlevel%"
if not "%TUNTUN_EXIT%"=="0" if not "%TUNTUN_NO_OPEN%"=="1" pause
exit /b %TUNTUN_EXIT%
