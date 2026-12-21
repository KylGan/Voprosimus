@echo off
setlocal
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=8765"

where py >nul 2>nul
if errorlevel 1 (
  echo Python Launcher (py) was not found. Install Python 3 and try again.
  pause
  exit /b 1
)

netstat -ano -p tcp | findstr /R /C:":%PORT% .*LISTENING" >nul
if not errorlevel 1 (
  set "PORT=8766"
  netstat -ano -p tcp | findstr /R /C:":8766 .*LISTENING" >nul
  if not errorlevel 1 goto PORTS_BUSY
)

start "" /b py -3 tools\open_game_after_server.py %HOST% %PORT%
py -3 -m http.server %PORT% --bind %HOST%
exit /b %errorlevel%

:PORTS_BUSY
echo Ports 8765 and 8766 are already in use. Close the processes using one of them and retry.
echo The browser tab was not opened.
pause
exit /b 1
