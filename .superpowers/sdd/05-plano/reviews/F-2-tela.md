**Resultado: não aprovado** · HEAD revisado `147d340` (`wp/F-2-transferencias`) · alto 0 · médio 3 · baixo 7

# F-2 — revisão de tela (Transferências)

Revisor: Claude Opus 5.5, só leitura da worktree. Referências: `_revisao-rodada-1102.md` (parte de tela),
`design-system/tomorrow-path/MASTER.md`, `docs/brand/02-voz-e-tom.md` §6 e a tela da Fatura (F-1, capturas em
`reports/F-1-evidence/`).

No geral a tela está boa. Os estados (carregando, erro, desatualizado, vazio) usam o `LoadState`/`EmptyState`
de Dinheiro. Status sempre tem ícone e texto ("Confirmada", "Pagamento de fatura", avisos com `i-atencao`).
Não há rolagem lateral em 390. Todo alvo tem 44 px no celular, em todos os estados. O anel de foco aparece
em todas as paradas do Tab. O foco vai para o título da seção depois de confirmar, desfazer, fechar o lote e
na recarga desatualizada. O lote mostra a prévia, o progresso ("Confirmando 3 de 30…"), bloqueia o Esc
enquanto roda e para no primeiro erro com a mensagem certa. A escolha de fatura funciona nos três casos:
nenhuma, uma e várias candidatas. Os três achados médios são de hierarquia e acabamento, e cada um se corrige
com poucas linhas.

## Achados

### Médio

**M1 — A lista da prévia do lote reprova no axe quando o lote tem mais de uns 5 pares.**
`frontend/src/views/Dinheiro/Transferencias/Lote.tsx:262` + `Transferencias.css:287`
(`.transfer-batch__list { max-height: 50vh; overflow-y: auto; }`).
- Problema: a `<ul>` vira uma região rolável sem nada focável dentro. Quem usa só o teclado não consegue
  rolar a prévia, e é justamente nela que a pessoa confere o que vai confirmar.
- Cenário: 30 pares de alta confiança, o caso para o qual o lote existe (carga histórica). O axe acusa
  `scrollable-region-focusable: 1` na prévia e de novo depois da parada, em Dia e Noite, desktop e celular
  (sonda abaixo). O e2e do autor só usa 2 pares, que cabem sem rolar, por isso passou.
- Correção: `tabIndex={0}` na `<ul>`, que já tem `aria-label`. A outra saída é tirar o `max-height` e
  deixar a folha rolar. Acrescente ao e2e do lote um caso com uns 12 pares, com axe.

**M2 — Cada sugestão tem um botão primário, contra a regra de um primário por tela.**
`index.tsx:177` (`<Button variant="primary">` em cada `SuggestionRow`).
- Problema: o MASTER, nas regras de composição 3 e 5, fixa um único `.button--primary` por tela e nenhum
  primário no apoio. A Fatura (F-1) e Lançamentos seguem isso: na lista, a ação da linha é secundária ou
  ghost, e o primário fica num passo só. Aqui, 6 sugestões dão 6 primários. Na carga histórica (a sonda com
  30 pares) a tela vira uma coluna de botões cheios. Ao mesmo tempo o lote, que é a ação de maior efeito,
  fica como secundário. A hierarquia sai invertida e nada guia o olhar.
- Cenário: as capturas `completa-dia-1280` e `lote30-*` mostram de 6 a 30 botões cheios iguais.
- Correção: "Confirmar transferência" vira `variant` padrão (secundário), como "Desfazer". Se quiser um
  primário, que seja um só: o do quadro do lote, quando ele aparece. Sem lote, a tela fica sem primário, como
  a exceção de Salas.

**M3 — "Importar a fatura" se estica pela largura toda no desktop.**
`index.tsx:192-195` + `Transferencias.css:281` (`.transfer-invoice { display: grid; }`).
- Problema: como item de grid, o `ButtonLink` estica e ocupa a coluna inteira. Em 1280 ele tem cerca de
  880 px, é o maior elemento da linha e destoa de todos os outros botões do app. Em 390 fica normal, porque a
  coluna é estreita.
- Cenário: uma sugestão de pagamento de fatura sem fatura candidata (`completa-dia-1280`, linha "De Itaú
  para Cartão Itaú").
- Correção: `justify-self: start` no botão, ou `.transfer-invoice > a { justify-self: start; }`.

### Baixo

**B1 — Com uma fatura candidata, a confirmação liga a uma fatura sem dizer isso no botão.**
`index.tsx:159,177,196`. O rótulo "Pagamento da fatura de outubro · vence 01/11 · total R$ 4.312,80. Pago
agora: …" sai em `money-note`, o mesmo corpo pequeno e apagado do "Por que apareceu". O botão e o nome
acessível dizem só "Confirmar transferência de R$ 4.312,80 de Nubank para Cartão Nubank", e o POST vai com
`kind=pagamento_fatura` e `invoice_id`. Sugestão: no caso de pagamento, o botão diz "Confirmar pagamento da
fatura de outubro" e o rótulo da fatura usa o corpo normal.

**B2 — Na fila de revisão de Lançamentos, o aviso de transferência vem depois da ação principal.**
`Lancamentos/index.tsx:161`. No cartão de revisão, "Este lançamento pode ser uma transferência…" e "Ver em
Transferências" aparecem abaixo de "Marcar como revisado" e "Pular por agora" (`lancamentos-folha-dia-390`,
parte de cima). A pessoa marca como revisado antes de ler o aviso. Na folha do lançamento a ordem está certa:
o aviso vem antes do primário. Sugestão: subir o aviso para antes de `review__actions`, como na folha.

