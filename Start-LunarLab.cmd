@echo off
setlocal
echo Starting Lunar Suit Charge Lab...
echo This window shows setup and server messages. Ctrl+C stops the owned server.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-LunarLab.ps1" %*
if errorlevel 1 pause
