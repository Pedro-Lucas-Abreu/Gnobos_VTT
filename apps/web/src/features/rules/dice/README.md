# Mesa de dados — preview local

Abra `/src/features/rules/dice/preview.html` no servidor Vite. Configure expressão, propósito, vantagem/desvantagem, visibilidade e preferência. Instantânea mostra imediatamente; dado virtual pode ser clicado ou arrastado/solto, com animação CSS de aproximadamente um segundo e opção de mostrar resultado imediatamente. Respeita preferência de movimento reduzido detectada na montagem.

Troque Aren/Lyria/Mestre para observar as preferências individuais salvas no navegador e o filtro de histórico. A demonstração tem um ledger único em memória; trocar perfil não recria resultados, recarregar página apaga histórico. Não é autorização de rede: todo o estado está no navegador. Não insira rolagens secretas reais.

`DiceTray` é componente reutilizável que recebe identidade, preferência, callback onRoll, contexto inicial e histórico previamente filtrado. O adaptador demo é somente fixture. CORE deve gerir solicitações pendentes e recuperação de confirmação fora do componente e ligar a preferência persistente do usuário a todos os contextos. Integração com combate #39 e outras frentes ainda pendente. Dados poligonais CSS com profundidade simulada, não simulação de física 3D.

Smoke: `DICE_PREVIEW_URL=http://127.0.0.1:5173/src/features/rules/dice/preview.html node apps/web/src/features/rules/dice/preview.smoke.mjs` (CHROMIUM_PATH opcional).