**B3 — Desatualizado logo depois de confirmar: a tela diz que confirmou, mas o par segue em "Para
confirmar".** `index.tsx:67-74`. Se o POST deu certo e a recarga falhou, aparecem o aviso "Transferências
desatualizadas" e o status "Transferência confirmada…". Mesmo assim, a manchete continua "1 transferência
para confirmar.", o par segue com o botão ativo e "Confirmadas" diz "Nenhuma" (`desatualizado-dia-1280`). Um
segundo clique recebe `transfer_taken`, que a tela explica, então nada se perde. Sugestão: tirar a sugestão
confirmada do cache (`setQueryData`) antes de recarregar, ou dizer no status que a lista será atualizada.

**B4 — Textos com termo interno.** `Lote.tsx:243,251,259`, `index.tsx:86,110`, `model.ts`.
- "de alta confiança" ("Confirmar as 2 de alta confiança") é termo de classificador, e a voz §6.2, regra 7,
  pede palavra comum. Sugestão: "Confirmar os 2 pares de uma vez", com o quadro explicando o critério, como já
  faz.
- "pontas" ("As duas pontas saíram das entradas e das saídas do mês.") também é termo interno. Sugestão:
  "Os dois lançamentos saíram das entradas e das saídas do mês."
- "Entraram 4 de 30. Parou em De Nubank para Itaú, R$ 14,00: …" tem "De" maiúsculo no meio da frase e
  dois-pontos de revelação (§6.1). Sugestão: "4 de 30 confirmadas. A de R$ 14,00, de Nubank para Itaú, não
  entrou porque o mês de outubro de 2026 está fechado." (ou a mensagem do backend em frase própria).

**B5 — O rótulo da ponta ("Saída"/"Entrada") muda de lugar de uma linha para outra.**
`Transferencias.css:279-280`. Com `flex-wrap`, o rótulo fica ao lado quando o texto cabe e em cima quando
não cabe. Na mesma lista, umas linhas saem em coluna e outras empilhadas: na Noite 390, as três primeiras
sugestões têm o rótulo ao lado e a de investimento tem em cima. Em 1280 acontece o mesmo com nomes longos
(capturas `sugestao` do e2e). Sugestão: grid de duas colunas com o rótulo em `4.5rem` fixo, ou sempre
empilhado no celular via `@container`.

**B6 — Vazio repete a manchete.** `index.tsx:101`. O `h1` diz "Nenhuma transferência para confirmar." e o
título do `EmptyState` repete a frase logo abaixo (`transferencias-vazio`). Sugestão: o título do vazio diz o
que a tela faz ("Os pares aparecem aqui") ou some, ficando a explicação e a ação.

**B7 — Fatura com escolha, no desktop: o botão fica acima e à direita da pergunta que ele exige.**
`index.tsx:175-178`. A ordem do DOM está certa (rádios → botão), mas em 1280 o "Confirmar transferência" fica
na altura do título e o "Escolha a fatura antes de confirmar." aparece lá embaixo, longe dele
(`transferencias-fatura-desktop`). O foco vai para o grupo, então dá para usar. Sugestão: no pagamento com
escolha, pôr o botão depois do fieldset também no desktop.

### Fora do escopo do WP (observação)

- Na folha (`Sheet` compartilhado, `<dialog>` nativo), o Tab depois de "Fechar" sai para o `<body>`/navegador
  antes de voltar ao primeiro botão (`LOTE TAB` na sonda). É o comportamento do `showModal` no Chromium e vale
  para todas as folhas de Dinheiro, não é regressão da F-2.
- `.money-check` desenha o rádio com 44 px (círculo grande em 1280). É o padrão de Investimentos e da F-1.

## O que conferi e passou

- **Hierarquia e composição** (fora M2): kicker "Dinheiro", manchete que muda com o dado e passa no teste da
  voz alta, seções `h2` "Para confirmar"/"Confirmadas", linhas com filete e sem cartão. Valor sem sinal e em
  `--fg` (transferência não é entrada nem saída). A nota "não entra nas entradas nem nas saídas do mês" fica
  no topo da seção. A navegação de Dinheiro ganhou "Transferências" com `aria-current`; em 390 ela já quebrava
  em duas linhas antes.
- **Prévia e progresso do lote**: total em BigInt na prévia e no quadro, lista com `aria-label`, par de 3
  dias fora. Durante a execução: "Confirmando k de N…" em `role=status`, só "Confirmando…" e "Fechar"
  (desabilitado), Esc não fecha. A parada mostra `role=alert` com a contagem certa ("Entraram 4 de 30") e o
  motivo do backend (`month_closed`), e o botão de confirmar some. Ao fechar, o status da página repete o
  resultado e o foco vai para `#transfers-pending`.
