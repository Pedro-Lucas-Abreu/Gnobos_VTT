# Grimório do personagem — RULES #47

## Benchmark

- DnD Character Sheet Tool, Simon Zweers: https://community.obsidian.md/plugins/dnd-charactersheet e https://github.com/simonzweers/obsidian-dnd-charactersheet (MIT). Referência de fluxo: pesquisa por nome no Open5e sob demanda e detalhes de magia na ficha. Nenhum código, imagem ou interface foi copiado.
- Open5e V2: https://open5e.com/api-docs (busca por endpoint com name__icontains, filtro por documento). Mantida allowlist SRD 5.1 / 2014, atribuição CC BY 4.0 no detalhe. Não incluir documentos não autorizados. O catálogo atual não é a edição 2024 completa.

## Como usar

Abra /src/features/rules/combat/preview.html no Vite. Selecione a ficha e abra Grimório. O mestre pode editar todos os grimórios; jogador simulado, somente Aren. Minhas magias conserva snapshots por ID/origem (dedupe também por nome/alias SRD). Buscar no catálogo abre o mesmo SpellCatalog com filtros, amostra offline/cache/atualização SRD, criação/edit de homebrew. Adicionar guarda a magia no personagem, sem refazer busca a cada uso. Atualizar catálogo não altera snapshots; para atualizar a magia aprendida, remova e adicione a nova versão. Persistência local da fixture (mesmo navegador); não representa campanha multiplayer.

Pesquisa online explícita por nome, até 50 resultados; envie apenas texto buscado, filtro autorizado e parâmetros técnicos. Aliases locais conhecidos são traduzidos para pesquisa em inglês; demais nomes podem precisar de inglês. Resultado parcial é mantido na sessão, nunca sobrescreve o cache completo. Offline funciona com cache/amostra, não catálogo completo. A busca live não foi verificada neste ambiente; testes com respostas sintéticas.

## Conjuração

Abra Conjurar do grimório no turno ativo ou a ficha selecionada. Raio de Fogo SRD 5.1 tem perfil revisado (1d10, escala 5/11/17, ataque contra CA) e Faísca Âmbar é exemplo original (1d6 fogo). Ambos exigem truque sem concentração/área/ritual, conjuração de uma ação e duração instantânea. O mestre pode configurar um efeito explícito de dano de alvo único em homebrew compatível: dados, modificador, tipo de dano, ataque ou salvamento e efeito no sucesso. Não inferimos regra dos campos de texto do catálogo/API. Clique em preparar conjuração, depois use as etapas de ação/dano já existentes. Aplicação GM usa mitigação, ação gasta e IDs vinculados. Salvamento do alvo ainda via GM.

Magias de nível 1–9, área/concentração/ritual, cura, múltiplos alvos e regras não revisadas continuam pesquisáveis e acessíveis em resolução manual. Não há gasto de espaços, nem automação de componentes, LOS, classe/lista de magias permitidas, preparação, nível mínimo de classe, magia como ação bônus e efeitos visuais no mapa. A opção dados livres não conta uma conjuração registrada. Mestre continua adjudicando alcance. Os exemplos antigos de ataques mágicos não estão mais disponíveis no seletor de ação; conjuração automática passa pelo grimório.

CORE deve guardar referência e versão da magia autorizada, validar propriedade e edição, aprovação GM de perfil custom, recursos e intenção, autorizar transferência/projeção por destinatário e fazer transação de custo/rolagens/efeitos. Cache local não é confiável nem autoridade.
