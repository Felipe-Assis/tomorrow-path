# Gaming Room: mapa do acervo e ideias de produto

22/12/2026. Base: código em `a315b0c`, app real com 300 jogos sintéticos (160 nunca abertos) e capturas em `capturas/`.

**Posição:** trocar o grafo de Estatísticas por um **Mapa dentro da Biblioteca**. As regiões mostram o que ficou esquecido, e um jogo de partida mostra seis vizinhos com o motivo escrito. IA vem depois, só para estimar tempo de sessão e clima.

## Por que o grafo atual não serviu

| Achado | Evidência |
|---|---|
| Está escondido | Estatísticas, segunda aba, nome "Relações". Nenhum link em Início, Biblioteca ou ficha leva até ele |
| **Desenha os jogos errados** | `insights.py: graph` escolhe os mais jogados. No padrão de 150, entraram **10 dos 160** nunca abertos; com 100, **nenhum** |
| É um novelo | 150 jogos geram 510 linhas; 300 em "Jogos parecidos", 586. Pontos sem capa e quase sem nome |
| Para antes da decisão | Escolher um ponto abre um painel com links. Não há tempo, "nunca aberto" nem Jogar |
| Some na TV | Na Sala vira lista, e a primeira tela só tem controles (`atual-1366-sala-relacoes.png`) |
| Semelhança pende para o estúdio | Desenvolvedora pesa 3 e publicadora 1,5; gênero pesa 1. Um jogo de ação do mesmo estúdio vira "parecido" com um mistério. A sinopse não entra |

**O que já existe e vale reusar:** "Parecidos na sua biblioteca", no fim da ficha (`components/SimilarGames`); "O que jogar hoje?" (`services/pick.py`), que sabe de tempo, mas só por sessões passadas: com 45 min, as 10 sugestões do teste já tinham sido abertas; Matriz e Dados em Estatísticas; tags, coleções e trava por campo.

## Ideias levantadas

1. **Mapa do acervo:** regiões por gênero ou tema, com vizinhos de um jogo. *Escolhida.*
2. **Fôlego e clima:** quanto dura uma sessão e qual o tom, com IA opcional. *Escolhida.*
3. **Esquecido da semana:** um jogo só, no Início, como manchete. *Escolhida.*
4. **Algo assim em 40 minutos:** virou o filtro do Mapa, não precisa de tela própria.
5. **Caminho entre dois jogos:** descartada. É curioso, mas não decide nada. A trilha do Mapa cobre o passeio.
6. **Sinopse resumida por IA:** descartada por ora. Encurta um texto que já é curto e não muda a escolha.
7. **Duelo:** dois jogos, a pessoa fica com um, até sobrar o da noite. Boa para a Sala; reavaliar depois do Mapa.
8. **Dieta de gênero:** aviso de excesso de um gênero. Descartada: soa como cobrança.
9. **Conversa com o acervo:** descartada. Digitar na TV é ruim, e envia dados demais para pouco ganho.
10. **Coleções sugeridas** a partir das regiões: adiada. Só faz sentido se o Mapa for usado.
11. **Constelação do ano:** o Mapa aceso pelo que foi jogado, no Ano em jogos. Adiada; é enfeite barato depois do 1.

## 1. Mapa do acervo (protótipo pronto)

