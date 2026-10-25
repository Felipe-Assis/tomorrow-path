# Crítica D4 (iteração 4): Investimentos

Tela nova `docs/design/drafts/investimentos.html`, na área Dinheiro, em 25/10/2026. A tela mostra o
sábado, 24/10/2026, como as outras.

## Resumo

- **Pergunta da tela:** o dinheiro guardado está rendendo? A manchete responde com um número só:
  "O que você guardou rendeu R$ 3.569,92."
- **Palco:** linha do valor no fim de cada mês (12 meses) sobre a linha do dinheiro guardado. A faixa
  entre as duas é o que rendeu. Uma terceira linha, pontilhada, mostra o mesmo dinheiro no CDI.
- **Próximo passo:** atualizar o valor da Caixinha Japão, que foi informado à mão em 20/10 e é o
  valor que a meta da viagem lê. Salvar responde no lugar: manchete, subtítulo, meta e lista se
  recalculam.
- **Apoio:** onde está o dinheiro (por tipo, uma série, sem quinta cor), comparação com o CDI e a
  inflação, dinheiro da viagem, cripto em reais e de onde vem cada número.
- **Fora da tela:** recomendação, imposto, cotação ao vivo e previsão. Isso está escrito num aviso no fim.
- **Conferido:** 18 combinações (9 larguras de 320 a 1920 × Dia e Noite do sistema), sem erro de
  console, requisição externa ou rolagem horizontal.
- **Pendências do coordenador:** o valor da meta do Japão nas outras telas (R$ 7.200 ou R$ 7.410) e
  o link de Dinheiro nas outras telas (seção 6).

## 1. O que a tela tem, camada por camada

| Camada | Conteúdo | Base |
|---|---|---|
| Rótulo | Dinheiro · Investimentos · sábado, 24 de outubro (celular: sáb, 24/10) | `02-voz-e-tom.md` §6.2, rótulo 1: sem hora, porque a hora não muda a leitura |
| Manchete | O que você guardou rendeu R$ 3.569,92. | R10 §3.2, "primeiro o real"; §6.2: 7 palavras, sem dois-pontos e sem ênfase |
| Subtítulo | Vale hoje R$ 38.819,92 · Guardado R$ 35.250,00 · R$ 912,61 abaixo do CDI em 12 meses | §6.2, subtítulo 1 a 3: números por trás da manchete, sem repetir o dela. Os dois primeiros têm dica e folha |
| Palco | gráfico de linhas: quanto vale, quanto você guardou, a diferença em faixa e o CDI pontilhado; rótulos diretos na ponta a partir de 640 px; "Ver em tabela" no pé | R10 §3.5 (patrimônio por mês, 12 meses); R11 §2 (separar entradas da variação, sem trocar rótulo) |
| Próximo passo | Atualizar o valor da Caixinha Japão · "Você informou R$ 7.410,00 em 20/10. A meta da viagem usa este valor." · [Atualizar o valor] | R10 §4.2 (a meta lê o valor da conta ligada); R11 (data e origem de cada valor) |
| Apoio | Onde está o dinheiro · Comparado com o CDI e a inflação · Dinheiro da viagem · Cripto em reais · De onde vêm os números | R10 §3.1 a §3.5 |

### Interação

