# Revisão de tela — X-8 (importar CSV do Letterboxd, IMDb ou Trakt)

Revisor: Opus 5.5 (crítico de tela, `design:design-critique` + `design:accessibility-review`) · 2026-10-28
Diff: `e1ef881..HEAD` (HEAD 786f4ef), branch `wp/X-8-listas-filmes`. Somente leitura.
Tela: seção "Importar de um arquivo" em `frontend/src/views/Salas/ListDetail.tsx:138-162` e `Salas.css:353-361`.

**Veredito: não aprovado.** 1 alto, 4 médios, 5 baixos. O alto e os médios são pequenos de corrigir
e ficam todos em `ListDetail.tsx` (mais uma linha no serviço para o erro).

## Como as capturas foram feitas

O e2e do WP (`salas.spec.ts`, "lista de filmes importa um CSV e mostra o resumo") não tira captura,
e a worktree é somente leitura. Subi o app da worktree com `tests.e2e_server` em 127.0.0.1:8805
(banco descartável em `tmp/e2e-x8design`, removido ao fim) e usei o Playwright com o backend real:
lista "Para ver" (filme, 2 itens à mão), lista de série vazia e lista de curso. Importei um CSV
sintético no formato da watchlist do Letterboxd (3 linhas, mesmas do fixture) e um CSV de layout
desconhecido. Dia e Noite por `settings.theme`, em 1440×900 e 390×844 (`isMobile`, toque).

Capturas (fora do repo):
`C:/Users/Felipe/AppData/Local/Temp/claude/C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-X-8-listas-filmes/ca3407b7-ae53-4160-b0a5-d7eb1caf25f4/scratchpad/x8-{desk,m390}-{light,dark}-{antes,depois,erro}.png`
e `x8-m390-{light,dark}-serie-vazia.png`.

Medições: axe (wcag2a/aa/21aa) na página inteira, Dia e Noite, 390 px: **0 violações**. Seletor e
campo de arquivo com 358×44 px em 390 px. Texto `.muted` 16 px: `rgb(83,102,95)` sobre
`rgb(232,238,234)` no Dia e `rgb(167,183,176)` sobre `rgb(17,25,23)` na Noite (tokens do kit, o
axe passa). Título da seção em Newsreader 500, `--step-1`, como os outros `h2` de seção.

## Achados altos

**A1 — Importar grava na hora, sem prévia nem desfazer.**
- Tela: detalhe da lista (filme ou série), desktop e 390 px.
- Cenário: a pessoa escolhe o arquivo e o `onChange` já chama `upload.mutate` (`ListDetail.tsx:152`).
  Não há botão, prévia ou aviso com desfazer. Uma watchlist de 400 filmes na lista errada, ou com
  "Visto" escolhido por engano no seletor, vira 400 itens que só saem um a um, cada um com a folha
  de confirmação. No celular o toque no "Arquivo CSV" vem logo depois do seletor, então o engano é
  fácil.
