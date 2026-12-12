"""F-24: ficha da semana (07 §7) com os números de dados-do-dia, "Fatos" e D7 (sintéticos)."""

from datetime import date, timedelta

from core.reviews.week import (
    DueFact,
    FreeFact,
    GoalFact,
    HabitFact,
    LimitFact,
    MoneyFact,
    TaskFact,
    week_sheet,
)

MONDAY = date(2026, 10, 19)
SATURDAY = date(2026, 10, 24)
WINDOWS = {MONDAY + timedelta(days=i): 600 for i in range(14)}


def day(n: int) -> date:
    return MONDAY + timedelta(days=n)


# Horas da semana por classe: Trabalho 16 h 45, Família 1 h 30, Casa 3 h 10, Saúde 2 h 15,
# Pessoal 1 h 40, Dinheiro 20 min (25 h 40).
PLANNED = [
    (0, "Trabalho", 195),
    (0, "Casa", 30),
    (1, "Trabalho", 165),
    (1, "Saúde", 45),
    (2, "Trabalho", 375),
    (2, "Casa", 20),
    (3, "Trabalho", 150),
    (3, "Família", 30),
    (3, "Saúde", 45),
    (4, "Trabalho", 120),
    (4, "Pessoal", 60),
    (5, "Família", 60),
    (5, "Casa", 115),
    (5, "Saúde", 45),
    (5, "Pessoal", 40),
    (5, "Dinheiro", 20),
    (6, "Casa", 25),
]


def tasks() -> list[TaskFact]:
    result = [
        TaskFact(planned_on=day(n), estimate_min=minutes, state="aberta", done_on=None, area=area)
        for n, area, minutes in PLANNED
    ]
    # 13 feitas de segunda a sexta (3, 3, 2, 2, 3), sem estimativa para não mudar o planejado.
    for n, count in enumerate([3, 3, 2, 2, 3]):
        result += [TaskFact(day(n), None, "feita", day(n), None) for _ in range(count)]
    return result + [
        # Feita na semana anterior e largada nesta: não contam.
        TaskFact(day(-1), 30, "feita", day(-1), "Casa"),
        TaskFact(day(2), 90, "largada", None, "Trabalho"),
        # Planejada para a semana que vem.
        TaskFact(day(8), 120, "aberta", None, "Trabalho"),
    ]


def money() -> list[MoneyFact]:
    spent = [24023, 5999, 18030, 11111, 25060]
    result = [MoneyFact(day(n), "despesa", -value, True) for n, value in enumerate(spent)]
    return result + [
        MoneyFact(day(1), "receita", 200000, True),  # freela: entrada, não saída
        MoneyFact(day(2), "transferencia", -431280, True),  # pagamento de fatura
        MoneyFact(day(2), "transferencia", 431280, True),
        MoneyFact(day(3), "despesa", -3800, False),  # a revisar: fica separado
        MoneyFact(day(3), "estorno", 1000, True),
        MoneyFact(day(3), "despesa", -1000, True),
        MoneyFact(day(-1), "despesa", -26500, True),  # domingo anterior
    ]


def sheet(**overrides):
    args = {
        "tasks": tasks(),
        "windows": WINDOWS,
        "agenda": None,
        "money": money(),
        "limits": [
            LimitFact("Restaurantes", 60000, 81240),
            LimitFact("Mercado", 160000, 148022),
        ],
        "habits": [HabitFact("Caminhada", 0.72, False), HabitFact("Violão", None, True)],
        "goals": [GoalFact("Ler 24 livros em 2026", "no_ritmo", None)],
        "dues": [
            DueFact(SATURDAY, "fatura_fecha", "Fatura do Nubank", 431280, "2026-10"),
            DueFact(date(2026, 11, 1), "fatura_vence", "Fatura do Nubank", 431280, "2026-10"),
            DueFact(date(2026, 11, 10), "conta", "Aluguel", 245000, "2026-11"),
            DueFact(date(2026, 10, 10), "conta", "Aluguel", 245000, "2026-10"),
        ],
    }
    args["free"] = {d: None for d in [day(7 + i) for i in range(7)]}
    return week_sheet(MONDAY, SATURDAY, **(args | overrides))


