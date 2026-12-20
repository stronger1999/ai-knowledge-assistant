@echo off
setlocal
cd /d "%~dp0" || goto fail
if exist "frontend\out\index.html" goto runtime
echo Building the web interface from source. Node.js 24 is required for this step.
cd frontend || goto fail
call npm.cmd ci || goto fail
set "SARIO_EXPORT=1"
call npm.cmd run build || goto fail
cd ..
:runtime
cd backend || goto fail
if exist ".venv\Scripts\python.exe" goto deps
py -3.12 -m venv .venv
if errorlevel 1 python -m venv .venv
if not exist ".venv\Scripts\python.exe" goto fail
:deps
fc /b requirements.txt .venv\installed.txt >nul 2>&1
if not errorlevel 1 goto serve
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
copy /y requirements.txt .venv\installed.txt >nul
:serve
echo Open http://127.0.0.1:8000 when the server is ready. Press Ctrl+C to stop.
.venv\Scripts\python.exe -m uvicorn website:app --host 127.0.0.1 --port 8000
if errorlevel 1 goto fail
exit /b 0
:fail
echo Startup failed. Check the message above. Use Python 3.12 and extract the whole ZIP first.
pause
exit /b 1
