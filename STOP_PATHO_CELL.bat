@echo off
title PathoCell AI - Stop Services
cd /d "%~dp0"

echo ========================================================================
echo               Shutting Down PathoCell AI Services...
echo ========================================================================
echo.

powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8000,5173 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1

echo [OK] Backend (Port 8000) and Frontend (Port 5173) have been stopped.
echo.
echo ========================================================================
echo               All PathoCell AI servers are stopped.
echo ========================================================================
timeout /t 3
exit /b 0

