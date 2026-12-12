@echo off
setlocal
cd /d "%~dp0"
set "ICON_PYTHON="
set "ICON_FALLBACK="
call :check "%~dp0.venv\Scripts\python.exe"
for /f "delims=" %%P in ('where.exe python.exe 2^>nul') do call :check "%%P"
for /d %%P in ("%LocalAppData%\Programs\Python\Python3*") do call :check "%%P\python.exe"
call :check "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if not defined ICON_PYTHON set "ICON_PYTHON=%ICON_FALLBACK%"
if not defined ICON_PYTHON (
    echo No se encontro una instalacion funcional de Python 3.9 o superior.
    pause
    exit /b 1
)
if /i "%~1"=="--install" (
    "%ICON_PYTHON%" -m pip install --target "%~dp0.runtime" -r "%~dp0requirements.txt"
) else (
    for %%P in ("%ICON_PYTHON%") do if exist "%%~dpPpythonw.exe" (
        start "" /b "%%~dpPpythonw.exe" "%~dp0server.py" --open
        exit /b
    )
    "%ICON_PYTHON%" "%~dp0server.py" --open
)
if errorlevel 1 (
    pause
    exit /b 1
)
exit /b 0

:check
if defined ICON_PYTHON exit /b
if not exist "%~1" exit /b
if /i "%~dp1"=="%LOCALAPPDATA%\Microsoft\WindowsApps\" exit /b
"%~1" -I -B -S -c "import sys, ssl, http.server, importlib.machinery as m; assert sys.version_info >= (3,9); sys.exit(0 if m.PathFinder.find_spec('_imaging',['.runtime/PIL']) else 2)" >nul 2>nul
if "%errorlevel%"=="0" (
    set "ICON_PYTHON=%~1"
) else if "%errorlevel%"=="2" if not defined ICON_FALLBACK set "ICON_FALLBACK=%~1"
exit /b
