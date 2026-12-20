@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1 || goto :prereqs
where npm.cmd >nul 2>&1 || goto :prereqs
if not exist "backend\.venv\Scripts\python.exe" (
  py -3.12 -m venv backend\.venv || goto :prereqs
)
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt || goto :failed
cd frontend
if not exist node_modules\.bin\next.cmd call npm.cmd ci
if errorlevel 1 goto :failed
call npm.cmd run build || goto :failed
cd ..\backend
start "Folio API" ".venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 8000
cd ..\frontend
echo Open http://127.0.0.1:3000 when the two servers are ready.
call npm.cmd start -- -H 127.0.0.1
exit /b
:prereqs
echo Install Python 3.12 with the py launcher and Node.js 24 first.
:failed
echo Setup stopped. Check the message above.
pause
exit /b 1
