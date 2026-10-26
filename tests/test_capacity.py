"""Capacidade do dia (WP 2.3, F-22 e F-25).

Fontes: docs/plan/03-arquitetura.md §5.1 (fórmula e exemplo de 24/10/2026),
docs/plan/01-product-brief.md Apêndice, docs/research/11-sono-e-smart-band.md §3.3
(`day_override`), docs/brand/02-voz-e-tom.md §6.3 ("margem"), 06 decisão 12 (linha das 5h à 1h).
"""

from datetime import date, datetime, time
from zoneinfo import ZoneInfo

import pytest

from core.time.capacity import AllDayEvent, DayWindow, Event, day_capacity

SP = ZoneInfo("America/Sao_Paulo")
UTC = ZoneInfo("UTC")
DIA = date(2026, 10, 24)
JANELA = DayWindow(wake=time(8, 0), bed=time(18, 0))


def sp(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute), tzinfo=SP)


def agenda_do_apendice() -> list[Event]:
    return [
        Event(start=sp(DIA, 9), end=sp(DIA, 9, 45)),
        Event(start=sp(DIA, 11), end=sp(DIA, 12)),
        Event(start=sp(DIA, 15), end=sp(DIA, 16, 30)),
        Event(start=sp(DIA, 20), end=sp(DIA, 22)),
    ]


def test_exemplo_do_apendice_sobra_198_min():
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=30,
        events=agenda_do_apendice(),
        task_estimates_min=[20, 25, 40],
    )
    assert result.livre_min == 405
    assert result.capacidade_min == 283
    assert result.planejado_min == 85
    assert result.saldo_min == 198
    assert result.margem_pct == 30
    assert result.cobertura_completa is True


def livre(events: list[Event | AllDayEvent], window: DayWindow = JANELA, day: date = DIA) -> int:
    return day_capacity(
        day=day, window=window, margin_pct=30, events=events, task_estimates_min=[]
    ).livre_min


def test_reunioes_sobrepostas_contam_uma_vez():
    # 10:00–11:30 e 11:00–12:00 ocupam 120 min, não 150.
    events = [Event(sp(DIA, 10), sp(DIA, 11, 30)), Event(sp(DIA, 11), sp(DIA, 12))]
    assert livre(events) == 600 - 120


def test_reuniao_contida_em_outra_nao_desconta_de_novo():
    events = [Event(sp(DIA, 10), sp(DIA, 12)), Event(sp(DIA, 10, 30), sp(DIA, 11))]
    assert livre(events) == 600 - 120


def test_reunioes_encostadas_somam_sem_sobra():
    events = [Event(sp(DIA, 10), sp(DIA, 11)), Event(sp(DIA, 11), sp(DIA, 12))]
    assert livre(events) == 600 - 120


def test_evento_que_atravessa_o_inicio_da_janela_e_recortado():
    # 07:30–08:30 só ocupa os 30 min dentro da janela.
    assert livre([Event(sp(DIA, 7, 30), sp(DIA, 8, 30))]) == 600 - 30


def test_evento_que_atravessa_o_fim_da_janela_e_recortado():
    assert livre([Event(sp(DIA, 17, 45), sp(DIA, 19))]) == 600 - 15


def test_evento_fora_da_janela_e_ignorado():
    assert livre([Event(sp(DIA, 20), sp(DIA, 22)), Event(sp(DIA, 6), sp(DIA, 8))]) == 600


def test_evento_de_outro_dia_e_ignorado():
    outro = date(2026, 10, 25)
    assert livre([Event(sp(outro, 9), sp(outro, 10))]) == 600


def test_evento_que_cobre_a_janela_inteira_zera_o_livre():
    assert livre([Event(sp(DIA, 6), sp(DIA, 23))]) == 0


def test_evento_transparente_nao_ocupa():
    assert livre([Event(sp(DIA, 10), sp(DIA, 12), transparent=True)]) == 600


def test_evento_sem_fim_nao_inventa_minutos_e_marca_cobertura_incompleta():
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=30,
        events=[Event(sp(DIA, 10), None)],
        task_estimates_min=[],
    )
    assert result.livre_min == 600
    assert result.cobertura_completa is False
    assert result.eventos_sem_fim == 1


def test_evento_sem_fim_fora_da_janela_nao_afeta_a_cobertura():
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=30,
        events=[Event(sp(DIA, 20), None)],
        task_estimates_min=[],
    )
    assert result.cobertura_completa is True
    assert result.eventos_sem_fim == 0


def test_tarefa_sem_estimativa_fica_fora_da_conta_e_marca_cobertura_parcial():
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=30,
        events=agenda_do_apendice(),
        task_estimates_min=[20, None, 40, None],
    )
    assert result.planejado_min == 60
    assert result.saldo_min == 283 - 60
    assert result.cobertura_completa is False
    assert result.tarefas_sem_estimativa == 2


def test_saldo_negativo_quando_o_planejado_passa_da_capacidade():
    result = day_capacity(
        day=DIA, window=JANELA, margin_pct=30, events=agenda_do_apendice(), task_estimates_min=[313]
    )
    assert result.saldo_min == -30


