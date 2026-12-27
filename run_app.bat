@echo off
title Personal Expense ^& Budget Tracker
cd /d "%~dp0"

echo ==============================================
echo   Personal Expense ^& Budget Tracker
echo ==============================================
echo.

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Please install Python 3 from https://www.python.org/downloads/
    echo and check "Add Python to PATH" during installation.
    pause
    exit /b 1
)

python -c "import flask" >nul 2>nul
if errorlevel 1 (
    echo Installing Flask...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Could not install Flask.
        pause
        exit /b 1
    )
)

echo Opening http://127.0.0.1:5000 in your browser...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:5000"

echo Starting server... (Close this window to stop the app)
echo.
python app.py
pause
