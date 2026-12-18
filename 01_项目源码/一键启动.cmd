@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18+ is required. Please install Node.js and try again.
  pause
  exit /b 1
)
node server.cjs --open
set "TUNTUN_EXIT=%errorlevel%"
if not "%TUNTUN_EXIT%"=="0" if not "%TUNTUN_NO_OPEN%"=="1" pause
exit /b %TUNTUN_EXIT%
