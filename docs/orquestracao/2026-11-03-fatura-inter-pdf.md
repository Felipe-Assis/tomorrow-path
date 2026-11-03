# Fatura Inter em PDF — entrega de 03/11/2026

Plano: `docs/superpowers/plans/2026-11-03-fatura-inter-pdf.md`. Run Orca: `run_ba527ffe3f9e`.

## O que mudou

O layout da fatura Inter fornecida pelo dono pode ser lido localmente, sem IA ou OCR. O arquivo entra em Mês › Importação ou pelo envio do celular, em uma conta de cartão ativa em reais. A prévia exige confirmação de competência e fechamento; o mês da compra original não substitui o mês da fatura.

O leitor separa os gastos atuais, estornos, IOF, moeda original, parcelas, pagamento anterior e projeções futuras. A confirmação cria ou associa a fatura e os itens na mesma transação. A importação repetida não duplica gastos; conflitos de tipo, competência, revisão ou vínculo exigem correção explícita. O desfazer respeita dependências e meses fechados.

O resumo da prévia distingue a soma do PDF da conciliação final. A tela informa o ano das compras antigas, explica o mês do orçamento, mostra erros perto da confirmação e mantém o foco durante o envio. Importar uma parcela antiga não sugere recuar a abertura da conta.

O suporte se restringe ao layout validado. Outros layouts/bancos, PDF escaneado e senha permanecem fora desta entrega. O pagamento anterior é informação para conferência e vínculo pelo extrato; não cria receita ou transferência automaticamente.

## Execução e revisão

| Responsabilidade | Modelo e esforço efetivos | Resultado |
|---|---|---|
| Leitor e fixtures | GPT-6.1 Sol / high | `9ae5216`; correções de cabeçalho em `31330ef` e `cafbed9` |
| Backend, migração e API | GPT-6.1 Sol / xhigh | `2cdf425`; classificação de duplicatas corrigida em `0b5a25c` |
| UI inicial e correções | GPT-6.1 Sol / high | `19bd2b6` e `5af9e47` |
| Revisão técnica do produto | GPT-6 Astra / high | Aprovada até `0b5a25c`, sem achados abertos |
| Revisão da UI | Claude Opus / high | Correções aprovadas em `5af9e47`, sem bloqueadores; três cenários focados adicionais passaram |
| Aceite integrado e harness | GPT-6.1 Sol / high | `4492432` e `a9e5d0a`; navegador/API/SQLite reais; revisão final Astra/high aprovada |

Os recibos de lançamento confirmaram os modelos e esforços. Os workers tiveram responsabilidades separadas e compartilharam uma branch isolada de integração. Não houve instalação de dependências: Python e node_modules compatíveis foram reutilizados.

As expectativas das fixtures ficaram nos testes e no gerador existente, sem um segundo arquivo de configuração. A amostra real foi conferida pela extração textual com layout e pelo pipeline local, sem gerar cópias dela em PNG; a inspeção visual da UI usou apenas dados sintéticos.

A revisão técnica reproduziu e corrigiu três temas: linhas desconhecidas ignoradas perto de cabeçalhos; desfazer de lote só com vínculos em mês fechado; e vínculo de estorno a item existente classificado como receita. A revisão do Opus identificou a sugestão incorreta sobre a abertura da conta e os problemas de texto, ano, foco e visibilidade dos erros. O aceite real encontrou e corrigiu o nome acessível de “Editar compra”.

## Evidências

- Baseline: 35 testes de importação, fatura e DriveWealth passaram antes da execução.
- Backend: 387 testes de importação/dinheiro/leitores/Pluggy passaram; a última correção de tipos teve 83 testes focados. O Astra executou verificações independentes e revalidou os achados.
- Leitores Inter/DriveWealth: 42 testes passaram depois das correções de cabeçalho.
- Frontend: 333 testes unitários na entrega inicial; 32 testes focados nas correções. TypeScript, build, lint e contrato da API passaram.
- UI: 26 cenários de navegador nas correções, em desktop e 390 px, incluindo axe nos temas claro e escuro. A primeira revisão Opus inspecionou 40 cenários sintéticos; esses casos não substituem o aceite com backend real.
- Integração real: oito cenários PDF e dois de edição de parcela passaram no build final, com PDF sintético, HTTP, SQLite, revisão, conciliação, fechamento, repetição, desfazer e envio pelo celular. Seis regressões legadas também passaram na rodada final: são 16 cenários distintos, sem somar repetições.
- Harness: 25 testes de segurança dos caminhos temporários, incluindo a remoção via Node e rejeição da raiz de outro drive, passaram. O helper de fixture/SQLite usa o mesmo Python do servidor; o caminho padrão com uv foi testado sem criar ambiente nem instalar dependências.
- Amostra real: leitura e pipeline completos conferidos localmente em banco descartável, com 116 itens, um pagamento anterior separado e 47 parcelas. Commit repetido e undo passaram. Foram usadas datas artificiais apenas para o teste; nenhum dado foi importado no banco pessoal e o banco descartável foi removido.
- Depois da integração na main: 91 testes de leitor, serviço da fatura e segurança do harness passaram; os 335 testes unitários do frontend também passaram. O build principal foi gerado com a configuração do projeto, incluindo app e service worker; os caches e saídas intermediárias ficaram em X.

Uma rodada adicional de toda a suíte backend foi interrompida, sem falhas observadas até ali, para concentrar a verificação nas áreas alteradas. Ela não é declarada aprovada. O auditor genérico strict do frontend registrou 58 pendências globais; esta entrega não declara ter corrigido toda a acessibilidade ou todo o design do aplicativo.

O Opus deixou dois polimentos sem bloqueio: o envio móvel ainda oferece atualizar uma prévia que já falhou, e um botão anterior da tela final usa o padrão nativo de bloqueio durante envio. Eles não mudam valores nem permitem confirmar uma fatura inválida; ficaram registrados sem ampliar a entrega.

## Recursos e limpeza

Nenhum Docker foi criado ou utilizado. Os bancos e saídas dos testes ficaram em `X:/dev-tmp/tomorrow-path/inter-pdf/`. O PDF original foi preservado; não foi copiado para fixtures nem enviado a serviços externos. As fixtures são sintéticas.

A revisão automática bloqueou a remoção recursiva das pastas temporárias, inclusive uma tentativa com caminho literal previamente conferido, com a mensagem `blocked by policy`. Esses arquivos devem ser removidos após encerrar todos os workers; a restrição não foi contornada por outro comando. As capturas e relatórios intermediários contêm dados sintéticos.

Os aceites finais foram aprovados. Os commits foram integrados por fast-forward na `main` local até `a0ac259`; o worktree e a branch de integração foram removidos pelo Orca após conferir árvore limpa e HEAD contido na main. As junctions de dependências/build foram removidas sem recursão, preservando os destinos. Todos os nove workers foram liberados e os servidores de teste foram encerrados. Alterações preexistentes de outras tarefas no checkout principal foram preservadas.
