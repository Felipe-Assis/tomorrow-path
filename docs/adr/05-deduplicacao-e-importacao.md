# ADR-05 — Deduplicação conservadora e importação reversível

FITID e chave de conteúdo ajudam a identificar repetição, mas conteúdo igual não prova duplicata.
Cada lote guarda seus efeitos para permitir undo atômico sem apagar trabalho posterior.

**Registro:** 24/10/2026. **Status:** diretriz do brief; protocolo de aplicação/undo proposto. **Requisitos:** F-11, F-12, F-13, F-19.

## Contexto

Arquivos de períodos sobrepostos e formatos diferentes podem conter a mesma transação. Duas compras legítimas também podem ter data, valor e descrição iguais. O usuário precisa desfazer um arquivo errado com segurança.

## Decisão

FITID ativo é único por conta/namespace; divergência de conteúdo exige revisão. Chave de conteúdo versionada usa conta, data, valor BRL, descrição conservadora e parcela. Serve como índice de candidatos, sem UNIQUE. Data aproximada só sugere casamento. Mesmo arquivo/conta ativo e mesmo commit não se reaplicam.

Usar `import_batch` e `import_row` para prévia, decisão, origem e efeito. Aplicar lote em uma transação curta após validação da revisão. Guardar antes/revisão posterior dos registros alterados. Undo simula dependências, anula criações exclusivas e restaura somente campos ainda na revisão esperada; registros compartilhados com outro lote permanecem.

Conflito posterior ou mês fechado bloqueia todo o undo com explicação. Reabrir/desfazer dependência permite repetir. Lote desfeito conserva trilha e pode ser reimportado explicitamente. Não apagar histórico para permitir a reimportação.

## Consequências

Importação e desfazer são auditáveis e idempotentes. Revisões ambíguas demandam toque humano; é preferível a descartar uma compra real. O diário de efeitos aumenta armazenamento para atender F-19, sem adotar event sourcing de todo o domínio.

## Alternativas descartadas

Hash de conteúdo único apaga compras legítimas. FITID sozinho não cobre CSV/PDF. Excluir todas as transações de um lote pode destruir registros compartilhados ou editados. Undo parcial deixa o resultado difícil de compreender.

## Referências

- [R1 §4.2 e §5](../research/01-financas.md), recomendação de deduplicação lida em 24/10/2026.
- [Arquitetura §4.1 e §9](../plan/03-arquitetura.md).

[Índice](README.md)
