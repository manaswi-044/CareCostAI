@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js 20+ is required to run CareCostAI + CarePilot.
  echo Install it from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo Created .env from .env.example.
    echo Add your GEMINI_API_KEY to .env before using CarePilot!
    echo.
  )
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if %errorlevel% neq 0 (
    pause
    exit /b %errorlevel%
  )
)

echo Starting CareCostAI + CarePilot at http://localhost:8080 ...
call npm start
pause
