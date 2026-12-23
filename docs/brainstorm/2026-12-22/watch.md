# Watch Room: ideias de produto

22/12/2026 · Claude Opus 5.6, esforço alto · base `e427ed4` · nenhum código do produto mudou

**Posição:** fazer a **Plateia** primeiro, já com o preenchimento manual de gênero e clima. Depois, **Arrumar fichas** com IA. **Noite montada** só entra se a Plateia for usada. A semelhança começa com cálculo local; a IA fica para o que ele não alcança.

## O que já existe e onde se esconde

| Existe | Onde | Problema |
|---|---|---|
| Gêneros da obra | `Editors.tsx:123`, dentro de "Nomes, gêneros e referência" | Texto com vírgulas. **A ficha não mostra o gênero** (`Details.tsx:123`). |
| Coleções por gênero, com o motivo de cada item | `Explore.tsx:185` | No celular são 3 toques até um formulário de 9 campos (captura `atual-colecao-por-genero`). |
| Sugestão por tempo e serviço | `domain_queries.py:404`, `Explore.tsx:140` | Fechada ao lado das coleções. Ignora gênero. |
| Tempo disponível e retomada | Início e Acervo | É o que a sala faz melhor. Falta ligar ao gosto. |
| Descrição da obra | `Details.tsx:126` | Aparece aberta na ficha. Se tiver spoiler, já vaza hoje. |
| Clima, franquia, data de cadastro | Não existem | A ordem de cadastro existe e basta para "esquecidos". |

## Doze ideias

1. **Plateia.** Cada título é uma poltrona, os parecidos acendem.
2. **Arrumar fichas.** Um título por vez, gênero e clima em botões.
3. **Noite montada.** "Até 23h" vira um programa de cinema de bairro com 2 ou 3 sessões.
4. **Linha da franquia.** Ordem de lançamento e da história, com só o próximo destravado.
5. **Sessão às cegas.** Mostra clima e duração, o título só ao aceitar.
6. **Duelo.** Dois títulos por vez até sobrar um, para decidir a dois.
7. **Relembrar até aqui.** Seus próprios comentários até o episódio em que parou.
8. **Resumo por IA até onde parei.**
9. **Foto da lista.** A IA lê a captura de um streaming e propõe os cadastros.
10. **Ponte entre salas.** O livro que virou filme, o jogo que virou série.
11. **Parede de ingressos.** O ano do Diário como cartaz para guardar.
12. **Mapa livre de gêneros,** com nós e linhas.

## 1. Plateia (esforço M)

- **Problema:** a lista cresce e a pessoa só enxerga o topo. Quem acabou de ver algo bom não tem como achar outro no mesmo tom.
- **Em uma frase:** escolho o tempo, vejo o que acendeu e toco em "Ver hoje".
- **Entrada:** botão ao lado de "Lista" no Acervo. Também "Parecidos" no aviso que surge ao registrar uma sessão. Um clique nos dois casos.
- **Por que é um grafo que decide:** no máximo cinco fios, sempre a partir de um título. Os números ligam mapa e lista, e cada ligação diz o motivo: "Mistério · Calmo". Com 300 títulos continua legível.
- **Dados:** gênero, ano, duração, posição, estado, diário e fila já existem. "Ver hoje" cria a sessão planejada que o Início já mostra. Faltam `moods` e `universe {nome, ordem}`, opcionais na obra. Ela é guardada em JSON, então não há migração de tabela.
- **Sem IA:** gênero e clima raros pesam mais. Descrições entram por TF-IDF local. Na [pesquisa da frente OpenAI](../openai/relatorio.md), 2.000 textos levaram 0,44 s para indexar.
- **Com IA:** liga descrições em português e inglês, que o TF-IDF não ligou em nenhum caso do teste. Cerca de US$ 0,008 para 2.000 sinopses, uma vez.
- **Vazio:** convite para adicionar. **8 itens:** poltronas com nome, sem fios. **2.000:** uma linha por gênero e "+207" que abre a lista filtrada. O protótipo redesenhou em 14 ms (mediana).
- **Riscos:** acervo sem gênero dá uma fileira só, por isso o botão "Arrumar" vem junto. A gravação da obra é completa: um cliente antigo apagaria `moods`. O servidor deve preservar o campo ausente, como faz com `wanted`.
- **Não fazer:** nó arrastável, zoom, física, porcentagem de semelhança, trecho da descrição como motivo, terceiro filme antes do segundo.

## 2. Arrumar fichas (esforço M)

- **Problema:** título cadastrado só pelo nome fica fora de toda comparação.
- **Em uma frase:** toco em dois botões por título e passo ao próximo.
- **Entrada:** botão "Arrumar 19" na fileira "Sem gênero" e o próprio gênero na ficha.
- **Dados:** os mesmos campos da Plateia. Sugestões recusadas ou pendentes pedem uma tabela de cache, com cópia antes da mudança.
- **Sem IA:** botões com os gêneros mais usados. Séries já podem usar o TVmaze.
- **Com IA:** marca as opções antes, como sugestão, com "não sei" permitido. Envia título, ano, formato e descrição da obra. Cerca de US$ 0,02 para 500 itens. Guardar aceita, "Desfazer" devolve o lote.
- **Vazio:** o botão some. **8:** menos de um minuto. **2.000:** começa pela fila "Quero ver" e para quando a pessoa quiser.
- **Riscos:** homônimos, e **clima também é spoiler**: "Sombrio" em um anime que começa leve entrega a virada. Clima só pode sair da descrição que a pessoa já tem, nunca do que o modelo sabe da obra.
- **Não fazer:** gravar sem confirmação, criar gêneros livres, enviar comentários ou episódios.

## 3. Noite montada (esforço M)

- **Problema:** Caio quer reservar a sexta e hoje planeja um título por vez.
- **Em uma frase:** digo até que horas e recebo um programa pronto, com horários e intervalo.
- **Entrada:** botão "Montar noite" no Início, ao lado do tempo.
- **Dados:** duração, posição, fila, onde assistir e agenda, todos no banco.
- **Sem IA:** soma durações e varia a partir de um tema da Plateia. **Com IA:** só um nome para a noite. Ganho pequeno, eu deixaria sem.
- **Vazio:** pede duração a dois títulos. **8:** uma opção. **2.000:** três opções, nunca uma lista.
- **Riscos:** duração desconhecida quebra o horário. Entra só o que tem tempo confirmado.
- **Não fazer:** marcar como visto quando o horário passa, avisar com cobrança, encaixar episódio que depende de outro pendente.

## O que descartei e por quê

- **Resumo por IA (8):** o modelo conhece o final e pode inventar. Contraria a regra mais forte da sala. A versão com os próprios comentários (7) é boa e pequena, fica para depois.
- **Mapa livre (12):** com 300 nós vira novelo e não responde "o que vejo agora".
- **Linha da franquia (4) como tela:** poucos acervos têm franquias suficientes. A regra de ordem entra na Plateia.
- **Foto da lista (9):** útil, mas envia imagem com dados de outro serviço. Merece decisão própria.
- **Ponte (10):** depende de contrato entre salas. **Ingressos (11):** bonito, não ajuda a escolher.
- **Às cegas (5) e duelo (6):** baratos depois da Plateia. São variações do botão "Outro".

## Antes de implementar

Corrigir a descrição aberta na ficha, com "Mostrar, pode ter spoiler". É pequeno e vale mesmo sem a Plateia. Depois, na ordem: campos e ficha com gênero visível, Plateia, TF-IDF, IA.
