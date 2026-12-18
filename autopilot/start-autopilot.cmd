@echo off
rem Clip Studio + Autopilot: starts the dashboard on http://localhost:8787 and the autopilot inside it.
rem install-startup.ps1 registers this file to run every time you log on to Windows.
setlocal
cd /d "%~dp0.."
if not exist dashboard\data mkdir dashboard\data
set LOG=dashboard\data\autopilot.log
echo ==== %date% %time% start >> %LOG%
if not exist node_modules call npm install >> %LOG% 2>&1
if not exist dashboard\node_modules (pushd dashboard & call npm install >> ..\%LOG% 2>&1 & popd)
rem rebuild the web pages every start so code updates (git pull) show up
pushd dashboard & call npm run build >> ..\%LOG% 2>&1 & popd
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 10; Start-Process 'http://localhost:8787/#/autopilot'"
pushd dashboard
call npx tsx server/index.ts >> ..\%LOG% 2>&1
popd
