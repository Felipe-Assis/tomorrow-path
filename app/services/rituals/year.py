"""F-43: o Ano junta o que os outros rituais já gravaram, sem escrever nada (V-3).

Mês fechado vem do snapshot da 1.9a; mês aberto, do cálculo ao vivo do mesmo serviço. Livros e
jogos chegam só como totais do ano pelo contrato das salas; viagem e agenda ficam de fora até
existirem os dados (decisão 47 de `06`).
"""

import sqlite3
from collections import defaultdict
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from typing import Literal

from pydantic import BaseModel, JsonValue

from app.errors import api_error
from app.services.investments import numeric_errors
from app.services.money.installments import list_installments
from app.services.rituals import month as month_service
from app.services.rituals.calendar import list_bills
from app.services.rooms import CachedSummary, cached_summary
from core import clock as wall_clock
from core.investments.guardado import MovementEntry, guardado_basis, guardado_cents
from core.investments.types import GuardadoBasis, MovementKind
from core.money.places import place_name, without_codes
from core.money.recurring_spend import merchant_key
from core.time.capacity import FUSO

MonthState = Literal["fechado", "revisado", "importado", "sem_dado", "futuro"]
# "faltando": o mês tem lançamentos, mas nenhuma despesa, e outros meses têm. Pode ter estorno.
MonthSpending = Literal["registrado", "a_revisar", "faltando"]
MAX_PLACES = 3
INSTALLMENT_HORIZON = 12


class YearCategory(BaseModel):
    category_id: int | None
    name: str | None
    saidas_cents: int


class YearMonth(BaseModel):
    month: str
    state: MonthState
    entradas_cents: int | None
    saidas_cents: int | None
    # Nulo também quando os gastos do mês não entraram: a renda inteira não é sobra.
    sobra_cents: int | None
    spending: MonthSpending
    pending_count: int
    categories: list[YearCategory]


class YearPlace(BaseModel):
    name: str
    count: int
    saidas_cents: int


class YearCategoryDetail(BaseModel):
    category_id: int | None
    # Meses em que as parcelas são a maior parte da saída da categoria.
    installment_months: list[str]
    mostly_installments: bool
    places: list[YearPlace]


class YearInstallments(BaseModel):
    month: str
    amount_cents: int
    # Mês de maior valor antes da queda (ou nos 12 meses, sem queda), se for ao menos 10% a mais.
    rise_month: str | None
    rise_cents: int | None
    # Primeiro mês com ao menos 10% a menos; nulo se não houver queda em 12 meses.
    drop_month: str | None
    drop_cents: int | None


class YearDay(BaseModel):
    date: date
    # Nulo nos dias que ainda não chegaram; zero é dia sem registro.
    saidas_cents: int | None
    done_count: int | None
    habit_count: int | None


class YearEvent(BaseModel):
    on: date | None
    month: str
    kind: Literal["item_lista", "ultima_parcela", "meta_concluida", "habito_pausado"]
    title: str
    domain: str | None = None
    list_title: str | None = None
    amount_cents: int | None = None


class YearFixedDay(BaseModel):
    day: int
    amount_cents: int


class YearOutflow(BaseModel):
    on: date
    description: str
    amount_cents: int


class YearReviews(BaseModel):
    done: int
    short: int
    weeks: int


class YearBlock(BaseModel):
    key: str
    data: dict[str, JsonValue]


class YearView(BaseModel):
    year: int
    today: date
    through: date | None
    days_left: int
    months: list[YearMonth]
    categories: list[YearCategory]
    details: list[YearCategoryDetail]
    installments: YearInstallments | None
    previous_categories: list[YearCategory]
    previous_months: int
    saved_cents: int | None
    fixed_day: YearFixedDay | None
    largest_outflow: YearOutflow | None
    days: list[YearDay]
    events: list[YearEvent]
    reviews: YearReviews
    rooms: list[CachedSummary]
    blocks: list[YearBlock]


Provider = Callable[[sqlite3.Connection, int], YearBlock | None]

# Ponto de extensão de X-3, X-9 e X-10: cada área registra o seu bloco ao importar o módulo.
_providers: dict[str, Provider] = {}


def register_year_block(key: str, provider: Provider) -> None:
    _providers[key] = provider


def check_year(year: int) -> None:
    if not 2000 <= year <= 2100:
        raise api_error(422, "invalid_year", "Informe um ano entre 2000 e 2100.")


