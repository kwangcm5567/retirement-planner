@echo off
setlocal enabledelayedexpansion
title Retirement Planner Launcher
echo.
echo  ================================
echo    Retirement Planner Launcher
echo  ================================
echo.

:: Verify WSL is installed
where wsl >nul 2>&1
if errorlevel 1 (
    echo ERROR: WSL not found. Please install Windows Subsystem for Linux.
    pause & exit /b 1
)

:: Write the port-finder script to a temp file first.
:: Reason: for /f ('command') does paren-counting in CMD, so any ) inside the
:: inline command (e.g. from $((p+1)) or while (...)) closes the in() early and
:: leaves PORT undefined. Running 'wsl bash /tmp/rp_port.sh' has zero parens.
echo Scanning for an available port...
wsl bash -c "printf 'p=3000\nwhile (echo > /dev/tcp/127.0.0.1/$p) 2>/dev/null; do\n  p=$((p+1))\ndone\necho $p\n' > /tmp/rp_port.sh"
for /f %%P in ('wsl bash /tmp/rp_port.sh') do set PORT=%%P

if not defined PORT (
    echo ERROR: Could not determine an available port.
    pause & exit /b 1
)
echo Port %PORT% is available.
echo.

:: Launch the dev server in a new window.
:: bash -lc (login shell) ensures nvm/npm are on PATH.
:: PORT env var avoids -- --port, which WSL intercepts as its own flag separator.
echo Starting Next.js dev server...
start "Retirement Planner  [port %PORT%]" wsl bash -lc "cd '/mnt/c/Users/kcm-s/Documents/Project Folder/retirement-planner' && PORT=%PORT% npm run dev"

:: Poll using WSL bash -- PowerShell TcpClient cannot cross the WSL2 network
:: boundary, so it always reports ports as free even when WSL is using them.
:: A standalone wsl bash -c "(...)" has no for /f paren issue.
echo Waiting for server to be ready...
set TRIES=0
:poll
set /a TRIES+=1
if %TRIES% gtr 60 (
    echo.
    echo WARNING: Server did not respond within 120 seconds.
    echo Check the server window for errors, then visit http://localhost:%PORT%
    pause & exit /b 1
)
wsl bash -c "(echo > /dev/tcp/127.0.0.1/%PORT%) 2>/dev/null"
if errorlevel 1 (
    timeout /t 2 /nobreak >nul
    goto poll
)

:: Open default browser
start http://localhost:%PORT%
echo.
echo  ================================
echo    http://localhost:%PORT%
echo    Close the server window to stop.
echo  ================================
echo.
pause
