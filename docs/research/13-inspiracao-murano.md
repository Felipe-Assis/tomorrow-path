# 13 — Inspiração no Murano: carteira e importação de arquivos

O TomorrowPath deve aproveitar a clareza do resumo da carteira e a conferência dos arquivos.
Eu começaria por patrimônio no tempo, composição simples e origem/data dos valores.
O gráfico mensal do Murano separa custo e valorização; isso não equivale a aportes e resultado.
Para importação, a melhor referência é a rastreabilidade dos leitores B3, com exclusões explícitas.
O leitor nativo da OKX é restrito a um formato Spot; não comprova cobertura do histórico completo.
Não encontrei leitores próprios de Nubank, Inter ou BB no registro nativo consultado.
IA deve ser opcional, com revisão; leitores conhecidos devem funcionar localmente sem ela.
Fiscal, multiusuário, serviços distribuídos e personalização extensa do painel ficam de fora.

**Leitura realizada em:** 25/10/2026. **Escopo:** R11 da iteração 4, somente documentação.

## 1. Método e alcance

Inspeção estática, somente leitura, de documentação e arquivos selecionados em
`C:/Users/Felipe/Documents/AWS CodeCommit/Murano-TaxReport`. O projeto se apresenta como
Cryptax no README [M1]. Não executei aplicação, build, testes, Docker ou chamadas às corretoras;
não examinei arquivos de ambiente, segredos, extratos pessoais ou configuração de remotes.
Não copiei código, componentes, textos de interface ou arquivos do produto para o TomorrowPath.

Neste documento:

- **Verificado — código:** comportamento observado nos arquivos indicados, sem comprovação de execução ou produção.
- **Verificado — documentação:** descrição lida no guia local; não é certificação de funcionamento.
- **Inferido / recomendação:** conclusão para o TomorrowPath, ainda sujeita ao planejamento do produto.

As referências M1–M15 ao final são caminhos locais com a mesma data de acesso acima.
Não há URLs externas: esta pesquisa usa o checkout privado indicado no brief, não fontes públicas
sobre bancos, preços ou limites atuais das APIs. A pesquisa dessas fontes pertence à R10.
Planos antigos em `docs/b3/` são contexto histórico; o próprio índice orienta consultar os guias
de implementação e não presumir ativação [M11].

As recomendações respeitam as [decisões do dono](../plan/06-decisoes-pendentes.md), a
[arquitetura proposta](../plan/03-arquitetura.md) e o topo de
[dados do dia](../design/dados-do-dia.md): OKX, Nubank, Inter e Banco do Brasil; fatura ilustrativa
do Nubank; nenhuma nova cifra de carteira inventada. Só este documento foi produzido pela R11.

## 2. O que existe de carteira e o que aproveitar

| Área | Achado e evidência | Recomendação para o TomorrowPath |
|---|---|---|
| Resumo da carteira | **Verificado — código/documentação:** cabeçalho, evolução mensal, composição e comparação de rentabilidade; acesso à análise completa. O compositor atual também inclui um card de Bolsa [M2, M3]. | **Adaptar.** Em Dinheiro, uma leitura curta: quanto há, como mudou e onde está. O Hoje só precisa do progresso da meta ou de uma pendência relevante. |
| Evolução mensal | **Verificado — código/documentação:** barras de custo de aquisição e valorização/desvalorização não realizada; filtros de 12/24 meses ou todo o histórico e BRL/USD/BTC. O mês corrente é parcial [M4]. | **Adaptar.** Usar BRL e poucos períodos. Antes de escolher as barras, decidir qual pergunta elas respondem: custo das posições atuais ou dinheiro que entrou na carteira. Não trocar o rótulo entre essas medidas. |
| Composição | **Verificado — código/documentação:** alternância entre distribuição em rosca, mapa de ativos e fluxo; o mapa geral documenta composição por ativo, custódia e categoria [M2, M5]. | **Adaptar.** Lista ordenada com valor e participação por tipo/instituição, com um gráfico simples quando ajudar. Fluxos e mapa de variação diária não são necessários para a primeira versão. |
| Histórico de composição | **Verificado — documentação:** série histórica própria, baseada na publicação de analytics, diferente da evolução mensal de custo [M2, M4]. | **Depois.** Só acrescentar quando houver observações suficientes para mostrar mudanças reais, sem reconstruir o passado pela composição atual. |
| Posições | **Verificado — código:** tabela com busca, ordenação e colunas de ativo, quantidade, custo médio, preço, valor, resultado não realizado, realizado, participação e variação de 24h; existe apresentação móvel. Ativo sem cotação não é escondido como posição pequena [M6]. | **Levar a legibilidade; reduzir colunas.** Ativo, instituição, quantidade, valor observado e data bastam para começar. Expandir o detalhe quando houver custo e histórico confiáveis. |
| Performance | **Verificado — documentação/código:** TWR, XIRR e drawdown; comparação com BTC, ETH, CDI e, quando fornecidos, IPCA e Ibovespa. Há estados de insuficiência e avisos de cobertura [M2, M7]. | **V1 condicionada à R10.** Primeiro separar aportes de mudança de valor. Comparações e percentuais entram com método explícito e dados suficientes; não preencher série ausente com zero. |
| Renda e fiscal | **Verificado — documentação:** renda recorrente, ganho realizado, situação fiscal, prejuízos e alertas; a projeção de renda futura ainda aparece como placeholder oculto no registro consultado [M2, M3]. | **Deixar fiscal e projeções automáticas.** Recebimento efetivo pode entrar como movimentação; previsão precisa continuar separada do dinheiro recebido. |
| Carteiras conectadas | **Verificado — código:** cartões mostram quantidade de transações, última sincronização, estado e ação de sincronizar; distinguem falha de autorização, indisponibilidade e sincronização em andamento [M8]. | **Levar o estado da fonte.** Mostrar “Importado em…” e período coberto no fluxo por arquivo; “Atualizado em…” só quando houve consulta. Uma importação recente não garante histórico completo. |