def _local(value: str) -> date:
    return datetime.fromisoformat(value).astimezone(FUSO).date()


def _names(con: sqlite3.Connection) -> dict[int, str]:
    return dict(con.execute("SELECT id,name FROM category").fetchall())


def _has_data(con: sqlite3.Connection, month: str) -> bool:
    return (
        con.execute(
            "SELECT 1 FROM month_close WHERE month=? UNION ALL SELECT 1 FROM [transaction]"
            " WHERE competence_month=? AND voided_at IS NULL LIMIT 1",
            (month, month),
        ).fetchone()
        is not None
    )


def _categories(
    items: list[month_service.CategoryTotal], names: dict[int, str]
) -> list[YearCategory]:
    result = [
        YearCategory(
            category_id=item.category_id,
            name=names.get(item.category_id) if item.category_id is not None else None,
            saidas_cents=item.flow.saidas_cents,
        )
        for item in items
        if item.flow.saidas_cents
    ]
    return sorted(result, key=lambda item: (-item.saidas_cents, item.category_id or 0))


def _expenses(con: sqlite3.Connection) -> dict[str, int]:
    """Meses com despesa em reais registrada e quantas delas já foram revisadas."""
    return dict(
        con.execute(
            "SELECT t.competence_month,sum(t.review_state='revisado') FROM [transaction] t"
            " JOIN account a ON a.id=t.account_id"
            " WHERE t.kind='despesa' AND t.voided_at IS NULL AND a.currency='BRL'"
            " GROUP BY t.competence_month"
        ).fetchall()
    )


def _spending(month: str, saidas_cents: int, expenses: dict[str, int]) -> MonthSpending:
    if saidas_cents > 0 or expenses.get(month):
        return "registrado"
    if month in expenses:
        return "a_revisar"
    return "faltando" if expenses else "registrado"


def _month(
    con: sqlite3.Connection,
    month: str,
    future: bool,
    names: dict[int, str],
    expenses: dict[str, int],
) -> YearMonth:
    if future or not _has_data(con, month):
        return YearMonth(
            month=month,
            state="futuro" if future else "sem_dado",
            entradas_cents=None,
            saidas_cents=None,
            sobra_cents=None,
            spending="registrado",
            pending_count=0,
            categories=[],
        )
    view = month_service.get_month(con, month)
    # O fechamento confirma inclusive os meses sem despesas.
    spending: MonthSpending = (
        "registrado"
        if view.state == "fechado"
        else _spending(month, view.flow.saidas_cents, expenses)
    )
    return YearMonth(
        month=month,
        state=view.state,
        entradas_cents=view.flow.entradas_cents,
        saidas_cents=view.flow.saidas_cents,
        sobra_cents=view.flow.fluxo_cents if spending == "registrado" else None,
        spending=spending,
        pending_count=len(view.pending),
        categories=_categories(view.categories, names),
    )


def _sum(months: list[YearMonth]) -> list[YearCategory]:
    totals: dict[int | None, YearCategory] = {}
    for item in (category for month in months for category in month.categories):
        found = totals.setdefault(item.category_id, item.model_copy(update={"saidas_cents": 0}))
        found.saidas_cents += item.saidas_cents
    return sorted(totals.values(), key=lambda item: (-item.saidas_cents, item.category_id or 0))


