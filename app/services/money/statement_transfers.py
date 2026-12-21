"""Transferências do extrato da conta: grupos, pagamentos de fatura e seus desfazeres.

O extrato da conta traz centenas de pontas sem par. Elas se confirmam por grupo (mesmo motivo e
mesma conta de destino), sempre pelo `transfers.confirm`. O pagamento de fatura é um caso à parte:
vale como um gasto único enquanto as compras do cartão não estão no app e vira transferência
quando a pessoa confirma a fatura que ele quitou. Nenhuma leitura aqui grava vínculo.
"""

import json
import sqlite3
from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import date

from app.errors import api_error
from app.models.money import CategoryIn
from app.models.money_links import (
    ApprovedLeg,
    ApprovedPayment,
    GroupLeg,
    InvoiceIn,
    InvoiceMatch,
    InvoicePayment,
    TransferGroup,
    TransferIn,
    TransferLeg,
    TransferRef,
)
from app.services.imports.profiles import statement_profile
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.categories import create_category
from app.services.money.invoices import create_invoice, month_date, open_months
from app.services.money.transfers import (
    _PAIRS,
    attach_leg,
    confirm,
    is_brl_remittance,
    unlink,
    usd_investment_accounts,
)
from core.imports.account_statement import LAYOUTS, NAMESPACES_SQL, classify, forced_pairs
from core.imports.statement_groups import UNDETAILED_INVOICE, Group, StatementConfig, party_of
from core.imports.tabular import fold
from core.money.cents import JS_SAFE_MAX
from core.money.types import CategoryType

TARGETS = {
    Group.propria: ["corrente", "carteira"],
    Group.investimento: ["investimento"],
    Group.automatica: ["investimento"],
    Group.pix_credito: ["cartao"],
    Group.escolha: ["corrente", "carteira", "investimento"],
}
_FREE = (
    "SELECT t.*, a.kind AS account_kind, a.currency AS account_currency FROM [transaction] t"
    f" JOIN account a ON a.id = t.account_id WHERE t.external_namespace IN ({NAMESPACES_SQL})"
    " AND t.voided_at IS NULL"
    " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id = t.id"
    " OR in_transaction_id = t.id)"
)


Configs = dict[str, StatementConfig]


def configs_of(con: sqlite3.Connection) -> Configs:
    """Por namespace, o que a pessoa confirmou para cada banco."""
    result = {}
    for layout in LAYOUTS.values():
        found = statement_profile(con, layout)
        result[layout.namespace] = found[1] if found else StatementConfig(layout=layout.key)
    return result


def _group(row: sqlite3.Row, configs: Configs) -> Group:
    return classify(
        row["description_original"], row["amount_cents"], configs[row["external_namespace"]]
    )


# Grupos


def _reason(row: sqlite3.Row, configs: Configs, credits: set[tuple[str, int]]) -> Group:
    """O motivo de uma ponta já gravada como transferência; a escolha pode ter mudado depois."""
    group = _group(row, configs)
    if group in (Group.propria, Group.investimento, Group.automatica, Group.pix_credito):
        return group
    if (row["posted_on"], -row["amount_cents"]) in credits and row[
        "description_normalized"
    ].startswith("PIX ENVIADO"):
        return Group.pix_credito
    return Group.escolha


def _pending_legs(con: sqlite3.Connection) -> list[tuple[Group, sqlite3.Row]]:
    configs = configs_of(con)
    # Transferência já revisada sem vínculo é Pix devolvido: não há outra conta a informar.
    rows = con.execute(
        f"{_FREE} AND t.kind = 'transferencia' AND t.review_state = 'pendente'"
        " ORDER BY t.posted_on DESC, t.id"
    ).fetchall()
    if usd_investment_accounts(con):
        rows = [
            row
            for row in rows
            if not is_brl_remittance(row, row["account_kind"], row["account_currency"])
        ]
    credits = {
        (row["posted_on"], row["amount_cents"])
        for row in con.execute(
            "SELECT posted_on, amount_cents, description_original, external_namespace"
            f" FROM [transaction] WHERE external_namespace IN ({NAMESPACES_SQL})"
            " AND voided_at IS NULL AND kind = 'transferencia' AND amount_cents > 0"
        )
        if _group(row, configs) is Group.pix_credito
    }
    # Pagamento com fatura candidata é conferido na lista de pagamentos. Sem candidata, por exemplo
    # depois de a escolha da contraparte mudar, ele fica aqui: nenhuma ponta some das duas listas.
    paying = (
        {item.leg.id for item in list_payments(con)}
        if any(_group(row, configs) is Group.fatura for row in rows)
        else set()
    )
    return [(_reason(row, configs, credits), row) for row in rows if row["id"] not in paying]


