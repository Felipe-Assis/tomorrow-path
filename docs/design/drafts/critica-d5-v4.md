# D5 — Dias e Dinheiro no Ano

As duas visões usam a casca e o segmentado do Ano.
O mapa de dias mantém as cinco camadas do estudo e oferece consulta por data.
Dinheiro tem faixas por categoria, leitura compacta no celular e valores por mês.
Outubro segue os dados oficiais das 08:40 de 24/10/2026.
As 24 combinações de largura e tema passaram, com 14 capturas finais.

## Andamento

- Concluído: requisitos, voz, estudos anteriores e kit lidos.
- Concluído: construir as duas telas dentro da casca compartilhada.
- Concluído: copiar o cabeçalho final da T2, conferir interações, capturas e dados. Cabeçalho liberado pelo coordenador em 25/10/2026 e recopiado antes da rodada final.
- Concluído: registrar resultados e remover temporários. A política automática bloqueou a exclusão recursiva de `tmp-d5/`; o coordenador fez a limpeza solicitada e confirmou a remoção, conforme o brief.

TodoWrite não está disponível nas ferramentas desta sessão; este registro acompanha os passos.

## O que mudou

| Tela | Decisão |
|---|---|
| Ambas | Meses / Dias / Dinheiro / Prateleira ligam os quatro HTML de `drafts/`. O Ano permanece selecionado na navegação principal. Casca, fontes, tema, atalhos, folha, foco e destaque vêm do kit. |
| Dias | Mantém as 365 células e as cinco camadas do estudo. Em espaço amplo, semanas; no espaço estreito, meses nas linhas. A mudança usa a largura disponível, inclusive quando a barra lateral é recolhida. |
| Dias | Uma consulta com mês e dia abre a folha do kit. Os seletores são **nativos**, por escolha: opções simples, teclado e seletor do sistema no celular. Não há 365 paradas de Tab. Fevereiro limita o dia a 28. |
| Dias | Tudo em tabela contém os 365 dias, agrupados por mês. Ponto indica zero ou ausência de registro; contorno indica futuro; anel indica hoje. Zero e ausência não são apresentados como fatos diferentes porque o estudo não os separa. |
| Dinheiro | Áreas empilhadas em pastel, filete e legenda com ícone e nome. Abaixo de 1000 px, barras mensais na mesma escala de R$ 0 a R$ 12 mil. Isso preserva a leitura sem arrastar o gráfico para os lados. |
| Dinheiro | As dez categorias têm destaque por foco, passagem do mouse e clique; clique fixa, Escape limpa. Os dez meses abrem folhas com valores exatos. Outubro aparece incompleto. |
| Dinheiro | A comparação com 2025 fica em três categorias e números escritos. A ressalva permanece junto dos valores: a base é o ano anterior multiplicado por 10/12, não os mesmos meses observados. |
| Próxima ação | Revisar os quatro lançamentos de outubro leva ao Fechamento. O kit coloca essa ação logo depois da manchete no celular. |

Não acrescentei a frase de marca proposta à tela: a seção 5 da plataforma reserva a frase para abertura, banner e capa. A manchete segue a redação do Ano entregue pela T2; os títulos dos gráficos dizem o que mostram, sem “marcos”, “modo” ou “caminho”.

## Dados e contas

| Dado | Fonte e tratamento |
|---|---|
| Contexto | Sábado, 24/10/2026, às 08:40, conforme `dados-do-dia.md`. |
| Saídas de 1 a 23/10 | Copiadas da tabela oficial, R$ 9.870,35. O dia 24 tem R$ 0,00 registrado; os R$ 909,00 de conserto e almoço continuam previstos. |
| Tarefas da semana | 13 feitas até 23/10 e nenhuma feita no sábado de manhã. Distribuição ilustrativa de segunda a sexta: 3, 2, 3, 2, 3. |
| Hoje | Sono registrado às 07:32, quatro compromissos ainda previstos, nenhuma tarefa feita. A caminhada não aparece concluída. |
| Janeiro a setembro | Valores mensais e categorias do estudo `ano-rio.html`, iguais ao Ano. Saídas somadas de janeiro a outubro: R$ 101.018,75. |
| Dias históricos | Distribuição ilustrativa de `ano-calor.html`. Os valores diários antigos estavam arredondados; o último dia com gasto de cada mês de janeiro a setembro recebe a diferença de arredondamento para fechar exatamente com o total mensal. Os dias de outubro usam a tabela oficial. |
| Escala de gastos | Zero separado; cinco faixas fixas: abaixo de R$ 100, de R$ 100 a menos de R$ 250, de R$ 250 a menos de R$ 500, de R$ 500 a menos de R$ 1.000 e R$ 1.000 ou mais. Vale a mesma escala para todos os meses. |
| Outras camadas | Agenda, tarefas e hábitos históricos preservam os exemplos do estudo. Tudo usa a média arredondada dos quatro níveis de intensidade; não é uma nota de produtividade. |
| Comparação 2025 | Moradia: base R$ 30.000 e 2026 R$ 32.000; Restaurantes: base R$ 4.100 e 2026 R$ 5.770; Educação: base R$ 6.000 e 2026 R$ 8.900. Dados ilustrativos derivados da comparação original. |

