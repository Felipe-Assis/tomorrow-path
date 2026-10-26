# Crítica D-1 (iteração 7): o draft que faltava e a conferência dos existentes

Worker D-1 (Opus 5.5), 26/10/2026, branch `wp/D-1-drafts`. Fontes: `05-plano-de-implementacao.md` §3 (linha
D-1), `MASTER.md`, `narrativa-e-hierarquia.md` §2 a §4, `02-voz-e-tom.md` §6 (tabela 6.4), `dados-do-dia.md`,
`critica-d6-v5.md`, `critica-d7-v6.md`, `critica-t2-v4.md`. Skills: `frontend-design` e `design:design-critique`.

## Resumo

- Faltava um draft: **envio de arquivo pelo celular**. Ele agora existe em `mes-envio-celular.html`, com seis
  estados e capturas em 390 e no desktop, Dia e Noite.
- Os 13 drafts que já existiam foram **conferidos, não refeitos**. A tabela 6.4 e o `dados-do-dia.md` batem com
  o que a tela mostra. As cinco diferenças de texto vêm da revisão B8 (`docs/brand/10-revisao-v4.md`), que é
  posterior à tabela 6.4.
- Só tokens: o único valor cru que sobrava era `#000` em duas máscaras de transparência (Semana e Salas). Virou
  `var(--fg)`, e as capturas antes e depois são idênticas byte a byte.
- O resultado da T-3 ainda não existe: o dono não fez a semana de teste. `hoje.html` ganhou um comentário com as
  quatro perguntas do `09` §3 e o estado "pendente", sem mudar a tela (decisão do coordenador).
- Conferido no Chromium: 342 aberturas (13 telas + 6 estados da nova × 9 larguras × 2 temas), sem erro de
  console, sem requisição externa, sem rolagem horizontal e sem item alto aberto.

## 1. O draft novo: `mes-envio-celular.html`

Tela de ação, como a Captura (`narrativa` §3.11): o título é a ação. O texto do botão e do título é o do
vocabulário fixado da voz ("Enviar PDF da fatura"; enviar = do celular para o PC).

| Estado (`?estado=`) | Manchete | O que a tela mostra |
|---|---|---|
| `escolher` (padrão, vazio) | Enviar PDF da fatura | ilustração `02-dinheiro-sem-importacao` (invariante 18), "Nenhum arquivo escolhido.", "PDF, CSV ou OFX, da fatura ou do extrato.", primário "Escolher arquivo" (seletor de arquivo, `03` §8) |
| `pronto` | Enviar PDF da fatura | o arquivo, a conta (Cartão Nubank, Cartão Inter, Conta Nubank, a mesma lista da Importação), "O PC lê o arquivo e monta a prévia.", "Nada é gravado antes de confirmar." (`narrativa` P6), primário "Enviar PDF da fatura" |
| `enviando` (carregando) | Enviar PDF da fatura | pílula "Enviando", barra com a porcentagem, "Cancelar envio" |
| `chegou` | O PDF chegou ao PC. | pílula "Chegou ao PC", "4 lançamentos lidos e 1 valor para conferir." (a manchete da Importação das 08:31), primário "Conferir a prévia", que abre `mes-importacao.html` |
| `sem-conexao` (erro e desatualizado) | Enviar PDF da fatura | "Sem conexão com o PC" (`04` §4.5), "O arquivo não fica guardado neste celular. Envie de novo quando o PC responder." (a fila offline é só de tarefa e hábito, `01` F-05), primário "Tentar de novo"; no apoio, "Lido do PC às 08:30. Pode ter mudado." |
| `recusado` (erro) | Enviar PDF da fatura | "Este arquivo não dá para enviar", "O TomorrowPath lê PDF, CSV e OFX da fatura ou do extrato. Nada foi enviado.", primário "Escolher outro arquivo" |

Decisões e por quê:

