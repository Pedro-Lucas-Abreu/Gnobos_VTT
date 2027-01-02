# Ficha de D&D com rolagem em um toque

- Tela "Ficha": classe, nível, seis atributos, 18 perícias (proficiência e especialização), resistências e até 6 ataques.
- Um toque rola teste, resistência, perícia, iniciativa, ataque, dano ou crítico, com vantagem/desvantagem e opção "só eu e o mestre".
- O cliente envia apenas o nome do teste; o servidor calcula o modificador pela ficha salva e registra no histórico de dados.
- Ficha salva por jogador na mesa persistente; cada um recebe só a própria.
- A ficha de combate passa a sugerir classe, nível e modificadores a partir desta ficha.

Limites: condições, talentos, itens e traços de espécie não entram sozinhos; o mestre vê (só leitura) as fichas dos jogadores conectados, mas não edita; sem multiclasse.
- A rolagem nova aparece por alguns segundos sobre o mapa, só para quem pode vê-la.
- O menu lateral só aparece depois que a mesa confirma o papel, para os botões não mudarem de lugar sob o toque.
- O mestre abre "Ficha" e vê o grupo, com percepção, intuição e investigação passivas.
