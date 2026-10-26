# Mudanças

Ainda não há versão lançada. A primeira é a 0.1.0 (fechamento do mês), e as releases do plano
(`docs/plan/05-plano-de-implementacao.md`, WPs 1.12, 2.8 e 3.8) preenchem este arquivo.

## Fase 0 (fundação), em andamento

- Esqueleto do app: API local em `127.0.0.1:8792`, banco SQLite, proteção de origem e erro plano.
- Gate único `scripts/check.ps1`, com 12 etapas.
- Design system e casca da interface: navegação, tema Dia e Noite, estados vazio e de erro.
- Fixtures sintéticas de investimentos (B3, OKX e DriveWealth).
- Cálculo da capacidade do dia e contrato de resumo das salas.
- Documentação de como rodar, testar e verificar em `docs/dev/rodar-e-verificar.md`.
