@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" (
 echo Please run setup.cmd first.
 exit /b 1
)
"backend\.venv\Scripts\python.exe" backend\manage.py createsuperuser
if errorlevel 1 exit /b 1
echo Sign in with that username and password at http://127.0.0.1:3000/super