- **Gráfico:** uma coluna invisível por mês, num só ponto de Tab (`data-roving`). Setas andam entre
  os meses. Hover e foco mostram a dica do kit, com vale, guardado, guardado no mês, quanto rendeu até
  ali e o valor no CDI. Enter ou toque abre a folha genérica do kit (`data-sheet-fill`). Uma linha guia
  marca o mês em foco. Julho explica a retirada ("R$ 1.800,00 guardados e R$ 975,00 retirados para
  Salvador").
- **Números do subtítulo:** `.num-trigger` com dica e folha.
- **Atualizar a Caixinha:** folha com um campo de dinheiro. Valor inválido mostra o erro do kit ("Use
  só números, como 7.428 ou 7.428,30."), com `aria-invalid`. Salvar fecha a folha, devolve o foco ao
  botão e recalcula tudo no lugar, sem aviso (MASTER §5.3, regra 3: salvar campo responde no lugar).
  O cartão passa a dizer "Atualizado hoje às 08:41, com R$ 7.428,30. A meta da viagem já usa este valor."
- **Movimento:** as linhas se desenham uma vez, em `--motion-reveal`, e o CDI aparece depois. Tudo fica
  dentro de `prefers-reduced-motion: no-preference`. Dinheiro não conta.
- **Celular:** o próximo passo vem logo depois da manchete (decisão 15). O gráfico fica com 240 px, mostra
  um mês sim, outro não, no eixo, e tira os rótulos da ponta. A legenda e a tabela fazem o papel deles.

## 2. Escolhas e por quê

| Escolha | Por quê | Alternativa recusada |
|---|---|---|
| Manchete sobre o que rendeu, não sobre o total | A pergunta do dono é "está dando resultado?". O total vai para o subtítulo | "Seus investimentos valem R$ 38.819,92": responde "quanto tenho", mas esconde o resultado |
| Guardado desde sempre, comparação em 12 meses | O guardado precisa incluir o que já existia antes da janela, senão a faixa do que rendeu não fecha. CDI e inflação comparam a mesma janela que o gráfico mostra | Só 12 meses: a manchete teria que dizer "em 12 meses" e o total ficaria sem explicação |
| Linhas, não colunas empilhadas | Com eixo de 20 a 40 mil, a diferença de R$ 210 a R$ 3.570 aparece. Colunas precisam começar do zero, e a parte do que rendeu ficaria com 2 a 20 px | Colunas de custo e valorização, como no Murano: R11 avisa que medem outra coisa |
| CDI dentro do palco, inflação no apoio | Uma linha a mais ainda se lê, duas não. O CDI é a comparação que o dono faz primeiro | Três linhas de comparação |
| Tipo de investimento em lista com barra de uma série | Cinco tipos e a paleta de dados tem 4 cores (invariante 13). Cor de categoria de gasto em tipo de investimento confundiria | Barra única dividida em 5 cores (R10 §3.4) |
| "Cripto em reais" com o efeito do dólar | R10 §3.3. Uma frase explica por que o valor mexe | Tabela de variação por moeda: vira app de investimento |
| Próximo passo de dado velho, não de ação de mercado | A tela não recomenda nada. A única coisa útil a fazer é manter o valor certo, e a Caixinha é o dado mais velho e o que a meta lê | "Guardar R$ 1.400 da viagem": o app não faz isso |
| Aviso fixo no fim | "Valores antes do imposto. O TomorrowPath não calcula imposto e não sugere comprar nem vender." O limite da tela fica escrito, não só implícito | Rodapé jurídico longo |

## 3. Voz e tom (V2, `02-voz-e-tom.md` §6)

Revisto depois da mensagem do coordenador de que a V2 terminou. O texto visível foi conferido por
script (procura de termos proibidos, ponto e vírgula e dois-pontos) e à mão.

| Antes (primeira versão) | Depois | Regra |
|---|---|---|
| manchete com o número em `<em>` (Aurora) | número sem ênfase | §6.2 regra 9 |
| rótulo com "08:40" | sem hora | rótulo 1 |
| subtítulo com dois itens | três itens, o terceiro é a comparação com o CDI | subtítulo 1 e 3 |
| "Meta ligada" | "Dinheiro da viagem" | termo interno, a coisa pelo nome (regra 5) |
| "Na Caixinha Japão (Nubank): R$ 7.200,00 guardados, R$ 1.400 por mês desde junho; rendeu…" | "Está na Caixinha Japão, do Nubank. Você guardou R$ 7.200,00 desde junho, e o dinheiro rendeu R$ 210,00." | sem dois-pontos e sem ponto e vírgula; frase que se diz |
| "Hoje vale R$ 1.562,48 a mais: ficou acima da inflação." | "Hoje vale R$ 1.562,48 a mais, acima da inflação." | sem dois-pontos |
| "No CDI · R$ 912,61 a mais que hoje." | "Se tivesse ficado no CDI · R$ 912,61 a mais do que vale hoje." | ambíguo; agora diz o quê |
| "Em reais, +6,1%." | "Em reais, subiu 6,1%." | teste da voz alta |
| "arquivo importado em 20/10; cotação de hoje, 08:00" | "arquivo importado em 20/10 e cotação de hoje às 08:00" | sem ponto e vírgula |
| "Fim de cada mês; outubro vai até hoje." | "Fim de cada mês, e outubro vai até hoje." | idem |
| "Atualizado hoje, 08:41: R$ 7.428,30." | "Atualizado hoje às 08:41, com R$ 7.428,30." | idem |

Palavras da R10 e da revisão M9 seguidas: "guardado" e "rendeu" no lugar de aporte e rentabilidade;
"onde está o dinheiro" no lugar de alocação. "CDB", "Tesouro IPCA+ 2035", "USDT" e "fundos
imobiliários" ficam porque são nomes dos produtos. USDT leva "(dólar digital)" na primeira vez.

## 4. Casca

- **Casca nova da T1:** lista "Períodos" sem título e com as teclas 1 a 4, e barra inferior com
  `aria-label="Períodos"`. Copiada do `ui-kit.html` atual, como no `hoje.html`. Conferido: a tecla 2 leva
  a `semana.html`. O kit não foi editado.
- **Dinheiro marcado:** `aria-current="page"` e `href="investimentos.html"` na barra lateral e na faixa
  de áreas. A barra inferior fica sem item atual, porque é tela de área (MASTER §5.1).
- **Fora do meu escopo:** nas outras telas e no kit, Dinheiro continua `aria-disabled`. Para ligar,
  troque por `href="investimentos.html"` (T1 no kit e nas telas dela, T2 nas dela). Se Dinheiro tiver
  uma tela de entrada própria no futuro, Investimentos vira uma aba dela.

## 5. Conferência

Chromium 1243 com `playwright-core` 1.63 do cache do npx. Usei o servidor que já estava no ar em
`127.0.0.1:8798` servindo este checkout (conferido por hash), sem pará-lo. Movimento reduzido nas capturas.

| Conferência | Resultado |
|---|---|
| 320, 375, 390, 640, 768, 1024, 1280, 1440, 1920 × sistema claro e escuro | 0 erro ou aviso de console, 0 exceção, 0 requisição fora de 127.0.0.1, 0 resposta ≥ 400, `scrollWidth` menor ou igual à janela, 0 `<use>` sem símbolo, 1 `h1`, 13 alvos no gráfico |
| Botão primário | 1 na tela. O segundo é o "Salvar valor" dentro da folha fechada |
| Fluxo da Caixinha | foco no título da folha ao abrir; "7.4x" mostra o erro com `aria-invalid="true"`; "7.428,30" fecha a folha, devolve o foco ao botão e muda a manchete para R$ 3.588,22, o CDI para R$ 894,31 e o que falta da meta para R$ 16.571,70 |
| Teclado no gráfico | seta para a esquerda abre a dica do mês; Enter abre a folha com o título do mês; Esc devolve o foco à coluna |
| Tecla 2 | vai para `semana.html` |
| Texto | nenhum termo de §6.3, nenhum ponto e vírgula, nenhum dois-pontos em texto corrido |

**Capturas** (janela, como as das outras telas): `investimentos.png` (1440 × 900), `-noite`,
`-1920`, `-1024`, `-768`, `-390` (390 × 844), `-detalhe` (1440, dica de julho aberta pelo teclado) e
`-390-folha` (folha da Caixinha no celular).

**Contraste.** Não há par novo de texto. As linhas usam `--data-1..3`, que já estão no kit, e o texto
fica sempre em `--fg` ou `--fg-muted`. A faixa do que rendeu é `color-mix` de 16% de `--data-1`, só
decorativa (as duas linhas desenham a forma). Ela não foi medida.

## 6. Pendências

| Pendência | Quem decide |
|---|---|
| A meta do Japão nas outras telas diz R$ 7.200 (o guardado). Pela R10 §4.2, a meta lê o valor de hoje da conta ligada, R$ 7.410. Esta tela mostra os dois. Se a regra da R10 valer, Metas e Ano passam a dizer R$ 7.410 | coordenador ou dono |
| Acrescentar ao `dados-do-dia.md` os dados da tabela abaixo (não editei: arquivo fora do brief) | coordenador |
| Ligar "Dinheiro" nas outras telas e no kit (seção 4) | T1 e T2, pelo coordenador |
| O gráfico é desenhado por JS na largura do contêiner (o texto não escala). No app, vira componente com o mesmo cálculo. Se o kit quiser um bloco de linha, este é o segundo gráfico (o primeiro é o `.cashflow`) | kit, quando aparecer a terceira tela |
| A faixa do que rendeu supõe que o resultado acumulado é positivo. Com resultado negativo, a faixa fica abaixo do guardado e precisa de hachura e de texto ("abaixo do que você guardou") | quando houver o dado real |
| CDI e IPCA simulados com taxa fixa (13,65% ao ano e 4,58% em 12 meses, os números da R10) e com o dinheiro entrando por volta do dia 8. Na V1, a conta é dia a dia com a série 12 e a 433 do SGS | frontend |
| Leitor de tela real e zoom de 200% | revisão de acessibilidade |

## 7. Dados de exemplo

Inventados para esta tela, coerentes com `dados-do-dia.md` (meta do Japão com R$ 7.200 guardados e
R$ 1.400 por mês, reserva de R$ 10.000 em março, Salvador em julho, OKX, Nubank, Inter e BB).
Nenhuma cifra vem do Murano. Valores antes do imposto.

**Contas em 24/10/2026**

| Tipo | Conta | Instituição | Valor | Parte | Origem e data | Guardado em 12 meses |
|---|---|---|---|---|---|---|
| Renda fixa | CDB da reserva | Inter | R$ 10.982,40 | 28,3% | arquivo da B3, 23/10 | R$ 2.600,00 (R$ 3.575,00 até mar menos R$ 975,00 em jul) |
| Cripto | bitcoin R$ 6.120,40, ether R$ 2.306,17, USDT R$ 890,00 | OKX | R$ 9.316,57 | 24,0% | arquivo de 20/10; cotação de 24/10, 08:00 | R$ 3.600,00 (R$ 300,00 por mês) |
| Caixinha | Caixinha Japão | Nubank | R$ 7.410,00 | 19,1% | à mão, 20/10 | R$ 7.200,00 (R$ 1.600,00 em jun, R$ 1.400,00 de jul a out) |
| Tesouro | Tesouro IPCA+ 2035 | Banco do Brasil | R$ 6.874,15 | 17,7% | arquivo da B3, 23/10 | R$ 0,00 |
| Ações e fundos imobiliários | 2 fundos imobiliários | Inter | R$ 4.236,80 | 10,9% | arquivo da B3, 23/10 | R$ 1.200,00 (R$ 100,00 por mês) |
| **Total** | | | **R$ 38.819,92** | 100% | | **R$ 14.600,00** |

**Mês a mês** (fim do mês; outubro de 2026 até 24/10)

| Mês | Vale | Guardado (acumulado) | Guardado no mês | No CDI |
|---|---|---|---|---|
| out/2025 | R$ 21.400,00 | R$ 20.650,00 | — | R$ 21.400,00 |
| nov/2025 | R$ 22.725,00 | R$ 21.765,00 | +R$ 1.115,00 | R$ 22.753,36 |
| dez/2025 | R$ 24.300,00 | R$ 22.880,00 | +R$ 1.115,00 | R$ 24.121,22 |
| jan/2026 | R$ 25.135,00 | R$ 23.995,00 | +R$ 1.115,00 | R$ 25.503,75 |
| fev/2026 | R$ 26.550,00 | R$ 25.110,00 | +R$ 1.115,00 | R$ 26.901,10 |
| mar/2026 | R$ 27.245,00 | R$ 26.225,00 | +R$ 1.115,00 | R$ 28.313,43 |
| abr/2026 | R$ 27.975,00 | R$ 26.625,00 | +R$ 400,00 | R$ 29.020,15 |
| mai/2026 | R$ 28.615,00 | R$ 27.025,00 | +R$ 400,00 | R$ 29.734,46 |
| jun/2026 | R$ 31.025,00 | R$ 29.025,00 | +R$ 2.000,00 | R$ 32.069,26 |
| jul/2026 | R$ 32.280,00 | R$ 29.850,00 | +R$ 825,00 (R$ 1.800,00 guardados, R$ 975,00 retirados para Salvador) | R$ 33.244,66 |
| ago/2026 | R$ 34.090,00 | R$ 31.650,00 | +R$ 1.800,00 | R$ 35.415,49 |
| set/2026 | R$ 36.510,00 | R$ 33.450,00 | +R$ 1.800,00 | R$ 37.609,59 |
| out/2026 (24/10) | R$ 38.819,92 | R$ 35.250,00 | +R$ 1.800,00 | R$ 39.732,53 |

**Números derivados**

| Número | Valor | Conta |
|---|---|---|
| Rendeu, desde sempre | R$ 3.569,92 | R$ 38.819,92 − R$ 35.250,00 (R$ 750,00 até out/2025 + R$ 2.819,92 em 12 meses) |
| Guardado em 12 meses | R$ 14.600,00 | R$ 15.575,00 guardados − R$ 975,00 retirados |
| No CDI, 12 meses | R$ 39.732,53, R$ 912,61 acima | R$ 21.400,00 em out/2025 e cada entrada por volta do dia 8, CDI de 13,65% ao ano |
| Guardado corrigido pela inflação | R$ 37.257,44, R$ 1.562,48 abaixo do valor de hoje | mesmo método, IPCA de 4,58% em 12 meses |
| Cripto em outubro | bitcoin +7,0% em dólar, dólar (USDT-BRL da OKX) −0,8%, em reais +6,1% | 1,07 × 0,992 − 1 (R10 §3.3) |
| Meta do Japão | R$ 7.410,00 de R$ 24.000,00 (30,9%), faltam R$ 16.590,00, no ritmo | 12 meses × R$ 1.400 = R$ 16.800 até out/2027 |
| Fontes | OKX (arquivo 20/10, cotação 24/10 08:00), B3 (23/10), Nubank à mão (20/10), CDI e IPCA do Banco Central (23/10) | — |

Temporários em `docs/design/drafts/tmp-d4/` (scripts de conferência e captura, recortes): removidos
no fim. Nenhum servidor, navegador ou dependência ficou de pé ou foi instalado.