### Duas distinções que precisam permanecer visíveis

**Verificado — documentação:** o gráfico mensal usa custo das posições ainda mantidas e seu
valor de mercado. Ele deriva quantidade/custo da projeção fiscal e preços de observações
históricas. Não representa todos os aportes feitos nem o ganho realizado em vendas [M4].

**Inferido / recomendação:** o TomorrowPath não deve importar esse acoplamento com o motor fiscal.
Deve calcular a visão a partir do modelo mínimo de investimentos definido na R10. Para explicar
o progresso, separar saldo observado, entradas/saídas da carteira e variação restante, com
cobertura declarada. Transferir entre contas próprias não cria patrimônio nem despesa de consumo.
Um simples aumento de saldo não deve receber automaticamente o rótulo “rendimento”.

**Verificado — documentação/código:** o Murano diferencia mês ainda aberto, preços ausentes,
dado antigo e cálculo pendente. Na evolução mensal, um ativo sem preço fica fora de ambos os
lados da comparação de custo e valor; há contagens de cobertura. Na tabela, preço ausente e
cotação antiga têm apresentações próprias. O guia da UI informa que parte dos avisos agregados
de preço aparece por padrão apenas como ícone com explicação no foco/hover [M3, M4, M6].

**Inferido / recomendação:** conservar a distinção, com aviso textual junto ao total quando ele
for parcial: “Total parcial: há investimentos sem cotação”. Não esconder uma omissão material
apenas no hover; no celular ela também precisa ser compreensível. Sem histórico, mostrar a
posição disponível com sua data, sem desenhar uma evolução fictícia.

## 3. Como o Murano trata arquivos

### 3.1 Leitura conhecida, normalização e confirmação

| Etapa | O que foi verificado | Aplicação proposta |
|---|---|---|
| Escolha do leitor | **Código:** o serviço recebe a corretora e busca seu leitor em um registro; a leitura de CSV/XLSX vem antes da transformação. Algumas famílias reconhecem variantes por cabeçalhos [M9]. | Escolher banco/tipo de documento e confirmar o formato pelos campos encontrados. Detecção de variante não significa reconhecer automaticamente qualquer banco. |
| Cabeçalho e abas | **Documentação/código:** há tratamentos de preâmbulo, seleção de abas e formatos específicos; a IA tem seleção de melhor aba e nova tentativa de cabeçalho [M9, M10]. | Exibir aba, período e conta detectados na prévia. Ambiguidade de data ou aba pede revisão, sem escolher silenciosamente. |
| Conversão dos campos | **Documentação:** leitores tratam números locais, datas, nomes de moedas, ações e taxas; as particularidades variam por corretora [M9]. | Cada leitor traduz a fonte para os campos comuns do TomorrowPath. Conservar descrição e valor originais para explicar a conversão. |
| Separação de responsabilidades | **Documentação:** Files API devolve transações e problemas; TaxReport API confirma e persiste. A prévia nativa é somente leitura; a de IA permite edição. O fluxo nativo também admite gravação direta [M10]. | Reaproveitar a separação dentro do processo local já planejado. Manter prévia e confirmação para todos os arquivos, conforme o requisito do TomorrowPath. |
| Tentativa e reenvio | **Documentação:** histórico de tentativas, hash do arquivo, identificadores de transação, deduplicação e reprocessamento com outra aba/arquivo corrigido [M10]. | Vincular lote, origem e linhas; explicar se a tentativa falhou, não trouxe dados novos ou deixou pendências. Repetir o mesmo arquivo deve ser idempotente. |
| Proveniência em lote | **Documentação:** no fluxo cripto descrito, o vínculo de transações aos arquivos de um lote ainda aponta para o primeiro arquivo; não há correspondência individual completa [M10]. | **Não repetir essa limitação.** Cada observação deve apontar para seu arquivo e linha/página, inclusive quando duas observações representam o mesmo lançamento. |

