# CHAR — aparência independente

Prévia de desenvolvimento: `cd apps/web && pnpm exec vite --port 5191`, depois http://127.0.0.1:5191/src/features/characters/preview.html. Build isolado: `pnpm --filter @gnobos/web exec vite build --config src/features/characters/vite.preview.config.ts`. O artefato fica sob dist/characters-preview; não altera o entrypoint da mesa.

Teste: com servidor de prévia ativo, `node apps/web/src/features/characters/preview-test.mjs` (opcional CHROMIUM_PATH, CHAR_PREVIEW_URL, CHAR_SCREENSHOT). Requer Chromium instalado pelo Playwright ou caminho de executável próprio.

## Uso
- Crie visual com 6 espécies, 4 cabelos, 4 vestimentas, 5 armas e 4 acessórios. As quatro cores são editáveis. As opções são estéticas e não alteram regras.
- Repouso/caminhada e 4 direções são prévias; movimento de sessão por clique depende de integração CORE.
- PNG local estático, grade exata de 1 ou 4 linhas (ordem sul, oeste, leste, norte; até 32 quadros de caminhada por linha), ou LPC clássico, quadros 64x64 e linhas 8–11 (norte, oeste, sul, leste). Repouso importado usa o primeiro quadro da caminhada. Spritesheet de formato variável ou armas LPC com quadro maior podem exigir recorte/conversão externa; sem fingir compatibilidade universal.
- Arquivo PNG até 1 MiB e 2048 px/lado; JSON de aparência versionado inclui imagem e manifesto, até 1,5 milhão de caracteres. PNG validado estruturalmente no domínio e decodificado de fato pelo navegador. O limite e a decodificação não equivalem à futura validação do servidor.
- Créditos/licença são mantidos no arquivo; só use material que tem autorização para importar e compartilhar.
- Nenhum armazenamento persistente ou envio à mesa nesta tarefa; use o botão Salvar aparência.

## Inventário e referências

| Origem | Uso | Licença e decisão |
|---|---|---|
| `packages/world/src/characters/pixels.ts` | Geometria original desenhada por código; catálogo novo da própria feature. | MIT do projeto; não depende de arte externa. |
| [Universal LPC Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator) | Gerador externo, apenas link e compatibilidade com sprite clássico importado pelo usuário. | Código GPL-3.0 declarado. Licença/autoria dos arquivos de arte variam (CC0, CC BY, CC BY-SA, OGA-BY, GPL); preserve créditos exportados e confirme termos antes de redistribuir. Nenhum código ou asset LPC foi incorporado ao repositório. |
| [Roll20, imagens de personagem/token](https://help.roll20.net/) | Benchmark conceitual: selecionar/atribuir imagem. | Não incorporado. Interface própria. |

Sem arquivos PNG de terceiros, sem dependência adicional e sem cópia de estética de outro VTT. Testes geram fixtures originais.

## Para a integração CORE (proposta)
- `packages/world/src/characters/ref.ts`: `toAppearanceRef` / `fromAppearanceRef` produzem e validam `{schemaVersion: 1, appearanceId}`, o mesmo formato de `AppearanceRefV1` da candidata #19. O id leva só opções do catálogo e cores (até 96 caracteres).
- Servidor: receber o ref do próprio jogador, validar com `fromAppearanceRef`, gravar no avatar da sessão autenticada e publicar somente o id canônico. Ignorar identidade enviada pelo cliente.
- Cliente: `createCompositionCache().frame(aparência, direção, movimento, tempo)` devolve os retângulos 32x32 do quadro, reaproveitados entre avatares iguais.
- Sprites PNG importados ficam fora: exigem decodificação e limites no servidor, além de armazenamento.
