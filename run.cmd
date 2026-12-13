@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" goto install
if not exist "frontend\node_modules\.bin\vite.cmd" goto install
if not exist "backend\db.sqlite3" goto install
if not exist ".setup-complete" goto install
goto launch
:install
call setup.cmd
if errorlevel 1 exit /b 1
:launch
call start.cmd