def test_dia_inteiro_ocupado_bloqueia_a_janela():
    # Datas civis com fim exclusivo, como o Google entrega.
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=30,
        events=[AllDayEvent(start_date=DIA, end_date=date(2026, 10, 25))],
        task_estimates_min=[20],
    )
    assert result.livre_min == 0
    assert result.capacidade_min == 0
    assert result.saldo_min == -20


def test_dia_inteiro_de_varios_dias_que_inclui_o_dia_bloqueia_a_janela():
    evento = AllDayEvent(start_date=date(2026, 10, 23), end_date=date(2026, 10, 26))
    assert livre([evento]) == 0


def test_dia_inteiro_transparente_e_so_lembrete():
    evento = AllDayEvent(start_date=DIA, end_date=date(2026, 10, 25), transparent=True)
    assert livre([evento]) == 600


def test_dia_inteiro_de_outro_dia_nao_bloqueia():
    # Fim exclusivo: 23/10 a 24/10 termina antes de o dia 24 começar.
    evento = AllDayEvent(start_date=date(2026, 10, 23), end_date=DIA)
    assert livre([evento, AllDayEvent(date(2026, 10, 25), date(2026, 10, 26))]) == 600


@pytest.mark.parametrize(
    ("margem", "capacidade"),
    [(20, 324), (30, 283), (40, 243)],  # floor(405 × 0,8), floor(405 × 0,7), floor(405 × 0,6)
)
def test_margem_de_20_30_ou_40_arredonda_para_baixo(margem, capacidade):
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=margem,
        events=agenda_do_apendice(),
        task_estimates_min=[],
    )
    assert result.capacidade_min == capacidade
    assert result.margem_pct == margem


def test_day_override_substitui_a_margem_do_dia():
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=30,
        events=agenda_do_apendice(),
        task_estimates_min=[20, 25, 40],
        day_override=40,
    )
    assert result.margem_pct == 40
    assert result.capacidade_min == 243
    assert result.saldo_min == 243 - 85


def test_sem_day_override_vale_a_margem_dos_ajustes():
    result = day_capacity(
        day=DIA,
        window=JANELA,
        margin_pct=20,
        events=[],
        task_estimates_min=[],
        day_override=None,
    )
    assert result.margem_pct == 20


@pytest.mark.parametrize("margem", [0, 10, 25, 50, 100, -30])
def test_margem_fora_de_20_30_40_e_recusada(margem):
    with pytest.raises(ValueError):
        day_capacity(day=DIA, window=JANELA, margin_pct=margem, events=[], task_estimates_min=[])


@pytest.mark.parametrize("override", [0, 35, 100])
def test_day_override_fora_de_20_30_40_e_recusado(override):
    with pytest.raises(ValueError):
        day_capacity(
            day=DIA,
            window=JANELA,
            margin_pct=30,
            events=[],
            task_estimates_min=[],
            day_override=override,
        )


# Decisão 12: a linha do dia vai das 5h à 1h; `bed` pode passar da meia-noite (R11 §3.3).
MADRUGADA = DayWindow(wake=time(7, 0), bed=time(1, 0))
AMANHA = date(2026, 10, 25)


def test_deitar_depois_da_meia_noite_estende_a_janela_ate_o_dia_seguinte():
    assert livre([], window=MADRUGADA) == 18 * 60


def test_evento_de_madrugada_dentro_da_janela_conta():
    assert livre([Event(sp(AMANHA, 0, 15), sp(AMANHA, 0, 45))], window=MADRUGADA) == 18 * 60 - 30


def test_evento_que_atravessa_a_meia_noite_e_recortado_no_deitar():
    assert livre([Event(sp(DIA, 23), sp(AMANHA, 2))], window=MADRUGADA) == 18 * 60 - 120


def test_dia_inteiro_do_dia_seguinte_ocupa_so_a_madrugada():
    evento = AllDayEvent(start_date=AMANHA, end_date=date(2026, 10, 26))
    assert livre([evento], window=MADRUGADA) == 18 * 60 - 60


def test_evento_em_utc_e_lido_no_fuso_de_sao_paulo():
    # 12:00Z é 09:00 no Rio: 60 min dentro da janela 08:00–18:00.
    evento = Event(
        datetime(2026, 10, 24, 12, 0, tzinfo=UTC), datetime(2026, 10, 24, 13, 0, tzinfo=UTC)
    )
    assert livre([evento]) == 600 - 60


def test_evento_em_utc_que_cai_fora_da_janela_local_e_ignorado():
    # 21:30Z de 23/10 é 18:30 de 23/10 no Rio: fora do dia 24.
    evento = Event(
        datetime(2026, 10, 23, 21, 30, tzinfo=UTC), datetime(2026, 10, 23, 23, 0, tzinfo=UTC)
    )
    assert livre([evento]) == 600


def test_evento_sem_fuso_e_recusado():
    with pytest.raises(ValueError):
        livre([Event(datetime(2026, 10, 24, 9, 0), datetime(2026, 10, 24, 10, 0))])
