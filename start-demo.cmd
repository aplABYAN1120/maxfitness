@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0"
call npx vite --mode demo --port 5174 --strictPort