def _details(con: sqlite3.Connection, year: int, through: date | None) -> list[YearCategoryDetail]:
    """Parcelas e maiores estabelecimentos de cada categoria, na mesma base das saídas do mês."""
    if through is None:
        return []
    totals: dict[int | None, dict[str, list[int]]] = defaultdict(
        lambda: defaultdict(lambda: [0, 0])
    )
    places: dict[int | None, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    descriptions: dict[tuple[int | None, str], list[str]] = defaultdict(list)
    purchases: dict[tuple[int | None, str], set[tuple[str, int]]] = defaultdict(set)
    # O estorno ligado segue a compra: desconta do mesmo lugar e da mesma parcela.
    for row in con.execute(
        "SELECT t.id,t.category_id,t.competence_month,t.kind,t.amount_cents,p.id AS purchase_id,"
        " coalesce(o.description_original,t.description_original) AS description"
        " FROM [transaction] t JOIN account a ON a.id=t.account_id"
        " LEFT JOIN [transaction] o ON o.id=t.reversal_of_id"
        " LEFT JOIN installment i ON i.id=coalesce(t.installment_id,o.installment_id)"
        " LEFT JOIN installment_purchase p ON p.id=i.purchase_id AND p.total_count>1"
        " WHERE t.voided_at IS NULL AND a.currency='BRL' AND t.kind IN ('despesa','estorno')"
        " AND t.review_state='revisado' AND t.competence_month BETWEEN ? AND ? ORDER BY t.id",
        (f"{year}-01", through.strftime("%Y-%m")),
    ):
        category, cents, purchase = row["category_id"], -row["amount_cents"], row["purchase_id"]
        month = totals[category][row["competence_month"]]
        month[0] += cents
        if purchase is not None:
            month[1] += cents
        description = without_codes(row["description"])
        # Sem loja, cada meio de pagamento é um lugar, como em O que se repete.
        key = merchant_key(description) or description.upper()
        places[category][key] += cents
        descriptions[category, key].append(description)
        if row["kind"] == "despesa":
            # As parcelas de uma compra contam como uma compra só.
            purchases[category, key].add(
                ("parcelada", purchase) if purchase is not None else ("avulsa", row["id"])
            )
    result = []
    for category, months in totals.items():
        found = sorted(
            ((key, cents) for key, cents in places[category].items() if cents > 0),
            key=lambda item: (-item[1], item[0]),
        )
        result.append(
            YearCategoryDetail(
                category_id=category,
                installment_months=sorted(
                    month for month, (total, part) in months.items() if 0 < total < 2 * part
                ),
                mostly_installments=0
                < sum(total for total, _ in months.values())
                < 2 * sum(part for _, part in months.values()),
                places=[
                    YearPlace(
                        name=place_name(descriptions[category, key]),
                        count=len(purchases[category, key]),
                        saidas_cents=cents,
                    )
                    for key, cents in found[:MAX_PLACES]
                ],
            )
        )
    return sorted(result, key=lambda item: item.category_id or 0)


def _installments(con: sqlite3.Connection, year: int, today: date) -> YearInstallments | None:
    if today.year != year:
        return None
    months = [
        f"{year + (today.month - 1 + offset) // 12:04d}-{(today.month - 1 + offset) % 12 + 1:02d}"
        for offset in range(INSTALLMENT_HORIZON + 1)
    ]
    brl = {
        row[0]
        for row in con.execute(
            "SELECT p.id FROM installment_purchase p JOIN account a ON a.id=p.account_id"
            " WHERE a.currency='BRL' AND p.total_count>1"
        )
    }
    totals = dict.fromkeys(months, 0)
    for item in list_installments(con, months[0], months[-1]):
        if item.purchase_id in brl:
            totals[item.expected_month] += item.obligation_cents
    current = totals[months[0]]
    if current <= 0:
        return None
    drop = next((month for month in months[1:] if totals[month] * 10 <= current * 9), None)
    before = months[1 : months.index(drop)] if drop else months[1:]
    peak = max(before, key=totals.__getitem__, default=None)
    rise = peak if peak and totals[peak] * 10 >= current * 11 else None
    return YearInstallments(
        month=months[0],
        amount_cents=current,
        rise_month=rise,
        rise_cents=totals[rise] if rise else None,
        drop_month=drop,
        drop_cents=totals[drop] if drop else None,
    )


def _saved(con: sqlite3.Connection, year: int, through: date | None) -> int | None:
    """O que entrou nos investimentos no ano, pelos movimentos do período e não pela diferença de
    dois resumos: arquivar uma conta no meio do ano não é retirada (revisão I1)."""
    if through is None:
        return None
    start = date(year, 1, 1)
    accounts = [
        account
        for account in con.execute(
            "SELECT id,custodian,archived_at FROM account WHERE kind='investimento'"
            " AND opening_date<=?",
            (through.isoformat(),),
        )
        if account["archived_at"] is None or _local(account["archived_at"]) >= start
    ]
    if not accounts:
        return None
    total = 0
    for account in accounts:
        basis = guardado_basis(account["custodian"])
        kinds = (
            (MovementKind.compra, MovementKind.venda, MovementKind.vencimento)
            if basis is GuardadoBasis.negociacao
            else (MovementKind.entrada_de_dinheiro, MovementKind.retirada)
        )
        entries = [
            MovementEntry(
                kind=MovementKind(row["kind"]),
                amount_cents=row["amount_cents"],
                posted_on=date.fromisoformat(row["posted_on"]),
            )
            for row in con.execute(
                "SELECT kind,amount_cents,posted_on FROM investment_movement WHERE account_id=?",
                (account["id"],),
            )
        ]
        # Histórico anterior permite zero no ano; falta de histórico não permite inferir zero.
        if not any(entry.kind in kinds and entry.posted_on <= through for entry in entries):
            return None
        with numeric_errors():
            result = guardado_cents(entries, basis, since=start, until=through)
        if result.cents is None:
            return None
        total += result.cents
    return total


def _fixed_day(con: sqlite3.Connection) -> YearFixedDay | None:
    by_day: dict[int, int] = defaultdict(int)
    for bill in list_bills(con):
        # Só o que vence todo mês: IPVA e IPTU têm meses próprios e não saem "todo dia 20".
        if bill.active and bill.first_month is None:
            by_day[bill.day_of_month] += bill.amount_cents
    if not by_day:
        return None
    day = max(by_day, key=lambda key: (by_day[key], -key))
    return YearFixedDay(day=day, amount_cents=by_day[day])


def _largest(con: sqlite3.Connection, year: int, through: date | None) -> YearOutflow | None:
    if through is None:
        return None
    row = con.execute(
        "SELECT t.posted_on,t.description_original,t.amount_cents FROM [transaction] t"
        " JOIN account a ON a.id=t.account_id"
        " LEFT JOIN fixed_bill_link l ON l.transaction_id=t.id"
        " WHERE t.voided_at IS NULL AND a.currency='BRL' AND t.kind='despesa'"
        " AND t.review_state='revisado' AND l.transaction_id IS NULL"
        " AND t.posted_on BETWEEN ? AND ? ORDER BY t.amount_cents,t.posted_on,t.id LIMIT 1",
        (f"{year}-01-01", through.isoformat()),
    ).fetchone()
    if row is None:
        return None
    return YearOutflow(
        on=row["posted_on"],
        description=row["description_original"],
        amount_cents=-row["amount_cents"],
    )


def _days(con: sqlite3.Connection, year: int, through: date | None) -> list[YearDay]:
    first, last = date(year, 1, 1), date(year, 12, 31)
    spent: dict[str, int] = defaultdict(int)
    done: dict[date, int] = defaultdict(int)
    habits: dict[str, int] = {}
    if through is not None:
        # Mesma base do calendário do mês: saídas revisadas, sem transferência, estorno devolve.
        for row in con.execute(
            "SELECT t.posted_on,sum(t.amount_cents) FROM [transaction] t"
            " JOIN account a ON a.id=t.account_id WHERE t.voided_at IS NULL"
            " AND a.currency='BRL' AND t.kind IN ('despesa','estorno')"
            " AND t.review_state='revisado' AND t.posted_on BETWEEN ? AND ? GROUP BY t.posted_on",
            (first.isoformat(), through.isoformat()),
        ):
            spent[row[0]] = -row[1]
        for (value,) in con.execute(
            "SELECT done_at FROM task WHERE state='feita' AND done_at IS NOT NULL"
            " AND done_at>=? AND done_at<?",
            ((first - timedelta(days=1)).isoformat(), (through + timedelta(days=2)).isoformat()),
        ):
            done[_local(value)] += 1
        habits = dict(
            con.execute(
                "SELECT local_date,count(DISTINCT habit_id) FROM habit_record"
                " WHERE result IN ('feito','minimo') AND local_date BETWEEN ? AND ?"
                " GROUP BY local_date",
                (first.isoformat(), through.isoformat()),
            ).fetchall()
        )
    result = []
    for offset in range((last - first).days + 1):
        day = first + timedelta(days=offset)
        if through is None or day > through:
            result.append(YearDay(date=day, saidas_cents=None, done_count=None, habit_count=None))
            continue
        key = day.isoformat()
        result.append(
            YearDay(
                date=day,
                saidas_cents=spent.get(key, 0),
                done_count=done.get(day, 0),
                habit_count=habits.get(key, 0),
            )
        )
    return result


def _events(con: sqlite3.Connection, year: int, through: date | None) -> list[YearEvent]:
    if through is None:
        return []
    start, end = date(year, 1, 1), through
    events: list[YearEvent] = []
    for row in con.execute(
        "SELECT i.title,i.completed_at,l.title AS list_title,l.domain FROM list_item i"
        " JOIN finite_list l ON l.id=i.list_id"
        " WHERE i.state='concluido' AND i.completed_at IS NOT NULL"
    ):
        on = _local(row["completed_at"])
        if start <= on <= end:
            events.append(
                YearEvent(
                    on=on,
                    month=on.strftime("%Y-%m"),
                    kind="item_lista",
                    title=row["title"],
                    domain=row["domain"],
                    list_title=row["list_title"],
                )
            )
    # Só a última parcela realizada encerra a compra; a previsão do mês não basta (revisão I2).
    purchases = {
        row["id"]: row
        for row in con.execute(
            "SELECT p.id,p.description,p.total_count,a.currency FROM installment_purchase p"
            " JOIN account a ON a.id=p.account_id WHERE p.cancelled_at IS NULL"
        )
    }
    for item in list_installments(con, f"{year}-01", end.strftime("%Y-%m")):
        purchase = purchases.get(item.purchase_id)
        if purchase is None or item.number != purchase["total_count"]:
            continue
        if item.source != "realizado":
            continue
        events.append(
            YearEvent(
                on=None,
                month=item.expected_month,
                kind="ultima_parcela",
                title=purchase["description"],
                amount_cents=item.obligation_cents if purchase["currency"] == "BRL" else None,
            )
        )
    for row in con.execute(
        "SELECT g.title,max(e.happened_at) AS happened_at FROM goal g"
        " JOIN goal_state_event e ON e.goal_id=g.id AND e.to_state='concluida'"
        " WHERE g.state='concluida' GROUP BY g.id"
    ):
        on = _local(row["happened_at"])
        if start <= on <= end:
            events.append(
                YearEvent(
                    on=on, month=on.strftime("%Y-%m"), kind="meta_concluida", title=row["title"]
                )
            )
    for row in con.execute(
        "SELECT h.name,p.start_date FROM pause p JOIN habit h ON h.id=p.habit_id"
        " WHERE p.start_date BETWEEN ? AND ?",
        (start.isoformat(), end.isoformat()),
    ):
        on = date.fromisoformat(row["start_date"])
        events.append(
            YearEvent(on=on, month=on.strftime("%Y-%m"), kind="habito_pausado", title=row["name"])
        )
    # Parcela sem dia exato fica no começo do mês, antes dos fatos datados do mesmo mês.
    return sorted(events, key=lambda e: (e.month, e.on or date.fromisoformat(f"{e.month}-01")))


def _reviews(con: sqlite3.Connection, year: int, through: date | None) -> YearReviews:
    first_monday = date(year, 1, 1) + timedelta(days=(7 - date(year, 1, 1).weekday()) % 7)
    weeks = (
        0 if through is None or through < first_monday else (through - first_monday).days // 7 + 1
    )
    done, short = con.execute(
        "SELECT count(*),coalesce(sum(mode='curta'),0) FROM weekly_review"
        " WHERE finished_at IS NOT NULL AND week_start BETWEEN ? AND ?",
        (f"{year}-01-01", f"{year}-12-31"),
    ).fetchone()
    return YearReviews(done=done, short=short, weeks=weeks)


def year_view(con: sqlite3.Connection, year: int, today: date) -> YearView:
    check_year(year)
    last = date(year, 12, 31)
    through = None if today < date(year, 1, 1) else min(today, last)
    days_left = (last - through).days if through else (last - date(year, 1, 1)).days + 1
    names, expenses = _names(con), _expenses(con)
    months = [
        _month(
            con, f"{year}-{number:02d}", through is None or number > through.month, names, expenses
        )
        for number in range(1, 13)
    ]
    counted = through.month if through else 0
    previous = [
        _month(con, f"{year - 1}-{number:02d}", False, names, expenses)
        for number in range(1, counted + 1)
    ]
    blocks = [block for provider in list(_providers.values()) if (block := provider(con, year))]
    now = wall_clock.now(UTC)
    return YearView(
        year=year,
        today=today,
        through=through,
        days_left=days_left,
        months=months,
        categories=_sum(months),
        details=_details(con, year, through),
        installments=_installments(con, year, today),
        previous_categories=_sum(previous),
        previous_months=counted,
        saved_cents=_saved(con, year, through),
        fixed_day=_fixed_day(con),
        largest_outflow=_largest(con, year, through),
        days=_days(con, year, through),
        events=_events(con, year, through),
        reviews=_reviews(con, year, through),
        rooms=[cached_summary(con, room, year, now=now) for room in ("reading", "gaming")],
        blocks=blocks,
    )
