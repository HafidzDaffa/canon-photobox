@echo off
title Photobox Studio Server
cd /d "%~dp0"
echo ==========================================================
echo   MEMULAI APLIKASI PHOTOBOX STUDIO...
echo ==========================================================
node server.js --kiosk
pause

