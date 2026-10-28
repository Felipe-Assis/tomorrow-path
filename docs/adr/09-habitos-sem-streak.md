# ADR-09 — Hábitos com força e pausa, sem streak

A força muda gradualmente; faltar uma oportunidade não apaga o histórico.
Pausa e versão mínima são partes do modelo, com cálculo reproduzível.

**Registro:** 24/10/2026. **Status:** confirmada pela implementação (WP 2.4, 26/10/2026, e 2.11), com os ajustes abaixo. **Requisito:** F-23.

## Contexto

O brief pede a fórmula do Loop, “não falhe duas vezes”, pausa e versão mínima. O apêndice mostra caminhada a 72%, leitura a 58% e violão 3×/semana pausado.

## Decisão

Usar a recorrência `S=m×S_anterior+(1−m)×x`, com `m=0,5^(√(N/D)/13)`, verificada em `Score.kt` (fonte abaixo). Implementar a matemática sem transplantar código do projeto. Registros são a fonte; força é derivada e recalculada após correção.

Diário: feito/mínimo vale 1; falta em dia encerrado vale 0. Dia em aberto não pune; pausa congela. Para N vezes por D dias elegíveis, propor período ancorado: ao fechar o período, `x=min(1,repetições/N)` e aplicar `m^D` à força anterior. Durante período aberto, mostrar marcas parciais e força consolidada separadamente.

Essa transformação de frequência flexível é uma **adaptação do TomorrowPath**, não equivalência ao algoritmo completo do Loop. Pausas não consomem dias elegíveis. “Duas faltas” são duas oportunidades vencidas; para frequência flexível, dois períodos abaixo do alvo. Não aplicar aviso a descanso planejado.

## Consequências

O cálculo diário reproduz 72%→73,45% ao fazer caminhada, sob as hipóteses da arquitetura. Alterar frequência exige segmento datado; não reescrever o passado. A UX semanal precisa ser validada antes da fase 2, inclusive períodos incompletos e pausas longas.

## Ajustes da implementação (WPs 2.4 e 2.11)

A fórmula e a adaptação para frequência flexível ficaram como estão acima. A implementação (`core/time/habits.py`)
acrescentou estas decisões, que o texto original não cobria:

1. **Período cortado por troca de frequência fica fora da conta.** Não pune nem premia. Trocar para diário
   começa hoje, em vez de reagrupar o período aberto em dias diários, o que puniria o descanso que a
   frequência flexível permitia. Início no passado é recusado com 422 `before_today`.
2. **Âncora do período = início do segmento atual.** A API não aceita âncora do cliente.
3. **Dia encerrado é o dia anterior a hoje** no fuso de São Paulo. Hoje está aberto: só a marca positiva entra.
4. **"Falta" explícita** é aceita pela API, mas no dia aberto não reduz e, no encerrado, vale o mesmo que a
   ausência. A tela não oferece o botão (Princípio 4 do brief).
5. **Duas faltas** contam dias encerrados ou períodos abaixo do alvo, seguidos e sem marca. Pausa não conta
   nem interrompe. Marca positiva hoje, ou período aberto que já bateu o alvo, zera o contador.
6. **Marca automática pelo sono.** O hábito com `auto_rule` (acordar ou deitar até uma hora, com tolerância
   inclusiva) ganha a marca com origem `sono`. Dia sem registro de sono não reduz a força, e um período
   flexível incompleto não vira falta por ausência de dado. A marca manual do PC vale mais que a automática.
7. **Hábito novo começa em 0%.** O cálculo reproduz 72%→73,45% do apêndice só quando se informa a força
   inicial; ela existe para os testes.

**Em aberto.** Se uma pausa longa deve zerar o contador de duas faltas ao terminar. Hoje ela não zera. A
decisão fica para o uso real.

## Alternativas descartadas

Streak que zera contradiz o brief. Tratar todos os dias sem marca de um hábito 3×/semana como falha pune descanso. Copiar apenas a fórmula e omitir o significado de `x` torna resultados impossíveis de auditar.

## Referências

- [Loop — Score.kt](https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt), fórmula **verificada**, acesso em 24/10/2026.
- [R2 §3.2](../research/02-rotina-e-agenda.md).
- [Arquitetura §4.2 e §5.2](../plan/03-arquitetura.md).

[Índice](README.md)
