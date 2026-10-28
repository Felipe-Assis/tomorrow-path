# Revisão de design e acessibilidade — X-9 Last.fm

Revisor: Claude Opus 5.5 (crítico de tela) · 28/10/2026 · HEAD `3a6777d` (`git diff b3da01a..HEAD`)
Skills: `design:design-critique` e `design:accessibility-review` (WCAG 2.1 AA).

**Veredito: aprovado com ressalvas.** Nenhum achado alto. Seis médios, que recomendo corrigir antes
do merge (são pequenos e quase todos já têm a solução pronta na seção OKX ou no `Ano.css`).

## Como as capturas foram geradas

- `npx playwright test e2e/lastfm.spec.ts` em `frontend/`, porta 8802: 6 passed (desktop e celular),
  com as capturas do próprio spec em `testInfo.outputPath` (só tema Dia, porque o spec fixa `theme: "light"`).
- Noite e estados extras: app da worktree em `127.0.0.1:8802` (`tests.e2e_server`, banco em
  `tmp/e2e-*`), com `/api/lastfm` e o bloco do Ano simulados por rota. Dia e Noite, 1440 px e 390 px:
  seção desconectada (formulário), "sem rede", "chave recusada", e a tela Ano inteira com o bloco.
  Foco e validação conferidos por teclado no mesmo navegador. Servidor parado e pastas temporárias
  removidas; `git status` da worktree limpo.

## Medições

| Item | Dia | Noite | Mínimo |
|---|---|---|---|
| texto `.muted` (data, contagens) | 5,20:1 | 8,55:1 | 4,5:1 |
| texto principal | 9,74:1 | 14,82:1 | 4,5:1 |
| rolagem horizontal a 390 px | não | não | — |
| alvos de toque na seção (celular) | ≥ 44 px (e2e confere) | — | 44 px |
| axe na seção e no bloco | 0 violações (e2e) | — | — |

## Alto

Nenhum.

## Médio

**M1. Ajustes › Last.fm — desconectar apaga todos os resumos sem confirmação.**
Cenário: um clique em "Desconectar o Last.fm" apaga `lastfm_config` e todos os `lastfm_year` (relatório §1),
e o bloco some do Ano sem aviso. A OKX, ao lado, abre um `<dialog>` que diz o que acontece.
Voz §4: "confirmação diz o que acontece; botões com a ação".
Correção: o mesmo diálogo da OKX: "Desconectar o Last.fm? A chave sai do cofre e os resumos de música
saem do Ano." · [Desconectar o Last.fm] [Manter conectado], com foco no título ao abrir e de volta ao botão ao fechar.

**M2. Ajustes › Last.fm — o foco cai no `<body>` depois de conectar e de desconectar (WCAG 2.4.3).**
Cenário (conferido por teclado): Enter no formulário, o formulário é trocado pelos botões e
`document.activeElement` vira `BODY`. O mesmo acontece ao desconectar, quando os botões dão lugar ao formulário.
Quem usa teclado ou leitor de tela volta ao começo da página.
Correção: o padrão `focusAfterSave` da `Okx/index.tsx`: depois de conectar, focar "Atualizar agora";
depois de desconectar, focar o campo "Usuário do Last.fm".

