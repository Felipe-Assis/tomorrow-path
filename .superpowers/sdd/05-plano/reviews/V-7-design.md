# V-7 — revisão de tela (design e acessibilidade)

Revisor: Claude Opus 5.5 (crítico de tela), 2026-10-28. Somente leitura.
Diff: `git diff 81b1dec..HEAD` na worktree `tomorrow-path-wp/V-7-okx-api` (HEAD `6a38f81`).
Telas: seção `Ajustes › OKX` (`frontend/src/views/Ajustes/Okx/index.tsx`), cartão OKX em
`Ajustes/Integracoes/index.tsx`, link no sumário (`Ajustes/index.tsx`).

Conferido contra `design-system/tomorrow-path/MASTER.md` (invariante 17, §5.3, tabela de
componentes), `ui-kit`, `docs/brand/02-voz-e-tom.md` §6, `docs/design/drafts/ajustes.html`
(cartão `#int-okx`) e a linha V-7 do plano.

## Veredito

**Não aprovado como está.** Nenhum achado alto; 4 médios voltam ao autor (regra das Global
Constraints). A base está boa: reuso dos componentes de Ajustes, axe limpo nos dois temas e nos dois
projetos, alvos de 44 px no celular, campos mascarados e texto de segurança presente.

## Como as capturas foram geradas

`TOMORROW_PATH_E2E_PORT=8804 npx playwright test e2e/ajustes.spec.ts e2e/ajustes-design.spec.ts -g OKX --output <scratchpad>`
em `frontend/`: 6 de 6 passaram (desktop 1440 e celular 390). Capturas via `testInfo.outputPath`,
fora da worktree; `git status` limpo depois. Vistas: `okx-Dia`, `okx-Noite`, `okx-campos-Dia`,
`okx-campos-Noite`, em desktop e 390 px.

## Altos

Nenhum.

## Médios

### M1 — O foco cai no `<body>` ao conectar e ao desconectar
- **Tela:** Ajustes › OKX (desktop e 390 px).
- **Cenário:** pelo teclado, preencher os três campos e apertar "Conectar OKX". O `<form>` é
  trocado pelo `<div>` com "Atualizar agora"/"Desconectar" (`Okx/index.tsx:85`); o botão com foco
  some e o foco vai para o `<body>`. O mesmo acontece com "Desconectar", que some ao voltar o
  formulário. Viola a invariante 17 do MASTER ("o foco nunca cai no `<body>`") e WCAG 2.4.3.
- **Correção:** depois de conectar, levar o foco para "Atualizar agora" (ou para a linha de estado
  com `tabindex="-1"`); depois de desconectar, para o campo "Chave da API" (ou "Conta da OKX",
  quando existir). Teste e2e: `document.activeElement !== document.body` após cada ação.

### M2 — Logo depois de conectar, a tela parece falha e repete o texto
- **Tela:** Ajustes › OKX, estado conectada sem leitura (o caso do e2e logo após o `PUT`).
- **Cenário:** o `PUT /api/okx/credentials` grava `status='atrasada'` (`app/routers/okx.py`), sem
  `last_success_at`. A linha de estado mostra o ícone de erro (`i-erro`, porque `stale`) com
  "Nenhuma leitura registrada", e a linha `muted` abaixo repete "Nenhuma leitura registrada"
  (`Okx/index.tsx:81-82`). Quem acabou de conectar vê um aviso e o mesmo texto duas vezes, sem
  nenhuma confirmação de que a chave foi aceita.
- **Correção:** tratar "conectada, sem leitura ainda" como estado próprio: ícone neutro e
  "Conectada, só leitura. A primeira busca sai em instantes." (ou disparar a primeira busca e
  mostrar "Atualizando OKX…"). Mostrar a linha `muted` só quando ela disser algo diferente da linha
  de estado.

### M3 — "Desconectar" apaga a chave do cofre com um toque, sem confirmação nem desfazer
- **Tela:** Ajustes › OKX, conectada.
- **Cenário:** "Desconectar" fica logo abaixo de "Atualizar agora", com o mesmo peso visual
  (os dois `Button` padrão, empilhados). Um toque errado no celular apaga chave, segredo e
  passphrase do cofre (`DELETE /api/okx/credentials`); para voltar, o dono precisa gerar ou achar a
  chave de novo. O MASTER §5.3 regra 3 pede aviso com desfazer para o que sai da tela; aqui o
  desfazer não é possível, então precisa de confirmação.
