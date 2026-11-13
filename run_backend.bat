@echo off
cd /d "%~dp0backend"
echo ========================================================
echo Starting FarmBuddy AI ML Backend (Port 8000)...
echo ========================================================
py main.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Backend stopped with error. Press any key to exit.
    pause
)
