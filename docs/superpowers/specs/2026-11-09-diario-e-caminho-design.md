# Diário e Caminho: de painel a caderno

Segunda onda da rodada de 09/11. Responde ao que a primeira não fez: narrativa, algo que evolua com a
rotina, lembretes, aprender com padrões, primeira configuração e menos texto.

## A narrativa

O app conta uma história só: **cada dia que você encerra vira um passo do seu caminho.**

- **Por onde começar:** por um gesto que cabe em um toque (o seu dia), depois as contas.
- **Todo dia:** Hoje pergunta o que cabe; o Encerramento fecha o dia e coloca uma pedra na estrada.
- **Depois:** o Diário é a estrada olhada de trás. Semana, Mês e Ano são os mesmos dias em escalas maiores.

## O Caminho (o elemento que evolui)

Uma paisagem desenhada em SVG a partir dos dados reais da pessoa, sem tabela nova.

| O que aconteceu | O que aparece |
|---|---|
| Dia encerrado | uma pedra à beira da estrada |
| Hábito marcado no dia | traços pequenos ao lado da pedra |
| Humor registrado | a cor do céu daquele trecho |
| Mês fechado | um portal em arco sobre a estrada |
| Meta concluída | um marco de pedras empilhadas |

O **andarilho** é uma silhueta de 16 px na ponta da estrada: caminha de dia e descansa à noite. Não fala,
não tem rosto, não comemora e não entristece. Dia sem registro é só estrada: nada murcha, nada zera, nada
conta dias seguidos (princípios Z-01 e Z-06).

## Direção visual

Cor: os tokens de hoje. Bruma `#e8eeea`, Floresta `#213f38`, Eucalipto `#35695b`, Pedra `#8a9c95`, Aurora
`#e59a5c`. Nada de creme nem terracota. É o verde que distingue o produto.

Tipo: Newsreader nos títulos e numerais, Inter na interface e, novo, **Shantell Sans só para as palavras
da própria pessoa** (a linha do dia, uma nota). O app fala em tipografia; você fala à mão. Essa regra é o
que dá sentido à terceira fonte: ela nunca aparece em rótulo, botão ou número.

Layout do Diário, uma coluna, alinhada à esquerda:

```
  Novembro já tem 9 pedras.
  ┌──────────── entrada de hoje dentro do arco ───────────┐
  estrada   9  Choveu o dia inteiro, li no sofá.   (manuscrito)
     ●         ☑ 3   ≀≀≀   céu   R$ 84 mercado
     │
     ●      8  Almoço com a Ana, voltei a pé.
     ┊
  ═══ Outubro ═══ faixa da estação, portal se fechado
```

Regras: a boldness fica na estrada; todo o resto é quieto. Sem cartões iguais, sem barra de filtros, sem
texto de ajuda. O único movimento automático é a pedra pousando ao encerrar o dia, resposta a um gesto, e
some com `prefers-reduced-motion`.

## Inteligência que dá para explicar

Tudo local, determinístico e dizendo de onde veio. Nunca grava sozinho.

| Lacuna | O app faz |
|---|---|
| Quanto tempo leva esta tarefa? | olha tarefas parecidas já feitas e pré-seleciona a duração e a área, dizendo "como nas últimas" |
| Conta que se repete | detecta a mesma despesa em 3 meses seguidos e oferece virar conta fixa, em um toque |
| Que horas lembrar | sugere o horário em que a pessoa costuma encerrar o dia |
| Janela do dia em branco | três opções prontas em um toque, no Hoje e no Começar |

## Lembretes

Desligados por padrão (Z-01: "opcional, uma por dia, à hora do encerramento"). Em Ajustes › Lembretes:
encerrar o dia, revisar a semana (domingo) e fechar o mês (dia 1). Saem pelo app desktop, um por dia no
máximo cada. Celular fica de fora: push na PWA exigiria servidor fora do PC.

## Menos texto

Mesmo orçamento do N1 §P5, agora cobrado: uma coisa dita uma vez por tela. O Hoje vazio dizia "nenhuma
tarefa" três vezes.

## WPs

| WP | O quê | Executa | Revisa |
|---|---|---|---|
| W-1 | Diário, Caminho, andarilho, pedra no Encerramento, fonte manuscrita | Opus high | Opus (tela) + Terra (código) |
| W-2 | Passada de texto e primeira configuração | Opus | Opus (tela) |
| W-3 | Lembretes | Sonnet | Terra |
| W-4 | Sugestão na captura e contas que se repetem | Sonnet | Sol |
| W-5 | Testes que faltaram na primeira onda | Sonnet | orquestrador |
