# Revisão do backend — resolver rápido

Data: 2026-11-03. Escopo: commit `965db3d` sobre `f63e318`, conforme `docs/superpowers/plans/2026-11-03-resolver-rapido-e-formularios.md`.

**Parecer: aprovado, sem defeito material reproduzível identificado e sem bloqueios para integrar este backend.** O parecer não cobre a interface nem o aceite visual.

## Evidência da revisão

- `app/models/money_quick.py:10`: IDs, revisões e categorias obrigatórios usam inteiros estritos positivos; seleção de 1 a 500, IDs únicos, regras limitadas a 500 e campos extras rejeitados.
- `app/routers/money_core.py:114` e `app/db.py:68`: `write_tx` começa com `BEGIN IMMEDIATE` e inclui validação, atualização dos itens e criação das regras; exceção desfaz o lote. A reserva de escrita precede a leitura das revisões.
- `app/services/money/quick_resolution.py:16`: toda a seleção é conferida antes das escritas: revisão, pendência, anulação, transferências por tipo ou vínculo confirmado, mês aberto e categoria ativa do tipo correto.
- `app/services/money/quick_resolution.py:31`: filhos de estorno/IOF e mudança de categoria da compra com estorno ativo são rejeitados intencionalmente. Categoria inalterada omite `category_id` no patch (`:84`), preservando origem, indicador automático e estornos fora da seleção. O patch contém somente revisão/categoria; valores, datas, conta e vínculos permanecem intactos.
- `app/services/money/quick_resolution.py:53`: propostas precisam estar ativas, limitadas à conta e corresponder a algum item selecionado com a mesma categoria pelo motor existente. A escrita usa `rules.create_rule`, sem aplicação retroativa; a chave de reaproveitamento (`:102`) ignora origem/identidade/revisão, mantém condições/prioridade/categoria e inclui regras criadas no próprio lote. Reenvio com revisão antiga falha antes de criar regras.
- `tests/test_money_quick_resolution.py`: conferidos os cenários de contrato, preservação, transferência confirmada, categorias inválidas, mês fechado, escopo/reuso de regras, importação futura, rollback após a primeira regra escrita, revisão antiga e vínculos. O teste de rollback compara o dump completo do banco sintético.
- `frontend/openapi.json` e `frontend/src/api/types.ts`: endpoint POST, corpo obrigatório, modelos de entrada/saída e respostas coerentes com o router. Sem migração ou dependência nova no diff.

## Verificações executadas nesta revisão

Python reutilizado: `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.venv/Scripts/python.exe`, com `-B`.

- `python -B scripts/gen_openapi.py --check`: saída `openapi.json em dia`, código 0; factory sem lifespan ou acesso ao banco.
- Asserções sintéticas por stdin, em memória, código 0: aceitação de 500 itens; rejeição de seleção vazia, 501 itens e IDs duplicados; 21 combinações inválidas nos três campos de ID (`true`, string, float, zero, negativo, nulo e acima do limite seguro); igualdade da chave de regra entre proposta e registro com origem, ID e revisão distintos.
- Evidência recebida do coordenador, não reexecutada aqui: 112 testes aprovados de resolução rápida/API/regras/vínculos/sincronização OpenAPI, além de ruff, mypy e drift dos tipos limpos.

Sem achados menores que justifiquem mudança nesta entrega. Não houve acesso ao banco pessoal, servidor real, instalação, Docker ou geração de arquivos; as verificações adicionais não produziram temporários. Somente este relatório foi alterado; integração da branch compartilhada permanece com o coordenador.