| Decisão | Por quê |
|---|---|
| O arquivo e a ação moram num próximo passo empilhado | MASTER §5.2, regra 3 (passo com conteúdo é empilhado). Ele já vem logo depois da manchete no DOM, então a decisão 15 vale no celular sem o kit mover nada |
| Hora 08:30 no envio e 08:31 na chegada | a Importação das 08:31 é a prévia desse mesmo lote, e o Fechamento das 08:40 diz "O lote de hoje chegou às 08:31" (regra do tempo: o mesmo lote tem um só estado na mesma hora) |
| Arquivo `fatura-nubank-outubro-2026.pdf`, 1 página | é o arquivo e a página que a Importação já mostra |
| A fatura no apoio só com "Até agora" e "Compras" | "fecha hoje" e "vence 01/11" já estão no subtítulo (`V§6` 6.2, subtítulo, regra 3) |
| Sem "Como o envio funciona" | os estados já dizem o que acontece; o texto repetia o título do passo e o erro |
| A partir de 1024 px, apoio ao lado do cartão (7/12 + 5/12) | `narrativa` §4.1: protagonista e próximo passo lado a lado onde couber. A 1440 o cartão em largura cheia deixava a pílula longe do nome do arquivo |
| "Estados deste rascunho", recolhido | atalho para quem revisa o draft. Não é texto de produto e não vai para o código |

## 2. Conferência dos drafts existentes

### 2.1 Tabela 6.4 da voz

Lido o texto renderizado (rótulo, `h1`, subtítulo, título e linha do próximo passo) das 13 telas a 1440 px.

| Tela | Resultado |
|---|---|
| Hoje, Captura, Fechamento, Importação, Metas, Ajustes | igual à tabela 6.4 nas quatro camadas (a Importação com "fecha hoje" da D7 no lugar de "fecha 28/10") |
| Volta | rótulo com 08:40 e o clima a mais: decisão registrada na T2 (`critica-t2-v4.md` §2: o palco é o céu, então o rótulo é o do Hoje) |
| Encerramento | próximo passo "Para quando ficam o orçamento e os livros?" no lugar de "2 tarefas ficaram abertas": revisão B8, item B9 (o título repetia a manchete) |
| Semana | "domingo sem agenda" no lugar de "domingo livre": B8 M7 e `dados-do-dia.md` ("A Semana diz 'domingo sem agenda', não 'domingo livre'") |
| Calendário | próximo passo "Faltam 4 lançamentos de outubro para revisar" e subtítulo sem a fatura: B8 M10; a data da fatura mudou na D7 |
| Detalhe da meta | "Faltam 5 livros em 10 semanas, e você está no ritmo." e próximo passo "Faltam 2 h por semana para todas as metas": B8 M6 |
| Salas | "Você está lendo Grande Sertão e jogando Silksong.": B8 M8 |
| Investimentos | fora da tabela 6.4 (tela da D4 e D6); confere com `dados-do-dia.md` "Investimentos (D6)" |

Nenhum termo da 6.3 em texto visível (marco, modo, folga, coube, Rituais, "pede atenção", "com erro", "N de M",
"esperaram", hora "9h45"). As ocorrências achadas na varredura do HTML são nomes de classe, de ícone ou
comentários.

### 2.2 `dados-do-dia.md`

- Sem Itaú, IPVA em outubro, Japão, R$ 7.200, freela de R$ 1.750, "fecha 28/10" ou "05/11" ligados à fatura.
  São Paulo só aparece como opção do seletor de cidade em Ajustes, como o `DD` manda.
- Regra do tempo: nas telas das 08:40, caminhada e conta de luz aparecem como planejadas. O Calendário diz
  "Nada feito ainda: a caminhada é às 09:00." O que aparece como pago é a fatura de setembro (01/10) e as
  contas fixas do dia 10.
- Valores conferidos tela a tela: Hoje (09:45, 10:05, R$ 286,40, "Fecha hoje"), Encerramento (10:02, 31/10,
  linha do dia), Semana (13 tarefas, R$ 842,23, 25 h 40, R$ 212,40, 01/11), Fechamento (R$ 1.180,00,
  R$ 4.312,80, vence 01/11), Volta (18/10, 01/11), Metas (R$ 38.400 de R$ 60.000, 12 h, R$ 2.529,65), Salas
  (62%, 18 h, 22:10, 08:12), Investimentos (R$ 88.684,72, R$ 78.000,00, R$ 10.684,72, R$ 39.180, PTAX 5,0377,
  staking R$ 23,80 e R$ 214,60), Ajustes (20/10, 12/11, 06:10, 06:12, 08:38, 18,4 MB, `casa-01`).

