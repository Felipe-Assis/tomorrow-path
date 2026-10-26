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
- MASTER invariante 6 diz 'Automático' para o tema; o 03 §7 e o GC §8 dizem Noite só por escolha explícita, e foi isso que a 0.3 seguiu. Corrigir o MASTER no WP de docs (0.5).
- 0.4 revisão APROVADA com 2 médios para resolver na integração: (M1) os blobs são LF; o README e o esperado não devem afirmar CRLF, e os leitores aceitam os dois; (M2) a aba Renda Fixa tem 17 colunas e o formato real tem 19 (2 sem nome): registrar nos Limites do README.
- 2.3 APROVADA (0 alto, 0 médio). Baixos para a 2.5 e a 2.11: evento com fim antes do início é descartado em silêncio; estimativa negativa aceita; acordar = deitar vira 24 h; filtrar cancelados/recusados é dever de quem chama. O mypy não roda em tests/ (3 avisos de tipo em tests/test_capacity.py).
