# #19 — mesas persistentes e hospedagem

- Mesas salvas em disco (`DATA_DIR`) e retomadas pelo código por quem já participa; tokens guardados como hash.
- `pnpm start` e `Dockerfile` servem site e multiplayer na mesma porta.
- Limites: identidade presa ao navegador (sem contas nem exportação); um anônimo pode criar mesas até o limite de 200 salvas; uma instância só; imagem Docker não testada.
