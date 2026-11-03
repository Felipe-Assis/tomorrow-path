**Resultado: não aprovado** · HEAD revisado `78786ec` (wp/B-1-backup; código em `eae0ac0`) · alto 0 · médio 4 · baixo 7

Revisão de tela da B-1 (autor Claude Sonnet), pela parte de tela de `_revisao-rodada-1102.md`, com MASTER.md e
`docs/brand/02-voz-e-tom.md`. Só leitura: nenhum arquivo do WP foi editado. O único efeito na worktree foi o
`npm run build` (o `dist/` era de 23:40 e o último commit de tela é de 00:11; `dist/` é ignorado pelo git).

O que está bom: o cartão de backup tem os quatro estados (carregando, vazio, erro de leitura com "Tentar de
novo", feito) e o erro do backup diz o que fazer. A prévia da abertura funciona nas duas direções, com o saldo
mantido quando a pessoa aceita a sugestão. O saldo editado é aceito e a validação "Use só números…" leva o foco
ao campo. Os textos da importação já tratam "Mover a abertura" como opção. "Backup feito antes da carga." aparece
no resultado. Não há violação de axe nem rolagem lateral em 390 e 1280, no Dia e na Noite. No celular, nenhum alvo
fica abaixo de 44 px.

## Médio

**M1. O foco não volta para quem abriu a edição da conta** — `frontend/src/views/Dinheiro/Contas/index.tsx:201`.
`onMove` troca `returnFocus` para o botão "Adicionar conta" antes de abrir a folha "Mover a abertura". Ao fechar
essa folha, com Esc, "Fechar" ou depois de mover, o foco vai para "Adicionar conta", não para "Editar <conta>".
Isso contraria a invariante 17 do MASTER, porque o botão de quem abriu continua na tela.
Cenário (sonda, 390 e 1280): Editar → muda a data → Continuar → Esc. O foco fica em `BUTTON "Adicionar conta"`.
Depois de mover, o foco também fica em "Adicionar conta". Com teclado, a pessoa perde o lugar na lista de contas.
Correção: guardar o botão "Editar" que abriu a edição (`edit(account, opener)` já recebe `_opener`) e devolver o
foco a ele. Depois de mover, o foco pode ir para ele ou para a frase "Abertura movida…". Incluir um assert de foco
no `backup.spec.ts`.

**M2. Fechar a folha da prévia descarta o resto da edição sem avisar** — `Contas/index.tsx:201` e `:114`.
O `AccountSheet` fecha antes de a prévia abrir (`setEditing(null)`). Nome, banco, tipo e dias de cartão seguem
só dentro de `extra`. Se a pessoa fecha "Mover a abertura", tudo o que digitou some. Não há como voltar ao
formulário e nenhum aviso aparece. Além disso, o "Saldo inicial" fica `disabled` quando a data muda, mas mantém
o valor que a pessoa digitou. Esse valor é ignorado, porque a prévia parte do saldo gravado.
Cenário (sonda): renomear para "… renomeada" e mudar a data → Continuar → Esc. A API devolve o nome antigo, e a
tela não diz que nada foi salvo.
Correção: em "Fechar" da prévia, voltar à folha de edição com os campos preenchidos. Como alternativa, trocar
"Fechar" por "Voltar à conta" e manter o estado no pai. Mostrar o saldo inicial atual como texto ("Saldo inicial
atual: R$ 750,00 em 01/02/2019"), não como campo desabilitado. No print a 1280 Noite, ele parece editável.

**M3. O teste de "Dia e Noite" testa o Dia duas vezes** — `frontend/e2e/backup.spec.ts:92-95` (`emulateMedia` na
linha 93). O app ignora `prefers-color-scheme` (`frontend/src/app/theme.ts:1-3`). A Noite só entra pelo
`data-theme`, que vem da preferência gravada. O axe "light/dark" do cartão roda duas vezes no tema Dia, então o
item 4 do spec ("Dia e Noite nos cartões novos") ficou sem teste efetivo. A sonda forçou `data-theme="dark"` e
não achou violação. O defeito está no teste, não na tela.
Correção: usar o padrão do `importacao.spec.ts:349-353`, que intercepta `/api/settings` com `theme`, ou
`document.documentElement.dataset.theme`. Repetir o axe da folha "Mover a abertura" nos dois temas.

**M4. O aviso de avançar a abertura parece se contradizer** — `frontend/src/views/Mes/Importacao/MoverAbertura.tsx:67`
e `:69`. O texto fica: "Os 2 lançamentos de 01/02/2019 até 14/03/2019 somam +R$ 150,00 **e entram no saldo de
abertura e ficam fora do saldo** a partir da nova data." "Entram no saldo" e "ficam fora do saldo" na mesma
frase, ligados por dois "e", não explicam o que muda. Esse é o aviso que o item 3 do spec pede para o avanço.
Correção sugerida, no plural: "Os 2 lançamentos de 01/02 a 14/03/2019 somam +R$ 150,00. Eles passam a contar
dentro do saldo de 15/03/2019 e ficam só no histórico." No singular: "O lançamento … soma … Ele passa a contar
dentro do saldo de … e fica só no histórico." O intervalo deve usar "de … a …", como pede a seção 4 da voz, que
evita "até". Atualizar o assert em `backup.spec.ts:139`.

## Baixo

1. **Botão "Continuar" sozinho** — `Contas/index.tsx:119`. A voz (seção 4) dá "Continuar" sozinho como exemplo
   errado. Sugestão: "Conferir o saldo do dia novo".
2. **Os avisos de importação ainda usam a caixa de atenção** — `Mes/Importacao/Historico.tsx:157` e
   `Mes/Importacao/index.tsx:301`. Agora o texto diz que o saldo não muda e que mover é opção, mas a caixa
   continua com `notice--attention` e `i-atencao`. Isso trata como problema algo que não exige ação. Sugestão: nota
   neutra (`money-note`/`next-step__meta`), sem o ícone de atenção.
3. **O saldo editado à mão muda o saldo da conta sem mostrar quanto** — `MoverAbertura.tsx`. Com 750,00 no lugar
   de 800,00, o saldo foi de 950,00 para 900,00, e a folha só diz "Com o saldo sugerido, o saldo da conta não
   muda". Sugestão: quando o valor difere da sugestão, mostrar "O saldo da conta passa a R$ 900,00."
4. **A data de abertura aceita qualquer futuro** — `Contas/index.tsx` (campo de data sem `max`). Com 01/01/2100, a
   prévia aparece normalmente ("Não há lançamentos de 15/03/2019 até 31/12/2099"). Sugestão: `max` = hoje, com a
   mensagem junto do campo.
5. **O rótulo da pasta não bate com o caminho** — `Ajustes/Backup/index.tsx:39`. O texto diz "Os arquivos ficam na
   pasta de dados:", mas o caminho mostrado é a subpasta `backups`. Sugestão: "Os arquivos ficam em:".
6. **Datas e alvos do cartão de backup** — `Ajustes/Backup/index.tsx:38` e `:36`. O cartão mostra "03/11/2026 às
   00:20", mas a voz pede "dd/mm quando o ano é o atual" (03/11 às 00:20). No erro de leitura a 390 px, o "Tentar
   de novo" quebra em duas linhas dentro do aviso (print `w390-backup-erro-leitura-*`). Sugestão: botão abaixo do
   texto, como em `ErrorState`.
7. **O glossário marca "backup" como termo a evitar** — `docs/brand/02-voz-e-tom.md:267`. O spec da B-1 pede
   "Fazer backup agora" e "Backup feito antes da carga". O glossário põe "backup" em "Evitar", a favor de
   "exportar dados". São coisas diferentes: a cópia do banco e o CSV/XLSX. Sugestão: registrar no glossário que
   "backup" é a cópia local do banco e "exportar dados" é CSV ou XLSX. Isso cabe ao dono da marca, não à B-1.

## Fora do escopo da tela (registro)

- O cartão de backup e a importação conferem só pela tela. A garantia de que o arquivo existe antes do commit e de
  que uma falha não grava nada está no pytest da B-1 e não foi refeita aqui.

## Evidências

- `npm run build` na worktree, HEAD `78786ec`: ok.
- `TOMORROW_PATH_E2E_PORT=8828 PLAYWRIGHT_OUTPUT_DIR=X:/dev-tmp/tomorrow-path/B-1-tela/e2e npx --no-install
  playwright test backup.spec.ts importacao.spec.ts` (TEMP/TMP em `X:/dev-tmp/tomorrow-path/B-1-tela/tmp`):
  **32 passed (58.0s)** nos dois projetos (desktop 1440 e celular 390). Log em `X:/dev-tmp/tomorrow-path/B-1-tela/e2e.log`.
- Sonda de tela `X:/dev-tmp/tomorrow-path/B-1-tela/probe/probe.{config.mts,spec.ts}` (projetos 1280 e 390 com toque,
  tema por `data-theme` light/dark, axe e rolagem lateral em cada estado): **6 passed (1.4m)**. Não houve violação
  de axe nem rolagem lateral. Log em `probe.log`, prints em `X:/dev-tmp/tomorrow-path/B-1-tela/probe-results/`:
  - Backup: `backup-carregando`, `-vazio` (caminho longo quebra sem rolar), `-erro-leitura`, `-fazendo` (foco
    fica no botão, "Fazendo backup…"), `-feito`, `-erro`, nos dois temas e larguras.
  - Contas: `contas-editar-recuar`, `-mover-recuar` (sugestão 800,00, saldo 950,00 mantido), `-mover-erro`,
    `-depois-recuar`, `-editar-avancar`, `-mover-avancar` (900,00, saldo mantido).
  - Importação: `import-historico-previa` e `import-resultado` ("Backup feito antes da carga.").
- Notas da sonda (390 e 1280 iguais): foco depois de Esc na prévia e depois de mover = "Adicionar conta" (M1);
  nome digitado perdido ao fechar a prévia (M2); alvos abaixo de 44 px só no desktop (32–36 px, permitido acima
  de 719 px), nenhum a 390.
- Temporários: `X:/dev-tmp/tomorrow-path/B-1-tela/` (logs, sonda, prints). O orquestrador apaga depois de ler; os
  bancos do e2e foram removidos pelo `globalTeardown`. A worktree continua limpa (`git status` vazio).
