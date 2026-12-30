@echo off
cd /d "%~dp0"
chcp 65001 >nul
set "PYTHONNOUSERSITE=1"
set "PYTHONPATH="
set "PYTHONHOME="
set "HF_HUB_OFFLINE=1"
set "HF_HUB_DISABLE_TELEMETRY=1"
set "TIMM_FUSED_ATTN=1"
set "PY=.venv\Scripts\python.exe"
if exist runtime\python.exe set "PY=runtime\python.exe"
echo SelfiePreference v3 - Starting local service...
"%PY%" -B -X utf8 src\v3_server.py
if errorlevel 1 pause
