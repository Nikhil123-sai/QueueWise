@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" goto missing
if not exist "frontend\node_modules\.bin\vite.cmd" goto missing
set "PY=backend\.venv\Scripts\python.exe"
"%PY%" backend\manage.py check || goto fail
"%PY%" backend\manage.py makemigrations --check --dry-run || goto fail
"%PY%" backend\manage.py migrate --check || goto fail
pushd backend
".venv\Scripts\python.exe" manage.py test || goto fail
popd
pushd frontend
call npm run lint || goto fail
call npm test || goto fail
call npm run build || goto fail
popd
echo All automated verification commands passed. Live browser testing is still required.
exit /b 0
:missing
echo Run setup.cmd first to install dependencies.
exit /b 1
:fail
echo Verification failed. Review the error above.
exit /b 1
