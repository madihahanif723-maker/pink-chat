@echo off
cd /d "%~dp0backend"
if not exist .env copy .env.example .env
echo Make sure MongoDB is running and backend\.env is configured.
call npm run dev
pause
