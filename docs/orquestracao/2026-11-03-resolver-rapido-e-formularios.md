# Resolver rápido e campos da fatura

Plano: `docs/superpowers/plans/2026-11-03-resolver-rapido-e-formularios.md`. Run Orca: `run_4c59e9973146`.

## Diagnóstico

O motor de regras já atribui categorias durante a prévia da importação, inclusive PDF. As regras ficam em Dinheiro › Regras. Na consulta inicial ao app, não havia regra ativa. A revisão individual também não tinha uma alternativa em lote, e sua consulta de pendentes ignorava os filtros de conta e categoria.

Competência usa mês e ano; fechamento usa uma data completa. O controle nativo de mês não oferece o mesmo comportamento em todos os navegadores, permitindo texto incompatível com o contrato da API. Os campos precisam interpretar o formato brasileiro e só enviar valores canônicos válidos.

## Entrega prevista

- Resolver rápido por grupos de descrição, conta e tipo, com seleção explícita e revisão em lote.
- Categorias existentes preservadas e opção de salvar regras para as próximas importações.
- Categorias e quantidade sem categoria visíveis na prévia do PDF.
- Campos reutilizáveis de mês/data, com formato brasileiro e validação junto ao campo.
- Operação atômica no backend, sem alterar valores, datas ou vínculos financeiros.

## Execução

| Responsabilidade | Modelo / esforço | Dispatch |
|---|---|---|
| Backend e contrato OpenAPI | Sol / xhigh | `ctx_7730251b7a4b` |
| Frontend, campos e testes no navegador | Sol / high | `ctx_678e9413cbfd` |
| Revisão técnica | Astra / high | `ctx_6ece3b9dc17d` |
| Revisão da interface | Opus / high | `ctx_7036067246f3` |

Os workers compartilham o checkout isolado `feat/quick-resolution`, com arquivos sob responsabilidade separada. Testes usam dados sintéticos, Python e dependências existentes, com saídas em X. O banco pessoal do dono não será usado para escritas de desenvolvimento ou teste.

## Como usar após a atualização

Em Dinheiro › Lançamentos, escolha o mês e abra Resolver rápido. Selecione os itens que já têm categoria ou escolha os grupos a classificar. Uma categoria pode ser usada em vários estabelecimentos selecionados. Confira a seleção e use Categorizar e revisar para concluir o lote.

Salvar regra para próximas importações é opcional. A tela mostra o texto e a conta da regra; depois de salva, ela pode atribuir a categoria automaticamente na prévia do próximo PDF. As regras continuam disponíveis em Dinheiro › Regras. Uma regra para uma loja com compras de naturezas diferentes deve ser escolhida conforme o uso que a pessoa faz dela.

Na fatura, digite competência como `10/2026` e fechamento como `24/10/2026`; valores sem barras e ISO também são aceitos. Data completa no campo de competência e datas inexistentes mostram erro no próprio formulário.

## Verificação e integração

Backend entregue em `965db3d`: 112 testes passaram em 73 segundos, cobrindo resolução rápida, API de dinheiro, regras, vínculos e sincronização OpenAPI. Ruff e mypy dos arquivos alterados passaram; o contrato gerado coincide com o backend. Astra aprovou o backend sem bloqueios em `713ce52`; a interface continua em andamento.

O lote preserva a origem da categoria quando ela não muda. Filhos de estorno/IOF e troca de categoria em compras com estornos ativos exigem revisão individual, evitando alterar itens fora da seleção. Revisar uma compra sem mudar a categoria continua permitido.

Frontend entregue em `546631b`: TypeScript, lint, build de app e service worker, 360 testes unitários e 62 cenários de navegador desktop/390 px passaram. O teste integrado confirmou revisão restrita à seleção, proteção de itens revisados e de outros meses, e categoria por regra na importação seguinte, que continua pendente de revisão. O PDF sintético confirmou a categoria e a origem por regra tanto na prévia visível quanto no lançamento gravado.

A revisão da interface motivou quatro ajustes: resumo da categoria efetiva em cada grupo, indicador de abertura do atalho, limpeza do erro ao editar o campo e foco no resultado após salvar. A validação móvel também passou a reservar espaço para a mensagem de erro, evitando que o botão se mova antes do clique.

Opus aprovou a versão final sem bloqueios em `de112dd`. Os quatro workers concluíram suas tarefas e foram liberados.

## Integração e acesso

Integração por fast-forward na `main` local concluída. No código integrado, passaram mais 42 testes focados de resolução rápida e contrato OpenAPI, além de TypeScript e build com a configuração original, incluindo `sw.js`. O aviso já existente de chunk maior que 500 kB não impede o build.

O servidor anterior foi encerrado pela sessão que o iniciou e a versão nova foi iniciada em `http://127.0.0.1:8792`. Health, página principal, novo endpoint no OpenAPI, bundle com a operação em lote e service worker foram conferidos por HTTP. O bundle desta verificação foi `app-C1L19xiW.js`. Para a fatura de outubro: `/dinheiro/lancamentos?mes=2026-10&resolver=rapido`.

O worktree `quick-resolution` foi removido pelo Orca depois de confirmar árvore limpa e HEAD contido na main; as junctions de dependências/build foram removidas preservando seus destinos. Alterações preexistentes de outros trabalhos na main foram preservadas.

Não houve instalação de dependências nem uso de Docker. O servidor e os bancos sintéticos do navegador foram encerrados e limpos. A revisão automática bloqueou a exclusão recursiva dos temporários do backend por política; não houve tentativa de contornar a restrição. Os demais artefatos do trabalho, incluindo capturas, build de teste e saídas da verificação na main, permanecem identificados em `X:/dev-tmp/tomorrow-path/quick-resolution/` para limpeza posterior. Nenhuma categoria ou regra do banco pessoal foi alterada pelo desenvolvimento ou pelos testes.
