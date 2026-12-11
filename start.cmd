@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" goto setup
if not exist "frontend\node_modules\.bin\vite.cmd" goto setup
start "QueueWise Django" /D "%~dp0backend" cmd /k ".venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000"
start "QueueWise React" /D "%~dp0frontend" cmd /k "npm run dev"
echo Open http://127.0.0.1:3000 when both servers are ready.
exit /b 0
:setup
echo Run setup.cmd first.
pause
exit /b 1