**M3. Ajustes › Last.fm — usuário inválido mostra "Please match the requested format." (WCAG 3.3.1 e 3.3.3).**
Cenário: digitar "a b" no usuário e enviar. O `pattern` nativo dá a mensagem do navegador, em inglês e
sem dizer o que fazer. Voz §4: "erro: o que houve + o que fazer, junto do campo".
Correção: uma dica ligada ao campo por `aria-describedby` ("O nome que aparece no seu perfil do Last.fm:
letras, números, _ ou -.") e `setCustomValidity` em pt-BR, ou validação própria com `aria-invalid`
(o `Ajustes.css` já estiliza `input[aria-invalid="true"]`).

**M4. Ajustes › Last.fm — a primeira leitura que falha diz "O último resumo continua guardado." sem haver resumo.**
Cenário: conectar sem rede. O job falha, o estado vira `atrasada` com `error_code` e `last_success_at=null`.
A tela mostra "Nenhuma leitura registrada." e logo abaixo "Não foi possível atualizar. O último resumo continua
guardado.", que é falso. Também: se a consulta de `/api/jobs/<id>` falhar, "Atualizando o Last.fm…" fica para sempre,
porque não há `job.isError` (a OKX trata).
Correção: com `last_success_at` nulo, "Não foi possível fazer a primeira leitura. Tente de novo mais tarde.";
com valor, manter o texto atual. Acrescentar o `job.isError` com "Tentar de novo", como na OKX.

**M5. Ajustes › Last.fm, chave recusada — a ação principal é a errada.**
Cenário: status `precisa_entrar`. O alerta diz "Desconecte e salve uma chave nova", mas o botão primário
continua "Atualizar agora", habilitado, e só vai falhar de novo. "Desconectar o Last.fm" fica secundário.
Correção: nesse estado, esconder "Atualizar agora" e deixar "Desconectar o Last.fm" como primário
(ou o par "Trocar a chave", que desconecta e já mostra o formulário).

**M6. Ano › bloco "Música em 2026" — foge do padrão de apoio do Ano.**
Cenário (Dia e Noite, desktop e 390 px): o `h2` sai em step-2 (25 px desktop, 23 px celular), do tamanho de
"A capa do almanaque", enquanto "O ano em números", "Mês a mês", "Metas" e "Hábitos" usam step-1 (20 px) com
filete embaixo. Os `h3` do bloco ("Artistas mais ouvidos") ficam com 20 px, iguais aos `h2` vizinhos.
O bloco parece uma seção principal e não tem o filete. MASTER.md §5 (linha 506): "Apoio … `h2` em step-1,
linhas com filete"; tabela de componentes: `.section-head`.
Correção: usar `ano-section-head` (`Ano.css:10`) com o `h2` dentro e a data na nota da direita
("atualizado em 20/10" / "sem atualização desde 20/10"); `h3` em step-0 com peso semibold, abaixo do `h2`.
Não muda o layout do Ano, só a casca do bloco.

## Baixo

**B1. Ano › bloco — plural fixo.** `scrobbles = 1` mostra "1 execuções no Last.fm" (conferido na captura).
Voz §4: "contagem: número + substantivo, plural correto". Correção: "1 execução".

**B2. Ano › bloco — número solto nas listas.** "Artista Um · 120" não diz 120 o quê; o leitor de tela lê
"Artista Um ponto 120". Correção: "Artista Um · 120 execuções" (ou só no primeiro item e no nome acessível).

**B3. Ano › bloco — ano com resumo vazio.** Com `scrobbles = 0` e listas vazias, aparecem "0 execuções" e dois
`h3` sobre `<ol>` vazios. Correção: com zero, uma linha só: "Nenhuma música registrada no Last.fm em 2026."

**B4. Ajustes › Last.fm — falta dizer onde pegar a chave.** O formulário pede "Chave da API do Last.fm" sem
indicar que ela é criada em last.fm/api/account/create. Correção: uma linha de ajuda abaixo do campo
(texto, sem link externo, se a regra de egress da tela pedir).

**B5. Ajustes › Last.fm — estado diferente da OKX.** Conectado e em dia, a OKX diz "Conectada, só leitura" e
põe "Última leitura em …" em `.muted`; o Last.fm diz "Leitura concluída em 24/10" na linha de estado e "Usuário: …"
em `.muted`. Correção: alinhar ao padrão da OKX ("Conectado como usuario-teste" + "Última leitura em 24/10",
com `lastRead`), para as integrações lerem iguais.

**B6. Ajustes › Last.fm — o spec e2e só captura o tema Dia.** As capturas Noite saíram do servidor de teste
desta revisão. Correção opcional: um caso com `theme: "dark"` no `lastfm.spec.ts`.

## O que funciona

- Voz: sem exclamação, sem "nós", botões com verbo e objeto ("Conectar o Last.fm", "Desconectar o Last.fm"),
  reticências como caractere, datas dd/mm, "Sem atualização desde 20/10." igual à Review Focus 5.
- Chave em `type="password"` com `autoComplete="new-password"`, formulário limpo após o envio, nada no
  armazenamento do navegador (e2e confere).
- Rótulos com `<label for>`, `role="status"` e `role="alert"` nos lugares certos, ícone + texto no estado
  (não só cor), `tabular-nums` nos números.
- Noite: contraste folgado; o bloco e a seção usam só tokens e trocam de tema sem ajuste.
- 390 px: nomes longos quebram dentro do item, botões empilham com 44 px, sem rolagem horizontal.