**Verificado — código:** o registro nativo consultado tem leitores de exchanges, exploradores,
carteiras e um formato genérico. Não contém leitores próprios de Nubank, Inter, Banco do Brasil
ou OFX [M9]. Isso limita o achado à área examinada; não é prova de inexistência em toda a empresa.

**Inferido / recomendação:** o Murano oferece padrões de processamento, não uma base pronta de
leitores bancários. A F-13 ainda precisa de amostras autorizadas e anonimizadas das faturas de
Nubank, Inter e BB. Não abrir arquivos pessoais do Murano para preencher essa lacuna.

### 3.2 OKX: cobertura por arquivo e por conexão são diferentes

**Verificado — código:** `okx.ts` normaliza espaços nos nomes das colunas, aceita somente
`Trade Type = Spot` e ação de compra/venda, exige símbolo, quantidade e preço, e transforma o
par com barra para o formato interno. Usa o identificador de ordem quando presente; a alternativa
combina horário e posição da linha. Linhas fora desses critérios são puladas. O serviço só
alimenta a contagem específica de ignorados pelo caminho do Mercado Bitcoin, não pelo da OKX [M9, M13].

**Inferido:** o leitor examinado não basta para dizer que depósitos, saques, transferências,
Earn ou qualquer export atual da OKX estão cobertos. A alternativa de ID dependente da posição
também merece revisão antes de aceitar arquivos sobrepostos ou reordenados. Não houve teste
com export do dono nesta pesquisa.

**Verificado — código:** o adaptador de sincronização da OKX usa CCXT, recebe chave, segredo e
passphrase e implementa consultas de trades, depósitos, saques e transferências. Nos métodos
examinados, há uma chamada por categoria, seguida de filtro entre as datas; não há laço explícito
de paginação nessa classe [M14].

**Inferido:** a presença desses métodos não comprova que todo o histórico foi recuperado; o
comportamento da biblioteca e os limites atuais da fonte não foram validados. Para o TomorrowPath,
manter arquivo como primeiro caminho, declarar a cobertura de cada leitor e deixar conexão por
API para a avaliação R10. Não adotar o conector como solução pronta nem reproduzir seus limites
como se fossem limites oficiais atuais da OKX.

### 3.3 B3: a referência mais útil para conferência

| Padrão | Evidência verificada | O que adaptar |
|---|---|---|
| Origem por linha | Documentação e código carregam hash do arquivo, aba, linha física, formato e versão do leitor [M11, M12]. | Rastrear do lançamento até a linha, célula ou página que o originou. |
| Valores ausentes | Documentação distingue campo ausente de zero e mantém taxas/IRRF não informados como ausentes; negociação não inventa esses valores [M11]. | Valor ausente não vira zero. Informação não encontrada gera pendência com motivo. |
| Aritmética | Documentação e código confrontam quantidade × preço com o valor informado, preservam o original e distinguem arredondamento de divergência [M11, M12]. | Conferir o documento sem “consertar” automaticamente seus valores para fechar a conta. |
| Totais e rodapés | Consolidados reconhecem certos rodapés pela soma decimal das linhas e os registram como exclusões; um total numérico divergente não ganha aceitação silenciosa [M12]. | Explicar por que cada linha foi ignorada. Total/subtotal é evidência para conferir, não um lançamento adicional. |
| Período desconhecido | Consolidados podem exigir confirmação da data-base; não usam nome do arquivo ou relógio como substituto [M12]. | Uma posição sem data não cria um ponto no gráfico de hoje. Solicitar a data-base com origem registrada. |
| Naturezas distintas | Negociação, movimentação, posição e previsão têm papéis separados; movimentação não cria automaticamente um segundo negócio [M11, M12]. | Não somar posição a transações nem pagamento da fatura às compras. Não contar previsão como recebimento. |
| Exclusões e escopo | Guias B3 explicitam diagnósticos e exclusões; Renda Fixa/Tesouro estão fora do escopo do leitor consolidado examinado [M12]. | Expor o que ficou de fora. Esse corte fiscal não serve como corte do TomorrowPath, cujo objetivo inclui os investimentos dos bancos. |

