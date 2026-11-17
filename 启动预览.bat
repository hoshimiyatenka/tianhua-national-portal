@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 goto NOPYTHON
echo Starting local preview at http://127.0.0.1:8080/
start "Portal Server" /min cmd /c "python -m http.server 8080"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8080/"
echo.
echo The server runs in a minimized window. Close it to stop the preview.
goto DONE
:NOPYTHON
echo Python was not found in PATH.
echo You can still open index.html directly with a double click.
pause
goto DONE
:DONE
echo Done.
pause