def _pair_accounts(con: sqlite3.Connection) -> dict[int, list[int]]:
    found: dict[int, list[int]] = defaultdict(list)
    for row in con.execute(
        f"SELECT o.id AS out_id, o.account_id AS out_account, i.id AS in_id,"
        f" i.account_id AS in_account {_PAIRS}"
        f" AND (o.external_namespace IN ({NAMESPACES_SQL})"
        f" OR i.external_namespace IN ({NAMESPACES_SQL}))"
    ):
        found[row["out_id"]].append(row["in_account"])
        found[row["in_id"]].append(row["out_account"])
    # A transferência já confirmada pelo outro lado também é um par: confirmar de novo dobraria.
    for row in con.execute(_HALF):
        found[row["leg_id"]].append(row["other_account"])
    return found


# Lançamento livre do extrato e transferência confirmada só com a ponta da outra conta.
_HALF = (
    "SELECT t.id AS leg_id, f.id AS transfer_id, p.posted_on, p.account_id AS other_account,"
    " p.description_normalized FROM transfer f"
    " JOIN [transaction] p ON p.id = COALESCE(f.out_transaction_id, f.in_transaction_id)"
    " JOIN [transaction] t ON t.amount_cents = -p.amount_cents AND t.account_id ="
    " CASE WHEN f.out_transaction_id IS NULL THEN f.from_account_id ELSE f.to_account_id END"
    " AND ABS(julianday(t.posted_on) - julianday(p.posted_on)) <= 3"
    " JOIN account pa ON pa.id = p.account_id"
    " JOIN account ta ON ta.id = t.account_id AND ta.currency = pa.currency"
    " WHERE f.kind = 'propria' AND (f.out_transaction_id IS NULL OR f.in_transaction_id IS NULL)"
    f" AND t.voided_at IS NULL AND t.external_namespace IN ({NAMESPACES_SQL})"
    " AND t.kind = 'transferencia' AND t.review_state = 'pendente'"
    " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id = t.id"
    " OR in_transaction_id = t.id)"
)


def complete_transfers(con: sqlite3.Connection, batch_id: int) -> None:
    """Liga o Pix que chegou agora à transferência que o outro extrato já confirmou."""
    configs = configs_of(con)
    legs = {row["id"]: row for row in con.execute(_FREE)}
    halves = {row["transfer_id"]: row for row in con.execute(_HALF)}
    options: dict[int, list[int]] = defaultdict(list)
    for row in con.execute(_HALF):
        if _group(legs[row["leg_id"]], configs) is Group.propria:
            options[row["leg_id"]].append(row["transfer_id"])
    if not options:
        return
    # Com outro lançamento livre de mesmo valor, o par deixa de ser único.
    for row in con.execute(f"SELECT o.id AS out_id, i.id AS in_id {_PAIRS}"):
        options.pop(row["out_id"], None)
        options.pop(row["in_id"], None)

    def same(item: int) -> tuple[str, int, str]:
        half = halves[item]
        return half["posted_on"], half["other_account"], half["description_normalized"]

    for leg_id, transfer_id in forced_pairs(options, same).items():
        row = fetch_one(
            con,
            "SELECT row_number FROM import_row WHERE batch_id = ? AND transaction_id = ?"
            " AND effect = 'criar'",
            batch_id,
            leg_id,
        )
        if row is None:
            continue
        attach_leg(con, transfer_id, legs[leg_id])
        con.execute(
            "UPDATE import_row SET before_json = ? WHERE batch_id = ? AND row_number = ?",
            (json.dumps({"transfer_id": transfer_id}), batch_id, row["row_number"]),
        )


