"""Força do hábito (WP 2.4, F-23).

Fontes: docs/plan/03-arquitetura.md §4.2 (`habit`, `habit_record`, `pause`) e §5.2 (fórmula,
72% → 73,45%, adaptação para N por período), docs/adr/09-habitos-sem-streak.md,
docs/plan/01-product-brief.md Princípio 4 e Apêndice.
"""

from datetime import date, timedelta

import pytest

from core.time.habits import Pause, Segment, habit_strength, multiplier

HOJE = date(2026, 10, 24)
DIARIO = Segment(start=HOJE, n=1, d=1)


def dia(offset: int) -> date:
    return HOJE + timedelta(days=offset)


def test_multiplicador_diario_da_arquitetura():
    assert multiplier(1, 1) == pytest.approx(0.9480775, abs=1e-7)


def test_caminhada_passa_de_72_para_73_45_ao_marcar_hoje():
    result = habit_strength(
        segments=[DIARIO], records={HOJE: "feito"}, pauses=[], today=HOJE, initial=0.72
    )
    assert round(result.strength * 100, 2) == 73.45
    assert result.strength == pytest.approx(0.734538, abs=1e-6)


def test_leitura_passa_de_58_para_60_18_ao_marcar_hoje():
    result = habit_strength(
        segments=[DIARIO], records={HOJE: "feito"}, pauses=[], today=HOJE, initial=0.58
    )
    assert round(result.strength * 100, 2) == 60.18


def test_versao_minima_vale_como_feito():
    result = habit_strength(
        segments=[DIARIO], records={HOJE: "minimo"}, pauses=[], today=HOJE, initial=0.72
    )
    assert round(result.strength * 100, 2) == 73.45


def test_dia_aberto_nao_reduz_a_forca():
    sem_marca = habit_strength(segments=[DIARIO], records={}, pauses=[], today=HOJE, initial=0.72)
    com_falta = habit_strength(
        segments=[DIARIO], records={HOJE: "falta"}, pauses=[], today=HOJE, initial=0.72
    )
    assert sem_marca.strength == 0.72
    assert com_falta.strength == 0.72


def test_dia_encerrado_sem_marca_reduz_sem_zerar():
    ontem = Segment(start=dia(-1), n=1, d=1)
    result = habit_strength(segments=[ontem], records={}, pauses=[], today=HOJE, initial=0.72)
    assert round(result.strength * 100, 2) == 68.26


def test_habito_novo_comeca_em_zero_sem_faltas_anteriores():
    inicio = Segment(start=dia(-3), n=1, d=1)
    result = habit_strength(segments=[inicio], records={dia(-10): "feito"}, pauses=[], today=HOJE)
    assert result.strength == 0.0


def test_pausa_congela_a_forca():
    inicio = Segment(start=dia(-10), n=1, d=1)
    pausa = Pause(start=dia(-10), end=None)
    result = habit_strength(
        segments=[inicio],
        records={dia(-5): "feito"},
        pauses=[pausa],
        today=HOJE,
        initial=0.72,
    )
    assert result.strength == 0.72
    assert result.paused_today is True
    assert result.missed_in_row == 0


def test_pausa_encerrada_volta_a_contar_no_dia_do_fim():
    inicio = Segment(start=dia(-3), n=1, d=1)
    pausa = Pause(start=dia(-3), end=dia(-1))
    feita_ontem = habit_strength(
        segments=[inicio], records={dia(-1): "feito"}, pauses=[pausa], today=HOJE, initial=0.72
    )
    assert round(feita_ontem.strength * 100, 2) == 73.45
    assert feita_ontem.paused_today is False


def m_semanal() -> float:
    return multiplier(3, 7)


def test_tres_por_semana_dias_sem_marca_no_periodo_nao_sao_falha():
    seg = Segment(start=dia(-7), n=3, d=7)
    marcas = {dia(-7): "feito", dia(-5): "feito", dia(-2): "feito"}
    result = habit_strength(segments=[seg], records=marcas, pauses=[], today=HOJE, initial=0.5)
    m7 = m_semanal() ** 7
    assert result.strength == pytest.approx(m7 * 0.5 + (1 - m7) * 1.0, abs=1e-12)
    assert result.missed_in_row == 0