Os exemplos adicionais ficam registrados aqui porque a D5 só pode editar seus próprios arquivos; `dados-do-dia.md` não foi alterado. Os valores históricos não são extratos reais do dono.

## Conferência

A revisão final no Chromium 1234 existente passou nas duas telas, em Dia e Noite, nas larguras 320, 390, 768, 1024, 1440 e 1920: **24 combinações, zero falhas**. Nenhuma rolagem horizontal, requisição externa, arquivo ausente, ícone sem símbolo ou erro de console. Todas as tabelas abertas também passaram a 320 px.

Foram exercitados os cinco filtros de Dias, fevereiro com 28 dias, consulta de data futura, abertura por Enter, fechamento por Escape e retorno do foco. Em Dinheiro, destaque fixo e limpeza por Escape, folha de outubro e soma das dez categorias. Os totais mensais de Dinheiro são conferidos no gerador temporário.

Também passaram a troca de tema, o recolhimento da barra para trilho, o detalhe de “Sobra do ano”, o atalho 1 para Hoje e o atalho 4 sem navegação quando Ano já está selecionado. A consulta de Dias devolve o foco a “Consultar um dia”; a folha de outubro devolve ao botão “Outubro”. A comparação do HTML confirma cabeçalhos idênticos ao Ano final. IDs únicos, um `h1`, uma ação primária no conteúdo, 365 células e 68 datas futuras foram conferidos por script. A soma dos valores diários fecha exatamente com os dez totais mensais.

As capturas finais foram abertas e inspecionadas, incluindo Dia, Noite, celular e folha de detalhe. Leitor de tela real, teclado virtual e zoom de 200% não foram testados; não há alegação de auditoria completa de acessibilidade.

O auditor genérico da skill frontend-design-premium foi executado em modo estrito. Retornou código 1 por heurísticas de botões sem ação detectável e falta de declaração global do seletor nativo, além de arquivos de outros estudos: ele não reconhece os eventos delegados do `ui-kit.js`. Nas telas D5, as ações foram verificadas no navegador e a escolha do seletor nativo está registrada acima. Não foram criados `DESIGN.md`, manifesto ou configuração novos: o MASTER é o contrato existente e o escopo autoriza apenas os arquivos da D5.

## Limites da proposta

- A área empilhada favorece a leitura do conjunto; comparar uma faixa intermediária ainda exige destaque ou abrir o mês. As folhas e tabelas dão o valor exato.
- A camada Tudo resume grandezas diferentes. Para decidir sobre um assunto, as quatro camadas específicas são mais úteis; eu manteria Tudo como visão geral, sujeita à avaliação do dono.
- O próximo passo comum preserva a revisão de outubro. Os links para outras telas são navegação entre protótipos, sem gravação de dados.
- Não há serviço, dependência instalada, integração bancária ou código de produto. Nenhum commit foi feito.

## Capturas

Para cada tela: `<nome>.png` (1440), `-noite.png` (1440), `-1920.png`, `-1024.png`, `-768.png`, `-390.png` e `-detalhe.png`. A folha de detalhe é capturada no tamanho da janela de 390 px para mostrar sua posição real na tela.

As 14 capturas foram refeitas após a confirmação do cabeçalho da T2, usando fontes locais e movimento reduzido. O Playwright existente foi reutilizado em leitura; o servidor estático e o Chromium da sessão foram encerrados pelo `finally` da conferência. Nenhum Docker foi usado.

`tmp-d5/` foi removida pelo coordenador após o bloqueio automático da exclusão recursiva nesta sessão. Nenhum temporário da D5 permanece.
