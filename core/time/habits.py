"""Força do hábito (F-23): função pura, sem I/O.

Recorrência de `docs/plan/03-arquitetura.md` §5.2 e ADR-09, verificada no `Score.kt` do Loop:

    f = N/D,  m = 0,5^(√f / 13),  S = m × S_anterior + (1 − m) × x

Diário (D = 1): feito ou versão mínima vale `x = 1`; dia encerrado sem marca vale `x = 0`. O dia de
hoje ainda está aberto: só uma marca positiva entra, ausência e "falta" não reduzem.

N por período (D > 1) é adaptação do TomorrowPath (ADR-09): os dias elegíveis (não pausados) são
agrupados de D em D a partir do início do segmento; ao fechar o período,
`x = min(1, repetições/N)` e `S = m^D × S + (1 − m^D) × x`. O período aberto não mexe na força.

Pausa congela: o dia pausado não conta, não consome dia do período e não é falta. Mudar a
frequência abre um segmento novo; o serviço o começa no início do período aberto, e um período
que ainda assim fique cortado (troca para diário) fica fora da conta, para não punir nem premiar
um período incompleto. A força é derivada dos registros, nunca gravada.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from math import sqrt

POSITIVOS = frozenset({"feito", "minimo"})
UM_DIA = timedelta(days=1)


@dataclass(frozen=True)
class Segment:
    """Frequência válida a partir de `start` (inclusive) até o início do próximo segmento."""

    start: date
    n: int
    d: int

    def __post_init__(self) -> None:
        if not 0 < self.n <= self.d:
            raise ValueError("A frequência precisa de 0 < N ≤ D.")


@dataclass(frozen=True)
class Pause:
    """Intervalo pausado, com fim exclusivo; `end=None` é pausa sem data para acabar."""

    start: date
    end: date | None


@dataclass(frozen=True)
class OpenPeriod:
    """Período flexível em andamento: marcas parciais, separadas da força consolidada."""

    start: date
    end: date | None
    done: int
    target: int


@dataclass(frozen=True)
class HabitStrength:
    strength: float
    open_period: OpenPeriod | None
    missed_in_row: int
    paused_today: bool


def multiplier(n: int, d: int) -> float:
    return float(0.5 ** (sqrt(n / d) / 13))


def habit_strength(
    *,
    segments: Sequence[Segment],
    records: Mapping[date, str],
    pauses: Sequence[Pause],
    today: date,
    initial: float = 0.0,
    unknown_without_record: bool = False,
) -> HabitStrength:
    """Força consolidada até `today` (dia aberto).

    `segments` vem em ordem de início; o primeiro começa no dia do cadastro, sem simular faltas
    anteriores. `initial` é a força antes do primeiro dia: 0 para hábito novo; os percentuais do
    apêndice (72%, 58%) entram só como condição inicial de exemplo (03 §5.2).
    `missed_in_row` conta as oportunidades vencidas seguidas sem marca (dias encerrados, ou
    períodos abaixo do alvo) do segmento atual; dia ou período pausado não conta nem interrompe a
    contagem.
    """
    if not segments:
        raise ValueError("O hábito precisa de ao menos um segmento de frequência.")
    for before, after in zip(segments, segments[1:], strict=False):
        if after.start <= before.start:
            raise ValueError("Os segmentos precisam estar em ordem de início.")

    def paused(day: date) -> bool:
        return any(p.start <= day and (p.end is None or day < p.end) for p in pauses)

    def positive(day: date) -> bool:
        return records.get(day) in POSITIVOS

    strength = initial
    missed = 0
    open_period: OpenPeriod | None = None

    for index, segment in enumerate(segments):
        if segment.start > today:
            break
        stop = segments[index + 1].start if index + 1 < len(segments) else today + UM_DIA
        stop = min(stop, today + UM_DIA)
        has_today = stop > today
        # O aviso fala da frequência atual ("duas semanas abaixo de 3 vezes"): faltas de outra
        # frequência não entram na conta.
        missed = 0

        if segment.d == 1:
            m = multiplier(1, 1)
            day = segment.start
            while day < stop:
                if paused(day) or (unknown_without_record and day not in records):
                    pass
                elif positive(day):
                    strength = m * strength + (1 - m)
                    missed = 0
                elif day < today:
                    strength = m * strength
                    missed += 1
                day += UM_DIA
            continue

        m_period = multiplier(segment.n, segment.d) ** segment.d
        period: list[date] = []
        day = segment.start
        while day < stop:
            if not paused(day):
                period.append(day)
                if len(period) == segment.d and day < today:
                    done = sum(1 for item in period if positive(item))
                    x = min(1.0, done / segment.n)
                    # Sem sono registrado, um período incompleto não pode virar falta.
                    known = not unknown_without_record or all(item in records for item in period)
                    if known or done >= segment.n:
                        strength = m_period * strength + (1 - m_period) * x
                        missed = 0 if done >= segment.n else missed + 1
                    period = []
            day += UM_DIA

        if has_today:
            done = sum(1 for item in period if positive(item))
            if done >= segment.n:
                missed = 0
            start = period[0] if period else None
            if start is not None:
                open_period = OpenPeriod(
                    start=start,
                    end=_period_end(period[-1], segment.d - len(period), pauses),
                    done=done,
                    target=segment.n,
                )

    return HabitStrength(
        strength=strength,
        open_period=open_period,
        missed_in_row=missed,
        paused_today=paused(today),
    )


def _period_end(last: date, remaining: int, pauses: Sequence[Pause]) -> date | None:
    """Último dia previsto do período aberto, pulando as pausas já marcadas."""
    day = last
    while remaining > 0:
        day += UM_DIA
        for pause in pauses:
            if pause.start <= day and pause.end is None:
                return None
        if not any(p.start <= day and (p.end is None or day < p.end) for p in pauses):
            remaining -= 1
    return day