def test_appendix_week_numbers():
    result = sheet()
    assert (result.start, result.end) == (MONDAY, date(2026, 10, 25))
    assert result.planned_min == 1540  # 25 h 40
    assert result.done_count == 13
    assert result.spent_cents == 84223  # R$ 842,23, sem transferência nem entrada
    assert result.pending_cents == 3800
    assert [(a.name, a.minutes, a.days) for a in result.areas] == [
        ("Trabalho", 1005, 5),
        ("Casa", 190, 4),
        ("Saúde", 135, 3),
        ("Pessoal", 100, 2),
        ("Família", 90, 2),
        ("Dinheiro", 20, 1),
    ]


def test_days_carry_share_state_and_spending():
    days = sheet().days
    assert [d.state for d in days] == ["passado"] * 5 + ["hoje", "futuro"]
    wednesday = days[2]
    assert (wednesday.planned_min, wednesday.window_min, wednesday.done_count) == (395, 600, 2)
    assert wednesday.spent_cents == 18030
    assert [(a.name, a.minutes) for a in wednesday.areas] == [("Trabalho", 375), ("Casa", 20)]
    # Sábado às 08:40: nada gasto ainda; domingo ainda não chegou.
    assert (days[5].spent_cents, days[6].spent_cents) == (0, 0)
    assert days[6].planned_min == 25


def test_over_limit_names_the_category_with_the_measure():
    [over] = sheet().over_limit
    assert (over.category, over.limit_cents, over.spent_cents, over.exceeded_cents) == (
        "Restaurantes",
        60000,
        81240,
        21240,
    )


def test_over_limit_orders_by_how_much_passed():
    result = sheet(limits=[LimitFact("Lazer", 10000, 10100), LimitFact("Restaurantes", 600, 900)])
    assert [o.category for o in result.over_limit] == ["Restaurantes", "Lazer"]


def test_upcoming_runs_until_the_end_of_next_week():
    upcoming = sheet().upcoming
    assert [(d.kind, d.on) for d in upcoming] == [
        ("fatura_fecha", SATURDAY),
        ("fatura_vence", date(2026, 11, 1)),
    ]


def test_next_week_days_and_marks():
    following = sheet().next_days
    assert [d.date for d in following] == [day(7 + i) for i in range(7)]
    assert following[1].planned_min == 120
    assert following[6].dues == ("fatura_vence",)


def test_without_agenda_sunday_is_not_called_empty():
    result = sheet()
    assert result.calendar_connected is False
    assert result.sunday_without_agenda is False


def test_with_agenda_minutes_add_to_planned_and_sunday_without_agenda():
    agenda = {day(0): 60, day(5): 45}
    result = sheet(agenda=agenda)
    assert result.calendar_connected is True
    assert result.planned_min == 1540 + 105
    assert result.days[0].agenda_min == 60
    assert result.sunday_without_agenda is True
    assert sheet(agenda={day(6): 30}).sunday_without_agenda is False


def test_past_week_counts_everything_and_has_no_sunday_ahead():
    result = week_sheet(
        MONDAY,
        date(2026, 11, 2),
        tasks=tasks(),
        windows=WINDOWS,
        agenda={},
        money=money(),
        limits=[],
        habits=[],
        goals=[],
        dues=[],
        free={},
    )
    assert [d.state for d in result.days] == ["passado"] * 7
    assert result.sunday_without_agenda is False


def test_empty_week_is_zero_not_missing():
    result = week_sheet(
        MONDAY,
        SATURDAY,
        tasks=[],
        windows={},
        agenda=None,
        money=[],
        limits=[],
        habits=[],
        goals=[],
        dues=[],
        free={},
    )
    assert (result.planned_min, result.done_count, result.spent_cents) == (0, 0, 0)
    assert result.areas == []
    assert all(d.window_min is None for d in result.days)


def test_week_must_start_on_monday():
    try:
        week_sheet(
            SATURDAY,
            SATURDAY,
            tasks=[],
            windows={},
            agenda=None,
            money=[],
            limits=[],
            habits=[],
            goals=[],
            dues=[],
            free={},
        )
    except ValueError:
        return
    raise AssertionError("semana precisa começar na segunda")


def test_planned_count_keeps_tasks_without_estimates():
    result = sheet(
        tasks=[
            TaskFact(day(1), None, "aberta", None, "Casa"),
            TaskFact(day(1), 30, "aberta", None, "Casa"),
            TaskFact(day(1), None, "largada", None, "Casa"),
            TaskFact(day(8), None, "aberta", None, "Casa"),
        ]
    )
    assert result.planned_count == 2
    assert result.unestimated_count == 1
    assert result.planned_min == 30
    assert result.days[1].planned_count == 2
    assert result.days[1].unestimated_count == 1
    assert result.next_days[1].unestimated_count == 1