- **Escolha de fatura**: nenhuma candidata = texto e link para Importar, sem botão de confirmar; uma = rótulo
  da fatura (B1); várias = `fieldset`/`legend` com rádios de 44 px, e confirmar sem escolher mostra o erro com
  ícone e foca o grupo.
- **Estados**: carregando ("Carregando as transferências…", esqueleto `aria-hidden`, `h1` "Transferências");
  erro ("Não foi possível carregar as transferências", "Tentar de novo"); desatualizado ("Transferências
  desatualizadas" com a lista mantida, B3); vazio com ilustração e "Ver lançamentos". Tudo em Dia e Noite, 390
  e 1280.
- **Foco e teclado**: ordem do Tab = ordem visual (navegação → lote → confirmar de cada linha → "Importar a
  fatura" → desfazer). Anel `solid 2px` em todas as paradas. Botões com nome acessível que traz valor e
  contas. Enter abre o lote, o foco vai ao título da folha, Esc fecha e o foco volta para "Para confirmar".
- **44 px e 390**: nenhuma rolagem lateral e nenhum alvo menor que 44 px nos 11 estados medidos no celular,
  incluindo Lançamentos com o aviso e a folha.
- **Status não só por cor**: pílulas "Confirmada" e "Pagamento de fatura" com ícone, avisos com
  `i-atencao`/`i-erro` e texto, e a linha de Lançamentos com `i-banco` e "Pode ser transferência entre contas
  suas".
- **axe**: zero violações em todas as telas e estados, menos M1.

## Evidências

Todas na porta 8827, com `TEMP`/`TMP` e saída em `X:/dev-tmp/tomorrow-path/F-2-tela/`, e a worktree intacta
(`git status --porcelain` vazio depois).

1. e2e do autor, dois projetos:
   `TOMORROW_PATH_E2E_PORT=8827 npx playwright test e2e/transferencias.spec.ts --output X:/dev-tmp/tomorrow-path/F-2-tela/spec`
   → **12 passed (22.1s)**. Capturas (`testInfo.outputPath`, 390 e 1280) em
   `X:/dev-tmp/tomorrow-path/F-2-tela/spec/*/transferencias-*.png`. Batem com as de `reports/F-2-capturas/`.
   Observação: com `TOMORROW_PATH_E2E_DATA_DIR` fora de `<worktree>/tmp/e2e-*`, o `tests/e2e_server.py` recusa
   ("Diretório temporário inválido."). Por isso a pasta de dados ficou no padrão, e o teardown a apagou.
2. Sonda de revisão (fora da worktree): `X:/dev-tmp/tomorrow-path/F-2-tela/probe/probe.spec.ts` com
   `probe.config.mts`, que estende a config da worktree. Leituras simuladas: 6 sugestões (2 de alta confiança,
   1 de 3 dias, investimento com uma ponta, fatura com uma candidata, fatura sem candidata) e 2 confirmadas.
   Mais carregando, erro 500, desatualizado (POST 201 e depois a recarga com 500) e lote de 30 com o 3.º POST
   segurado e o 5.º recusado com `month_closed`. Lançamentos com dados reais em 2022-11/12. Tudo em Dia e
   Noite. → **22 passed (40.0s)**.
   Notas por projeto em `shots/notes-desktop.txt` e `shots/notes-celular.txt`. Trechos:
   ```
   [lote 30 previa dia] axe=["scrollable-region-focusable: 1"] overflow=0 small<44=[]
   lote progresso: botões=["Confirmando…","Fechar"]
   Esc durante o lote: dialog visível=true
   lote parada: Entraram 4 de 30. Parou em De Nubank para Itaú, R$ 14,00: O mês de outubro de 2026 está fechado. Reabra o mês para mudar.
   depois de fechar: … focus=H2#transfers-pending
   [completa dia|noite], [carregando …], [erro …], [desatualizado …], [lancamentos …]: axe=[] overflow=0 small<44=[]
   desatualizado focus: H2#transfers-pending
   LOTE ESC focus: H2 Para confirmar
   ```
   Capturas em `X:/dev-tmp/tomorrow-path/F-2-tela/shots/` (`completa-`, `carregando-`, `erro-`,
   `desatualizado-`, `lote30-previa-`, `lote30-progresso-`, `lote30-parada-`, `lancamentos-`,
   `lancamentos-folha-` × `dia|noite` × `390|1280`).
3. Leitura: `git diff main...HEAD` nos arquivos de tela (`Transferencias/*`, `Lancamentos/index.tsx` e
   `parts.tsx`, `shared.tsx`, `routes.tsx`), `Dinheiro.css` (`.money-check`, `.money-status:empty`) e `Sheet`.

A pasta `X:/dev-tmp/tomorrow-path/F-2-tela/` (sonda, capturas e saída do e2e) fica para a rodada de correção
conferir as capturas. Pode ser apagada quando a F-2 for integrada.
