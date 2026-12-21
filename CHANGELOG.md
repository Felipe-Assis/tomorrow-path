# Mudanças

## Em desenvolvimento

- **Salas** reúne os atalhos fixados e usa o mesmo símbolo de cada aplicativo na tela Hoje. Você pode pedir o resumo de uma sala disponível neste PC e conferir quando ele foi lido. Ao sair da tela, o resumo some mesmo se você usar o botão Voltar do navegador.
- **Navegação** carrega Mês, Ano e Ajustes quando você abre essas telas. No conjunto medido, o JavaScript inicial passou de 1.079.253 para 765.964 bytes e o CSS de 209.921 para 142.775 bytes.

- **Portátil Windows** agora pode incluir Watch, Social, Content e Finance. A versão de cada sala escolhida fica registrada no manifesto da distribuição, com um SHA-256 do conteúdo. Esse portátil abre ao lado do TomorrowPath instalado: tem ícone próprio na bandeja e guarda janelas e preferências em um perfil separado, sem mudar os dados das salas.
- **Bandeja de desenvolvimento:** Watch, Social, Content e Finance aparecem quando o checkout vizinho tem as dependências do Python e a tela compilada. A bandeja pode iniciar uma sala pelo perfil próprio ou abrir uma instância local já identificada.
- **Carregamento:** as telas financeiras dedicadas já abrem sob demanda. Na comparação entre builds, o JavaScript carregado de início caiu de 1.228.272 para 1.071.388 bytes. A redução em gzip foi de 9,6%.
- **Salas:** o TomorrowPath identifica Watch, Social, Content e Finance quando estão abertos no PC. O atalho aparece quando a sala responde com a identidade esperada.
- **Desktop:** a janela de desenvolvimento só reutiliza um servidor que se identifica como TomorrowPath. Se a porta estiver ocupada por outro serviço, esse processo permanece intacto.
- **Atalhos locais:** em Salas, é possível ocultar, reordenar e fixar Watch, Social, Content e Finance em Hoje. As preferências ficam no navegador.
- **Resumos autorizados:** o hub consulta totais anuais de Watch, Social e Content, com data, qualidade e opção de esquecer. A revogação na origem limpa a leitura na próxima consulta.

## 13/12/2026

- **Extrato da conta Inter em CSV:** Mês › Importação reconhece o arquivo sem mapear colunas, confere o saldo linha a linha e mostra grupos com quantidade e soma antes de gravar. Você informa seu nome uma vez, para separar o Pix entre suas contas, e pode dizer o que cada contraparte é. As escolhas valem para os próximos arquivos.
- **Extrato do Banco do Brasil em CSV:** o arquivo mensal também é reconhecido sem mapear colunas. BB Rende Fácil vira um grupo só, fora da renda e dos gastos; Pix rejeitado ou devolvido anula o Pix original, mesmo que ele já estivesse no app; e o nome cortado pelo banco é reconhecido.
- **Pix entre Inter e Banco do Brasil:** os dois lados formam uma transferência só, e os pares sem dúvida se confirmam de uma vez, com até 3 dias entre as datas. Quem já confirmou por um extrato não precisa repetir ao importar o outro.
- **Tipos novos no extrato:** o que o app não reconhece aparece no alto da prévia, fora dos gastos.
- **Fatura incompleta:** Transferências diz quanto falta em compras antes de você ligar o pagamento.
- **Transferências em lote:** investimentos, Pix entre suas contas e Pix no crédito se confirmam por grupo, com a conta de destino, e podem ser desfeitos juntos.
- **Pagamento de fatura:** sem as compras do cartão no app, conta como um gasto só, "Fatura sem detalhe". Quando a fatura chega, Transferências mostra o par para confirmar e avisa enquanto houver risco de contar em dobro. Desfazer a importação da fatura devolve o gasto único.
- **Renda digitada e importada:** Possíveis repetidos mostra como par possível a receita que você digitou e a que veio do banco na mesma conta, com o mesmo valor e até 3 dias de diferença, mesmo com nomes diferentes.
- **Pagamento de fatura digitado:** o Fechamento avisa quando o pagamento do extrato conta como gasto e um igual, digitado, já está ligado à fatura, e diz como resolver.
- **Desfazer repetidos:** uma compra não some mais quando outro arquivo ainda importado a contém.
- **Diário:** a tela mostra as semanas, mesmo sem nenhum dia encerrado. Cada dia é uma pedra do tamanho do gasto, e tocar nela abre as compras, o sono, os hábitos e a linha escrita. Até três achados dizem o que os dias têm em comum, como uma semana fora do costume ou um lugar que se repete, com a explicação da conta. "Ir para uma data" abre qualquer dia, e os meses anteriores ficam recolhidos.
- **Ano:** a aba Meses abre com uma folha de categorias: as oito maiores, em que meses cada uma apareceu, o total do ano e a média dos meses com gasto. O terreno compara o que saiu com o que entrou em cada mês. As compras quitadas viram uma contagem por mês, no lugar de um nome por compra.
- **Mês a mês:** cada bloco diz quanto sobrou ou faltou, quanto entrou e saiu, e leva ao Mês. Mês com entrada e sem nenhuma despesa avisa que faltam os gastos e fica fora da sobra do ano.
- **Ícones de categoria:** Viagens, Roupas e acessórios, Compras diversas, IA e software, Internet e celular e outras ganham desenho próprio, também no Fechamento. Categoria criada por você sem desenho usa a etiqueta.
- **Nomes de loja:** o mesmo lugar aparece com um nome só no Ano e em O que se repete: "Amazon BR" vira "Amazon" e "Uberrides" vira "Uber".
- **Metas:** o campo "Avança por semana" diz a unidade da meta, como "(minutos)".

