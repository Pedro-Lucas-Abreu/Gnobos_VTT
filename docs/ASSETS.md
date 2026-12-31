# Referências, bibliotecas e assets candidatos

Lista de pesquisa, não dependências já instaladas. Antes de incorporar: verificar repositório, release, licença de código e licença de cada asset, autoria, atribuição e compatibilidade visual. Não importar assets de licença incerta; registrar versão/hash e créditos em manifesto.

| Fonte | Uso pretendido | Licença declarada / ressalva |
| --- | --- | --- |
| [Atlas VTT](https://github.com/atlas-vtt/atlas-vtt) e [guias](https://atlas-vtt.dev/docs) | Referência conceitual de cenas, fog, notas, pins, paredes, encontros | AGPL-3.0 no código; não fazer fork nem copiar UI ou assets |
| [Phaser](https://phaser.io/) | Renderização, animação, tilemap | Verificar release/licença antes de fixar |
| [Colyseus](https://github.com/colyseus/colyseus) | Autoridade e sincronização multiplayer | MIT declarado; confirmar módulos usados |
| [ROT.js](https://github.com/ondras/rot.js) | Layouts procedurais e campo de visão | BSD-3-Clause |
| [Tiled](https://www.mapeditor.org/) e [LDtk](https://ldtk.io/) | Importação de mapas e camadas; ferramentas externas | Projetos open source; não embutir código sem revisão |
| [Universal VTT](https://dungeondraft-encyclopaedia.gitbook.io/guide/final-steps/exporting-your-map/universal-vtt) | Intercâmbio de imagem, linhas de visão, portas, escala e luz | Verificar variante do esquema; arte pertence ao autor |
| [One Page Dungeon](https://watabou.itch.io/one-page-dungeon) | Layouts externos | Autor permite uso de imagens geradas; código não presumido aberto |
| [Universal LPC Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator) / [teste](https://liberatedpixelcup.github.io/Universal-LPC-Spritesheet-Character-Generator/) | Criador modular, animações e metadados | Código GPL-3.0; arquivos individuais CC0/CC BY/CC BY-SA/OGA-BY/GPL. Filtrar licenças e preservar créditos; não incorporar código GPL sem decisão explícita sobre licença do projeto |
| [LPC Assets](https://github.com/OpenGameArt/LiberatedPixelCup) | Terrenos e sprites compatíveis | CC BY-SA 3.0/GPL 3.0 conforme fonte |
| [Voxel Dungeon](https://colefoster.itch.io/voxel-dungeon-pack) | Dungeons, criaturas e efeitos 16/32 px | CC0 anunciado pelo autor |
| [Puny Dungeon](https://merchant-shade.itch.io/16x16-puny-dungeon) | Terreno, chaves, portas, armadilhas e exemplos Tiled | Descrição CC0 e metadados CC BY 4.0 divergem; bloquear até verificar arquivo |
| [Foozle Pixel Magic](https://foozlecc.itch.io/pixel-magic-sprite-effects) | Animações de feitiços 32 px | CC0 anunciado |
| [Spellspark Free](https://khurdbeen.itch.io/spellspark-free) | Efeitos básicos reutilizáveis | CC0 anunciado para pacote gratuito |
| [HoaKit Pixel VFX](https://hoakit.itch.io/pixel-vfx-pack) | Catálogo adicional de efeitos | CC0 anunciado para Standard |
| [OpenGameArt](https://opengameart.org/) / [Kenney](https://kenney.nl/assets) | Busca de arte complementar | Licença por pacote/arquivo |
| [Open5e API V2](https://api.open5e.com/v2/) / [código](https://github.com/open5e/open5e-api) | Magias, criaturas e equipamentos abertos | Licença por documento/conteúdo; API não garante autorização irrestrita |
| [D&D SRD](https://www.dndbeyond.com/srd) | Regras e conteúdo autorizado da edição definida | CC BY 4.0 nas versões correspondentes; atribuição exigida |

## Política de produção

Arte pode ser CC0, CC BY e, se aplicável, CC BY-SA com redistribuição da arte derivada e obrigações cumpridas. Não misturar licenças de forma incompatível. Sem música ou assets comerciais não autorizados. Manter catálogo de fontes e créditos acessível. Não usar nomes visuais/logos proprietários como identidade do Gnobos. A licença MIT existente cobre o código próprio, não altera licenças de terceiros. A decisão sobre licenças futuras e distribuição pública cabe ao proprietário.

Validar escala dos tiles, composição e cobertura de espécies/armas/animações antes de fechar a direção visual. Não confundir preview ou listagem online com asset instalado e testado.

## Fontes da interface

- Alegreya e Alegreya Sans, de Juan Pablo del Peral (Huerta Tipográfica), licença SIL Open Font License 1.1. Servidas localmente pelos pacotes `@fontsource/alegreya` e `@fontsource/alegreya-sans` 6.x.
- Ícones do menu da mesa: desenhados para este projeto (`apps/web/src/core/icons.tsx`).
