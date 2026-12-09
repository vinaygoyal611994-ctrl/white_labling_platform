@echo off
title PDF Platform — Install Dependencies
echo.
echo ================================
echo  Installing PDF Platform
echo ================================
echo.

echo [1/2] Installing Python dependencies...
cd /d %~dp0backend
pip install -r requirements.txt
if errorlevel 1 (
    echo ERROR: Python install failed
    pause
    exit /b 1
)

echo.
echo [2/2] Installing Node.js dependencies...
cd /d %~dp0frontend
npm install
if errorlevel 1 (
    echo ERROR: npm install failed
    pause
    exit /b 1
)

echo.
echo ================================
echo  Installation complete!
echo  Run start.bat to launch the app
echo ================================
pause
