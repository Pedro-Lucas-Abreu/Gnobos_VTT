# Handoff — CHAR
- Issue: [#3](https://github.com/Pedro-Lucas-Abreu/Gnobos_VTT/issues/3)
- Branch: `work/characters/3-creator`
- Estado: EM ANDAMENTO
- Sessão: CHAR-20261224-C (retomada autorizada; checkpoint recuperado)
- Atualizado: 2026-12-24 (America/Sao_Paulo)
- Base da main: `0b4e83f1923d1179d3779a662e3d4b43dc4dcb58`
- Checkpoint: modelo, composição e testes (ver commit de checkpoint).
- Arquivos: packages/world/src/characters, packages/world/test/characters-appearance.test.ts; UI independente no próximo checkpoint.
## Feito
- Aparência cosmética versionada, seis espécies visuais, quatro cabelos, quatro vestimentas, cinco armas, quatro acessórios, quatro cores. Composição original determinística 32x32 e idle/walk em quatro direções.
- Manifesto de PNG estático ou grade; template de linhas e LPC clássico; valida estrutura PNG, dimensões, quadros/FPS e créditos. A decodificação real ficará com o navegador.
- Não há sincronização nem efeito mecânico de equipamentos.
## Testes
- node --test packages/world/test/characters-appearance.test.ts: 7 aprovados.
## Próximo passo
- React canvas de preview, importação local, exportar/restaurar JSON, validação por decodificação e teste em navegador. Consolidar inventário de fontes e licença.
