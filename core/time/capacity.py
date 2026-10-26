"""Capacidade do dia (F-22, F-25): função pura, sem I/O.

Fórmula de `docs/plan/03-arquitetura.md` §5.1:

    livre      = duração(janela do dia − união dos intervalos ocupados)
    capacidade = floor(livre × (1 − margem))
    saldo      = capacidade − Σ estimativas das tarefas abertas planejadas

Na tela (`docs/brand/02-voz-e-tom.md`, "Números do dia"): `capacidade` é **Livre**,
`Σ estimativas` é **Planejado** e `saldo` é **Sobra**. O `livre` antes da margem só aparece no
detalhe. "Folga" virou "margem" (voz §6.3); o nome `day_override` vem de
`docs/research/11-sono-e-smart-band.md` §3.3.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

FUSO = ZoneInfo("America/Sao_Paulo")

# Voz §6.3 e Ajustes › Horários: "Margem do dia: 20%, 30% ou 40%".
MARGENS = (20, 30, 40)


@dataclass(frozen=True)
class DayWindow:
    """Janela do dia em hora local: acordar e deitar (F-25)."""

    wake: time
    bed: time


@dataclass(frozen=True)
class Event:
    """Evento com hora. `end=None` quando a fonte não informa o fim."""

    start: datetime
    end: datetime | None
    transparent: bool = False


@dataclass(frozen=True)
class AllDayEvent:
    """Evento de dia inteiro em datas civis, com fim exclusivo (como o Google entrega)."""

    start_date: date
    end_date: date
    transparent: bool = False


@dataclass(frozen=True)
class DayCapacity:
    livre_min: int
    capacidade_min: int
    planejado_min: int
    saldo_min: int
    margem_pct: int
    cobertura_completa: bool
    eventos_sem_fim: int
    tarefas_sem_estimativa: int


def day_capacity(
    *,
    day: date,
    window: DayWindow,
    margin_pct: int,
    events: Sequence[Event | AllDayEvent],
    task_estimates_min: Sequence[int | None],
    day_override: int | None = None,
) -> DayCapacity:
    """Calcula os números do dia.

    `margin_pct` é a margem dos Ajustes (20, 30 ou 40); `day_override` é a margem gravada só
    para este dia pela oferta "mais margem hoje" (R11 §3.3) e, quando existe, vale no lugar.
    `task_estimates_min` traz a estimativa de cada tarefa aberta planejada para o dia; `None`
    marca tarefa sem estimativa, que fica fora da conta. Hábito já na agenda chega como evento
    e não é descontado de novo (03 §5.1): quem chama não o repete nas tarefas.
    """
    margem_pct = margin_pct if day_override is None else day_override
    if margem_pct not in MARGENS:
        raise ValueError("Margem do dia deve ser 20, 30 ou 40.")
    window_start = datetime.combine(day, window.wake, tzinfo=FUSO)
    window_end = datetime.combine(day, window.bed, tzinfo=FUSO)
    if window_end <= window_start:
        # Deitar depois da meia-noite: a janela termina no dia seguinte (R11 §3.3; 06 decisão 12).
        window_end += timedelta(days=1)

    intervals: list[tuple[datetime, datetime]] = []
    eventos_sem_fim = 0
    for event in events:
        if event.transparent:
            continue
        if isinstance(event, AllDayEvent):
            if event.start_date <= day < event.end_date:
                # Dia inteiro ocupado bloqueia a janela (03 §5.1).
                intervals.append((window_start, window_end))
            else:
                intervals.append(
                    (
                        datetime.combine(event.start_date, time(0), tzinfo=FUSO),
                        datetime.combine(event.end_date, time(0), tzinfo=FUSO),
                    )
                )
            continue
        if event.start.tzinfo is None or (event.end is not None and event.end.tzinfo is None):
            raise ValueError("Evento sem fuso horário.")
        if event.start >= window_end:
            continue
        if event.end is None:
            # Sem fim não há duração; a tela mostra cobertura incompleta (03 §5.1).
            eventos_sem_fim += 1
            continue
        intervals.append((event.start, event.end))

    clipped = [
        (max(start, window_start), min(end, window_end))
        for start, end in intervals
        if min(end, window_end) > max(start, window_start)
    ]
    livre = (window_end - window_start) - _union_duration(clipped)
    livre_min = int(livre.total_seconds() // 60)
    capacidade_min = livre_min * (100 - margem_pct) // 100
    estimates = [estimate for estimate in task_estimates_min if estimate is not None]
    tarefas_sem_estimativa = len(task_estimates_min) - len(estimates)
    planejado_min = sum(estimates)
    return DayCapacity(
        livre_min=livre_min,
        capacidade_min=capacidade_min,
        planejado_min=planejado_min,
        saldo_min=capacidade_min - planejado_min,
        margem_pct=margem_pct,
        cobertura_completa=eventos_sem_fim == 0 and tarefas_sem_estimativa == 0,
        eventos_sem_fim=eventos_sem_fim,
        tarefas_sem_estimativa=tarefas_sem_estimativa,
    )


def _union_duration(intervals: list[tuple[datetime, datetime]]) -> timedelta:
    """Duração da união: reuniões sobrepostas contam uma vez (03 §5.1)."""
    total = timedelta()
    current_end: datetime | None = None
    for start, end in sorted(intervals):
        if current_end is None or start >= current_end:
            total += end - start
            current_end = end
        elif end > current_end:
            total += end - current_end
            current_end = end
    return total
