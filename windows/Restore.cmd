@echo off
setlocal
powershell.exe -NoProfile -File "%~dp0Manage.ps1" -Mode Restore
if errorlevel 1 (pause & exit /b 1)
pause
