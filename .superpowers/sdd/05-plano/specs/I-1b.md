# WP I-1b — Carga histórica: correspondência de categorias, sobreposição e lote já revisado

- **Modelo:** Codex gpt-6.1-sol, effort high. Motivo: regra de dinheiro e de revisão no pipeline de importação.
- **Worktree:** `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/I-1b-historico`, branch `wp/I-1b-historico`.
- **Porta do e2e:** 8823.
- **Leia antes:** `_rodada-1102-comum.md`; `docs/brainstorm/04-rodada-1102-etapa1.md` (itens 1 a 4: o porquê);
  `docs/contracts/import-mapping-v1.schema.json` (não mude: a correspondência de categorias fica fora do contrato
  da IA); o relatório `reports/I-1.md` e o código da I-1 já no `main` (`core/imports/tabular.py`,
  `app/services/imports/profiles.py`, `app/routers/import_profiles.py`, `app/services/imports/batches.py`);
  `app/services/rituals/month.py` (pendências do mês); ADR-05. Revisão depois: Astra medium.

## Contexto

A I-1 lê planilha com mapeamento e perfil salvo. Para carregar anos de histórico faltam três coisas: as categorias
da planilha raramente batem com as do app; todo lançamento importado nasce `pendente`, criando milhares de
pendências; e a descrição da planilha não é a do OFX, então a duplicata com o que já entrou passa despercebida.
A tela é da I-2, que roda depois deste WP.

## O que fazer

1. **Correspondência de categorias no perfil:** `import_profile` ganha `category_map_json` (texto da planilha,
   normalizado sem caixa e acento → `category_id` ou `null` para "deixar sem categoria"), com revision. A prévia
   aplica a correspondência antes da dica por nome e das regras. `GET /api/imports/batches/{id}/category-hints`
   devolve os textos de categoria distintos do lote com contagem e a correspondência atual (sem descrições nem
   valores). Criar categoria nova continua pela rota de categorias que já existe.
2. **Sobreposição:** a prévia de um lote tabular informa, por mês do arquivo, quantos lançamentos ativos a conta já
   tem, e a data da primeira e da última linha do arquivo. A prévia aceita `cutoff_on` (data de corte): linhas
   depois dela ficam fora do lote, contadas à parte. Linhas anteriores à `opening_date` da conta são contadas e
   sinalizadas (a tela oferece mover a data de abertura; mover usa a rota de contas que já existe).
3. **Lote histórico:** o commit de lote tabular aceita `historical: true`. Nele, as linhas com categoria entram
   com `review_state = 'revisado'`; as sem categoria continuam `pendente`. O lote guarda a marca (para o desfazer e
   para a tela). Mês fechado continua recusando, como hoje. Nenhuma outra regra de dinheiro muda: duplicata,
   transferência, fatura e desfazer seguem iguais.
4. **Contagens na resposta do commit:** quantas entraram revisadas, quantas pendentes, quantas ficaram de fora pela
   data de corte e quantas foram puladas como duplicata.

## Pode tocar

`app/migrations/pending/import_history.sql` (nova), `app/db.py` (só acrescentar a migração no fim),
`app/services/imports/profiles.py`, `app/routers/import_profiles.py`, `app/services/imports/batches.py`,
`app/routers/imports.py`, `app/models/` do que for seu, `core/imports/tabular.py` (só se precisar expor a categoria
bruta), `app/services/money/exports.py`, testes e fixtures sintéticas, `openapi.json`/`types.ts` regenerados.

## Aceite (cada item com teste)

- Correspondência aplicada na prévia, salva no perfil com revision, usada no próximo arquivo do mesmo perfil;
  `null` deixa sem categoria; a regra não sobrescreve a correspondência.
- `category-hints` sem descrição, valor nem nome de pessoa (teste de resposta e de log).
- Sobreposição por mês certa numa conta com lançamentos de OFX no mesmo período; `cutoff_on` tira as linhas
  posteriores e conta; linhas antes da data de abertura contadas.
- `historical: true`: com categoria entram revisadas, sem categoria pendentes; o fechamento do mês passado mostra só
  as sem categoria; desfazer o lote histórico volta tudo como o desfazer normal.
- Sem `historical`, nada muda (testes da I-1 verdes).