def test_periodo_abaixo_do_alvo_conta_a_fracao():
    seg = Segment(start=dia(-7), n=3, d=7)
    result = habit_strength(
        segments=[seg], records={dia(-6): "feito"}, pauses=[], today=HOJE, initial=0.5
    )
    m7 = m_semanal() ** 7
    assert result.strength == pytest.approx(m7 * 0.5 + (1 - m7) / 3, abs=1e-12)
    assert result.missed_in_row == 1


def test_periodo_aberto_mostra_marcas_parciais_sem_mudar_a_forca():
    seg = Segment(start=dia(-2), n=3, d=7)
    result = habit_strength(
        segments=[seg],
        records={dia(-2): "feito", HOJE: "feito"},
        pauses=[],
        today=HOJE,
        initial=0.5,
    )
    assert result.strength == 0.5
    assert result.open_period is not None
    assert result.open_period.start == dia(-2)
    assert result.open_period.end == dia(4)
    assert result.open_period.done == 2
    assert result.open_period.target == 3


def test_pausa_nao_consome_dias_elegiveis_do_periodo():
    seg = Segment(start=dia(-10), n=3, d=7)
    pausa = Pause(start=dia(-8), end=dia(-4))
    marcas = {dia(-10): "feito", dia(-4): "feito", dia(-1): "feito"}
    # 7 dias elegíveis: -10, -9, -4, -3, -2, -1, 0 (hoje); hoje ainda aberto.
    aberto = habit_strength(segments=[seg], records=marcas, pauses=[pausa], today=HOJE)
    assert aberto.strength == 0.0
    assert aberto.open_period is not None
    assert aberto.open_period.done == 3
    fechado = habit_strength(segments=[seg], records=marcas, pauses=[pausa], today=dia(1))
    assert fechado.strength == pytest.approx(1 - m_semanal() ** 7, abs=1e-12)


def test_violao_pausado_nao_muda_a_forca():
    seg = Segment(start=dia(-30), n=3, d=7)
    pausa = Pause(start=dia(-22), end=None)
    so_antes = habit_strength(
        segments=[seg], records={}, pauses=[pausa], today=dia(-22), initial=0.4
    )
    agora = habit_strength(segments=[seg], records={}, pauses=[pausa], today=HOJE, initial=0.4)
    assert agora.strength == so_antes.strength
    assert agora.paused_today is True


def test_aviso_so_depois_de_duas_oportunidades_vencidas_no_diario():
    def faltas(inicio: int) -> int:
        seg = Segment(start=dia(inicio), n=1, d=1)
        return habit_strength(segments=[seg], records={}, pauses=[], today=HOJE).missed_in_row

    assert faltas(0) == 0
    assert faltas(-1) == 1
    assert faltas(-2) == 2


def test_marca_de_hoje_tira_o_aviso():
    seg = Segment(start=dia(-2), n=1, d=1)
    result = habit_strength(segments=[seg], records={HOJE: "feito"}, pauses=[], today=HOJE)
    assert result.missed_in_row == 0


def test_pausa_entre_faltas_nao_gera_aviso_nem_zera():
    seg = Segment(start=dia(-5), n=1, d=1)
    pausa = Pause(start=dia(-4), end=dia(-1))
    result = habit_strength(segments=[seg], records={}, pauses=[pausa], today=HOJE)
    # -5 sem marca, -4..-2 pausados, -1 sem marca: duas oportunidades vencidas.
    assert result.missed_in_row == 2
    so_pausa = habit_strength(
        segments=[Segment(start=dia(-3), n=1, d=1)],
        records={},
        pauses=[Pause(start=dia(-3), end=None)],
        today=HOJE,
    )
    assert so_pausa.missed_in_row == 0


