@echo off
setlocal
cd /d "%~dp0"
if exist ".setup-complete" del /q ".setup-complete"
where python >nul 2>&1 || (echo Install Python 3.12 or 3.13 with PATH enabled. & goto fail)
where npm >nul 2>&1 || (echo Install Node.js 24 LTS and reopen the terminal. & goto fail)
if not exist "backend\.venv\Scripts\python.exe" python -m venv backend\.venv
if not exist "backend\.venv\Scripts\python.exe" goto fail
set "PY=backend\.venv\Scripts\python.exe"
"%PY%" -m pip install -r backend\requirements.txt || goto fail
"%PY%" backend\manage.py migrate --noinput || goto fail
"%PY%" backend\manage.py seed_demo || goto fail
pushd backend
".venv\Scripts\python.exe" manage.py test || goto fail
popd
pushd frontend
call npm ci --no-audit --no-fund || goto fail
call npm run lint || goto fail
call npm test || goto fail
call npm run build || goto fail
popd
type nul > ".setup-complete"
echo Setup complete. Run start.cmd to launch QueueWise.
exit /b 0
:fail
echo Setup stopped. Check the error above, then rerun setup.cmd.
pause
exit /b 1
