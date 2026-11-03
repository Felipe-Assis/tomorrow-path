# Mudanças

Ainda não há versão lançada. A primeira é a 0.1.0 (fechamento do mês), e as releases do plano
(`docs/plan/05-plano-de-implementacao.md`, WPs 1.12, 2.8 e 3.8) preenchem este arquivo. Até lá, as seções abaixo
contam o que entrou, da mais recente para a mais antiga.

## Rodada de 03/11/2026: fatura Inter em PDF

- Leitura local do layout validado da fatura Inter em PDF, com prévia e confirmação de competência e fechamento.
- Parcelas, estornos, moeda original e IOF preservados; pagamento anterior e projeções futuras separados dos gastos do ciclo.
- Criação e vínculo da fatura na confirmação do lote, com proteção contra duplicação, conflito de revisão e desfazer com dependências.
- Entrada pela Importação do Mês e envio pelo celular, com acesso à revisão da fatura. Outros layouts, PDFs escaneados e protegidos por senha seguem fora desta entrega.

## Rodada de 02/11/2026: importação, fatura, captura e docs

- Começar: página de primeiro uso com cinco passos (contas, histórico, mês atual, rotina e fechamento). O app
  abre nela quando ainda não há dados.
- Rotina por planilha: modelo `.xlsx` com tarefas, hábitos e metas, prévia linha a linha e opção de desfazer. Também dá para colar uma lista de tarefas na captura.
- Importação de CSV e XLSX em Mês › Importação, com mapeamento de colunas, perfil salvo e reconhecido pelo
  cabeçalho. Perfis em Ajustes › Importação de planilhas. Contrato em `docs/contracts/import-mapping-v1.schema.json`.
- Carga histórica: categorias da planilha ligadas às suas, data de corte e aviso de linhas anteriores à abertura da conta. O lote entra revisado quando a linha tem categoria. Botão **Nova conta** na própria tela.
- Tela da fatura: conciliar com o total impresso, editar datas, parcelas ("Parcela n de N"), estorno e IOF ligados
  à compra.
- Transferências entre contas: sugerir, confirmar, desfazer, pagamento de fatura e lote de alta confiança.
- Áreas da vida: criar, renomear, arquivar e reativar em Metas.
- Captura de tarefa unificada: todas as entradas são gravadas do mesmo jeito; título de até 500 caracteres; o Hoje, o
  Encerramento e a Semana atualizam na hora; tarefa do Google Tasks com prazo aparece no dia do prazo.
- App desktop: **Ctrl+Alt+T** sem duplicar tarefa quando a confirmação não chega.
- Google Agenda entra no "Cabe / não cabe" das metas e nas ferramentas de agenda do Claude (sem mostrar o título do evento).
- Celular: o envio não oferece mais "Extrato CSV" (o mapeamento é no PC); nenhum item da fila some sem aviso.
- Docs atualizados: README, índice, guia do usuário, brief, arquitetura, plano, decisões pendentes e
  `docs/dev/celular.md`.
- Em revisão de segurança, ainda fora do app: IA remota (OpenAI) para sugerir como ler um arquivo de formato desconhecido
  (ADR-13).

## Google, celular e app desktop (29 e 30/10/2026)

- Google Agenda só leitura (2.1): OAuth no PC, agendas escolhidas, eventos no Hoje, na Semana e em Tempo › Agenda,
  sem escrever no Google. Testado com a API simulada; falta a conta real.
- Google Tasks (X-6): importação manual das tarefas abertas, com permissão pedida só ao ligar.
- Blocos de tempo (V-2): agenda própria TomorrowPath no Google, com permissão pedida só ao ligar.
- Celular e fila offline (1.11 e 2.6): páginas `/m` pelo Tailscale Serve com o Hoje, anotar tarefa, marcar hábito e
  enviar OFX ou PDF para a prévia. Tarefa e hábito ficam numa fila no celular e vão quando o PC volta; o PC vence
  os conflitos. Falta o Tailscale real.
- Propostas do Claude (X-4) e rascunho por fatura importada (X-5): o Claude propõe tarefa, etapas de meta ou
  categoria, e você aplica com um toque na caixa de entrada.
- App desktop em Electron: janela, bandeja, captura rápida, avisos do Windows e instalador.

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
