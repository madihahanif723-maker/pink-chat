@echo off
cd /d "%~dp0backend"
echo Installing backend packages...
call npm install
if errorlevel 1 goto failed
cd /d "%~dp0frontend"
echo Installing frontend packages...
call npm install
if errorlevel 1 goto failed
echo.
echo All packages installed. Read INSTALL_ROMAN_URDU.txt before starting the app.
pause
exit /b 0
:failed
echo Installation failed. Check your internet connection and Node.js installation.
pause
exit /b 1