def _subtotal(amounts: Iterable[int]) -> int | None:
    total = sum(amounts)
    return total if total <= JS_SAFE_MAX else None


def list_groups(con: sqlite3.Connection) -> list[TransferGroup]:
    grouped: dict[tuple[int, Group, str], list[sqlite3.Row]] = defaultdict(list)
    for group, row in _pending_legs(con):
        party = fold(party_of(row["description_original"])) if group is Group.escolha else ""
        grouped[row["account_id"], group, party].append(row)
    pairs = _pair_accounts(con) if grouped else {}
    return [
        TransferGroup.model_validate(
            dict(
                account_id=account_id,
                reason=group.value,
                party=party_of(rows[0]["description_original"]) if party else None,
                target_kinds=TARGETS[group],
                in_cents=_subtotal(max(row["amount_cents"], 0) for row in rows),
                out_cents=_subtotal(max(-row["amount_cents"], 0) for row in rows),
                legs=[
                    GroupLeg.model_validate(
                        {**dict(row), "pair_account_ids": sorted(set(pairs.get(row["id"], [])))}
                    )
                    for row in rows
                ],
            )
        )
        for (account_id, group, party), rows in sorted(
            grouped.items(), key=lambda item: (item[0][0], -len(item[1]))
        )
    ]


def confirm_group(
    con: sqlite3.Connection, other_account_id: int, approved: Sequence[ApprovedLeg]
) -> list[TransferRef]:
    reasons = {int(row["id"]): (group, row) for group, row in _pending_legs(con)}
    pairs = _pair_accounts(con)
    account = fetch_one(
        con,
        "SELECT kind, currency FROM account WHERE id = ? AND archived_at IS NULL",
        other_account_id,
    )
    if account is None:
        raise api_error(422, "account_unknown", "Conta não encontrada ou arquivada.")
    if account["currency"] != "BRL":
        raise api_error(422, "transfer_currency", "Escolha uma conta em reais para este grupo.")
    result = []
    for item in approved:
        row = require_revision(con, "transaction", item.transaction_id, item.expected_revision)
        if item.transaction_id not in reasons:
            raise api_error(409, "preview_stale", "A lista mudou. Confira o grupo de novo.")
        if account["kind"] not in TARGETS[reasons[item.transaction_id][0]]:
            raise api_error(
                422, "transfer_target", "Esta conta não serve de destino para este grupo."
            )
        if other_account_id in pairs.get(item.transaction_id, []):
            raise api_error(
                409,
                "transfer_pair",
                "Há um lançamento com o mesmo valor na outra conta. Confirme o par.",
            )
        result.append(_link(con, row, other_account_id))
    return result


def _link(
    con: sqlite3.Connection,
    row: sqlite3.Row,
    other_account_id: int,
    *,
    invoice_id: int | None = None,
    other_leg: sqlite3.Row | None = None,
) -> TransferRef:
    outgoing = row["amount_cents"] < 0
    other_id = other_leg["id"] if other_leg else None
    revisions = {row["id"]: row["revision"]}
    if other_leg:
        revisions[other_leg["id"]] = other_leg["revision"]
    linked = confirm(
        con,
        TransferIn(
            from_account_id=row["account_id"] if outgoing else other_account_id,
            to_account_id=other_account_id if outgoing else row["account_id"],
            amount_cents=abs(row["amount_cents"]),
            out_transaction_id=row["id"] if outgoing else other_id,
            in_transaction_id=other_id if outgoing else row["id"],
            invoice_id=invoice_id,
            kind="propria" if invoice_id is None else "pagamento_fatura",
            leg_revisions=revisions,
        ),
    )
    return TransferRef(id=linked.id, expected_revision=linked.revision)


