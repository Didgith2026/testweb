@echo off
chcp 65001 >nul
title TESTWEB - serveur local
cd /d "%~dp0"
echo.
echo   TESTWEB : tests de certification (Annexe 3, 4, 5, R457, NT24)
echo   Adresse sur ce PC :  http://localhost:8768
echo   (fermez cette fenetre pour arreter le serveur)
echo.
start "" http://localhost:8768
where python >nul 2>&1 && (python -m http.server 8768) || (py -m http.server 8768)
pause
