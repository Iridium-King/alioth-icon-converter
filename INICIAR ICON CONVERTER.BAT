@echo off
cd /d "%~dp0"
where pythonw >nul 2>nul
if not errorlevel 1 (
    start "" /b pythonw "%~dp0server.py" --open
    exit /b
)
where pyw >nul 2>nul
if not errorlevel 1 (
    start "" /b pyw -3 "%~dp0server.py" --open
    exit /b
)
python "%~dp0server.py" --open
if errorlevel 1 pause