def undo_transfers(con: sqlite3.Connection, items: Iterable[TransferRef]) -> None:
    for item in items:
        unlink(con, item.id, item.expected_revision)
    restore_undetailed(con)


# Pagamentos de fatura


@dataclass(frozen=True)
class Payment:
    key: int
    posted_on: date
    amount_cents: int
    currency: str


@dataclass(frozen=True)
class _Month:
    match: InvoiceMatch
    first: date
    last: date


def _detailed_months(con: sqlite3.Connection) -> list[_Month]:
    """Meses de cartão com compras no app e saldo a pagar. Fatura só com o total não é detalhe.

    Cartão arquivado conta: as compras dele continuam nos gastos.
    """
    result = []
    for row in con.execute(
        "SELECT t.account_id, t.competence_month, a.closing_day, a.due_day, i.id AS invoice_id,"
        " i.due_on, COALESCE(i.informed_total_cents, -SUM(t.amount_cents)) AS total_cents,"
        " COALESCE(i.informed_total_cents + SUM(t.amount_cents)"
        " - COALESCE(i.previous_balance_cents, 0) - COALESCE(i.informed_adjustments_cents, 0), 0)"
        " AS missing_cents,"
        " (SELECT COALESCE(SUM(f.amount_cents), 0) FROM transfer f WHERE f.invoice_id = i.id"
        " AND f.state = 'confirmada') AS paid_cents"
        " FROM [transaction] t JOIN account a ON a.id = t.account_id"
        " LEFT JOIN invoice i ON i.account_id = t.account_id"
        " AND i.competence_month = t.competence_month"
        " WHERE a.kind = 'cartao' AND a.currency = 'BRL'"
        " AND t.voided_at IS NULL AND t.kind <> 'transferencia'"
        " GROUP BY t.account_id, t.competence_month ORDER BY t.competence_month, t.account_id"
    ):
        remaining = row["total_cents"] - row["paid_cents"]
        if remaining <= 0:
            continue
        month = row["competence_month"]
        if row["due_on"]:
            due = date.fromisoformat(row["due_on"])
        else:
            same = row["closing_day"] and row["due_day"] and row["due_day"] > row["closing_day"]
            due = month_date(month, row["due_day"] or 1, 0 if same else 1)
        result.append(
            _Month(
                InvoiceMatch(
                    account_id=row["account_id"],
                    competence_month=month,
                    invoice_id=row["invoice_id"],
                    due_on=row["due_on"],
                    total_cents=row["total_cents"],
                    remaining_cents=remaining,
                    missing_cents=row["missing_cents"],
                ),
                # Pode ser antecipado, desde o mês da fatura, ou sair no mês seguinte ao vencimento.
                first=month_date(month, 1),
                last=month_date(due.strftime("%Y-%m"), 31, 1),
            )
        )
    return result


def match_payments(
    con: sqlite3.Connection, payments: Sequence[Payment]
) -> dict[int, tuple[list[InvoiceMatch], bool]]:
    """Candidatas de cada pagamento. `certain` só quando o valor aponta uma fatura, e só ela, e as
    compras explicam o total: com compras faltando, ligar esconderia a diferença."""
    months = _detailed_months(con) if any(item.currency == "BRL" for item in payments) else []
    nearby = {
        item.key: (
            [month for month in months if month.first <= item.posted_on <= month.last]
            if item.currency == "BRL"
            else []
        )
        for item in payments
    }
    exact = {
        item.key: [
            m
            for m in nearby[item.key]
            if m.match.remaining_cents == item.amount_cents and m.match.missing_cents == 0
        ]
        for item in payments
    }
    claims: dict[_MonthKey, int] = defaultdict(int)
    for found in exact.values():
        for month in found:
            claims[_key(month)] += 1
    certain = {
        key: found[0]
        for key, found in exact.items()
        if len(found) == 1 and claims[_key(found[0])] == 1
    }
    taken = {_key(month) for month in certain.values()}
    return {
        item.key: (
            ([certain[item.key].match], True)
            if item.key in certain
            else ([m.match for m in nearby[item.key] if _key(m) not in taken], False)
        )
        for item in payments
    }


