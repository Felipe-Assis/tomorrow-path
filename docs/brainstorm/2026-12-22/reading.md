# Reading Room: ideias de produto (22/12/2026)

**Posição:** construir "O que ler depois", uma constelação que parte do livro terminado e acaba em uma escolha. Começar sem IA. Antes da tela, conferir 20 ligações no acervo de Felipe: se menos de 14 fizerem sentido, parar e rever o cálculo.

## O que já existe e onde se esconde
Medido no app real, com 300 livros fictícios e assuntos bagunçados que eu semeei (capturas `atual-*`).

| Existe | Onde | Problema |
|---|---|---|
| "Parecidos" | `app/services/related.py`, pé da ficha | Começa a 1.802 px do topo (2.870 no celular). No teste, 5 das 8 sugestões já estavam lidas. Não diz o motivo e desempata por ordem alfabética |
| Grafo de gêneros | `MapaLeituras/Visuals.tsx`; no celular, Mais, Mapa, Grafo | 20 nós, 64 linhas, rótulos sobrepostos. Trata "Kindle" como gênero se for etiqueta. Não leva a um livro |
| Sinopse | `enrichment.description`, com reserva no Calibre | Só aparece na ficha; não entra em semelhança |
| Gêneros | Etiquetas do Calibre, cruas | `subjects` do Open Library fica fora do mapa. No teste, 56 nomes para 8 gêneros |
| Próximas leituras | `ContinuarLendo/NextReads.tsx` | Só aparece se a pessoa escolher uma estante em Ajustes |
| Posição no EPUB e destaques | `reader_positions`, `book_clippings` | Servem para reabrir, não para relembrar |

## Doze ideias
1. **O que ler depois:** constelação a partir de um livro, com motivo.
2. **Gêneros arrumados:** dezenas de assuntos em até 12 gêneros.
3. **Onde parei:** o último trecho lido antes de retomar.
4. **Prova às cegas:** três primeiras páginas do acervo, sem capa nem título; escolhe-se pela prosa.
5. **Livro embrulhado:** a sala sorteia um esquecido e dá três pistas.
6. **Cabe no fim de semana:** livros que cabem nas horas livres, pelo seu ritmo.
7. **Por que guardei:** o que você lia quando o livro entrou no acervo.
8. **Estantes sugeridas**, com o motivo de cada grupo.
9. **Cartão de empréstimo:** releituras como carimbos de biblioteca.
10. **Conversa entre livros:** a IA propõe uma pergunta que une dois lidos.
11. **Estratos:** o acervo por década de publicação.
12. **Resumo da história até aqui**, feito por IA.

## As três escolhidas

### 1. O que ler depois (`prototipo.html`)
- **Problema:** terminei um livro, tenho centenas não lidos e não lembro o que combina.
- **Em uma frase:** a pessoa vê até cinco não lidos ligados ao que terminou, lê o motivo e guarda um.
- **Entrada:** botão na ficha de um livro lido e na mesa, logo após "Marcar como lido". Um clique. Sem item novo no menu.
- **Desenho:** o livro no centro, cada gênero em um setor, distância igual a diferença. Só as cinco ligações têm linha; os outros livros são pontos. A Lista traz tudo em texto.
- **Regras:** só não lidos; no máximo dois do mesmo autor e, se houver opção, três do mesmo gênero; volume 2 só depois do 1; uma palavra solta em comum não vira ligação.
- **Dados:** sinopse, autor, série, páginas, estado e data de inclusão já existem (a data está no catálogo, falta expor na API). Falta uma tabela para "Não combina", por leitor.
- **Sem IA:** TF-IDF local. Na pesquisa técnica, em Python: índice de 2.000 sinopses em 0,44 s e consulta em 1,6 ms.
- **Com IA:** liga português e inglês, o que o cálculo local não faz (0% na pesquisa). Prefiro extrair de três a cinco temas por sinopse com `gpt-6-luna` a usar embeddings: o tema vira o motivo escrito. Conta minha: US$ 0,11 por 2.000 sinopses, contra US$ 0,008. O diálogo mostra o envio, o custo e a retenção de até 30 dias; o resultado fica guardado, marcado como sugestão e reversível.
- **Vazio, 8 e 2.000:** vazio leva à escolha da biblioteca. Com 8, mostra só as ligações reais e diz quantas são. Com 2.000, as linhas continuam cinco.
- **Esforço:** M sem IA; mais M com IA, incluindo cofre e teto de gasto.
- **Riscos:** sinopse de editora é propaganda, daí a conferência das 20 ligações. "Próximas leituras" vale para o navegador inteiro: em PC compartilhado, precisa passar a ser por leitor.
- **Não fazer:** ligar todos com todos, nota de compatibilidade, sugerir compra, abrir animação sozinha.