- Contra o quê: MASTER §5.3 regra 3 ("importar: aviso com desfazer"), MASTER §4 (`.button` "Desfazer
  importação"; `.toast` com `__undo`) e o padrão já existente em Dinheiro › Importar, que lê, mostra
  a prévia e só grava depois ("Nada é gravado antes de você conferir a prévia").
- Correção sugerida (a mais simples): depois do resumo, um aviso `.toast` com "Desfazer importação"
  que apaga os itens desse envio (o serviço já sabe quais criou; basta devolver os ids ou um id de
  lote e expor `DELETE`). Se desfazer não couber no WP, o mínimo é separar escolha e envio: o
  arquivo escolhido aparece pelo nome e um botão "Importar o arquivo" grava. Desfazer pode virar
  pendência registrada, mas a gravação no `onChange` não deveria entrar como está.

## Achados médios

**M1 — O texto de apoio promete a regra errada.**
- Tela: parágrafo da seção, todos os cenários.
- Cenário: "O que já veio do mesmo arquivo não entra de novo." A regra real é por site e chave
  (`origin` + `external_key`, `list_import.py:35-38`): o diário do Letterboxd depois da watchlist do
  Letterboxd conta os mesmos filmes como "já estavam" (vi isso na captura `x8-m390-dark-depois`:
  "0 novos, 3 já estavam na lista"), e o mesmo filme vindo do IMDb entra de novo.
- Correção: "Um filme que já veio do mesmo site não entra de novo." (ou "do Letterboxd, do IMDb ou do
  Trakt" quando couber).

**M2 — Resumo sem substantivo e com plural errado.**
- Tela: `role="status"` depois do envio (`ListDetail.tsx:156-157`).
- Cenário: "3 novos, 0 já estavam na lista." Com 1 item sai "1 novos, 1 já estavam na lista". Também
  mostra "0 já estavam", que não diz nada, e não diz de onde veio, apesar de `source` estar na
  resposta.
- Contra o quê: voz e tom §4 ("contagem: número + substantivo, plural correto"; exemplo "38 já
  estavam no TomorrowPath.") e §6.1 (contagem no lugar da coisa).
- Correção: montar com o substantivo do domínio e o site, omitindo zeros. Ex.: "3 filmes do
  Letterboxd entraram na lista." · "1 filme entrou na lista e 2 já estavam." · "Nenhum filme novo,
  os 3 já estavam na lista." · "2 episódios ficaram de fora." (o "de outro tipo" pode virar o tipo,
  ou "2 linhas de séries ficaram de fora" numa lista de filmes).

**M3 — Erro não diz o que houve nem o que fazer.**
- Tela: `role="alert"` depois de um arquivo recusado (captura `x8-*-erro.png`).
- Cenário: os quatro códigos (`list_layout_unknown`, `list_encoding`, `list_csv_invalid`,
  `list_too_large`) chegam todos como "Não foi possível ler o arquivo da lista."
  (`list_import.py:24`), e a tela mostra `error.message` direto. Quem mandou o export de
  avaliações do site errado ou um arquivo com 6.000 linhas não sabe o que mudar.
- Contra o quê: voz e tom §4 ("erro: o que houve + o que fazer"), MASTER §4 (`.error-state`: "diz o
  que houve e o que fazer").
- Correção: mensagem por código, no serviço ou num mapa na tela, como `warningText` do Dinheiro.
  Ex.: layout — "Esse arquivo não parece um export do Letterboxd, do IMDb ou do Trakt. Use o CSV da
  watchlist, do diário ou das avaliações."; tamanho — "O arquivo passa de 5.000 linhas. Divida em
  partes e importe uma de cada vez."; codificação — "O arquivo não está em UTF-8. Exporte de novo
  pelo site."; CSV inválido — "O arquivo tem linhas quebradas. Exporte de novo pelo site."

**M4 — Rótulo do seletor com termo interno.**
- Tela: "Itens sem sinal de visto entram como".
- Cenário: "sinal de visto" é o nome da regra no código, não algo que a pessoa reconhece; também não
  diz que linhas com data ou nota já entram como vistas.
- Contra o quê: voz e tom §6.1 e §6.2 regra 7 (sem termo interno quando há palavra comum).
- Correção: rótulo "Filmes sem data de visto entram como" (série: "Séries sem data…") e uma
  `field__hint` ligada por `aria-describedby`: "O que tem data ou nota no arquivo entra como visto."

## Achados baixos

**B1 — Aviso de erro sem ícone.** `ListDetail.tsx:160` usa `.notice--attention` só com texto; o
padrão do kit e do Dinheiro põe `<Icon name="i-atencao" />` (MASTER invariante 5, "status nunca é só
cor"). Acrescentar o ícone. (O mesmo vale para os avisos antigos da tela, fora deste diff.)

**B2 — O nome do arquivo some.** O `onChange` limpa `event.target.value`, então depois do envio o
campo volta a "nenhum arquivo" e o resumo não diz qual arquivo foi. Mostrar o nome no resumo, como a
prévia do Dinheiro faz (`fileName(file) · …`).

**B3 — Lista vazia só convida a digitar.** Na lista vazia (captura `x8-m390-*-serie-vazia.png`) o
estado vazio diz "Acrescente o primeiro abaixo", e a importação fica abaixo do formulário e da barra
inferior no celular. Sugestão: "Acrescente o primeiro abaixo ou importe o CSV do Letterboxd, do
IMDb ou do Trakt."

**B4 — Campo de arquivo nativo.** O botão do `<input type="file">` segue o idioma do navegador
("Choose File / No file chosen" no Chromium em inglês). É o mesmo padrão do Dinheiro, então não
bloqueia; se um dia o kit ganhar um botão de arquivo, as duas telas mudam juntas.

**B5 — "Importando…" sem `aria-busy`.** A seção podia ganhar `aria-busy={upload.isPending}`, como o
formulário do Dinheiro. O seletor de estado fica ativo durante o envio, o que é inofensivo (a URL já
foi montada).

Fora do diff, visto na captura: o estado vazio de série diz "Nenhum série ainda" (gênero errado,
`ListDetail.tsx:108` monta `Nenhum ${plural.slice(0,-1)}`). Já existia antes do X-8.

## O que funciona

- Seção com `aria-labelledby` e `h2` visível, no mesmo tom dos outros `h2` de seção; largura
  `--measure`, espaçamento por token, sem cor nova.
- Rótulos visíveis e ligados (`htmlFor`), `role="status"` montado antes do conteúdo (o leitor anuncia
  o resumo) e `role="alert"` separado para o erro.
- Alvos de 44 px no celular, 0 violações do axe nos dois temas, nada quebra em 390 px.
- Opções do seletor usam o vocabulário do domínio (`Quero ver` / `Visto` / `Vista`).
- Lista de curso não mostra a seção, e o servidor recusa com 422 se alguém tentar.
- Itens importados entram com o ano no título, como "Filme Exemplo Um (1950)", e com o mesmo visual
  dos itens digitados.

## Para o e2e (sugestão)

Quando corrigir, o caso de `salas.spec.ts` pode tirar as capturas por `testInfo.outputPath` em Dia e
Noite e conferir o texto de M2 com 1 item (plural) e o de M3 com `list_layout_unknown` simulado.
