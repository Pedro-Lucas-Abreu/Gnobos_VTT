@echo off
rem Gnobos VTT: liga o servidor do mestre no Windows. Requer Node.js 24 e Tailscale.
cd /d "%~dp0"
set "PNPM=npx --yes pnpm@11.25.0"
call %PNPM% install --frozen-lockfile || goto erro
call %PNPM% build || goto erro
if not defined TABLE_PASSWORD set /p "TABLE_PASSWORD=Senha para criar mesas: "
set "NODE_ENV=production"
rem Fora da pasta do projeto, para atualizar o jogo sem perder as mesas.
set "DATA_DIR=%USERPROFILE%\GnobosMesas"
start "Gnobos - endereco para os amigos" cmd /k tailscale funnel 2567
echo.
echo Deixe as duas janelas abertas durante a sessao.
node apps\server\src\main.ts
:erro
pause
