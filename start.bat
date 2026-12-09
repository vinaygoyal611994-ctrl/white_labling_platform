@echo off
title PDF WhiteLabel Platform
echo.
echo  ================================
echo   PDF White-Label Platform
echo  ================================
echo.
echo  Starting backend (FastAPI on :8000) ...
start "PDF Backend" cmd /k "cd /d %~dp0backend && python -m uvicorn app.main:app --reload --port 8000"

echo  Waiting 3 seconds for backend to start...
timeout /t 3 /nobreak >nul

echo  Starting frontend (Next.js on :3000) ...
start "PDF Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo  Platform running!
echo.
echo  Open your browser at:
echo    http://localhost:3000
echo.
echo  API docs at:
echo    http://localhost:8000/docs
echo.
pause
