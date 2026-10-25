# 04 — Revisão de marca, parte identidade (B3a)

Revisão independente, somente leitura, feita em 24/10/2026 com as skills
`marketing:brand-review` (método principal), `design:accessibility-review` e
`design:design-critique`. A parte das telas (`docs/design/drafts/`) é da B3b, em
`04-revisao-de-marca-telas.md`.

## 1. Resumo

**Aprovado com ressalvas.** Plataforma e voz servem de guia; os 52 pares de contraste
recalculados passam nos dois temas. Nenhum achado crítico; 10 importantes e 15 menores, quase
todos de vocabulário que divergiu entre workers. As três correções mais importantes:

1. **Fechamento do mês com um vocabulário só** (I1, I2): MASTER, identidade e ui-kit dizem
   "revisando" e "Concluir fechamento"; plataforma, brief e voz dizem "Revisado" e "Fechar o mês".
2. **"Livre", "Planejado" e "Sobra" do dia com uma fórmula e um só conjunto de dados** (I3).
3. **Tirar promessas maiores que o produto** (I4): "entram sozinhos", "fecha o mês em 10
   minutos" e "toda meta diz quanto pede" contradizem o brief e o traço "honesta".

---

## 2. As fontes da verdade servem de guia?

Avaliei `01-plataforma-de-marca.md` e `02-voz-e-tom.md` antes de usar como régua.

| Critério | Avaliação |
|---|---|
| Clareza | **Boa.** Cada regra tem exemplo certo e errado; o teste rápido de 5 perguntas (`02` §1) é aplicável por qualquer worker. |
| Completude | **Boa, com uma lacuna.** Glossário com 52 termos (conferi a soma: 20 + 13 + 12 + 7), estados por objeto, formatos de número e data. Falta definir os números do dia: "livre", "planejado" e "sobra" (I3). |
| Contradições internas | **Poucas.** "Fechado/Fechada" serve a mês, fatura e sala; "encerrar" serve ao dia e à meta (M8). Itens "em aberto" já resolvidos continuam listados como abertos (M2). |
| Aplicabilidade | **Alta.** As regras são verificáveis em tela: sentence case, sem exclamação, sinal U+2212, "3 h 20", "atrás do ritmo por…". |
| Coerência com a decisão de direção | **Boa.** A decisão ainda tem "Mirante" no corpo (M1), mas a plataforma e a voz já estão no nome novo. |

Conclusão: servem de guia. Recomendo só acrescentar ao glossário os termos de I3 e as
formas de M6, M7 e M12.

---

## 3. Achados por severidade

### Crítico

Nenhum. Nada aqui impede seguir para as telas ou para a implementação.

### Importante

#### I1. Passo do fechamento: "Revisando" contra "Revisado"

- **Onde:** `03-identidade-visual.md` linha 177; `MASTER.md` linha 156;
  `ui-kit.html` linha 280 (pílula "Revisando: 4 para revisar"); `.superdesign/design-system.md`
  linha 60. Do outro lado: `01-plataforma` §10 (estados "Importado → Revisado → Fechado"),
  `MASTER.md` §3 invariante 5 (vocabulário "Importado, Revisado, Fechado"), brief F-17,
  `07-iconografia.md` (ícone `revisado.svg`).
- **O que está errado:** o mesmo passo tem dois nomes, e o MASTER se contradiz (§3 diz
  "Revisado", §5 diz "revisando").
- **Por que importa:** a voz exige "a mesma coisa tem sempre o mesmo nome". O
  `.superdesign` é restrição dura para gerar telas; o erro já está na fonte que os drafts copiam.
- **Correção:** os passos usam os estados do glossário. O passo atual mostra o que falta com o
  termo que já existe para lançamento ("para revisar").

| Antes | Depois |
|---|---|
| `Importado` · `Revisando: 4 para revisar` · `Fechado` | `Importado` · `Revisado: faltam 4 para revisar` · `Fechado` |
| MASTER §5: "fechamento importado → revisando → fechado" | "fechamento importado → revisado → fechado; o passo atual diz quantos faltam" |

#### I2. A ação de fechar o mês tem dois nomes

