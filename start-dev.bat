@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ==========================================
echo   Solo Founder OS - dev server
echo   http://localhost:3000
echo ==========================================
echo.

rem --- Check if port 3000 is already in use ---
netstat -ano | findstr ":3000" | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  echo [!] Port 3000 is already in use.
  echo     Stop the running server first: stop-dev.bat
  echo.
  pause
  exit /b 1
)

rem --- Install dependencies if node_modules is missing ---
if not exist "node_modules" (
  echo [*] node_modules not found - running npm install...
  call npm install
  if errorlevel 1 (
    echo [x] npm install failed.
    pause
    exit /b 1
  )
)

echo [*] Starting npm run dev...
echo     Press Ctrl+C to stop, or run stop-dev.bat in another window.
echo.
call npm run dev

echo.
echo [*] Server stopped.
pause
