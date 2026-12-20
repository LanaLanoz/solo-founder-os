@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo [*] Stopping Solo Founder OS dev server...

rem Kill Next/npm dev processes and whatever listens on port 3000.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$k=0; Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'next.*dev|start-server\.js|npm-cli\.js.*run dev' } | ForEach-Object { Write-Host ('    Killing PID ' + $_.ProcessId); Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; $k++ }; Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = $_.OwningProcess; if ($p -and $p -ne 0) { Write-Host ('    Killing PID ' + $p + ' on port 3000'); Stop-Process -Id $p -Force -ErrorAction SilentlyContinue; $k++ } }; if ($k -eq 0) { Write-Host '    Server is not running.' }"

echo [*] Done.
echo.
pause
