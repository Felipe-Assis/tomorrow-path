# Auditoria de integração de 19/11/2026

O [plano de orquestração](../superpowers/plans/2026-11-19-auditoria.md) distribuiu as verificações entre o hub, as duas salas e a interface. Os testes usaram dados sintéticos.

## Importação e classificação

Cinco chamadas reais com `gpt-6-luna` passaram na avaliação de conta, cartão, débito e crédito em colunas separadas, planilha e cabeçalhos com metadados. O leitor local reproduziu as linhas, datas, descrições e centavos esperados nos cinco arquivos. Cada um dos 14 campos avaliados (inclusive leitura local) acertou 5/5. O comando para repetir com a configuração local é `uv run python -m scripts.ai_eval_mapping --env-file .env`.

Em outra chamada, o modelo recebeu cinco descrições inventadas com um conjunto fechado de respostas. Associou supermercado a alimentação, ônibus a transporte, farmácia a saúde e livraria a livros. Para um PIX a uma pessoa sem finalidade informada, retornou a opção de incerteza. Esse experimento testa o comportamento em cinco exemplos simples. A sugestão de categoria do aplicativo continua usando o modelo local via Ollama. Oferecer classificação remota de extratos reais exigiria definir quais descrições o usuário aceita enviar e como revisar sugestões em lote.

## Contrato das salas

O teste chamou `GET /api/hub/summary` em cada aplicação com um banco de teste. Os dois endpoints retornaram HTTP 200. Os bytes originais passaram pelo cliente `fetch_summary` do Tomorrow Path via transporte HTTP simulado, com conferência da identidade e do ano. Os schemas publicados pelas duas salas coincidem com o do hub.

| Produtor | Dados aceitos pelo hub | Correção |
|---|---|---|
| Gaming Room | 1.023 bytes, um jogo em andamento, cinco medidas anuais | Corrigida a ordem de sessões simultâneas quando outra cópia do jogo tinha atividade posterior. 25 testes do endpoint passaram. Commit local `35c17cb`. |
| Reading Room | 863 bytes, um livro em andamento, quatro medidas anuais | Identificadores malformados podiam selecionar o leitor 1. Agora recebem HTTP 400. Passaram 71 testes de contrato, recomendações, estatísticas e OpenAPI. Commit local `353e527`. |

O Gaming Room não apresentou consumidor de IA. O Reading Room calcula recomendações com séries, assuntos, autores e tags locais. Nenhuma das salas precisou receber a chave da OpenAI.

## Pendências

| Projeto | Falta implementar ou decidir | Falta validar em uso real |
|---|---|---|
| Tomorrow Path | Widget do Windows e bot de mensagens seguem adiados. Classificação remota de gastos em lote permanece experimental. | Layouts bancários adicionais, consentimento OAuth e sincronização real do Google, acesso pelo celular via Tailscale e exibição do aviso do Windows com a janela escondida. |
| Gaming Room | Índice offline completo e cadastro por foto ou código de barras. | Navegação com NVDA e uso de controle físico a três metros. |
| Reading Room | Importação persistente de My Clippings e histórico retroativo com fonte confiável. | Conferir a importação com arquivo real e o envio ao Kindle físico. |

A [revisão da documentação](2026-11-19-documentacao.md) descreve o alcance da conferência dos guias e referências. As verificações dos produtores cobriram os subsistemas citados.

## Interface e verificações do hub

A [revisão da interface](2026-11-19-ui.md) corrigiu o reaproveitamento de saldo, data e PTAX ao trocar de posição, além de instruções de importação do Inter e da DriveWealth. O build, os 429 testes de unidade do frontend, o lint e as verificações do OpenAPI e dos tipos passaram. Na bateria de navegador selecionada, 125 testes passaram, seis foram omitidos pela configuração e um precisou de repetição. O teste focado do fluxo bancário passou nas duas larguras.

No backend, passaram a análise do Ruff, a formatação, o mypy e os 31 testes focados do avaliador de importação. O teste do avaliador cobre a chave no cofre, a leitura explícita do arquivo e a precedência do modelo passado na linha de comando.

A execução do pytest completo travou na abertura de um TestClient no Windows. O caso de fluxo anual em execução passou isolado. A repetição focada em dinheiro, salas, API e cliente de IA, incluindo o avaliador, terminou com 448 testes aprovados em 231 segundos. O gate completo permanece sem resultado nesta rodada. A conferência final de 441 links relativos em 182 arquivos Markdown encontrou todos os destinos.
