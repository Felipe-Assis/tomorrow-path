# Brief A2 — Arquitetura, modelo de dados e ADRs

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/plan/01-product-brief.md` (escopo por fase, IDs F-xx, stack, porta 8792) — **manda**
3. `docs/plan/02-integracao-com-as-salas.md` e `docs/research/04-reuso-dos-apps-irmaos.md`
4. `docs/research/05-sintese.md`, `01-financas.md` §3–5, `02-rotina-e-agenda.md` §4 e §6,
   `03-interesses-e-life-os.md` §7
5. Como modelo de formato (somente leitura): `C:/Users/Felipe/Documents/GitHub/gaming-room/docs/plan/03-architecture.md`
   e `docs/adr/*.md` do Gaming Room. Reaproveite a estrutura e o nível de detalhe, não o conteúdo.

## Saídas (só estes caminhos)

- `docs/plan/03-arquitetura.md`
- `docs/adr/README.md` e os ADRs `docs/adr/NN-slug.md` (um por decisão, formato curto:
  contexto, decisão, consequências, alternativas descartadas)

## Conteúdo obrigatório de `03-arquitetura.md`

1. Resumo (até 10 linhas).
2. Visão de componentes: processo único FastAPI + SQLite servindo o frontend React; jobs de
   importação e sincronização; clientes externos (Google, Meu Pluggy na V1, salas); onde ficam
   segredos (keyring do Windows). Um diagrama em texto ou Mermaid.
3. Estrutura do repositório (`app/`, `core/`, `frontend/`, `design-system/`, `docs/`, `scripts/`,
   `tests/`), seguindo o padrão do Gaming Room, e o que é copiado de lá (lista com origem).
4. **Modelo de dados** completo do MVP em tabelas (entidade, campos principais, chaves, regras):
   - Dinheiro: conta, lote de importação, transação, transferência, fatura, parcela, categoria,
     regra de categoria, limite mensal, perfil de importação. Valores em centavos inteiros;
     moeda estrangeira com valor original, cotação e IOF; regra de deduplicação (FITID + chave de
     conteúdo); pagamento de fatura como transferência; estorno; desfazer importação.
   - Tempo: evento externo (cache do Google, com `syncToken`), tarefa, hábito, registro de hábito,
     pausa, encerramento do dia, revisão semanal.
   - Metas: área da vida, meta (alvo, unidade, ritmo, tolerância, prazo opcional, custo em horas e
     em reais, estado), marco, ligação com tarefa/hábito/lista/item de sala, lista finita e itens.
   - Salas: cache do resumo por sala (`schema_version`, `generated_at`, `fetched_at`, payload).
   - Histórico: eventos de estado imutáveis onde fizer sentido (status de meta, fechamento do mês).
5. **Cálculos-chave**, com fórmula e exemplo numérico: capacidade do dia; força do hábito (fórmula
   do Loop citada em R2); linha de ritmo de uma meta com tolerância; custo da meta e "cabe / não
   cabe" contra agenda e orçamento; parcelas futuras comprometidas; fluxo do mês sem contar o
   pagamento de fatura.
6. API: routers por área, convenções (prefixo `/api`, erros `{code, message}`, OpenAPI gerado),
   lista dos endpoints do MVP com uma linha cada.
7. Frontend: rotas por ritual (Hoje, Semana, Mês, Ano) e por área; chaves do TanStack Query;
   como os tokens de `design-system/tomorrow-path/` viram `frontend/src/styles/`.
8. Segurança e privacidade: loopback, Host allowlist, cabeçalho de mutação, sem CORS, segredos no
   keyring, nada de dado financeiro em log, backup antes de migração que reconstrói tabela.
9. Estratégia de testes: unidade (parsers com fixtures anonimizadas, cálculos), API, e2e; o que é
   teste obrigatório (ex.: "pagamento de fatura nunca vira gasto").
10. Riscos técnicos e perguntas abertas.

## ADRs mínimos

Stack e execução local; repositório independente e cópia do Gaming Room com registro de origem;
dinheiro em centavos inteiros e moeda estrangeira; fatura/parcela/transferência; deduplicação de
importação; Google Calendar só leitura com `syncToken`; contrato de resumo das salas; tokens
`room-ui v1`; hábitos sem streak (força); PWA por Tailscale Serve na V1 (registrar a decisão de
adiar).

## Restrições

- Ideação: nada de código de produto, scaffolding ou instalação. Só documentos.
- Repositórios irmãos somente leitura. Sem commits.
- Simplicidade (regra global do dono): nenhuma abstração, tabela ou serviço sem requisito
  concreto do brief; diga qual F-xx justifica cada entidade.

## Aceite observável

- `03-arquitetura.md` cobre as 10 seções; toda entidade cita o F-xx que a justifica.
- Pelo menos 10 ADRs e o índice em `docs/adr/README.md`.
- Os cálculos da seção 5 têm exemplo numérico com os dados do apêndice do brief de produto.
