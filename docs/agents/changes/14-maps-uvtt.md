# #14 — Universal VTT e alinhamento por mouse
- Importar mapas .uvtt/.dd2vtt/.df2vtt com imagem e máscara aproximada já preenchida; validação de dimensões, geometria, tamanho e limites. Editar máscara com ferramentas existentes; exportar no formato Gnobos.
- Calibração visual por dois cruzamentos adjacentes, horizontal ou vertical; confirmar redefinição de colisões e desfazer se necessário.
- Referências de interoperabilidade: [especificação Arkenforge](https://arkenforge.com/universal-vtt-files/), [Foundry](https://foundryvtt.com/packages/dd-import/), [Roll20](https://help.roll20.net/hc/en-us/articles/360039243994-Sizing-and-Aligning-Maps), [Owlbear](https://docs.owlbear.rodeo/docs/aligning-a-map/). Implementação e fixture originais; nenhuma arte/código de terceiros incluído.
- Limite: máscara por célula aproxima paredes finas; revise corredores e portas. Luzes, portas dinâmicas, arquivo Tiled, fog e biblioteca de cenas não implementados nesta entrega.

Testes locais finais: typecheck, 24/24 Node, build principal e preview, 1/1 E2E da mesa anterior, três testes browser isolados (UVTT, editor e gerador). CI/revisão pendentes.
