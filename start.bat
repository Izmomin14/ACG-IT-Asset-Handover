@echo off
cd /d "%~dp0"
pip install flask pymupdf -q
python app.py
pause