### 2. Gêneros arrumados
- **Problema:** "Sci-Fi", "Ficção Científica" e "Fiction, science fiction, general" são três filtros para a mesma coisa.
- **Em uma frase:** a pessoa confere gavetas já montadas e move o que caiu no lugar errado.
- **Entrada:** botão "Arrumar" ao lado do filtro de gênero, na Biblioteca e no Mapa.
- **Dados:** etiquetas e `subjects` existem. Falta uma tabela assunto para gênero. Nunca grava no Calibre; o nome original continua visível.
- **Sem IA:** dicionário de sinônimos PT e EN e lista de ruído. **Com IA:** classifica só os nomes que sobraram, sem títulos; menos de US$ 0,01.
- **Vazio, 8 e 2.000:** sem assuntos, o botão não aparece. Com 8, uma tela curta. Com 2.000, ordena por quantidade de livros e trata a cauda em lote.
- **Esforço:** M. **Risco:** estantes por regra usam as etiquetas cruas; o gênero novo deve ser um critério a mais, sem mudar as regras salvas.
- **Não fazer:** árvore de subgêneros, fusão sem desfazer. Depois dela, retirar o grafo circular.

### 3. Onde parei
- **Problema:** voltei a um livro parado há semanas e não lembro a cena.
- **Em uma frase:** a pessoa relê os últimos parágrafos antes da marca e segue.
- **Entrada:** botão "Relembrar" ao lado de "Continuar leitura", na mesa, só em livro parado além do prazo de Ajustes.
- **Dados:** posição, capítulo e EPUB local existem. No Kindle há só porcentagem: mostrar "perto de 42%" e recuar um pouco, para não adiantar a trama.
- **Sem IA:** é a versão inteira. **Com IA:** nenhuma. O texto não sai do PC, e pedir resumo pelo título traz spoiler e invenção.
- **Vazio, 8 e 2.000:** sem EPUB ou posição, o botão não aparece. O tamanho do acervo não importa.
- **Esforço:** P. **Risco:** posição errada mostra o que ainda não foi lido; nunca passar da marca.
- **Não fazer:** resumo gerado, lista de personagens, aviso cobrando a volta.

## O que descartei
- **Prova às cegas (4):** a melhor reserva, toda local. Espera porque exige pular capa, créditos e sumário de cada EPUB.
- **Embrulhado (5) e fim de semana (6):** viram filtros da nº 1; "Até 250 páginas" e "Há 1 ano na estante" já estão no protótipo.
- **Estantes sugeridas (8):** repetem a nº 1 e a nº 2 com mais uma tela para manter.
- **Por que guardei (7):** bonito, mas a data de inclusão costuma ser a da importação em lote.
- **Cartão (9), estratos (11):** enfeitam o histórico, não ajudam a escolher.
- **Conversa (10):** diverte uma vez. **Resumo por IA (12):** exigiria enviar o texto do livro.

## Ordem de implementação
1. Correção P em "Parecidos": tirar os lidos e mostrar o motivo.
2. Cálculo local e conferência das 20 ligações.
3. Tela da nº 1, com um dicionário mínimo de gêneros para os setores.
4. Nº 3, independente das outras. Depois a nº 2 e, por último, a IA.

**Não verificado:** qualidade no acervo real, temas da IA (simulados no protótipo) e leitor de tela.