- **Correção:** confirmar antes ("Desconectar a OKX? A chave sai do cofre do Windows e precisa ser
  digitada de novo."), com `<dialog>` nativo na regra da invariante 17, ou `.button--ghost`/
  `--danger` mais um passo de confirmação inline. Separar visualmente da ação principal.

### M4 — Falha parcial ao desconectar mostra estado falso
- **Tela:** Ajustes › OKX, desconectar com o cofre falhando.
- **Cenário:** o backend desliga a OKX e responde 503 "A OKX foi desligada, mas não foi possível
  remover a chave do cofre. Tente de novo." O `catch` de `disconnect` (`Okx/index.tsx:70-73`)
  ignora essa mensagem, mostra "Não foi possível desconectar a OKX" e não invalida a consulta: a
  tela continua com "Atualizar agora" como se estivesse conectada, enquanto o backend já está
  desligado e a chave continua no cofre. Sobre segredo, a tela precisa dizer o estado real.
- **Correção:** usar `failure.message` quando for `ApiError` (como em `connect`) e invalidar
  `["okx"]` e `["settings"]` também no erro. Teste e2e com `DELETE` respondendo 503.

## Baixos (viram pendência em `docs/orquestracao/execucao.md`)

- **B1 — Campos com larguras diferentes.** Desktop e 390 px: "Chave da API", "Segredo da API" e
  "Passphrase" saem com 350, 366 e 337 px, porque o `<label>` encolhe ao texto
  (`.ajustes__form { justify-items: start }`). Correção: `.okx` ou `.ajustes__form label { display:
  grid; gap: var(--space-1); width: 100%; max-width: var(--measure) }`.
- **B2 — Botões sem objeto.** MASTER (tabela `.button`): ação nomeada por verbo e objeto.
  "Atualizar agora" → "Buscar na OKX agora" (texto do draft `ajustes.html`); "Desconectar" →
  "Desconectar a OKX".
- **B3 — Mensagens de erro como fragmento.** `errors.okx_permission` e `errors.okx_region` saem com
  inicial minúscula e sem ponto ("não disponível na sua região"). Voz §6: frase completa. Sugestão:
  "A chave da OKX tem permissão demais. Crie outra só de leitura." e "A OKX não está disponível na
  sua região." (o texto do plano tem ponto e vírgula, que a voz §6.1 também evita; vale confirmar
  com o dono se a frase do R14 é literal).
- **B4 — Cartão OKX em Integrações não acompanha a API.** Mostra "Histórico por arquivo CSV · API
  só de leitura" mesmo sem a API conectada; com a API conectada e sem leitura, diz "Nenhum arquivo
  importado"; "Conectar e atualizar a OKX" aparece mesmo já conectada; o estado `erro` sem leitura
  perdeu "Não foi possível atualizar". Duas fontes (`settings.integrations` e `/api/okx`) podem
  divergir na mesma página. Correção: o cartão diz só o estado curto e o link "Ver a OKX" para a
  seção, ou lê o mesmo estado.
- **B5 — Botões empilhados no desktop.** "Atualizar agora" e "Desconectar" ficam um sobre o outro
  em 1440 px; o draft usa a linha `.actions`. Pequeno, mas resolve junto com M3.
- **B6 — "Desconectar" habilitado durante a busca.** Fica ativo enquanto o job roda (`disabled=
  {busy}`, não `working`); desconectar no meio da busca deixa o "Atualizando OKX…" e o estado
  desencontrados. Usar `working`.
- **B7 — Regiões ao vivo demais.** A linha de estado, cada aviso e o "Salvando…" são `role="status"`
  separados; ao recarregar a consulta, o leitor de tela pode ler tudo de novo. Um único
  `role="status"` para o retorno da ação basta; a linha de estado pode ser texto comum.
- **B8 — Cobertura de captura.** As capturas não mostram os estados de aviso (permissão demais,
  região, diferença acima de 2%, mais de 60 dias) nem o cartão OKX em Integrações. Acrescentar um
  caso com `error_code` e `warnings` preenchidos, nos dois temas.
- **B9 — Anglicismos.** "trading, funding e Earn" e "Passphrase" são nomes da própria OKX; aceitáveis,
  mas o draft diz "conta de trading, staking e lançamentos novos". Alinhar com o draft se o dono
  preferir.

## O que funciona

- Seção na pasta própria, link no sumário, `region` com nome, abre por `#okx` (Review Focus 1).
- Campos `type="password"`, `autoComplete="new-password"`, limpos após enviar, nada no
  `localStorage` (testado).
- "Sem atualização desde 25/10 às 08:38." com a última leitura preservada (Review Focus 5).
- Texto de segurança (cofre do Windows, apagar do `.env`, apagar a chave na OKX) presente e legível.
- axe sem violação em Dia e Noite, desktop e celular; sem rolagem lateral em 390 px; alvos ≥ 44 px.
