@echo off
cd /d "%~dp0"
python -m pip install --target "%~dp0.runtime" -r "%~dp0requirements.txt"
if errorlevel 1 pause