def test_aviso_flexivel_conta_periodos_abaixo_do_alvo():
    seg = Segment(start=dia(-14), n=3, d=7)
    uma = habit_strength(
        segments=[seg],
        records={dia(-14): "feito", dia(-13): "feito", dia(-12): "feito"},
        pauses=[],
        today=HOJE,
    )
    assert uma.missed_in_row == 1
    duas = habit_strength(segments=[seg], records={}, pauses=[], today=HOJE)
    assert duas.missed_in_row == 2


def test_mudar_a_frequencia_nao_reescreve_o_passado():
    inicio = dia(-20)
    troca = dia(-6)
    marcas = {inicio + timedelta(days=i): "feito" for i in range(0, 14, 2)}
    so_diario = habit_strength(
        segments=[Segment(start=inicio, n=1, d=1)], records=marcas, pauses=[], today=troca
    )
    com_troca = habit_strength(
        segments=[Segment(start=inicio, n=1, d=1), Segment(start=troca, n=3, d=7)],
        records=marcas,
        pauses=[],
        today=troca,
    )
    assert com_troca.strength == so_diario.strength
    depois = habit_strength(
        segments=[Segment(start=inicio, n=1, d=1), Segment(start=troca, n=3, d=7)],
        records={**marcas, troca: "feito", dia(-4): "feito", dia(-2): "feito"},
        pauses=[],
        today=dia(1),
    )
    m7 = m_semanal() ** 7
    # O dia da troca já é do segmento novo: a força de antes da troca é a do diário.
    antes = habit_strength(
        segments=[Segment(start=inicio, n=1, d=1)], records=marcas, pauses=[], today=troca
    ).strength
    assert depois.strength == pytest.approx(m7 * antes + (1 - m7), abs=1e-12)


def test_periodo_cortado_pela_troca_de_frequencia_nao_entra():
    inicio = dia(-10)
    troca = dia(-6)
    result = habit_strength(
        segments=[Segment(start=inicio, n=3, d=7), Segment(start=troca, n=1, d=1)],
        records={},
        pauses=[],
        today=troca,
        initial=0.5,
    )
    assert result.strength == 0.5
    assert result.missed_in_row == 0


def test_aviso_nao_atravessa_a_troca_de_frequencia():
    # Revisão 2.4 M2: as oportunidades vencidas são da frequência atual (03 §5.2). Nove dias
    # diários sem marca não viram "duas semanas abaixo de 3 vezes" no 1º dia do segmento semanal.
    result = habit_strength(
        segments=[Segment(start=dia(-9), n=1, d=1), Segment(start=HOJE, n=3, d=7)],
        records={},
        pauses=[],
        today=HOJE,
    )
    assert result.missed_in_row == 0
    mesmo_d = habit_strength(
        segments=[Segment(start=dia(-14), n=3, d=7), Segment(start=HOJE, n=4, d=7)],
        records={},
        pauses=[],
        today=HOJE,
    )
    assert mesmo_d.missed_in_row == 0


def test_marcar_de_novo_o_mesmo_dia_nao_muda_nada():
    # Uma contribuição por dia: o registro é um mapa por data.
    uma = habit_strength(
        segments=[DIARIO], records={HOJE: "feito"}, pauses=[], today=HOJE, initial=0.72
    )
    duas = habit_strength(
        segments=[DIARIO],
        records=dict([(HOJE, "feito"), (HOJE, "feito")]),
        pauses=[],
        today=HOJE,
        initial=0.72,
    )
    assert uma == duas


@pytest.mark.parametrize(("n", "d"), [(0, 1), (2, 1), (1, 0), (8, 7)])
def test_frequencia_invalida_e_recusada(n, d):
    with pytest.raises(ValueError):
        Segment(start=HOJE, n=n, d=d)


def test_segmentos_fora_de_ordem_sao_recusados():
    with pytest.raises(ValueError):
        habit_strength(
            segments=[Segment(start=HOJE, n=1, d=1), Segment(start=dia(-1), n=1, d=1)],
            records={},
            pauses=[],
            today=HOJE,
        )
