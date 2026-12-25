# Ficha mecânica 5e — RULES #43

Abra o HTML de prévia do combate em Vite: /src/features/rules/combat/preview.html.
Selecione um token/lista e use **Abrir ficha**. O mestre pode abrir os três; o jogador simulado abre apenas Aren, mesmo selecionando outro token. Mudanças locais são compartilhadas entre as perspectivas, até reiniciar/recarregar.

- Atributos 1–30, nível 1–20, proficiência derivada, 18 perícias com sem proficiência/proficiente/especialista, seis salvamentos.
- CA manual 0–40, iniciativa com ajuste manual, percepção passiva, atributo de conjuração opcional, modificador, CD e ataque mágico.
- Clique no teste para abrir a mesma DiceTray com fórmula e finalidade fixadas. Vantagem/desvantagem, visibilidade e modo instantâneo/virtual continuam disponíveis. O rótulo do teste aparece no diálogo; o ledger guarda finalidade genérica e fórmula, não nome específico da perícia nem ID da ficha. Em prévia GM, o autor do lançamento é o perfil mestre.
- Ficha mecânica independente da arte (CHAR); PV, condições, movimento, consumíveis e ordem de iniciativa continuam no encontro. Rolar iniciativa não reordena combate. Rolar ataque mágico não aplica dano nem gasta ação/slot.
- Fórmulas usam regras aritméticas básicas 5e compartilhadas por 2014/2024: modificador floor((atributo−10)/2), proficiência +2 a +6 por nível, perícia com multiplicador 0/1/2, salvamento com proficiência opcional, CD 8 + proficiência + modificador. Referência de conceitos: SRD 5.1/5.2 no https://www.dndbeyond.com/srd; sem copiar descrições de conteúdo comercial. Sem automatizar exceções de classe, itens, talentos, condições, vantagens específicas, perícia com atributo alternativo ou multiclasses.
- Validação de DTO e testes: packages/rules/src/sheets/sheet.ts e packages/rules/test/sheets-mechanics.test.ts.
- Não persistir nem transmitir o objeto completo da fixture. CORE deve validar identidade/ownership, política de edição, criar projeções por destinatário, rederivar cada fórmula no servidor, associar intenção à ficha/revisão e registrar contexto autorizado.
