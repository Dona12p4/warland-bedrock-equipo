@echo off
cd /d "%~dp0"
if /i "%~1"=="/servidor" (
  node scripts\report.mjs
) else (
  python -X utf8 scripts\warland_excel.py
)
set "result=%errorlevel%"
pause
exit /b %result%
