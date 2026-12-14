@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo This offline launcher needs Node.js 22.12 or later.
  pause
  exit /b 1
)
node serve.mjs --open
if errorlevel 1 pause