**Limite:** essa conferência é específica dos formatos descritos, não uma garantia universal de
reconciliação de saldo para todos os leitores cripto. A documentação registra inclusive risco
de taxa duplicada em certos reenvios separados do Mercado Bitcoin e avisos ainda não propagados
até a UI [M9]. O aceite do TomorrowPath deve avaliar o fluxo inteiro até a tela de revisão.

### 3.4 O papel da IA

**Verificado — documentação:** o pipeline de IA separa extração, dicionário de valores,
mapeamento de colunas, mapeamento de categorias e aplicação das regras. Há validação das saídas,
agrupamento de linhas, novas tentativas e registro das fases. Para planilhas, parte do mapeamento
usa cabeçalhos, amostras e valores distintos, em vez de delegar toda a transformação ao modelo.
No caminho PDF documentado, a extração visual pode chamar modelo por página antes do mapeamento;
há fallback textual. A confirmação de IA é obrigatória [M10].

**Inferido / recomendação:** aproveitar a ideia de IA sugerir mapeamentos revisáveis, depois
aplicados por regras verificáveis. Para faturas conhecidas, começar com leitura local do texto
e regras por formato; OCR e IA são alternativas explícitas quando a extração não bastar.
Isso mantém o fluxo principal independente de modelo externo. Não adotar as inferências
automáticas de moeda do pipeline cripto para documentos bancários.

Antes de uma opção de IA, informar quais dados sairão do PC; limitar o envio ao necessário e
deixar o usuário revisar a proposta. Uma pontuação do modelo não substitui a soma conferida,
a identificação da origem nem a confirmação. Modelos, dependências de renderização e limites
de upload do Murano são decisões daquele produto, não requisitos do TomorrowPath.

## 4. Adaptação concreta a extratos e faturas

**Tudo nesta seção é recomendação**, alinhada ao fluxo já planejado, sem implementação nova.

1. **Receber e reconhecer.** Informar banco, conta/cartão e tipo; conferir conteúdo, formato e
   período. Guardar hash, versão do leitor e origem. Arquivo desconhecido oferece mapeamento
   assistido ou encerra com explicação, sem importar parcialmente às escondidas.
2. **Extrair e explicar.** Separar linhas de dados, cabeçalhos, rodapés e linhas inválidas.
   Exibir contagens e motivos. Para CSV/XLSX, preservar separadores, precisão e data civil;
   para PDF, guardar a página e a referência da extração.
3. **Normalizar e conferir.** Reusar os tipos já previstos para compra, parcela, estorno, taxa,
   receita e transferência. Validar sinais, moeda, data, parcela e total. Na futura área de
   investimentos, conservar precisão de quantidade/preço sem reduzir tudo a centavos.
4. **Reconciliar antes de confirmar.** Confrontar o total calculado com o informado quando
   existir; apresentar diferença e itens não lidos. Sem total na fonte, dizer “Não foi possível
   conferir o total”, sem selo de conciliação. Divergência não vira ajuste automático.
5. **Deduplicar e revisar.** Seguir a deduplicação já planejada por conta/ID e comparação de
   conteúdo. Compras iguais podem ser legítimas; documentos sobrepostos vinculam evidências
   ao mesmo lançamento quando confirmado. Revisar pendências na fila da própria tela.
6. **Confirmar e permitir desfazer.** Prévia não altera saldos. Confirmação aplica o lote de
   forma atômica; desfazer segue as dependências e revisões já previstas na arquitetura.
   Recalcular totais depois de correções e conservar a origem das decisões.

