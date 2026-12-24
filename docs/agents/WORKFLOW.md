# Protocolo de trabalho e transferência

## Fonte de verdade

- A **main** é a última versão integrada. A branch/PR da issue é o trabalho em andamento.
- Cada issue descreve escopo, aceite, dependências e estado. Estados: DISPONÍVEL, EM ANDAMENTO, BLOQUEADO, EM REVISÃO, INTEGRADO. Atualize em comentário ou corpo do PR. Só feche após merge e verificação.
- Cada frente possui seu próprio handoff em `docs/agents/handoffs/<frente>.md`. Atualize na branch em andamento, em vez de sobrescrever um painel global.
- Uma sessão ativa por issue/branch. Registre identificador da sessão e horário; não inclua login de serviço, dados pessoais ou segredos. Se não conseguir registrar exclusividade, não inicie alterações simultâneas. Um handoff em estado LIBERADO significa que outra sessão pode retomar; em caso de interrupção inesperada, Pedro confirma a transferência antes de outra sessão editar.
- Não dependa da memória da conversa, de caminhos absolutos da máquina, de artefatos locais não enviados ou de acesso a contas de terceiros.

## Git e publicação

Se já houver branch remota para a issue, **retome a mesma**. Não crie uma segunda. Exemplo para MAP (use um clone/worktree exclusivo):

```sh
git fetch origin
git switch --track origin/work/maps/2-editor
# Se a branch já existir localmente: git switch work/maps/2-editor
git pull --ff-only
git status
```

Para uma nova tarefa sem branch, parta da main atual:
```sh
git fetch origin
git switch -c work/maps/42-import-uvtt origin/main
```
O nome segue `work/<slug>/<issue>-<resumo>`. O número 42 é somente exemplo, use uma issue real. Não execute os exemplos automaticamente se você já estiver na branch correta. Sem acesso a git CLI, use o conector GitHub: consulte head, crie commit na branch de tarefa e atualize referência com SHA esperado (sem force).

### Checkpoints obrigatórios

- Commits pequenos, com mensagem clara e referência à issue. Após cada unidade revisável (e antes de encerrar ou trocar de sessão), teste o que for possível, atualize handoff e publique na branch remota.
- Abra PR em rascunho quando existir um primeiro commit; inclua referência à issue, escopo, arquivos, próximos passos, testes e limitações. Atualize ao longo do trabalho; não espere finalizar tudo para publicar.
- Não faça force-push, rebase de branch publicada por outro agente, reset destrutivo, remoção de arquivos alheios, merge automático ou edição direta da main. Aplique atualizações da main via merge coordenado. Se houver conflito, pare e coordene; nunca descarte o trabalho alheio.
- Não publique segredos, dados pessoais, credenciais, assets sem licença, dumps ou dependências instaladas. O PR pode ser público; não inclua histórico privado.
- Se não puder fazer push ou abrir PR, informe explicitamente; trabalho só local não é handoff completo.

### Revisão e merge

CORE/maintainer revisa contratos e caminhos reservados; QA revisa regressões; Pedro ou mantenedor autorizado integra a PR após verificação. Revisor deve ser outra sessão/agente quando possível. O agente de feature não integra sozinho na main. Verifique head atual e CI; não declare proteção de branch habilitada apenas por existir esta política.

Critérios mínimos:
- [ ] Issue e escopo respeitados; commits e handoff no remoto.
- [ ] Código e teste de domínio novos; rodar `pnpm test`, `pnpm typecheck`, `pnpm build`; rodar `pnpm test:e2e` para fluxo visual/multiplayer.
- [ ] Registrar comandos e resultados reais, inclusive testes que não rodaram e motivo. Não ocultar falhas.
- [ ] Validação de permissões, privacidade de dados e licenças conforme a área.
- [ ] Entrada de changelog por issue em `docs/agents/changes/<issue>-<slug>.md`. CORE consolida no CHANGELOG.md durante a integração (evita conflito entre features).
- [ ] Próxima tarefa/dependência documentada. Se for necessário mudar contrato compartilhado, revisar e versionar em PR própria do CORE.

## Modelo do handoff

Copie para o arquivo da sua frente e atualize em toda entrega parcial:

```md
# Handoff — <FRENTE>
- Issue: #n / URL
- Branch: work/<slug>/<n>-<resumo>
- PR: URL ou “ainda não aberto”
- Estado: DISPONÍVEL | EM ANDAMENTO | BLOQUEADO | EM REVISÃO | INTEGRADO
- Sessão: identificador sem dados pessoais / LIBERADO
- Atualizado: data/hora e fuso
- Base da main: SHA consultado
- Checkpoint: SHA do último commit de código (ou “nenhum”)
- Arquivos alterados/reservados: lista

## Feito e decisões
- ...

## Testes executados
- comando → resultado (ou motivo para não executar).

## Pendências / riscos
- ...

## Próximo passo exato
- arquivo/alvo, ação, critério de aceite e comando de verificação.
- Dependências: issue/PR e responsável.

## Transferência
- Push confirmado? Branch no GitHub?
- Como retomar: branch, comandos, fixtures/configuração sem segredos.
```

Caso o agente pare inesperadamente, o próximo agente lê a branch remota e o PR, confirma o head, examina o diff e repete o último teste registrado antes de continuar. Commits ainda não publicados não estarão disponíveis para outra sessão; por isso o checkpoint frequente importa.
