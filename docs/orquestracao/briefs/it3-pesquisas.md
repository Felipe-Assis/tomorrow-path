# Iteração 3 — pesquisas e protótipos que não mexem nas telas (três partes em paralelo)

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/orquestracao/briefs/it2-comum.md` (formato
dos protótipos) e **`docs/brand/01-decisao-de-direcao.md` §11** (feedback do dono e decisões da
iteração 3). Veja os PNG atuais em `docs/design/drafts/` (Hoje, Semana, Mês, Ano). Planejamento:
documentos e protótipos estáticos; nada de código de produto; sem commits. Escreva só nas suas
saídas: outra onda está corrigindo as telas em `docs/design/drafts/` agora, não mexa lá.

## W1 — Céu vivo (Hoje)

Skills: `frontend-design:frontend-design`, `dataviz`. Saídas: `docs/research/10-ceu-vivo.md` e
protótipos em `docs/design/ceu-vivo/` (HTML + PNG).

1. Como calcular, **localmente e sem API**, nascer, pôr do sol, crepúsculos e a altura do sol para
   uma cidade e uma data (algoritmo de referência, por exemplo o da NOAA ou o usado pela biblioteca
   SunCalc; licença; precisão). Exemplo com a cidade do usuário como variável (use São Paulo como
   exemplo e diga que é configurável).
2. **Escala de cor do céu** pela altura do sol: noite, hora azul, aurora, hora dourada, dia, e o
   mesmo à tarde, em tokens do design system (Dia e Noite da interface são independentes do céu).
   Contraste da linha do horizonte e dos rótulos sobre todos os céus.
3. **Clima**: compare APIs gratuitas para o Brasil (Open-Meteo, INMET, outras): chave, limites,
   termos, dados (nuvem, chuva, neblina, temperatura), privacidade (só cidade), cache. Como cada
   estado vira camada visual (nuvens, chuva, neblina) sem poluir a tela.
4. **Arquitetura da imagem**: o céu deixa de ser PNG e vira camadas (gradiente do céu em CSS/SVG,
   colinas e caminho em SVG, astro = o marcador "agora", clima por cima). Como isso convive com as
   ilustrações v2 (que podem virar referência de estilo e de cor).
5. **Protótipo**: o Hoje com um controle de hora (05:00 a 23:00) e de clima (limpo, nublado, chuva,
   neblina), em 1440 e 390, Dia e Noite; capturas de pelo menos 8 momentos.

Aceite: documento com fontes e decisões; protótipo navegável; capturas.

## X1 — Interações e retorno

Skills: `product-management:brainstorm` (pedido do dono), `design:design-critique`,
`frontend-design:frontend-design`. Saídas: `docs/brainstorm/03-interacoes.md` e protótipos em
`docs/design/interacoes/` (HTML + PNG).

1. Faça um inventário, tela a tela, do que hoje é estático e pede interação (números agregados,
   rótulos cortados como "Conserto d…", blocos da linha do horizonte, células do calendário, portais
   da Semana, marcos do Ano, chips de categoria, barras de meta, gráficos).
2. Brainstorm: pelo menos 30 ideias de interação e retorno (hover e foco com detalhe, folha com a
   descrição completa, comparação ao passar, destaque cruzado entre legenda e gráfico, animação de
   entrada que conta o número, toast com desfazer, estados de carregamento e de "guardado no
   celular", atalhos de teclado, arrastar tarefa para a linha do horizonte etc.). Converja nas 12
   melhores, com o porquê.
3. **Padrão de interação** para o design system: tooltip/popover acessível (hover + foco +
   toque), folha de detalhe, toast com desfazer, contagem animada, destaque cruzado; regras de
   tempo, movimento reduzido, leitor de tela e teclado.
4. Protótipos de pelo menos 5 interações aplicadas a recortes reais das telas (sem editar as telas):
   blocos do horizonte com detalhe, dia do calendário, portal da Semana com a % do dia, marco do Ano,
   toast com desfazer no fechamento.

Aceite: inventário; 30+ ideias e as 12 escolhidas; padrão escrito; protótipos com capturas.

## R9 — Sono e smart band

Skills: nenhuma obrigatória; use busca na web. Saída: `docs/research/11-sono-e-smart-band.md`.

1. **Metas de sono fazem sentido?** O que a evidência diz (regularidade de horário, duração,
   índice de regularidade do sono, higiene do sono, riscos de rastreamento obsessivo), com fontes.
   Como o TomorrowPath trataria sono sem culpa: hábito com folga, janela de sono que define as
   pontas da linha do horizonte (acordar e dormir), ligação com a capacidade do dia.
2. **Integração com smart band**, para um app local no PC Windows: Google Health Connect (só no
   Android, no aparelho), fim da API REST do Google Fit, Fitbit Web API, Garmin, Xiaomi/Zepp/Amazfit
   (Mi Fitness, Zepp), Samsung Health, Apple Health, Oura, Whoop, Withings, e o Gadgetbridge (app
   aberto que conversa direto com várias pulseiras e exporta os dados). Para cada um: dá para pegar
   sono? como (API, exportação, arquivo)? custo, conta de desenvolvedor, termos, privacidade.
3. **Recomendação**: o caminho mais simples e mais local para o dono (que ainda não escolheu a
   pulseira), o que dá para fazer sem pulseira (registro manual de 1 toque no celular), em que fase
   entra (provavelmente depois do MVP) e o que muda no modelo de dados.

Aceite: as 3 seções com fontes datadas e marcação verificado/inferido; tabela de integrações.
