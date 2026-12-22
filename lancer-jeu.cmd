@echo off
rem Lance Nine Lines sur http://localhost:8766/ et l'ouvre dans le navigateur par defaut.
rem Fermer cette fenetre arrete le serveur.
cd /d "%~dp0"
start "" "http://localhost:8766/"
python -m http.server 8766 --bind 127.0.0.1