- **Onde:** `MASTER.md` linha 150 ("Concluir fechamento" como exemplo de ação) e `ui-kit.html`
  linhas 160 e 166. Do outro lado: `01-plataforma` §10 ("Fechar o mês", e "o terceiro passo é
  ação do usuário: 'Fechar o mês'") e `02-voz` exemplo 13 ("[Fechar outubro]").
- **Por que importa:** é o botão primário do ritual mais importante do MVP. "Concluir
  fechamento" é um substantivo abstrato; "Fechar outubro" diz o objeto, como pede a regra de
  botões (`02` §4).
- **Correção:**

| Antes | Depois |
|---|---|
| botão primário: "Concluir fechamento" | "Fechar outubro" (ou "Fechar o mês" quando o mês não estiver no contexto) |
| MASTER §5: `ação nomeada pelo verbo ("Concluir fechamento", "Desfazer importação")` | `ação nomeada pelo verbo e pelo objeto ("Fechar outubro", "Desfazer importação")` |

#### I3. "Livre", "planejado" e "sobra" do dia sem definição e com três conjuntos de números

- **Onde:**
  - brief, apêndice: "livre 6 h 45, com 30% de folga 4 h 43; tarefas planejadas 1 h 25; **sobra
    3 h 18**";
  - `02-voz` §1 e exemplo 1: "Livre hoje: 3 h 20" e "Planejado: 3 h 50 · Livre: 3 h 20. Não
    cabe por 30 min." (aqui "livre" é a capacidade já sem a folga);
  - `ui-kit.html` linhas 224–225 e 466–467: "Planejado até dormir 4 h 30" e "Livre, já com a
    folga de 30% 5 h 40"; e na Semana, o mesmo sábado aparece com "5 h 15" planejadas.
- **O que está errado:** "livre" quer dizer antes da folga no brief e depois da folga na voz e
  no kit. "Sobra" do dia não está no glossário (lá, "sobra" é só "sobra do mês"). O kit usa
  números que não batem com o apêndice nem consigo mesmo.
- **Por que importa:** é o número que responde "cabe?" no Hoje, o centro da promessa. Cada tela
  feita por um worker diferente vai calcular de um jeito.
- **Correção:** uma fórmula no glossário e os números do apêndice no kit.

| Termo (glossário, seção Tempo) | Definição | Exemplo do apêndice |
|---|---|---|
| livre | tempo sem compromisso na janela do dia, **já sem a folga de 30%** | Livre 4 h 43 |
| planejado | soma das tarefas estimadas do dia | Planejado 1 h 25 |
| sobra (do dia) | livre − planejado; se negativo, vira "não cabe por …" | Sobra 3 h 18 |

| Antes (ui-kit) | Depois |
|---|---|
| "Planejado até dormir 4 h 30" · "Livre, já com a folga de 30% 5 h 40" | "Livre 4 h 43" · "Planejado 1 h 25" · "Sobra 3 h 18", com a nota "folga de 30% já descontada" |
| Semana: "sáb 24, hoje · 5 h 15" | "sáb 24, hoje · 1 h 25" (o mesmo planejado do Hoje) |

Ajustar também "Livre hoje: 3 h 20" (`02` §1) para os números do apêndice ou marcá-lo com `*`
como exemplo fictício, como os outros exemplos da seção 5.

#### I4. Promessas maiores do que o produto entrega

Ver também a seção 6. Três frases-base contradizem dados do próprio planejamento.

| Onde | Antes | Problema | Depois |
|---|---|---|---|
| brief, princípio 2 | "Extratos, faturas, agenda e salas entram sozinhos; digitar é exceção." | No MVP extrato e fatura entram **por arquivo** que a pessoa importa (F-11 a F-13). O pilar 2 proíbe "automático" sem ressalva. | "Extratos e faturas entram por arquivo, agenda e salas são lidas sozinhas; digitar é exceção." |
| `01-plataforma` §1 e pilar 2 | "o mês não é uma surpresa (fatura revisada em 10 minutos)" · "fecha o mês em 10 minutos" | Os critérios de sucesso do brief dizem "≤ 15 min no 1º mês; ≤ 10 min a partir do 3º". Os 10 minutos dependem das regras aprenderem. | "fatura revisada em até 10 minutos depois que as regras aprendem" · "Você importa, revisa só o que as regras não resolveram e fecha o mês." |
| `01-plataforma` pilar 1 | "toda meta diz quanto pede em horas e em reais" | O brief diz "toda meta **pode** dizer" (princípio 5); metas nascem sem prazo e "Clássicos do Kurosawa" não tem custo. | "cada meta pode dizer quanto pede em horas e em reais, e o TomorrowPath mostra se cabe" |

#### I5. Ícones de Metas e de Desistir da meta leem como a letra "S"

- **Onde:** `assets/icons/metas.svg` (`M3 21h5a4 4 0 0 0 0-8H7a3 3 0 0 1 0-6h3` + bandeira) e
  `assets/icons/desistir-sem-culpa.svg` (o mesmo S + uma barra curta). Na captura
  `assets/icons/catalogo.png`, a 16–24 px, os dois aparecem como "S²" e "S'".
- **Por que importa:** é o mesmo problema que a marca gastou nove rodadas para evitar no
  símbolo (o "A"). Metas é item de navegação; um ícone que lê como letra compete com o rótulo.
  O próprio `07` §6 já admite que esses dois "precisam especialmente do nome".
- **Correção:** abrir a curva para que não feche em S: um só arco subindo da base à bandeira,
  como o percurso do `.goal`.

| Antes | Depois (proposta de geometria) |
|---|---|
| `metas.svg`: S em duas curvas + bandeira | uma curva só, de baixo à esquerda até o pé da bandeira: `M3 21c6 0 8-4 9-8s3-6 5-6` + bandeira em `M17 13V3h4l-1.5 2.5L21 8h-4` |
| `desistir-sem-culpa.svg`: S + barra | a mesma curva única terminando antes de uma barra vertical curta, sem bandeira |

Conferir a 16 px antes de adotar; a geometria acima é ponto de partida, não teste feito.

#### I6. Dois vocabulários de ícones; Ano e Reading Room com o mesmo desenho no kit

- **Onde:** `03-identidade-visual.md` §5 e o ui-kit listam Ano = "livro aberto", Metas =
  "bandeira de marco", Compra internacional = "globo". `07-iconografia.md` define
  `reading-room.svg` = **livro aberto**, Ano = volume fechado, Metas = percurso com bandeira,
  Compra internacional = moeda com setas (e §7 diz que a integração "fica para a implementação").
- **Por que importa:** quem desenha uma tela que mostra o almanaque e o card do Reading Room
  juntos hoje tem o mesmo ícone com dois sentidos. A regra "o mesmo nome em todo lugar" vale
  para ícone também.
- **Correção:** o `07` vira a fonte dos ícones próprios; `03` §5 e o MASTER apontam para ele.

| Antes (`03` §5) | Depois |
|---|---|
| "Vocabulário desenhado no kit: … Ano (livro aberto) … Metas (bandeira de marco) … Compra internacional (globo) …" | "Ícones próprios: `assets/icons/` e `07-iconografia.md` (fonte). Ano é o volume fechado; livro aberto é só do Reading Room. O ui-kit troca os três desenhos antigos na próxima revisão." |

#### I7. O MASTER não diz para onde vai o foco quando uma folha fecha

- **Onde:** `MASTER.md` §3. O Gaming Room tem "O foco nunca cai no `<body>`" (invariante 16) e
  "Foco tem um dono" (19). O TomorrowPath herdou o anel de foco, mas não a gestão dele.
- **Por que importa:** no celular quase toda escolha abre uma `.sheet` (categoria, destino da
  tarefa). Sem regra, o foco cai no `body` ao fechar e quem usa teclado ou leitor de tela perde o
  lugar na lista de lançamentos. É critério WCAG 2.4.3 (ordem de foco).
- **Correção:** acrescentar ao §3:

| Antes | Depois |
|---|---|
| (não existe) | "17. **O foco nunca cai no `<body>`.** Folha e diálogo são `<dialog>` nativo: ao abrir, foco no título ou na primeira opção; Esc fecha; ao fechar, o foco volta a quem abriu ou, se ele sumiu (lançamento revisado saiu da lista), ao próximo item da lista. Como no Gaming Room." |

#### I8. O horizonte do kit transborda e o equivalente em texto do celular está incompleto

- **Onde:** `ui-kit.html`, seção Hoje (captura a 1280 px, tema Dia): os rótulos "Almoço com a
  família", "Conserto do carro" e "Jogo do campeonato" saem da borda dos blocos e invadem o céu.
  No celular (linhas 466 em diante) os blocos perdem o rótulo, como previsto, mas a lista abaixo
  não tem a "Caminhada" que aparece na faixa.
- **Por que importa:** o horizonte é o elemento-assinatura do Hoje e o kit é a fonte que as telas
  copiam. A lista é o equivalente acessível (`03` §9); se falta um bloco, o texto não equivale ao
  desenho (WCAG 1.1.1 / 1.3.1).
- **Correção:**

| Antes | Depois |
|---|---|
| bloco com rótulo maior que o bloco | rótulo com `overflow: hidden; text-overflow: ellipsis` dentro do bloco e o nome inteiro na lista; ou o rótulo some quando o bloco tiver menos de ~90 px, como já acontece abaixo de 560 px |
| lista do celular: 11:00, 15:00, 20:00 | 09:00 Caminhada (feito) · 11:00 Almoço com a família · 15:00 Conserto do carro · 20:00 Jogo do campeonato |

#### I9. Estado vazio: símbolo da marca ou ilustração?

- **Onde:** `03` §6 ("O estado vazio do kit usa o próprio símbolo a 96 px em `--fg-muted`") e
  `ui-kit.html` linha 586. Mas `03` §1.6 e o MASTER invariante 14 dizem que "o símbolo da marca
  não é ícone", e `05-ilustracoes.md` entrega sete ilustrações justamente para estados vazios.
- **Por que importa:** três documentos dão três respostas; cada worker de tela vai escolher uma.
  Usar o símbolo em todo vazio também gasta a marca em telas sem nada.
- **Correção:**

| Antes (`03` §6) | Depois |
|---|---|
| "O estado vazio do kit usa o próprio símbolo a 96 px em `--fg-muted`." | "Estados vazios usam as ilustrações de `assets/brand/ilustracoes/` (160–240 px, `alt=""` quando o texto explica), conforme `05-ilustracoes.md`. O símbolo fica só na abertura e na capa." |

#### I10. Câmbio ambíguo e estorno anunciado como entrada no kit

- **Onde:** `ui-kit.html` linha 302 ("US$ 19,99 a R$ 5,46") e linha 316 (texto oculto
  "Entrada de" antes de "+ R$ 64,90" do estorno).
- **O que está errado:** "a R$ 5,46" lê como "para R$ 5,46", e o valor convertido não aparece
  na linha de detalhe. A voz (`02` §4) define "US$ 19,99 → R$ 109,15". O estorno, pelo glossário,
  é "valor que volta na fatura", não entrada; o leitor de tela diz "entrada de 64,90".
- **Por que importa:** é dinheiro no ritual do Mês. Ler um câmbio como valor erra a conta.
- **Correção:**

| Antes | Depois |
|---|---|
| "US$ 19,99 a R$ 5,46" | "US$ 19,99 → R$ 109,15 (cotação R$ 5,46)" |
| oculto: "Entrada de + R$ 64,90" | oculto: "Estorno de R$ 64,90"; visível: "+ R$ 64,90" com o ícone de estorno |

### Menor

| # | Onde | O que | Correção sugerida |
|---|---|---|---|
| M1 | `01-decisao-de-direcao.md` §3, §4, §5, §6 | O corpo ainda diz "o logotipo 'Mirante'", "o Mirante abre de manhã", "Newsreader no Mirante" e trata "Hoje cabe aqui." como candidata, já descartada pela plataforma | Trocar por TomorrowPath e registrar que a frase final é "Um caminho que cabe." |
| M2 | `01-plataforma` §3 e §5; `02-voz` §6 "O que fica em aberto", itens 2 e 3 | Dizem que a decisão e o brief ainda falam "de cima" e que o banner diz "Planos que cabem."; os três já foram atualizados (decisão linha 49, brief linha 15, `readme-banner.svg`) | Marcar os itens como resolvidos em 24/10/2026 |
| M3 | `README.md` (0 bytes) | A plataforma manda pôr ali a frase de marca e o pitch de 10 segundos; o arquivo está vazio | Banner + "Um caminho que cabe." + o pitch de `01` §6 + o que o projeto é hoje (planejamento, sem código) |
| M4 | `assets/brand/*-invertida.svg`, `*-mono.svg` | O `<title>` vira nome acessível: o leitor de tela diz "TomorrowPath (invertido, para fundo escuro)" | `<title>TomorrowPath</title>` em todos; a variante fica no nome do arquivo ou num comentário |
| M5 | `01-plataforma` §7 ("TomorrowPath · Ajustes") × `ui-kit.html` linha 647 ("Hoje · TomorrowPath") | Duas ordens para o título da janela | Página primeiro ("Hoje · TomorrowPath"): na aba estreita, o que muda aparece; corrigir o exemplo da plataforma |
| M6 | `MASTER.md` invariante 5 | Pílulas no masculino ("Pausado", "Concluído"); a meta é feminina ("Pausada", "Concluída", `01` §10) | "O texto da pílula concorda com o objeto: hábito pausado, meta pausada" |
| M7 | `01-plataforma` §10 e `02` glossário: estado "Largada" | Numa marca de caminho, "Largada" sozinha numa pílula lê como "a largada" (início de corrida) | Estado "Deixada de lado"; ação "Deixar de lado" (ou manter "largar" só como verbo em frase) |
| M8 | estados de mês, fatura, sala; "Encerrar o dia" e meta "Encerrada" | "Fechado/Fechada" com três sentidos; "encerrar" com dois | Pílula sempre com o objeto quando houver ambiguidade na mesma tela ("Sala fechada", "Fatura fechada", "Mês fechado") |
| M9 | `ui-kit.html` Mês | "Revisado" usa o ícone de "em andamento" (meio disco); "Parcela antiga" é tipo, mas está na coluna Situação; o passo "Fechado" usa o mesmo ícone de folha da parcela | "Revisado" com `revisado.svg`; "Parcela antiga" na linha de detalhe; "Fechado" com `fechado.svg` |
| M10 | `03` §3.3, `MASTER` invariante 6 | O tema ignora a preferência do sistema; as salas a seguem. Não é falha WCAG, mas quem usa o modo escuro por sensibilidade à luz abre num fundo claro | Manter Dia como padrão e oferecer "Automático (seguir o sistema)" em Ajustes > Aparência |
| M11 | `05-ilustracoes.md`, peças 01, 03, 06, 07 | Sol inteiro (a marca usa meio sol como "amanhã"); ponto oco no início do caminho em Metas, que `03` §1.6 proíbe no símbolo por lembrar rota; eucalipto como preenchimento grande das colinas | Registrar no `05` que as ilustrações são exceção à regra do acento, ou trocar as colinas para pedra; em revisão futura, meio sol e caminho sem ponto |
| M12 | `ui-kit.html` linhas 286, 350, 495, 505 | "Sobrou" (glossário: "sobra do mês"); "entra quando ele responder" (ele = celular ou PC?); "Enviar PDF da fatura" usa um verbo que o glossário não tem | "Sobra do mês"; "A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar."; acrescentar "enviar (do celular para o PC)" ao glossário |
| M13 | brief, "Áreas": Metas inclui "listas" e Salas inclui "listas nativas"; `01-plataforma` §9 põe Listas só em Salas | Listas em dois lugares | Seguir a plataforma: Listas ficam em Salas; tirar "listas" de Metas no brief |
| M14 | `01-decisao` §1 | "Existe um banco chamado Tomorrow" sem fonte | Citar a fonte que está em `00-exploracao.md` linha 19 (tomorrow.one, acesso 24/10/2026) |
| M15 | `ui-kit.html` linha 141 | Dois `<h1>` na página, e o segundo é a frase de marca, que a plataforma diz para não usar como título de tela | Espécime de tipo com `<p>` estilizado no tamanho de h1 |

---

## 4. Acessibilidade

Método: leitura de `tokens.css` e `ui-kit.css`; ui-kit aberto no Chromium (Playwright) a
1280 px, nos dois temas, servido por HTTP local; contraste recalculado por script
(WCAG 2.x, luminância sRGB, washes compostos sobre `--surface`). Não testei com leitor de tela
real nem com zoom de 200%.

### Contraste recalculado

Todos os pares conferem com a tabela de `03` §3.8 até a segunda casa. Pares com margem curta
estão em negrito: não podem ir para um fundo mais escuro (Dia) ou mais claro (Noite) sem nova
medida.

| Par | Dia | Noite | Mínimo | Resultado |
|---|---|---|---|---|
| `--fg` / `--bg` | 9,74 | 14,82 | 4,5 | passa |
| `--fg` / `--surface` | 11,46 | 13,53 | 4,5 | passa |
| `--fg-muted` / `--bg` | 5,20 | 8,55 | 4,5 | passa |
| `--fg-muted` / `--surface-3` | **4,72** | 6,29 | 4,5 | passa |
| `--fg-muted` / `--accent-wash` | 5,16 | 6,00 | 4,5 | passa |
| `--accent-text` / `--bg` (link) | 5,37 | 8,11 | 4,5 | passa |
| `--on-accent` / `--accent` (botão) | 6,32 | 8,11 | 4,5 | passa |
| `--danger` / `--surface` (texto de erro) | 6,29 | 6,66 | 4,5 | passa |
| `--fg` / wash ocre 10% (pílula de atenção) | 9,95 | 11,32 | 4,5 | passa |
| `--status-attention` / `--surface` (ícone) | 5,86 | 7,61 | 3 | passa |
| `--accent` / `--surface` (anel de foco) | 6,32 | 7,40 | 3 | passa |
| `--border-strong` / `--surface` (campo) | 4,36 | 3,83 | 3 | passa |
| `--border-strong` / `--surface-2` (bloco no céu) | 4,04 | **3,48** | 3 | passa |
| `--room-reading` / `--bg` (arco) | **3,40** | 7,59 | 3 | passa |
| `--room-gaming` / `--bg` (arco) | 3,98 | 8,91 | 3 | passa |
| `--data-2` / `--surface` (saídas) | 4,25 | 4,55 | 3 | passa |
| `--data-3` / `--surface` | 5,61 | **3,93** | 3 | passa |
| ouro e plasma originais / `--bg` | 2,00 e 1,71 | — | 3 | reprova: por isso o Dia usa `#9A7B32` e `#0B78C2` (decisão correta) |

Botão desabilitado (opacidade 0,7): 3,25:1 no Dia. A WCAG isenta controle desabilitado; está ok.

### Status só por cor

- **Passa:** pílulas com ícone e texto (conferido nos dois temas); dinheiro com sinal, ícone e
  texto oculto; "hoje" na Semana com a palavra e `aria-current="date"`; salas com o nome escrito;
  gráfico com hachura nas saídas e legenda com sinal.
- **Atenção:** o "chão" das sete janelas codifica horas pela altura, mas as horas vêm escritas
  embaixo. Ok.

### Alvo

- Desktop `--target-min` 32 px: passa no critério 2.5.8 da WCAG 2.2 (mínimo de 24 px). O alvo de
  44 px (2.5.5) é nível AAA na 2.1; o TomorrowPath o aplica no toque e até 719 px, o que é
  melhor que o mínimo.
- O link "?theme=dark" do kit tem 19 px de altura, mas está dentro de texto corrido, caso que a
  norma isenta.

### Foco visível

Conferido com Tab real no tema Noite: anel sólido de 2 px em `#7DBBA6`, afastamento de 2 px,
com `:focus-visible`. A barra inferior escondida no desktop está em `display: none` e não recebe
foco. Falta a regra de retorno do foco (I7).

### Movimento

Todas as transições e animações do `ui-kit.css` estão dentro do único bloco
`@media (prefers-reduced-motion: no-preference)` (linha 1214). O único laço é o brilho do
esqueleto, como o MASTER prevê.

### Leitor de tela

- Estorno anunciado como "Entrada de" (I10).
- `<title>` das versões invertida e mono vira nome acessível com metadado de arquivo (M4).
- Dois `<h1>` no kit (M15).
- Nenhum `<img>` sem `alt`, nenhum botão ou link sem nome, nenhum campo sem rótulo no kit
  (varredura de DOM); `lang="pt-BR"` presente.

---

## 5. Terminologia

| Conceito | Formas encontradas | Onde | Forma recomendada |
|---|---|---|---|
| passo do fechamento | Revisado / revisando | `01` §10, brief F-17, MASTER §3 × MASTER §5, `03` §2, ui-kit, `.superdesign` | **Revisado** (I1) |
| ação de fechar o mês | Fechar o mês, Fechar outubro / Concluir fechamento / concluir o fechamento | `01` §10, `02` ex. 13 × MASTER §5, ui-kit, brief | **Fechar outubro** (ou "Fechar o mês") (I2) |
| números do dia | livre (antes ou depois da folga) / livre, já com a folga / sobra / planejado até dormir | brief × `02` × ui-kit | **Livre** (já sem a folga), **Planejado**, **Sobra** (I3) |
| resultado do mês | sobra do mês / Sobrou | `02` glossário × ui-kit | **Sobra do mês** (M12) |
| câmbio | US$ 19,99 → R$ 109,15 / US$ 19,99 a R$ 5,46 | `02` §4 × ui-kit | **US$ 19,99 → R$ 109,15 (cotação R$ 5,46)** (I10) |
| sinal do valor | −R$ 38,00 / − R$ 157,90 | `02` §4 × ui-kit | **−R$ 38,00** sem espaço entre sinal e R$; se o espaço vier do ícone, ajustar o CSS |
| ícone de Ano | livro aberto / volume fechado | `03` §5, ui-kit × `07` | **volume fechado**; livro aberto só no Reading Room (I6) |
| ícone de Metas | marco aberto / bandeira de marco / curva com bandeira | `01` §10 × `03` §5 × `07` | **percurso com bandeira**, sem forma de S (I5, I6) |
| Listas | dentro de Metas / dentro de Salas | brief × `01` §9 | **Salas › Listas** (M13) |
| título da janela | TomorrowPath · Ajustes / Hoje · TomorrowPath | `01` §7 × ui-kit | **Hoje · TomorrowPath** (M5) |
| estado da tarefa largada | Largada | `01`, `02` | **Deixada de lado** (M7) |
| gênero das pílulas | Pausado, Concluído / Pausada, Concluída | MASTER × `01` §10 | concorda com o objeto (M6) |
| palavras evitadas em documento interno | "ajustar o rumo", "se atrasou" | brief, tabela "Para quem e para quê" | "ajustar cedo", "se a semana apertou" (é texto interno; vale corrigir para não virar copy por cópia) |

Conferi também o que está **consistente** em todos os arquivos lidos: grafia `TomorrowPath`
(nenhum "Tomorrow Path", "TP" ou "Mirante" nos SVGs, no MASTER, nos tokens, no kit ou no
`.superdesign`), "Google Agenda" na interface, "atrás do ritmo", "passou do limite", "para
revisar", "Conectado ao TomorrowPath".

---

## 6. Afirmações sem sustentação e promessas

| Afirmação | Onde | Situação | O que fazer |
|---|---|---|---|
| "entram sozinhos" (extratos, faturas) | brief, princípio 2 | **contradiz F-11 a F-13** (arquivo) | I4 |
| "fecha o mês em 10 minutos" | `01` §1 e pilar 2 | **contradiz** o critério do brief (≤ 15 min no 1º mês) | I4 |
| "toda meta diz quanto pede" | `01` pilar 1 | **mais forte** que o brief ("pode dizer") | I4 |
| "Os dados ficam no seu PC" | `01` pilar 4 | verdadeiro para o banco, mas o celular guarda a fila de captura (F-05; ícone `guardado-no-celular.svg`; kit: "fica guardada neste celular") | "Os dados ficam no seu PC; o celular só guarda o que você anotou até o PC responder." |
| "Integrações externas só leem" | brief, princípio 3 | vale para o MVP; F-42 (V1) escreve blocos numa agenda do Google | "No MVP, integrações externas só leem." (a voz já prevê a troca do texto do Google na V1) |
| "nenhum dos apps estudados liga meta a custo" | `01` §3 | interno, com fonte na síntese da pesquisa; não conferi a síntese | manter como uso interno, como já está |
| licença OFL permite logo feito da fonte | `03` §1.3 | o próprio documento diz que **não foi reconferida** | conferir na FAQ da OFL antes de qualquer uso público; para uso pessoal não pesa |
| "Não lê 'A'", "lê como estrada" | `03` §1.1 | avaliação visual do autor, declarada como tal | manter a pendência `03` §13.1: mostrar o símbolo ao Felipe sem contexto |

Nenhuma afirmação de "sincroniza com seu banco", "seguro como um banco", "na nuvem" ou
"controle total" apareceu nos arquivos de identidade, nos SVGs ou no kit.

---

## 7. Parentesco com o Reading Room e o Gaming Room

Comparei com `stacks/librarian/webapp/design-system/stacks-library/MASTER.md` e
`gaming-room/design-system/gaming-room/MASTER.md` (leitura local, sem alteração).

| Regra-mãe | Reading Room | Gaming Room | TomorrowPath |
|---|---|---|---|
| um acento só | ouro | plasma | eucalipto ✓ |
| status nunca só por cor, texto da pílula em `--fg` | sim | sim | sim ✓ |
| mesmos nomes de token semânticos | sim | sim | sim ✓ |
| Inter no corpo, fonte de título própria | Fraunces | Outfit | Newsreader ✓ |
| movimento só com `no-preference`, um por tela | sim | sim | sim ✓ |
| seleção `aria-pressed`, segmentado `fieldset` | sim | sim | sim ✓ |
| foco nunca cai no `body` | — | invariante 16 | **falta** (I7) |
| tema segue o sistema | sim | sim | não, de propósito (M10) |
| rótulo de seção em caixa alta | — | sim | não, de propósito (editorial) |
| gráfico de uma série no acento | — | sim | não, de propósito (verde não pode ser dinheiro) |

As três divergências marcadas "de propósito" estão justificadas em `03` e são coerentes com a
personalidade (claro, editorial, dinheiro sem verde). A família continua reconhecível.

---

## 8. O que está bom e deve ser preservado

- **A regra "o caminho mora na marca, não na tela"** (`01` §2 e `02` §1). Evita o maior risco
  do nome novo: "você saiu do caminho" e "rumo ao futuro". Os exemplos 14 e 16 da voz mostram
  isso melhor que qualquer regra.
- **"Um caminho que cabe."** com "um" e não "o": não promete o trajeto certo e não mente em dia
  ruim. A análise das três alternativas é honesta.
- **Dinheiro sem verde e vermelho**, levado até o gráfico (ardósia lisa × barro hachurado) e
  até o ícone de importar ("não sugere conexão com o banco").
- **Cores das salas trocadas pelas versões claras no Dia** depois de medir que as originais
  reprovam (2,00 e 1,71:1). Decisão certa e documentada.
- **O processo do símbolo:** 30 variações, renderizadas a 16 px, com o motivo de cada descarte
  ("cogumelo", "broto", "A"). O favicon com desenho próprio é a saída correta para 16 px.
- **Tokens limpos:** nenhum hex fora de `tokens.css`, nenhum `uppercase`, contrastes que o
  próprio kit recalcula no navegador.
- **A lista de ícones que não devem existir** (`07` §5): chama de sequência, cadeado em sala
  fechada, nuvem em "guardado no celular". Protege o pilar "sem culpa" e a honestidade.
- **Ilustrações com cinco tintas exatas** e leitura conferida nos dois fundos; estado escrito
  fora da arte.
- **A voz**, em especial: erro com o que houve, o que foi salvo e o que tentar; "Começar só com
  hoje" na volta; desistir que preserva o que foi feito.

---

## 9. Escopo e evidência

| Lido | Feito |
|---|---|
| `contexto-comum.md`, brief B3 | — |
| `docs/brand/01-decisao-de-direcao.md`, `01-plataforma-de-marca.md`, `02-voz-e-tom.md`, `03-identidade-visual.md`, `05-ilustracoes.md`, `07-iconografia.md` | revisão completa contra a plataforma e a voz |
| `design-system/tomorrow-path/MASTER.md`, `tokens.css`, `ui-kit.css` (busca de movimento, hex e caixa alta) | contraste recalculado por script, 26 pares × 2 temas |
| `ui-kit.html` | aberto no Chromium do Playwright a 1280 px, Dia e Noite, servido por `python -m http.server` local; texto extraído, varredura de DOM (rótulos, nomes, `alt`, `lang`), teste de foco com Tab; capturas de Marca, Hoje/Semana, Mês e Salas |
| `assets/brand/*.svg` (15), `assets/icons/*.svg` (amostra) e `catalogo.png`, `assets/brand/ilustracoes/conferencia.png` | títulos, cores e nomes antigos conferidos por busca; leitura visual |
| `docs/plan/01-product-brief.md`, `README.md` | terminologia e promessas |
| MASTER do Reading Room e do Gaming Room | comparação de invariantes (somente leitura) |
| `.superdesign/design-system.md` | vocabulário |

Não revisei `docs/design/drafts/` (parte B3b) nem `00-exploracao.md` além da fonte do banco
Tomorrow. Não testei o kit a 390 px, com zoom de 200% nem com leitor de tela real. As capturas
foram temporárias e removidas; o servidor local foi encerrado. Nenhum outro arquivo foi alterado.
