# Prévia local do Grimório

Com o monorepo instalado, iniciar Vite apenas para o cliente e acessar a página isolada (não integrada ao menu/sala):

```bash
pnpm --filter @gnobos/web exec vite --host 127.0.0.1 --port 5194 --strictPort
```

URL: http://127.0.0.1:5194/src/features/rules/preview.html

- Busca por nome, alias e texto, filtros combináveis, indicação de origem/edição, detalhes da magia; seis resumos SRD em PT/EN e quatro exemplos originais funcionam offline.
- Atualizar SRD: contato explícito com Open5e V2, filtra só SRD 5.1, atualiza cache local se o carregamento completo validar; sem internet, preserva cache ou amostra. Nenhuma consulta automática ao abrir.
- Nova magia: editor, dados serializáveis e efeito visual separado (demonstração CSS original de projétil, raio, círculo e explosão; respeita preferência por movimento reduzido). Homebrew pode ser editado, persiste apenas no navegador.
- Sem permissão real de mestre no preview; não disponibilizar edição na mesa até integração do CORE. Sem fichas, conjuração sincronizada ou resolução automática.

Testes:
```bash
node --test packages/rules/test/*.test.ts
pnpm typecheck
# Com Vite em execução e Chromium instalado via Playwright:
node apps/web/src/features/rules/preview.smoke.mjs
# Ou usar Chromium disponível: CHROMIUM_PATH=/caminho/chromium node .../preview.smoke.mjs
```

O smoke usa rota offline simulada, verifica busca/filtro, criação e edição local, recarregamento e fallback; não utiliza a API real. Veja fontes/atribuição em [SOURCES](../../../../../packages/rules/src/SOURCES.md).
