# Revisão de tela V-10 — Ajustes › Pulseira

Revisor: Claude Opus 5.5 (crítico de tela, `design:design-critique` + `design:accessibility-review`), 28/10/2026.
Diff: `git diff 81b1dec..HEAD` em `wp/V-10-gadgetbridge` (HEAD `6161a77`, sem os merges do `main`). Somente leitura.

**Veredito: aprovado com correções.** Nenhum achado alto. Há 5 médios para voltar ao autor e 6 baixos para `execucao.md`.

## Como as capturas foram feitas

O app da worktree rodou em `127.0.0.1:8805` (`tests.e2e_server`, banco descartável em `tmp/e2e-*`, já removido). `/api/time/band` foi simulado em três estados: **vazio** (sem pasta), **erro** (tabela diferente em 25/10, dois `device_id`, lote de 3 noites) e **atrasada** (pasta ausente desde 22/10, lote de 1 noite). Cada estado foi capturado em Dia e Noite, a 1440 px e a 390 px (12 capturas da seção, mais o cartão `band` em Integrações). As capturas estão fora do repositório, em
`C:\Users\Felipe\AppData\Local\Temp\claude\C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-V-10-gadgetbridge\2459da8b-e622-4b96-8481-5fff65e60296\scratchpad\shots\`.
O axe já roda no estado de erro no caso novo de `ajustes.spec.ts` e não acusa nada. Medi os alvos de toque: 44 px a 390 px em todos os controles, 32 px no desktop (igual ao resto de Ajustes, `--target-min` do desktop).

Conferido contra: R11 §6.4 e §6.5, `design-system/tomorrow-path/MASTER.md` (§5, inventário do ui-kit), `docs/brand/02-voz-e-tom.md` §6, `docs/design/drafts/ajustes.html` (cartão "Sono e pulseira") e o padrão das seções vizinhas (`Horarios`, `Geral`).

## O que funciona

- A frase de erro é a da R11 §6.4, palavra por palavra, e o estado "Sem atualização desde 22/10." atende à Review Focus 5. Em nenhum estado aparece zero ou erro fora de Ajustes.
- Rótulos `<label for>` em todos os campos, `role="alert"` nas falhas, ícone + texto nos estados (não depende de cor). Contraste correto nos dois temas, inclusive no texto `muted`.
- A frase de abertura "Só a hora de deitar e a de acordar entram. O registro manual vence a pulseira." diz o essencial sem jargão.
- Reaproveita `ajustes__section`, `ajustes__form`, `ajustes__state`, `Button`, `date` e `lastRead`, sem CSS novo.

## Achados

### Alto

Nenhum.

### Médio

**M1. "Aparelho (device_id)" é termo interno, e o campo pede um número que ninguém sabe.**
Tela: Pulseira, todos os estados. Cenário: com um aparelho só (o caso do dono), o campo aparece vazio e sem explicação. Com dois, a pessoa lê "O arquivo tem mais de um aparelho: 3, 7. Escreva qual usar." e tem que digitar um id. Isso fere a voz §6.2 regra 7 (sem termo interno) e a R11 §6.4 passo 5 ("escolher o aparelho, se houver mais de um").
Correção: mostrar o campo só quando `devices_seen.length > 1`, como escolha (radio ou `choice-list` com as opções vindas de `devices_seen`) com rótulo "Qual aparelho usar". Com 0 ou 1 aparelho, nada aparece. Se o id for o único nome disponível, "Aparelho 3" e "Aparelho 7" bastam, sem "device_id".

**M2. Salvar não confirma, e a falha não aponta o campo.**
Tela: Pulseira, depois de "Salvar pulseira". Cenário: ao salvar com sucesso nada muda na tela. Ao falhar, aparece sempre "Escolha uma pasta deste PC, com o caminho completo." abaixo do botão, inclusive quando a falha é rede ou servidor, e o campo não fica marcado. Horários e Aparência fazem diferente: `<p role="status">Horários salvos.</p>`, `aria-invalid` no campo e `aria-describedby` para o erro, com o foco levado ao campo inválido. WCAG 3.3.1.
Correção: seguir o padrão de `Horarios/index.tsx:40,72,110`. Mostrar "Pulseira salva." em `role="status"`. Usar a frase da pasta só quando o 4xx for de validação da pasta (`band_folder`), com `aria-invalid` + `aria-describedby` em `#band-folder` e o foco nele. Nos outros casos, usar a mensagem genérica que a seção já tem.

**M3. No desktop, "Ler agora" e "Desfazer…" ocupam a largura toda (890 px), e "Salvar pulseira" fica com 148 px.**
Tela: Pulseira, 1440 px, Dia e Noite. Cenário: os dois botões de fora do formulário esticam na grade de `.ajustes__section`, que não tem `justify-items: start`. Eles parecem barras e não seguem o tamanho dos outros botões de Ajustes. O MASTER §5 só prevê largura cheia em ações de folha no celular.
Correção: pôr "Ler agora" e "Desfazer…" num grupo com `justify-items: start` (ou `display: flex; flex-wrap: wrap; gap`), como os botões das outras seções. A 390 px a largura cheia pode ficar.