## 12/12/2026

- **Fatura do Inter em PDF:** a importação aceita faturas com PIX no crédito, que traziam o favorecido em outra coluna e eram recusadas.
- **Parcelas:** ao importar várias faturas, as parcelas da mesma compra se juntam e cada mês futuro é previsto uma vez só. Desfazer uma fatura mantém as outras e refaz as previsões.
- **Possíveis repetidos:** Dinheiro › Lançamentos avisa quando a mesma compra parece ter entrado duas vezes e mostra as duas lado a lado. "É o mesmo" anula a que não fica, "São diferentes" guarda a resposta, e as duas decisões podem ser desfeitas. Na exportação em XLSX, a aba manifest passa a ter uma linha por tabela. O banco vai para a versão 52.
- **O que se repete:** Dinheiro ganha uma tela que mostra quanto volta todo mês, separado em valor fixo, hábito e gasto espalhado por categoria, com os valores de cada mês.
- **Categoria das parcelas:** na fatura em PDF, a nova parcela de uma compra já importada recebe a categoria da parcela mais recente, inclusive a que você corrigiu à mão, e a prévia já mostra essa categoria. Se a categoria da compra mudar antes de você confirmar, vale a atual.

## 23/11/2026

Plano: `docs/superpowers/plans/2026-11-23-pendencias-sem-o-dono.md`.

- **Regras de categoria:** setas para subir e descer cada regra (vale a primeira da lista que combinar) e faixa de valor "De" e "Até". Uma regra nova entra por último, e a sugestão feita ao corrigir uma categoria passa na frente da regra que errou. Estorno passa a respeitar a faixa.
- **IPVA e IPTU:** em Mês › Calendário, "Adicionar conta fixa" tem os modelos IPVA (cota única ou 3 parcelas) e IPTU (cota única ou 10 parcelas). Você informa o mês, o dia e o valor; a conta repete todo ano nos mesmos meses.
- **Semana que vem:** a Semana diz quanto sobra e se as metas cabem ("Sobram 14 h e as metas pedem 6 h. Cabe."), com ressalva quando há tarefa sem estimativa ou a agenda não está em dia.
- **Fechamento:** as maiores compras do mês descontam estornos de qualquer mês, funcionam com qualquer quantidade de lançamentos e ficam gravadas quando o mês é fechado. Contas em dólar ficam fora dessa lista.
- **Airdrop da OKX:** o "Received" do arquivo vira um tipo próprio, fora do guardado e do rendimento. As linhas já importadas são convertidas na atualização (o banco vai para a versão 51, com cópia de segurança antes).
- **Começar:** o histórico importado é reconhecido mesmo quando o lançamento mais antigo é de cartão com competência atual. Sem os ajustes de horário, a tela mostra o erro com "Tentar de novo".
- **Captura:** escolher "Sem área" não é mais trocado por uma sugestão que chega depois.
- Diário leva o foco ao primeiro dia novo ao buscar mais dias; o aviso do Google só mostra a data da leitura quando há atraso; a barra de limite usa a cor da categoria; o lembrete do mês diz "Dias 1 a 3".
- Por dentro: relógio único no backend (testes de data estáveis) e teste de privacidade que lê fixtures XLSX e PDF e compara com uma lista de termos fora do git.

