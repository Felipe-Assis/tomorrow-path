# ADR-09 — Hábitos com força e pausa, sem streak

A força muda gradualmente; faltar uma oportunidade não apaga o histórico.
Pausa e versão mínima são partes do modelo, com cálculo reproduzível.

**Registro:** 24/10/2026. **Status:** diretriz do brief; tratamento de frequência flexível proposto. **Requisito:** F-23.

## Contexto

O brief pede a fórmula do Loop, “não falhe duas vezes”, pausa e versão mínima. O apêndice mostra caminhada a 72%, leitura a 58% e violão 3×/semana pausado.

## Decisão

Usar a recorrência `S=m×S_anterior+(1−m)×x`, com `m=0,5^(√(N/D)/13)`, verificada em `Score.kt` (fonte abaixo). Implementar a matemática sem transplantar código do projeto. Registros são a fonte; força é derivada e recalculada após correção.

Diário: feito/mínimo vale 1; falta em dia encerrado vale 0. Dia em aberto não pune; pausa congela. Para N vezes por D dias elegíveis, propor período ancorado: ao fechar o período, `x=min(1,repetições/N)` e aplicar `m^D` à força anterior. Durante período aberto, mostrar marcas parciais e força consolidada separadamente.

Essa transformação de frequência flexível é uma **adaptação do TomorrowPath**, não equivalência ao algoritmo completo do Loop. Pausas não consomem dias elegíveis. “Duas faltas” são duas oportunidades vencidas; para frequência flexível, dois períodos abaixo do alvo. Não aplicar aviso a descanso planejado.

## Consequências

O cálculo diário reproduz 72%→73,45% ao fazer caminhada, sob as hipóteses da arquitetura. Alterar frequência exige segmento datado; não reescrever o passado. A UX semanal precisa ser validada antes da fase 2, inclusive períodos incompletos e pausas longas.

## Alternativas descartadas

Streak que zera contradiz o brief. Tratar todos os dias sem marca de um hábito 3×/semana como falha pune descanso. Copiar apenas a fórmula e omitir o significado de `x` torna resultados impossíveis de auditar.

## Referências

- [Loop — Score.kt](https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt), fórmula **verificada**, acesso em 24/10/2026.
- [R2 §3.2](../research/02-rotina-e-agenda.md).
- [Arquitetura §4.2 e §5.2](../plan/03-arquitetura.md).

[Índice](README.md)