| Documento | Conferência proposta | Erro que deve ficar visível |
|---|---|---|
| Extrato de conta | Saldo inicial + créditos − débitos = saldo final, somente com período e saldos comparáveis disponíveis. | Data ausente, período incompleto, sinal invertido ou contrapartida desconhecida. |
| Fatura de cartão | Composição do valor a pagar conforme o formato: compras/parcelas, taxas, créditos e eventuais saldos anteriores/pagamentos. | Não reduzir toda fatura à soma das compras; não contar seu pagamento como nova despesa. |
| Histórico OKX | Conferir linhas aceitas/excluídas por tipo, quantidades, moedas e taxas; comparar posição somente quando houver uma fonte de saldo comparável. | Arquivo Spot não equivale a toda a conta; não inferir rendimento de transferência ou depósito. |
| Posição de investimento | Conservar data-base, instituição, ativo, quantidade e valor informado. | Fotografia de posição não é compra nem aporte e não preenche custo histórico ausente. |

### Casos de aceite para a futura implementação

Estes são critérios propostos, não testes executados nesta pesquisa:

- Reimportar o mesmo arquivo não duplica valores; arquivos reordenados/sobrepostos não perdem
  lançamentos legítimos e não multiplicam as mesmas observações.
- Toda linha excluída ou inválida aparece com motivo e localização; nenhuma divergência
  desaparece porque o leitor conseguiu produzir algumas transações.
- Alterar um total, sinal, separador decimal ou data em uma amostra sintética provoca a
  pendência esperada; campo ausente continua distinto de zero.
- Extrato e fatura do mesmo cartão não duplicam compras ou pagamento; parcelas e estornos
  conservam sua identidade. Reaproveitar os casos já definidos na arquitetura.
- Falha antes da confirmação não muda saldos; desfazer respeita lançamentos usados por outros
  lotes e correções posteriores.
- Carteira sem preço ou período completo informa a cobertura; saldo inicial desconhecido
  não produz uma curva histórica inventada nem rentabilidade aparentemente exata.

## 5. Ordem recomendada e o que fica fora

| Momento | Recomendo | Condição |
|---|---|---|
| MVP já previsto | Aplicar esses padrões à F-11/F-12/F-13: arquivo local, origem, prévia, totais, revisão, deduplicação e desfazer. | Amostras sintéticas derivadas de formatos autorizados dos bancos do dono; a pesquisa não atesta esses leitores prontos. |
| Primeiro corte de investimentos, a combinar com R10 | Posição com data, valor em BRL, composição simples e evolução apenas onde houver observações; arquivo OKX com cobertura declarada. | Fechar escopo e modelo na R10. Este documento não antecipa investimentos completos para o MVP. |
| V1 | Separação entre aportes e resultado; vínculo de uma reserva a uma meta; comparação com índices se os dados permitirem. | Mesma fonte de valor para carteira e meta, sem somar a reserva duas vezes ao patrimônio. |
| Depois, se necessário | API de corretora, IA para formatos desconhecidos e visões analíticas adicionais. | Uma necessidade real e cobertura verificável, antes de ampliar infraestrutura. |

**Verificado — documentação:** o Murano distribui responsabilidades entre UI, APIs de arquivos,
exchanges, relatórios, agente e outros serviços, com autenticação multiusuário, bancos e fila
distintos [M1]. Seu painel completo ainda permite ordenar/redimensionar seções e persistir
preferências, além de ter lógica de caches e publicações concorrentes [M2, M3].

**Inferido / recomendação:** esses custos não se justificam para o app pessoal aqui planejado.
Manter FastAPI + SQLite, um processamento local e componentes da identidade do TomorrowPath.
Não trazer Keycloak, MySQL/Redis/MongoDB, builder de relatórios, serviços de inteligência,
grade personalizável, tema MUI ou dependências de OCR por antecipação. Não trazer imposto,
DARF, classificação de regime, travas fiscais, gestão de clientes, planos comerciais ou
recomendações de investimento. A separação lógica entre ler, validar e gravar basta; não exige
serviços separados.

## 6. Fontes locais e limites de verificação

Todos os caminhos abaixo são relativos à raiz Murano indicada na seção 1.
**Acesso: 25/10/2026.** “Código” significa leitura estática; “guia” significa documentação lida.