- **Problema:** a pessoa tem 160 jogos parados e a lista alfabética não ajuda a escolher.
- **Em uma frase:** abro o Mapa, vejo onde há mais jogos esperando, escolho um e jogo.
- **Entrada:** quinto modo de exibição da Biblioteca, ao lado de Tabela. Na ficha, botão "Ver vizinhos" em Parecidos. Na Sala, aba "Mapa" em Explorar a Sala. Um clique em cada caso.
- **Sem novelo:** cada região guarda só a ligação mais forte, então há no máximo uma linha por região. No teste, 12 regiões e 8 linhas, tanto com 300 quanto com 2.000 jogos. Nos vizinhos, seis linhas.
- **Dados:** gêneros, temas, estúdio, `summary`, nota, status, horas e sessões já estão no banco. Sem migration. **Gênero, tema e sinopse vêm do IGDB e em inglês:** é preciso um dicionário fixo de gêneros e temas, e as palavras da sinopse aparecem em inglês.
- **Semelhança:** no protótipo, sinopse 50%, gênero e tema 40%, estúdio 10%, com até dois jogos do mesmo estúdio à frente. TF-IDF em Python puro indexa 2.000 sinopses em 0,44 s (medida do relatório `openai/relatorio.md`). Os pesos precisam ser conferidos na biblioteca real.
- **Com IA:** a ideia 2 melhora o filtro de tempo. Embeddings ficam fora: custam pouco (US$ 0,008 por 2.000 sinopses), mas não dizem o motivo da ligação. Só voltam se houver sinopses em dois idiomas.
- **Vazio e tamanhos:** 0 jogos convida a importar. Com menos de 24 não há regiões e começa por um jogo querido. Com 2.000, cada região mostra uma amostra de capas e a contagem inteira. Sem gênero, o jogo cai em "Sem dados", com botão para buscar.
- **Esforço: G, em duas entregas M.** Primeiro os vizinhos e a nova semelhança; depois as regiões. O Mapa substitui a aba Relações.
- **Risco:** "nunca aberto" não é o mesmo que "zero hora registrada". Cópia de console sem sincronização tem zero. Usar status backlog, zero minuto e nenhuma sessão, e deixar corrigir.
- **Não fazer:** zoom, arrastar, física animada, 3D, mais tipos de ligação ou biblioteca de grafo.

## 2. Fôlego e clima

- **Problema:** "tenho 40 minutos" não funciona para jogo nunca aberto, justamente o que se quer descobrir.
- **Em uma frase:** marco 40 min e só ficam acesos os jogos que cabem.
- **Entrada:** filtro de tempo do Mapa e de "O que jogar hoje?"; na ficha, um selo que se corrige com um clique.
- **Dados:** sessões existem para os já jogados. Faltam fôlego (curto, médio, longo) e até dois climas de uma lista fixa de oito, com origem (pessoa, sugestão, gênero). **Exige migration.**
- **Sem IA:** estimativa por gênero, sempre dita como estimativa. É o que o protótipo usa, e erra em jogos atípicos.
- **Com IA:** lê título, gêneros e sinopse e escolhe na lista fixa. Cerca de **US$ 0,02 por 500 jogos** (Decisions API, conta do mesmo relatório). A prévia mostra quantos jogos, um exemplo do envio e o custo. O resultado entra como sugestão, com corrigir e desfazer o lote, e fica guardado por hash. Não envia notas, diário, resenhas, horas nem preços.
- **Tamanhos:** com 8 jogos, marcar à mão basta e a IA nem é oferecida. Com 2.000, em partes, com pausa e teto de gasto.
- **Esforço: M.** **Risco:** sinopse fala da história, não da duração da sessão; testar 50 jogos conhecidos antes de liberar. A correção da pessoa vence sempre.
- **Não fazer:** clima em texto livre, classificação automática ao importar ou nota dada pela IA.

## 3. Esquecido da semana

- **Problema:** quem não abre o Mapa continua sem lembrar do que tem.
- **Em uma frase:** o Início me mostra um jogo parado que lembra um que amei, e eu jogo, adio ou tiro da fila.
- **Entrada:** Início, logo abaixo de Continuar jogando, sem clique. Na Sala, na aba Novidades.
- **Dados:** os do Mapa, mais uma marca de "agora não" até uma data, em `setting`. Sem migration.
- **Sem IA:** completa, com o motivo dos vizinhos ("Lembra X, nota 9"). **Com IA:** nada que valha o custo.
- **Tamanhos:** com menos de 5 jogos parados, não aparece. Com 2.000, evita repetir região por quatro semanas.
- **Esforço: P**, depois do 1. **Risco:** virar cobrança. O texto convida, sem contar dias parados.
- **Não fazer:** notificação, sequência, meta ou carrossel.

## Ordem sugerida

Vizinhos na ficha, regiões na Biblioteca, Esquecido da semana e, por fim, Fôlego e clima. A IA entra quando já houver onde usar o resultado. **Decisão de Felipe:** aceitar que a aba Relações saia quando o Mapa entrar.
