@echo off
cd /d "%~dp0server"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer from https://nodejs.org and try again.
  pause
  exit /b 1
)
if not exist .env (
  copy .env.example .env >nul
  echo Paste your school API key after OPENAI_API_KEY=, save and close Notepad.
  start /wait notepad .env
)
node --env-file=.env index.mjs
pause