**M4. No estado de erro, o ícone fica numa linha e a frase em outra.**
Tela: Pulseira, estado erro, 1440 px e 390 px, nos dois temas. Cenário: `.ajustes__state` é `flex-wrap`, e a frase longa, sem `<span>`, quebra para baixo do ícone. O triângulo fica sozinho acima do texto. No estado "atrasada" a frase é curta e não quebra.
Correção: envolver o texto num `<span>` com `flex: 1; min-width: 0` (ou trocar `flex-wrap: wrap` por `nowrap` só neste parágrafo), para que o ícone fique na primeira linha e o texto quebre ao lado dele.

**M5. "Ler agora" não diz o que aconteceu, e o aviso de 3 dias sem noite nova (R11 §6.5) ficou de fora.**
Tela: Pulseira, depois de "Ler agora" com sucesso. Cenário: a leitura termina e só muda "Última leitura em…". Quem leu e não recebeu noite nova não sabe se a pulseira parou de sincronizar, que é o risco 1 da R11 §6.5. O próprio relatório (§6) registra que o aviso não foi feito.
Correção: depois da leitura, mostrar em `role="status"` uma frase com o resultado ("2 noites novas." / "Nenhuma noite nova."). Se o último `wake_at` importado for de 3 dias atrás ou mais, mostrar "Nenhuma noite nova desde 22/10." (R11 §6.5). Se o aviso de 3 dias ficar fora do escopo da V-10, registrar como pendência para a X-3 ou a 2.11, e a frase de resultado entra mesmo assim.

### Baixo

**B1. Duas datas para o mesmo fato.** Estado atrasada: "Sem atualização desde 22/10." seguido de "Última leitura em 22/10 às 08:10". Sugestão: no estado atrasada, mostrar só uma linha ("Sem atualização desde 22/10 às 08:10.").

**B2. O cartão `band` em Integrações inverte a ordem dos outros.** Mostra o botão "Configurar a pulseira" antes da linha "Por arquivo do Gadgetbridge". Nos cartões B3, Inter e OKX a descrição vem antes do estado e o botão fica por último. Sugestão: trocar as duas linhas de lugar em `Integracoes/index.tsx`. Antes de configurar, "Nenhum arquivo importado" também soa estranho para uma pasta vigiada. "Pasta não configurada" diz melhor, se der para usar o `status` `desligada`.

**B3. "Desfazer a última leitura" tem o mesmo peso de "Ler agora" e apaga noites sem pedir confirmação.** No resto do app, "Desfazer" usa `variant="ghost"` (`Hoje/Encerramento.tsx:230`). Sugestão: `variant="ghost"`. Depois de desfazer, mostrar em `role="status"` quantas noites saíram.

**B4. "Ler agora" desabilitado sem explicação** quando não há pasta (estado vazio). Sugestão: `aria-describedby` para uma frase curta ("Escolha a pasta antes de ler."), ou `aria-disabled` com a frase, como em `Horarios`.

**B5. `role="status"` em parágrafos que já vêm na tela** (`#band-choose` e o estado erro/atrasada): o leitor de tela anuncia esses textos ao carregar a página, junto com o resto. Sugestão: mantenha `role="status"` só em mensagens que mudam depois de uma ação (M2, M5), e deixe os estados da carga como texto comum.

**B6. O campo da pasta não tem exemplo nem dica de formato.** O erro pede "caminho completo", mas a tela não mostra como ele é. Sugestão: dica ligada por `aria-describedby`, por exemplo "Caminho completo da pasta que o Syncthing espelha, como C:\Sync\Gadgetbridge-export.".

## Acessibilidade (resumo WCAG 2.1 AA)

| Critério | Resultado |
|---|---|
| 1.3.1 Estrutura | ok: `h2` da seção com `aria-labelledby`, rótulos ligados |
| 1.4.3 / 1.4.11 Contraste | ok nos dois temas (axe sem violação, conferido nas capturas) |
| 2.1.1 Teclado | ok: formulário nativo, botões nativos |
| 2.5.5 Alvo | ok a 390 px (44 px); desktop 32 px, igual ao resto de Ajustes |
| 3.3.1 Identificação de erro | **falha parcial (M2)**: erro sem campo marcado e com texto fixo |
| 3.3.2 Rótulos e instruções | parcial: "device_id" (M1) e pasta sem dica (B6) |
| 4.1.3 Mensagens de status | parcial: sem status de sucesso (M2, M5) e status demais na carga (B5) |