_MonthKey = tuple[int, str]


def _key(month: _Month) -> _MonthKey:
    return month.match.account_id, month.match.competence_month


def unlinked_payments(con: sqlite3.Connection) -> list[sqlite3.Row]:
    configs = configs_of(con)
    return [
        row
        for row in con.execute(
            f"{_FREE} AND t.amount_cents < 0 AND t.kind IN ('despesa', 'transferencia')"
            " ORDER BY t.posted_on DESC, t.id"
        )
        if _group(row, configs) is Group.fatura
    ]


def statement_payments(con: sqlite3.Connection) -> set[int]:
    """Todo pagamento de fatura lido do extrato: ligado, à espera da fatura ou gasto único."""
    linked = con.execute(
        "SELECT t.id FROM transfer f JOIN [transaction] t ON t.id = f.out_transaction_id"
        f" WHERE f.kind = 'pagamento_fatura' AND t.external_namespace IN ({NAMESPACES_SQL})"
    )
    return {row["id"] for row in unlinked_payments(con)} | {row["id"] for row in linked}


def as_payment(row: sqlite3.Row, key: int) -> Payment:
    # A linha do arquivo novo ainda não é lançamento e o leitor de extrato só aceita conta BRL.
    currency = row["account_currency"] if "account_currency" in row.keys() else "BRL"
    return Payment(key, date.fromisoformat(row["posted_on"]), -row["amount_cents"], currency)


def list_payments(con: sqlite3.Connection, month: str | None = None) -> list[InvoicePayment]:
    rows = unlinked_payments(con)
    matches = match_payments(con, [as_payment(row, row["id"]) for row in rows]) if rows else {}
    return [
        InvoicePayment(
            leg=TransferLeg.model_validate(dict(row)),
            counts_as_expense=row["kind"] == "despesa",
            candidates=matches[row["id"]][0],
            certain=matches[row["id"]][1],
        )
        for row in rows
        if matches[row["id"]][0] and month in (None, row["competence_month"])
    ]


def confirm_payments(
    con: sqlite3.Connection, approved: Sequence[ApprovedPayment]
) -> list[TransferRef]:
    known = {item.leg.id: item for item in list_payments(con)}
    # Dois pagamentos do mesmo pedido disputam o que falta da fatura.
    paid: dict[_MonthKey, int] = defaultdict(int)
    result = []
    for item in approved:
        row = require_revision(con, "transaction", item.transaction_id, item.expected_revision)
        payment = known.get(item.transaction_id)
        target = next(
            (
                match
                for match in (payment.candidates if payment else [])
                if (match.account_id, match.competence_month)
                == (item.account_id, item.competence_month)
            ),
            None,
        )
        if target is None:
            raise api_error(409, "preview_stale", "A fatura ou o pagamento mudou. Confira de novo.")
        key = (item.account_id, item.competence_month)
        paid[key] -= row["amount_cents"]
        if paid[key] > target.remaining_cents:
            raise api_error(
                409,
                "invoice_excess",
                "O pagamento passa do que falta nesta fatura. Confira a escolha ou o total dela.",
            )
        card_leg = con.execute(
            "SELECT * FROM [transaction] t WHERE account_id = ? AND amount_cents = ?"
            " AND kind = 'transferencia' AND voided_at IS NULL"
            " AND ABS(julianday(posted_on) - julianday(?)) <= 3"
            " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id = t.id"
            " OR in_transaction_id = t.id)",
            (item.account_id, -row["amount_cents"], row["posted_on"]),
        ).fetchall()
        result.append(
            _link(
                con,
                row,
                item.account_id,
                invoice_id=_invoice(con, item.account_id, item.competence_month),
                # O cartão em OFX também traz o recebimento: com um só, o par se fecha aqui.
                other_leg=card_leg[0] if len(card_leg) == 1 else None,
            )
        )
    restore_undetailed(con)
    return result


