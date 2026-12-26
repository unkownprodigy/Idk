@echo off
title Rearbound server
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles(x86)%\cloudflared;%ProgramFiles%\cloudflared;%LOCALAPPDATA%\Microsoft\WinGet\Links"

where node >nul 2>nul
if not errorlevel 1 goto haveNode
echo.
echo   This needs Node.js, a free program. It only has to be installed once.
choice /c YN /m "  Install it now"
if errorlevel 2 goto end
winget install --id OpenJS.NodeJS.LTS -e
where node >nul 2>nul
if not errorlevel 1 goto haveNode
echo.
echo   Node.js is not ready yet. Close this window and start it again.
echo   If that does not help, get it from https://nodejs.org
goto end

:haveNode
echo.
echo   Who is playing?
echo     1  Friends on my Wi-Fi
echo     2  Friends anywhere (makes a public link to the game on this PC)
choice /c 12 /m "  Choose"
if errorlevel 2 goto anywhere
start "" /min cmd /c "timeout /t 3 >nul & start http://localhost:8080"
node server.mjs
goto end

:anywhere
where cloudflared >nul 2>nul
if not errorlevel 1 goto share
echo.
echo   The link needs cloudflared, a free program from Cloudflare. No account needed.
choice /c YN /m "  Install it now"
if errorlevel 2 goto end
winget install --id Cloudflare.cloudflared -e

:share
start "" /min cmd /c "timeout /t 3 >nul & start http://localhost:8080"
node server.mjs --share

:end
echo.
pause
