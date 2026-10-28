# Mudanças

Ainda não há versão lançada. A primeira é a 0.1.0 (fechamento do mês), e as releases do plano
(`docs/plan/05-plano-de-implementacao.md`, WPs 1.12, 2.8 e 3.8) preenchem este arquivo.

## V1 e itens de "Depois", em andamento

- Ano: almanaque com Meses, Dias, Dinheiro e Prateleira, com blocos de fonte (humor, passos e frequência, Last.fm).
- Alertas no fechamento do mês: cobrança em dobro e assinatura que subiu.
- Meu Pluggy opcional (até 5 conexões, só em reais), OKX pela API só de leitura, extrato da DriveWealth em PDF,
  cotações do Tiingo e PTAX, CoinGecko para a moeda que a OKX não cota. Tudo vem desligado ou sem chave.
- B3: Movimentação e Negociação do ano. Investimentos: CDI, inflação e percentual ponderado pelo tempo
  (opcional); uma conta ou ativo dividido entre metas.
- Servidor MCP de leitura (13 ferramentas) e revisão agendada pelo Claude, ambos desligados por padrão, com
  guia em `docs/dev/automacao.md` e o ADR-12.
- Sono pela pulseira (Gadgetbridge com Syncthing), com passos e frequência de repouso opcionais; humor de 1 toque
  no Encerramento; Last.fm no Ano; importar CSV de filmes (Letterboxd, IMDb, Trakt); sugestão de categoria por um
  modelo local, desligada.
- Guia do usuário com os passos que dependem do dono: chaves, Gadgetbridge, login do Claude e tarefa no Agendador.
- Falta para a 1.0: os passos do dono, a primeira leitura real de cada fonte e o release (V-12).

## Fase 1 (dinheiro e investimentos), em andamento

- Contas, categorias, lançamentos, fatura, parcelas, estorno e transferências, com importação reversível
  em OFX e deduplicação (os leitores de CSV e de PDF dos bancos ainda não existem).
- Regras de categoria que aprendem, limites por categoria, exportação completa e backup.
- Mês: calendário com o ciclo da fatura e as contas fixas, importação e fechamento com fotografia que não muda.
- Investimentos: B3 (consolidado mensal, Movimentação e Negociação), OKX (CSVs e API só de leitura),
  conta dos EUA (extrato da DriveWealth ou saldo à mão), cotações do Tiingo e PTAX, e a tela com guardado,
  valor de hoje e a data de cada número.
- Ajustes: integrações com estado, Meu Pluggy opcional, OKX, cotações, exportação, aparência e a barra lateral.
- Guia do usuário com o fechamento do mês passo a passo (`docs/guia-do-usuario.md`).
- Falta para a 0.1.0: CSV e PDF dos bancos, envio pelo celular e o primeiro fechamento real do dono.

## Fase 0 (fundação), em andamento

- Esqueleto do app: API local em `127.0.0.1:8792`, banco SQLite, proteção de origem e erro plano.
- Gate único `scripts/check.ps1`, com 12 etapas.
- Design system e casca da interface: navegação, tema Dia e Noite, estados vazio e de erro.
- Fixtures sintéticas de investimentos (B3, OKX e DriveWealth).
- Cálculo da capacidade do dia e contrato de resumo das salas.
- Documentação de como rodar, testar e verificar em `docs/dev/rodar-e-verificar.md`.
