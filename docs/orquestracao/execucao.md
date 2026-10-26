# Registro da execução

Diário curto da execução do plano (`docs/plan/05-plano-de-implementacao.md`). Relatórios e revisões
completos ficam em `.superpowers/sdd/05-plano/reports/` e `reviews/`, fora do git.

## Onda A (26/10/2026)

| WP | Quem fez | Revisão | Estado |
|---|---|---|---|
| D-1 drafts | Opus 5.5 | Fable 5.1 (design): APROVADO, 0 alto, 4 médios | integrado em `main` |
| 0.1 esqueleto e gate | Codex gpt-6-astra | Opus (código) e Fable (segurança) em andamento | aguardando revisão |
| 3.4 K contrato de sala (adiantado) | Fable 5.1 | Astra em andamento | aguardando revisão |
| 0.4 fixtures de investimentos (adiantado) | Codex gpt-6-astra | depois de integrar a 0.1 | aguardando 0.1 |

Decisões do coordenador nesta onda:
- O scanner de segredos só acusa atribuição com valor literal de 16+ caracteres; palavra solta não conta.
- `.invalid` e `exemplo.*` são domínios de exemplo; sequência de um único dígito não é cartão (`08` §4).
- Pelo Orca, o Fable roda com effort `high` (o `xhigh` trava numa pergunta do Claude Code).

Pendências abertas:
- T-3 (uma semana com o Hoje estático) depende do dono; o critério fica aberto no draft do Hoje.
- D-1, médios da revisão: pílula "Neste celular" contradiz o erro sem conexão; título e botão do envio
  fixos em "PDF da fatura" mesmo para extrato CSV/OFX; orçamento de texto P5 estourado nos drafts;
  nenhum draft leva à tela de envio. Resolver antes da 1.11 (designer) e no WP de docs da fase 1.
