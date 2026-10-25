# Brief A4 — Plano de implementação e de orquestração

Documento de planejamento: descreve como construir quando o dono decidir começar. Nada é
implementado agora.

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/plan/01-product-brief.md` (fases e IDs F-xx, incluindo "MVP — transversal: celular",
   F-02 a F-05) — **manda no escopo**
3. `docs/plan/02-integracao-com-as-salas.md`, `03-arquitetura.md`, `04-integracoes.md`,
   `docs/adr/` (a ADR-10 foi substituída: celular no MVP)
4. `docs/research/06-arquivos-bancarios.md` e `05-sintese.md`
5. `design-system/tomorrow-path/MASTER.md` e `docs/design/` (telas, se já existirem)
6. Como modelo de formato e de processo (somente leitura):
   `C:/Users/Felipe/Documents/GitHub/gaming-room/docs/plan/05-orchestration-plan.md` e
   `.superpowers/sdd/05-orchestration-plan/codex-contract.md` e `global-constraints.md`
   (o jeito que o dono já orquestra Claude e Codex pelo Orca, com worktree por WP, TDD, revisão
   independente e verificador separado)

## Saída (único arquivo)

`docs/plan/05-plano-de-implementacao.md`

## Conteúdo obrigatório

1. Resumo e princípios de execução (um WP = uma worktree = um branch; TDD; contrato primeiro;
   revisão independente; verificação separada; design antes de pixel; merge serializado;
   simplicidade).
2. Papéis e política de modelo × effort para Claude e Codex (`gpt-6-astra`), incluindo quando
   usar cada um, como no Gaming Room.
3. **Pacotes de trabalho (WPs)** para a Fase 0, as fases do MVP e o transversal de celular
   (F-02 a F-05), e uma lista mais curta para a V1: ID, título, F-xx cobertos, dependências,
   arquivos que pode tocar, critérios de aceite literais e testáveis, tamanho (P/M/G), agente
   sugerido. Marque os WPs "keystone" (modelo de dados de dinheiro, deduplicação, leitor de
   fatura, cálculo de capacidade, contrato de sala, PWA e segurança do Tailscale Serve).
4. **DAG e ondas paralelas**: quais WPs rodam juntos, quantos workers em paralelo por onda, e o
   caminho crítico. Mostre em Mermaid ou tabela.
5. WPs nos repositórios irmãos (contrato de resumo no Gaming Room e no Reading Room): separados,
   com as regras de cada repositório (CLAUDE.md do Gaming Room; o Reading Room é privado e mora
   dentro de um fork público).
6. Definition of Done de todo WP e o gate de verificação (`check.ps1` com ruff, mypy, pytest,
   oxlint, tsc, vitest, e2e quando houver UI, axe; e2e também em viewport de celular).
7. Arquivos de conflito previsível (lista de migrações, registro de routers, navegação,
   `openapi.json`) e a regra para cada um.
8. Riscos de execução e como mitigar.
9. Os "testes baratos" antes do código (brainstorm §7) como Fase -1, com o que o dono precisa
   fornecer (faturas e extratos reais anonimizados, lista de bancos).

## Restrições

- Planejamento: só o documento. Sem commits. Repositórios irmãos somente leitura.
- Simplicidade: nenhum WP de infraestrutura sem F-xx que o exija.

## Aceite observável

- O arquivo cobre as 9 seções.
- Todo F-xx do MVP (incluindo F-02 a F-05) aparece em pelo menos um WP.
- Cada WP tem critério de aceite testável e dependências explícitas; o DAG não tem ciclo.