## 20/11/2026 · Windows 0.2.0

- O mesmo instalador oferece TomorrowPath completo, Reading Room, Gaming Room ou as duas salas. Cada aplicativo escolhido ganha seu próprio atalho no menu Iniciar e usa a mesma instalação do Electron.
- As salas abrem sob demanda. Você pode começar com um acervo vazio ou importar o banco da versão web. Os livros e jogos continuam nas pastas de origem.
- O Reading Room permite configurar a biblioteca Calibre depois da instalação. O Gaming Room oferece a opção de continuar rastreando jogos depois de fechar a janela. Consulte o [guia do aplicativo Windows](desktop/README.md).

## 19/11/2026

- Ao trocar de conta ou investimento em **Informar saldo**, o formulário carrega os valores e as datas da posição escolhida.
- As telas de importação indicam onde abrir a fatura do cartão Inter e o extrato mensal da DriveWealth.
- O avaliador de formatos pode usar a chave e o modelo do arquivo local de desenvolvimento. O [relatório](docs/reviews/2026-11-19-integracao.md) registra o resultado para os cinco formatos sintéticos.

## Rodada de 09/11/2026, segunda onda: Diário, Caminho e lembretes

Spec: `docs/superpowers/specs/2026-11-09-diario-e-caminho-design.md`.

- **Diário** (`/diario`, tecla 5): uma estrada desce pela página, e cada dia encerrado é uma pedra. A linha que você escreveu aparece em letra manuscrita. Mês vira capítulo; mês fechado ganha um portal.
- Ao encerrar o dia, a pedra pousa na estrada. A primeira da vida tem ilustração própria.
- **Lembretes** em Ajustes, desligados por padrão, pelo app desktop: encerrar o dia, revisar a semana e fechar o mês (só nos três primeiros dias). O app sugere a hora em que você costuma encerrar.
- **O app aprende com o que você já fez:** a captura sugere duração e área a partir de tarefas parecidas, e despesas iguais em três meses seguidos viram sugestão de conta fixa. Nada é gravado sem o seu toque.
- Primeira configuração: a janela do dia se define em um toque, no Hoje e no Começar, e quem sai do Começar encontra "Voltar aos passos".
- Muito menos texto: o Hoje vazio caiu de cerca de 114 para 39 palavras, e cada coisa é dita uma vez por tela.
- "Livre de verdade" passou a contar gasto de cartão ainda sem fatura e estornos; fatura vazia não apaga mais parcela prevista.
- Fechamento: prévia de cartão bloqueia o mês certo, pelo ciclo da fatura.
- Rascunhos de meta e de lembretes não sobrescrevem mais o que mudou em outra aba.

## Rodada de 09/11/2026: auditoria, correções e cara de diário

Spec: `docs/superpowers/specs/2026-11-09-auditoria-correcoes-e-journal.md`.

- Dinheiro e importação:
  - Compra de cartão feita depois do fechamento (OFX, CSV ou lançamento manual) cai na fatura certa, não mais na do mês civil.
  - Reimportar um arquivo não altera lançamento de mês fechado.
  - Uma prévia travada no meio se recupera; o reenvio não reaproveita o trabalho que falhou.
  - A exportação não corrompe mais decimal negativo.
  - Dá para desfazer o pagamento de fatura de um mês fechado, como já dava para confirmar.
  - Mês futuro não pode ser fechado; o mês corrente continua podendo.
  - OFX no formato SGML sem o fechamento final é lido.
- Rotinas automáticas:
  - Os trabalhos diários (cotações, OKX, Last.fm, Google) não morrem mais em silêncio na primeira falha.
  - A OKX não tenta de novo a cada minuto quando dá erro.
  - A cotação mais recente é escolhida pelo instante real, mesmo com horários gravados em formatos diferentes.
  - Recalcular o sono não apaga mais a marca de hábito feita no celular (migração 47).