def _invoice(con: sqlite3.Connection, account_id: int, month: str) -> int:
    """Cartão importado por OFX ou planilha tem as compras, mas não o documento da fatura."""
    found = fetch_one(
        con,
        "SELECT id FROM invoice WHERE account_id = ? AND competence_month = ?",
        account_id,
        month,
    )
    if found is not None:
        return int(found["id"])
    account = fetch_one(con, "SELECT closing_day, due_day FROM account WHERE id = ?", account_id)
    if account is None or account["closing_day"] is None or account["due_day"] is None:
        raise api_error(
            422,
            "card_cycle_missing",
            "Informe o fechamento e o vencimento do cartão em Contas antes de confirmar.",
        )
    created = create_invoice(
        con, InvoiceIn(account_id=account_id, competence_month=month), attach_unassigned=False
    )
    # Como na importação, o vínculo com a fatura não conta como edição do lançamento.
    con.execute(
        "UPDATE [transaction] SET invoice_id = ? WHERE account_id = ? AND competence_month = ?"
        " AND invoice_id IS NULL AND voided_at IS NULL",
        (created.id, account_id, month),
    )
    return created.id


# Desfazer a importação da fatura


def payments_left_without_detail(
    con: sqlite3.Connection, leaving: set[int], invoice_ids: Iterable[int]
) -> list[sqlite3.Row]:
    """Pagamentos do extrato ligados a faturas que perdem todas as compras com `leaving`."""
    result: list[sqlite3.Row] = []
    for invoice_id in sorted(set(invoice_ids)):
        items = con.execute(
            "SELECT id FROM [transaction] WHERE invoice_id = ? AND voided_at IS NULL"
            " AND kind <> 'transferencia'",
            (invoice_id,),
        )
        if any(item["id"] not in leaving for item in items):
            continue
        result += con.execute(
            "SELECT f.id, f.revision, f.in_transaction_id, t.competence_month FROM transfer f"
            " JOIN [transaction] t ON t.id = f.out_transaction_id"
            f" WHERE f.invoice_id = ? AND t.external_namespace IN ({NAMESPACES_SQL})"
            " ORDER BY f.id",
            (invoice_id,),
        ).fetchall()
    return result


def restore_undetailed(con: sqlite3.Connection) -> None:
    """Pagamento ainda sem vínculo e sem par certo com uma fatura completa volta a ser gasto único.

    Vale depois de tudo que tira uma fatura da frente dele: desfazer a importação, quitar por outro
    caminho ou mudar o total. Se outra fatura ainda puder ser a dele, a tela avisa.
    """
    payments = unlinked_payments(con)
    rows = [row for row in payments if row["kind"] == "transferencia"]
    if not rows:
        return
    matches = match_payments(con, [as_payment(row, row["id"]) for row in payments])
    rows = [row for row in rows if not matches[row["id"]][1]]
    if not rows:
        return
    category_id = undetailed_category(con)
    open_months(con, {row["competence_month"] for row in rows})
    for row in rows:
        con.execute(
            "UPDATE [transaction] SET kind = 'despesa', category_id = ?, category_source = ?,"
            " revision = revision + 1, updated_at = ? WHERE id = ?",
            (category_id, "manual" if category_id else None, now_iso(), row["id"]),
        )
        con.execute(
            "UPDATE import_row SET after_revision = after_revision + 1"
            " WHERE transaction_id = ? AND effect = 'criar' AND after_revision = ?",
            (row["id"], row["revision"]),
        )


def undetailed_category(con: sqlite3.Connection) -> int | None:
    """A categoria "Fatura sem detalhe", criada no primeiro uso. Arquivada, repetida ou de outro
    tipo, a pessoa já decidiu sobre ela: nada de criar outra."""
    found = [
        row
        for row in con.execute("SELECT id, name, type, archived_at FROM category")
        if fold(row["name"]) == fold(UNDETAILED_INVOICE)
    ]
    if not found:
        return create_category(
            con, CategoryIn(name=UNDETAILED_INVOICE, type=CategoryType.despesa)
        ).id
    usable = [r["id"] for r in found if r["type"] == "despesa" and r["archived_at"] is None]
    return usable[0] if len(usable) == 1 else None
