# UI compartilhada — Gnobos VTT

Componentes React de apresentação; não recebem Room, não acessam rede e não concedem permissão. O CORE passa papel **projetado pelo servidor**, seleção e callbacks; a filtragem visual não substitui autorização.

## Rodar
Na raiz, `pnpm dev`. Abra http://127.0.0.1:5173/src/features/ui/preview.html. Alterne Mestre/Jogador, use as ferramentas, explore as seções, restaure o mapa. Todos os dados são simulados; a grade não é o editor MAP nem usa pathfinding.

```sh
node apps/web/src/features/ui/preview-test.mjs
# Opcional: CHROMIUM_PATH, UX_PREVIEW_URL, UX_SCREENSHOT.
```

## Integração recomendada
Importar `components.tsx` e envolver o HUD (não a página inteira) com `className="gv-ui"` para aplicar os tokens escopados.

- `ToolBar`: grupo de botões com estado pressionado, labels visíveis, `gmOnly` e `disabled`. CORE controla a ferramenta atual e valida o comando acionado.
- `SectionNav`: navegação por botões nativos, seleção controlada, itens administrativos ausentes no jogador. Ao alterar papel, CORE deve selecionar seção/ferramenta permitida.
- `Panel`, `ActionButton`, `Feedback`, `EmptyState`: conteúdo/ação por props, tamanho mínimo de 44px para controles principais, feedback anunciado por leitores de tela. 
- `ConfirmDialog`: diálogo nativo controlado, foco inicial em Cancelar, Escape cancela, restaura o foco ao fechar. O chamador confirma o efeito e fecha o diálogo; não encadear mutações sem validação.
- Sem dependências, ícones e cenário fictícios originais; sem cópia de outra interface ou assets externos.

Exemplo (a intenção é transmitida por callbacks do CORE, não por estes componentes):
```tsx
<div className="gv-ui">
  <ToolBar role={role} label="Ferramentas" selected={tool}
    tools={[{id:"move",label:"Mover"},{id:"paint",label:"Colisões",gmOnly:true}]}
    onSelect={setTool}/>
  <Panel title="Preparação">
    <ActionButton onClick={()=>setConfirm(true)}>Publicar mapa</ActionButton>
  </Panel>
</div>
```

## Limites
O protótipo não integra o HUD real, não tem fog, ficha, magia, publicação de colisão nem descoberta real. Células pequenas da demonstração se ajustam à tela; CORE deve manter mapa Phaser com gesto de zoom e pan e oferecer alternativa quando necessária. Teste de viewport não equivale a teste de toque físico ou leitor de tela.