- 11 correções de tela: plurais ("1 item", "1 semana", sem "0 semanas"), evento de dia inteiro no celular sem "00:00",
  datas no formato brasileiro nos campos de dinheiro que faltavam, progresso de meta acima do alvo, rascunho da meta que
  não zera, `?data=` inválida na Agenda, duração no mesmo formato em todo lugar, entre outras.
- Atualização que não quebra mais o app: a página principal sai com `Cache-Control` e o service worker do celular só
  guarda arquivos para as páginas `/m`. Depois desta atualização pode ser preciso um recarregamento forçado (Ctrl+F5) uma vez.
- Ajustes virou um índice de cartões por grupo, com uma subpágina por assunto (`/ajustes/horarios`, por exemplo).
  Os endereços antigos com `#` redirecionam. `/dinheiro` e `/tempo` abrem Contas e Agenda.
- Ação isolada deixa de ser link sublinhado e vira botão com ícone. O Começar ganhou ilustração, e as telas passam a
  entrar em camadas (manchete, depois o principal, depois o próximo passo), respeitando "reduzir movimento".
- "Cabe?" na captura rápida: antes de confirmar, o app diz se a tarefa cabe no dia.
- "R$ X por dia até o dia N" no Mês e no Hoje, com o "livre de verdade" (saldo menos fatura e parcelas).
- Fechamento do mês mostra as cinco maiores compras.

## Rodada de 08/11/2026: IA remota, backup e saldo

- IA remota (OpenAI) em Ajustes › IA, desligada por padrão. Só sugere como ler um arquivo de formato desconhecido.
  Você vê o pedido exato e confirma antes de enviar; a chave fica no cofre; nomes livres e descrições não saem do PC;
  o histórico guarda só metadados. O mapeamento sugerido passa por conferência sua antes de virar perfil (ADR-13).
  A avaliação com a chave real ainda depende de você.
- Backup antes da primeira carga histórica, com acesso em Ajustes › Backup, e saldo de Contas que não conta lançamentos
  anteriores à abertura.
- Correções de tela: nova área que não se repete quando a meta falha, prazo de meta com data brasileira, aviso claro
  quando desfazer uma importação falha, estados vazios de filtro e de paginação, atalhos desligados que não são mais
  anunciados e a camada Agenda do Ano que não aparece sem dados.
- Testes de ponta a ponta isolados: cada cenário usa o próprio mês e espera o leitor da fatura terminar.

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
- IA remota (OpenAI) para sugerir como ler um arquivo de formato desconhecido (ADR-13): ficou de fora desta rodada
  por falta de revisão de segurança e entrou na rodada de 08/11.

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
  em OFX e deduplicação. Depois vieram o leitor de CSV e XLSX com mapeamento de colunas (rodada de 02/11) e o PDF
  da fatura Inter (rodada de 03/11); perfis prontos por banco e outros layouts de PDF seguem pendentes.
- Regras de categoria que aprendem, limites por categoria, exportação completa e backup.
- Mês: calendário com o ciclo da fatura e as contas fixas, importação e fechamento com fotografia que não muda.
- Investimentos: B3 (consolidado mensal, Movimentação e Negociação), OKX (CSVs e API só de leitura),
  conta dos EUA (extrato da DriveWealth ou saldo à mão), cotações do Tiingo e PTAX, e a tela com guardado,
  valor de hoje e a data de cada número.
- Ajustes: integrações com estado, Meu Pluggy opcional, OKX, cotações, exportação, aparência e a barra lateral.
- Guia do usuário com o fechamento do mês passo a passo (`docs/guia-do-usuario.md`).
- Falta para a 0.1.0: perfis prontos por banco e PDFs de outros bancos (dependem dos arquivos do dono), conferir o
  envio pelo celular com o Tailscale real, o gate verde duas vezes e o primeiro fechamento real do dono, cronometrado.

## Fase 0 (fundação), em andamento

- Esqueleto do app: API local em `127.0.0.1:8792`, banco SQLite, proteção de origem e erro plano.
- Gate único `scripts/check.ps1`, com 12 etapas.
- Design system e casca da interface: navegação, tema Dia e Noite, estados vazio e de erro.
- Fixtures sintéticas de investimentos (B3, OKX e DriveWealth).
- Cálculo da capacidade do dia e contrato de resumo das salas.
- Documentação de como rodar, testar e verificar em `docs/dev/rodar-e-verificar.md`.