### 2.3 Só tokens (ADR-08)

| Achado | O que foi feito |
|---|---|
| `semana.html` e `salas.html` usavam `#000` dentro de `mask-image: linear-gradient(...)` | trocado por `var(--fg)`. A máscara só lê a transparência, então a tela não muda: as capturas de Semana e Salas a 390 e 1440, Dia e Noite, página inteira, saíram **idênticas byte a byte** antes e depois. Por isso os PNG dessas telas não foram refeitos |

Nenhum outro hex, `rgb()` ou `hsl()` nos 14 drafts. Os links para `meu.pluggy.ai`, `127.0.0.1:8788` e `:8790`
são links, não requisições.

### 2.4 T-3 no draft do Hoje

`hoje.html` tem, no começo do `<main>`, um comentário "Resultado da T-3" com as quatro perguntas do `09` §3 e o
estado **pendente, aguardando as notas do dono**. Um comentário não muda a tela, então os PNG do Hoje ficaram.

## 3. Crítica de design (`design:design-critique`)

### Impressão geral

Em dois segundos a tela diz o que fazer: o título é a ação, e o único botão cheio está logo abaixo. O que mais
ajuda é a continuidade com a Importação. O cartão de chegada repete a manchete da prévia ("4 lançamentos lidos e
1 valor para conferir."), e quem toca em "Conferir a prévia" cai na mesma frase.

### Usabilidade

| Achado | Severidade | O que foi feito ou fica |
|---|---|---|
| Sem conexão, a pessoa podia achar que o arquivo ficou na fila, como a tarefa da Captura | 🟡 Média | o erro diz que o arquivo não fica no celular, e a pílula "Neste celular" só aparece nesse estado. Resolvido |
| A 1440, o cartão em largura cheia afastava a pílula do nome do arquivo | 🟡 Média | apoio ao lado do cartão a partir de 1024 px. Resolvido |
| O subtítulo da chegada repetia "Nubank" duas vezes e quebrava em duas linhas a 390 | 🟢 Baixa | "Cartão Nubank · chegou às 08:31". Resolvido |
| A fatura no apoio repetia "fecha hoje" e "vence 01/11" do subtítulo | 🟢 Baixa | ficaram só "Até agora" e "Compras". Resolvido |
| PDF com senha e arquivo acima do limite não têm estado desenhado | 🟢 Baixa | os documentos não dizem onde a senha é digitada nem qual é o limite (`03` §8). Fica para a 1.11, que tem o aceite "um PDF enviado em 390 px chega à prévia" |

### Hierarquia

- **O que o olho pega primeiro:** o título "Enviar PDF da fatura", depois o botão cheio. Está certo para uma
  tela de ação.
- **Ordem de leitura:** rótulo, manchete, subtítulo, cartão (arquivo, conta, ação), apoio. A ordem do DOM e do
  Tab é a mesma em 390 e no desktop (`narrativa` P8).
- **Ênfase:** um primário visível em cada estado. Durante o envio não há primário, só "Cancelar envio".

### Consistência

| Elemento | Situação |
|---|---|
| Casca, manchete, cartão, estado vazio, estado de erro, pílulas, fatos, dobra | do kit, sem variação. O CSS da tela tem só a linha do arquivo, a barra de envio e a grade |
| Lista de contas | a mesma da Importação |
| Ícones | os da Importação mais `i-celular` (de Ajustes); nenhum `<use>` órfão |

### Acessibilidade

- **Contraste do texto**, medido no navegador nos seis estados, 390 e 1440: menor razão 5,2:1 no Dia e 7,4:1 na
  Noite.
- **Alvos de toque:** nenhum controle da tela nova abaixo de 44 px até 719 px. O seletor de arquivo é um
  `<label>` com o `<input type="file">` por cima, com o foco desenhado no rótulo.
- **Leitor de tela:** uma região `role="status"` anuncia o envio e a chegada. Os erros têm `role="alert"`. Ao
  chegar, o foco vai para o título e, ao começar o envio, para "Cancelar envio".
- **Movimento:** a barra muda de largura sem transição, então funciona igual com movimento reduzido.

### O que funciona

- A tela termina exatamente onde a Importação começa: o mesmo lote, a mesma frase, a hora seguinte.
- O erro sem conexão é honesto sobre a diferença entre arquivo e tarefa, que a Captura deixa implícita.

### Orçamento de texto (`narrativa` P5)

Contei por script as palavras visíveis na primeira tela, fora da navegação. A nova tela dá de 47 a 69 a 390
(contando a linha "Dados de exemplo" e o "Estados deste rascunho", que não são produto). Com o mesmo script, os
drafts aprovados dão Hoje 57, Fechamento 58, Importação 64 e Captura 105. Ou o método das ondas anteriores era
outro, ou o orçamento de 35 nunca foi medido assim. A nova tela fica no nível das aprovadas. O método de
contagem fica como pendência (seção 5).

**Itens altos abertos: nenhum.** Nos drafts existentes, os itens altos da B8 (A1 a A3) foram fechados pela P4
(`10-revisao-v4.md`, "Correções da revisão 10"). As críticas D6, D7 e T2 só têm pendências baixas ou médias.

## 4. Conferência no navegador

`playwright-core` 1.63 do cache do npx com `chromium-1243`, movimento reduzido, `?theme=` mais
`prefers-color-scheme`. Servidor `python -m http.server 8813 --bind 127.0.0.1`, aberto só para a conferência.

| Conferência | Resultado |
|---|---|
| 13 telas + `mes-envio-celular` nos 6 estados × 320, 375, 390, 640, 768, 1024, 1280, 1440, 1920 × Dia e Noite (342 aberturas) | 0 erro ou aviso de console, 0 exceção, 0 requisição fora de `127.0.0.1:8813`, 0 resposta ≥ 400, `scrollWidth` ≤ janela fechado e com todos os `details` abertos, 1 `h1`, no máximo 1 primário visível, 0 `<use>` sem símbolo; na tela nova, 0 alvo abaixo de 44 px até 719 px |
| Contraste do texto da tela nova | nada abaixo de 4,5:1 |

**Capturas novas (26)**, janela de 900 px de altura (844 a 390), como a Importação:

| Tela | Arquivos |
|---|---|
| Envio pelo celular | `mes-envio-celular.png` (1440), `-noite`, `-1920`, `-1024`, `-768`, `-390`, `-390-noite` (estado padrão, sem arquivo); `-390-pronto`, `-390-enviando`, `-390-chegou`, `-390-sem-conexao`, `-390-recusado`; `-chegou` (1440) |
| As 13 telas que já existiam | `<tela>-390-noite.png`, o primeiro quadro de 390 × 844 na Noite, que faltava em todas. O enquadramento é o mesmo do `-390` Dia (conferido lado a lado na Captura) |

Nenhum PNG existente foi refeito: Semana e Salas renderizam igual (2.3) e o Hoje só ganhou um comentário (2.4).

## 5. Pendências

| Pendência | Para quem |
|---|---|
| Resultado da T-3 (`09` §3): o critério da D-1 fica aberto até o dono fazer a semana de teste e as notas entrarem no comentário de `hoje.html` | dono, depois coordenador |
| `dados-do-dia.md` precisa de duas linhas que este WP não pode escrever (§7 do plano): "Envio pelo celular: 08:30, `fatura-nubank-outubro-2026.pdf`, 1 página, chega ao PC às 08:31 (a prévia da Importação)" e, na tabela "Hora de cada tela", "Envio pelo celular · 08:30 (chegada 08:31)" | WP de docs da fase (0.5 ou 1.19) |
| A tabela 6.4 da voz ainda traz o texto anterior à B8 em Encerramento, Semana, Calendário, Detalhe da meta e Salas, e não tem Investimentos nem o Envio pelo celular | WP de docs da fase |
| O orçamento de 35 palavras da `narrativa` P5 não tem método de contagem escrito, e nenhum draft passa nele quando se conta todo texto visível | coordenador ou designer |
| O kit (`ui-kit.html`, moldura do celular, por volta da linha 1199) ainda diz "A fatura fecha dia 28.". Pela D7, a fatura fecha hoje. O kit não é deste WP | dono do kit |
| PDF com senha e arquivo acima do limite sem estado desenhado | 1.11 |

Temporários: scripts de conferência, contagem e captura ficaram na pasta de rascunho da sessão, fora do
repositório. O servidor local foi encerrado no fim.
