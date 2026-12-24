# Issue #4 — catálogo de magias

- Modelo de magias v1 com edição e proveniência, busca PT/EN (amostra) e filtros de nível, classe, escola, edição, concentração, ritual e origem; homebrew validado.
- Adaptador Open5e V2, allowlist SRD 5.1 e edição 2014, sem misturar catálogos; cache local validado e fallback rotulado.
- Preview React isolado: busca, detalhes, criação/edição homebrew, persistência local, visual cosmético com quatro formas simples e cor.
- Cinco testes puros novos; typecheck e build isolado aprovados. Smoke Chromium aprovado com API mockada/offline. `pnpm test` e `pnpm build` aprovados no checkout local com base CORE anterior, CI remota pendente. Documentação de fontes/licença.
- Pendente teste live da API, revisão independente, aprovação real do mestre e integração multiplayer em PR posterior.