def test_reported_time_uses_done_day_and_does_not_infer_estimates():
    result = sheet(
        tasks=[
            TaskFact(day(-1), 100, "feita", day(0), "Casa", 45),
            TaskFact(day(0), 20, "feita", day(-1), "Casa", 90),
            TaskFact(day(6), 30, "feita", day(6), "Casa", 60),
            TaskFact(day(1), 10, "aberta", None, "Casa", 30),
            TaskFact(day(2), 90, "feita", day(2), "Casa"),
        ]
    )
    assert result.actual_min == 45
    assert result.reported_count == 1
    assert result.done_count == 2


def test_unknown_goal_effort_keeps_the_total_unknown():
    result = sheet(
        goals=[GoalFact("Leitura", "no_ritmo", None, 300), GoalFact("Estudo", "no_ritmo", None)]
    )
    assert result.next_goal_minutes is None
    assert result.next_goal_missing_count == 1


NEXT = [day(7 + i) for i in range(7)]


def free(margin: int, raw: int, complete: bool = True) -> dict:
    """Sete dias iguais da semana que vem: sobra com margem e janela menos planejado."""
    return {d: FreeFact(margin, raw, complete) for d in NEXT}


def goals(minutes):
    return [GoalFact("Leitura", "no_ritmo", None, minutes)]


def test_next_week_fits_up_to_the_free_time_with_margin():
    result = sheet(free=free(60, 90), goals=goals(420))
    assert result.next_free_min == 420
    assert result.next_window_missing_count == 0
    assert result.next_fit == "cabe"


def test_next_week_is_tight_when_only_the_margin_holds_the_goals():
    assert sheet(free=free(60, 90), goals=goals(421)).next_fit == "apertado"
    assert sheet(free=free(60, 90), goals=goals(630)).next_fit == "apertado"


def test_next_week_does_not_fit_beyond_window_minus_planned():
    assert sheet(free=free(60, 90), goals=goals(631)).next_fit == "nao_cabe"


def test_next_week_with_zero_free_time():
    result = sheet(free=free(0, 0), goals=goals(30))
    assert result.next_free_min == 0
    assert result.next_fit == "nao_cabe"
    # Mais planejado que janela não vira sobra negativa.
    over = sheet(free=free(-30, -10), goals=goals(30))
    assert over.next_free_min == 0
    assert over.next_fit == "nao_cabe"
    assert over.next_shortfall_min == 7 * 30 + 30


def test_overloaded_week_still_shows_deficit_when_tasks_cover_the_goal():
    days = free(0, 0) | {NEXT[0]: FreeFact(-60, -30, True)}
    result = sheet(free=days, goals=goals(90), covered_goal_minutes=90)
    assert result.next_fit == "nao_cabe"
    assert result.next_goal_minutes == 0
    assert result.next_shortfall_min == 60


def test_an_overbooked_day_takes_from_the_others():
    days = free(60, 90) | {NEXT[0]: FreeFact(-120, -60, True)}
    assert sheet(free=days, goals=goals(240)).next_free_min == 6 * 60 - 120


def test_goals_that_ask_no_time_have_no_verdict():
    result = sheet(free=free(60, 90), goals=goals(0))
    assert result.next_free_min == 420
    assert result.next_fit is None


def test_incomplete_agenda_is_reported_without_suspending_the_verdict():
    days = free(60, 90) | {NEXT[3]: FreeFact(60, 90, False)}
    result = sheet(free=days, goals=goals(60))
    assert result.next_coverage_complete is False
    assert result.next_fit == "cabe"
    assert sheet(free=free(60, 90), goals=goals(60)).next_coverage_complete is True


def test_next_week_without_a_window_is_missing_data_not_zero():
    days = free(60, 90) | {NEXT[2]: None, NEXT[5]: None}
    result = sheet(free=days, goals=goals(60))
    assert result.next_free_min is None
    assert result.next_window_missing_count == 2
    assert result.next_fit is None


def test_next_week_without_goal_time_has_no_verdict():
    result = sheet(free=free(60, 90), goals=[*goals(60), GoalFact("Estudo", "no_ritmo", None)])
    assert result.next_free_min == 420
    assert result.next_fit is None
    assert sheet(free=free(60, 90), goals=[]).next_fit is None
