# Brief B1 — Exploração de marca: nome, conceito e primeiros visuais

Leia antes: `docs/orquestracao/contexto-comum.md`.

## Saídas (só estes caminhos)

- `docs/brand/00-exploracao.md` (documento principal)
- `docs/brand/assets/exploracao/` (imagens geradas e SVGs; nomes em minúsculas, com o
  território no prefixo, ex.: `mirante-logo-01.png`)

## Hipótese de posicionamento (do coordenador, pode contestar)

O Tomorrow Path é a casa que liga as salas. O Reading Room e o Gaming Room já existem como
"salas"; o novo app acrescenta finanças, rotina e metas, e mostra a vida inteira de um ponto
só, olhando para o que vem amanhã. Não é um painel corporativo de produtividade nem um app de
banco. É pessoal, calmo, feito para uma pessoa que gosta de colecionar, ler, jogar e quer ter
as contas e o tempo sob controle sem culpa.

Frase de trabalho: "ver a vida de cima e decidir o próximo passo".

## O que explorar

1. **Nome**. Avalie manter "Tomorrow Path" e proponha alternativas em pt-BR e em inglês que
   conversem com a família de "salas" (Reading Room, Gaming Room). Direções iniciais, não
   obrigatórias: **Mirante** (o ponto alto da casa de onde se vê as salas e a estrada),
   **Trilha/Caminho** (mapa, marcos, curvas de nível), **Almanaque** (o livro do ano: calendário,
   contas, registros, planos). Para cada nome da lista curta (5 a 8): significado, sonoridade em
   pt-BR e em inglês, risco de confusão com marcas conhecidas (busque na web), domínio `.app`/
   `.com.br` provável (marque como inferido se não verificar), como os irmãos ficariam ao lado.
2. **Arquitetura de marca**: o hub é marca-mãe e as salas viram submarcas, ou cada app segue
   independente com um endosso leve, ou outra opção? Recomende uma.
3. **Três territórios visuais**, cada um com: ideia central em uma frase, palavras-chave,
   referências (não copiar), paleta inicial (hex, com contraste medido contra o fundo), par
   tipográfico com fontes de licença livre (OFL) que possam ser hospedadas localmente, estilo de
   ícone e de ilustração, e como o território acomoda as cores dos apps irmãos (ouro do Reading
   Room `#c9a24a` aproximado e azul plasma `#4cc2ff` do Gaming Room) e as novas áreas (finanças,
   rotina, metas) sem virar um arco-íris. Verifique os valores reais nos `tokens.css` dos irmãos
   (somente leitura).
4. **Imagens geradas** com a ferramenta de geração de imagens do Codex, por território:
   - 3 conceitos de símbolo/logotipo;
   - 1 conceito de ícone de app (quadrado, legível a 32 px);
   - 1 painel de humor (moodboard) com a paleta e a tipografia aplicadas;
   - 1 esboço da tela inicial ("Hoje": agenda do dia, saldo do mês, o que estou lendo e jogando,
     metas em andamento).
   Ao lado de cada imagem no documento, escreva o prompt usado. Para o melhor símbolo de cada
   território, desenhe também uma versão vetorial simples em SVG à mão (geometria limpa,
   funciona em uma cor).
5. **Recomendação**: qual território e qual nome você escolheria, por quê, e o que ainda está
   fraco.

## Restrições

- Nada de estética de banco digital genérico (gradiente roxo, cartão de crédito flutuando), de
  painel SaaS (cards KPI em grade sem alma) ou de app de produtividade "hustle".
- Sem fontes ou CSS remotos nas peças em HTML/SVG; se usar fontes nas imagens, cite o nome.
- Acessibilidade: textos de UI com contraste ≥ 4,5:1 e elementos não textuais ≥ 3:1 nas
  paletas propostas. Status nunca só por cor.
- Não altere nada fora das duas saídas acima.

## Aceite observável

- `docs/brand/00-exploracao.md` existe e cobre os 5 itens.
- Pelo menos 15 imagens geradas em `docs/brand/assets/exploracao/`, cada uma referenciada no
  documento com o prompt.
- 3 SVGs de símbolo (um por território) abrindo corretamente no navegador.
- Paletas com razão de contraste calculada para os pares texto/fundo principais.