| ID | Caminho / arquivos consultados | Evidência |
|---|---|---|
| M1 | `README.md`; `CLAUDE.md`; `AGENTS.md`; `docs/INDEX.md`; `docs/ARCHITECTURE.md` | Guias: produto, propriedade, serviços, limites e separação fiscal/performance. |
| M2 | `docs/PORTFOLIO-TRACKING-FEATURE-MAP.md` | Guia: métricas, fontes e áreas do painel. |
| M3 | `Murano-TaxReport-UI/docs/DASHBOARD.md`; `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/DashboardSummaryView.tsx`; `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/sectionRegistry.tsx` | Guia e código: resumo, análise completa, estados e placeholder. |
| M4 | `docs/MONTHLY-WEALTH-EVOLUTION.md`; `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/Overview/MonthlyWealthEvolutionChart.tsx` | Guia e código: custo, valorização, barras e cobertura. |
| M5 | `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/Overview/UnifiedCompositionSection.tsx` | Código: distribuição, mapa e fluxo. |
| M6 | `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/Overview/HoldingsTable.tsx` | Código: colunas, busca, ordenação, apresentação móvel e estados de preço. |
| M7 | `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/Overview/BenchmarkSection.tsx`; `Murano-TaxReport-UI/src/_pages/Dashboards/DashboardCryptoPage/Overview/PerformanceSection.tsx` | Trechos de código: métricas, comparações e indisponibilidade. |
| M8 | `Murano-TaxReport-UI/src/_pages/Wallets/WalletCard.tsx` | Código: última sincronização, contagens e estados da conexão. |
| M9 | `Murano-TaxReportFiles-API/docs/PARSERS.md`; `Murano-TaxReportFiles-API/src/parsers/index.ts`; `Murano-TaxReportFiles-API/src/services/import.service.ts` | Guia e código: registro de leitores, formatos, escolha e diagnósticos. |
| M10 | `docs/AI-FILE-IMPORT.md`; `Murano-TaxReportFiles-API/README.md`; `Murano-TaxReportFiles-API/docs/AI-PIPELINE.md` | Guias: fluxos nativo/IA, revisão, fases, histórico, origem e limitações. |
| M11 | `docs/b3/README.md`; `Murano-TaxReportFiles-API/docs/B3-PARSERS.md`; `Murano-TaxReportFiles-API/src/parsers/equities/negotiation.ts` | Guias e trechos de código: origem, tipos, precisão e divergências. |
| M12 | `Murano-TaxReportFiles-API/docs/B3-CONSOLIDATED.md`; `Murano-TaxReportFiles-API/src/parsers/equities/consolidated.ts` | Guia e trechos de código: datas, posição, totais, exclusões e cobertura. |
| M13 | `Murano-TaxReportFiles-API/src/parsers/okx.ts` | Código integral: filtro Spot, campos, IDs e linhas puladas. |
| M14 | `Murano-TaxReportExchange-API/README.md`; `Murano-TaxReportExchange-API/docs/ADAPTERS.md`; `Murano-TaxReportExchange-API/Murano.TaxReportExchange.Api/Adapters/Okx/OkxFetchAdapter.cs` | Guias e código: categorias de consulta e limites da inspeção do adaptador. |
| M15 | `Murano-TaxReportFiles-API/docs/B3-INPUT.md` | Trechos do guia: leitor B3 separado, validação de entrada e escopo de testes descritos. |

**Não verificado:** aparência renderizada, usabilidade real, implantação, desempenho, cobertura
com extratos do dono, completude do histórico de corretoras e comportamento atual das APIs
externas. Não houve alteração ou execução no Murano. M15 complementa o contexto da entrada B3;
os critérios de aceite acima continuam propostas para o TomorrowPath, não resultados de teste.

## 7. Levar / adaptar / deixar

| Decisão | Itens | Motivo |
|---|---|---|
| **Levar** | Origem e data dos valores; ausência diferente de zero; prévia; conferência de totais; diagnóstico por linha; identidade estável; histórico de tentativas. | Ajudam o dono a confiar no que foi importado e corrigir o que falta. |
| **Adaptar** | Resumo da carteira, evolução mensal, composição, tabela móvel, leitores por formato, cobertura B3 e mapeamento assistido por IA. | Reduzir campos e infraestrutura, preservar rastreabilidade e adequar o significado a bancos, faturas e metas pessoais. |
| **Deixar** | Código e componentes proprietários; motor fiscal; multiusuário; billing; serviços distribuídos; grade configurável; painel de mercado; inferências silenciosas; promessa de suporte completo baseada apenas no nome do leitor. | Não atendem ao recorte do TomorrowPath ou criam complexidade e confiança sem evidência. |
