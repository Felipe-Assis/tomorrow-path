# Revisão de linguagem: docs das fases 2 e 3 (D-23)

Branch: `wp/D-23-docs-fases-2-3`. Commit: `850ef3d Revisa a linguagem dos docs das fases 2 e 3`.
Base: `git diff main...HEAD` (arquivos `.md`). Referência: `docs/brand/02-voz-e-tom.md` §6 (§6.1 teste da voz alta, §6.2 regras, §6.3 termos proibidos na tela).

## Check

`powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1 -SoDocs`: verde.
- Varredura de segredos: 0 achados em 1510 arquivos e 1 commit.
- Privacidade das fixtures: 2 passed.

## O que mudou

Só linguagem. Nenhum fato, número, nome de arquivo, comando ou decisão foi alterado.

`docs/guia-do-usuario.md`
- "manchete" → "frase principal" (4 ocorrências). O guia descreve a tela para quem usa o app, e "manchete" é termo interno da marca (§6).
- "6 horas" → "6 h", para seguir o resto do guia (ex.: "padrão: 6 h").
- "Para voltar ao manual, é só desligar a ligação…" → "Para voltar a preencher à mão, desligue a ligação com a sala. O app guarda a última medida."
- "Dado que a sala não mede aparece como…" → "Quando a sala não mede um dado, ele aparece como…" ("dado que" lia como "já que").

`README.md`
- "as releases ainda estão em andamento" → "as versões de lançamento ainda estão em andamento".
- "hábitos sem streak que zera" → "hábitos sem sequência que zera".
- Linha do "Tempo" requebrada, para não ficar mais larga que as outras da lista.

`docs/plan/04-integracoes.md`
- "com o banco de verdade" → "com os bancos reais" (linguagem de conversa fora do tom da doc).

## Conferido e sem mudança

- Nenhum termo da §6.3 aparece em texto de tela descrito nos docs novos. Os que ficaram são de documentação, que a §6.3 permite: "marco" (`plan/03`, `plan/04`), "ritual" e "Meta/marco vêm de `goal_link`".
- A regra de manchete (§6.2: sem dois-pontos e sem ponto e vírgula) não foi aplicada a ADR, plano e tabelas técnicas, porque não são telas. Nos trechos do guia que descrevem a tela, não encontrei dois-pontos de revelação nem ponto e vírgula.
- `docs/dev/celular.md` e as seções novas de ADR 06, 07, 09 e 11 estão em pt-BR correto e sem tom artificial.

## Notas (dúvida de conteúdo, não mexi)

1. `docs/guia-do-usuario.md`, seção Semana: "as sete janelas mostram o planejado por dia e por área". "Janela" aqui quer dizer dia (ou coluna por dia), e no resto do guia "janela" é a janela do dia (Horários). Vale confirmar com a tela e trocar por "os sete dias" se for isso.
2. `docs/guia-do-usuario.md`, seção Metas: "o tempo livre das suas janelas (as de Ajustes › Horários)". Mesmo termo, mesmo sentido de janela do dia, então está coerente. Só anotando para a checagem do item 1.
3. `docs/adr/09-habitos-sem-streak.md` e o nome do arquivo usam "streak" (termo em inglês, pt-BR "sequência"). Não renomeei o arquivo, porque nomes de arquivo estão fora do escopo. O texto do ADR ainda usa "streak" em alguns pontos.
4. `docs/adr/07-resumo-das-salas.md` diz "decisão explícita do coordenador na 3.3". É fato de processo, não mexi.
5. `docs/dev/celular.md`: "ele ganha o que elas mostrarem na prática" está correto, mas é frase longa. Se quiser encurtar, é uma troca simples; deixei como está.

## Pendências

Nenhuma pendência de linguagem nos arquivos revisados. Os itens acima são de conteúdo e ficam para o dono de cada doc.
