"""Leitor restrito ao layout textual da fatura Inter validado em novembro de 2026."""

import re
from dataclasses import replace
from datetime import date

from core.imports.normalized import NormalizedRow, normalize_description
from core.imports.pdf import ImportBatch, PdfReadError
from core.imports.pdf.card_statement import CardStatementMetadata, StatementPayment
from core.money.types import TransactionKind

_MONEY = r"(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+),[0-9]{2}"
_DATE = r"([0-9]{2}) de ([a-zç]{3})\. ([0-9]{4})"
_ROW = re.compile(rf"{_DATE} (.+?) - (\+ )?R\$ ({_MONEY})")
# O Pix no crédito imprime o favorecido; nas demais linhas a coluna Beneficiário traz "-".
_PIX_ROW = re.compile(rf"{_DATE} (PIX CRED .+?) (\+ )?R\$ ({_MONEY})")
_MONTHS = dict(
    zip("jan fev mar abr mai jun jul ago set out nov dez".split(), range(1, 13), strict=True)
)
_HEADER = "Data Movimentação Beneficiário Valor"
_CARD = r"[0-9]{4}\*{4}[0-9]{4}"
_PAGE_SUMMARY = re.compile(rf"{_CARD} [0-9]{{2}}/[0-9]{{2}}/[0-9]{{4}} R\$ {_MONEY}")
_HOLDER_NAME = re.compile(r"[^\W\d_]+(?:[ .'’-][^\W\d_]+)*\.?")
_INSTALLMENT = re.compile(r"\(Parcela ([0-9]{2}) de ([0-9]{2})\)")


def _cents(value: str) -> int:
    if not re.fullmatch(_MONEY, value):
        raise ValueError("money")
    return int(value.replace(".", "").replace(",", ""))


def _iso_date(value: str) -> date:
    day, month, year = value.split("/")
    return date(int(year), int(month), int(day))


def _metadata(lines: list[str]) -> tuple[int, date, str | None, date | None]:
    # Só o resumo atual fornece datas; o corte da próxima fatura fica de fora.
    summary = lines[: lines.index("Despesas da fatura")]
    due_index = summary.index("Data de Vencimento")
    due_dates = re.findall(
        r"\b[0-9]{2}/[0-9]{2}/[0-9]{4}\b", " ".join(summary[due_index + 1 : due_index + 4])
    )
    if not due_dates:
        raise ValueError("due")
    totals = [
        m[1] for line in summary if (m := re.fullmatch(rf"Fatura atual R\$ ({_MONEY})", line))
    ]
    total_index = summary.index("Total da sua fatura") + 1
    summary_totals = []
    while total_index < len(summary) and re.fullmatch(rf"R\$ {_MONEY}", summary[total_index]):
        summary_totals.append(summary[total_index].removeprefix("R$ "))
        total_index += 1
    if not summary_totals:
        raise ValueError("total")
    # A extração das duas colunas pode colocar o limite antes do total da fatura.
    totals.append(summary_totals[-1])
    if len(set(totals)) != 1:
        raise PdfReadError("total_divergente")
    competence = [
        line.removeprefix("Competência: ") for line in summary if line.startswith("Competência: ")
    ]
    closing = [
        line.removeprefix("Data de fechamento: ")
        for line in summary
        if line.startswith("Data de fechamento: ")
    ]
    if len(competence) > 1 or len(closing) > 1:
        raise ValueError("dates")
    if competence:
        date.fromisoformat(competence[0] + "-01")
    return (
        _cents(totals[0]),
        _iso_date(due_dates[0]),
        competence[0] if competence else None,
        _iso_date(closing[0]) if closing else None,
    )


def _row(line: str) -> NormalizedRow | StatementPayment:
    match = _ROW.fullmatch(line) or _PIX_ROW.fullmatch(line)
    if match is None:
        raise ValueError("row")
    day, month, year, description, credit, value = match.groups()
    posted_on = date(int(year), _MONTHS[month], int(day))
    amount = _cents(value)
    if description == "PAGTO DEBITO AUTOMATICO":
        if not credit or not amount:
            raise ValueError("payment")
        return StatementPayment(posted_on, amount)
    installment = _INSTALLMENT.search(description)
    if "Parcela" in description and installment is None:
        raise ValueError("installment")
    return NormalizedRow(
        posted_on=posted_on,
        amount_cents=amount if credit else -amount,
        description_original=description,
        description_normalized=normalize_description(description),
        kind=TransactionKind.estorno if credit else TransactionKind.despesa,
        installment_number=int(installment[1]) if installment else None,
        installment_total=int(installment[2]) if installment else None,
    )


def _parse(text: str) -> ImportBatch:
    lines = [" ".join(line.split()) for line in text.splitlines() if line.strip()]
    if not lines or lines[0] != "Resumo da fatura" or _HEADER not in lines:
        raise ValueError("layout")
    total, due, competence, closes = _metadata(lines)
    rows: list[NormalizedRow] = []
    payments: list[StatementPayment] = []
    active = False
    ready = False
    future = False
    pending = ""
    foreign_ready = False
    for index, line in enumerate(lines):
        if line == "Próxima fatura":
            if pending:
                raise ValueError("incomplete row")
            future = True
        if future:
            continue
        if line == "Despesas da fatura":
            active, ready = True, False
            continue
        if not active:
            continue
        if line == _HEADER:
            ready = True
            continue
        if (
            _PAGE_SUMMARY.fullmatch(line)
            or (
                _HOLDER_NAME.fullmatch(line)
                and index + 1 < len(lines)
                and _PAGE_SUMMARY.fullmatch(lines[index + 1])
            )
            or (
                re.fullmatch(rf"{_HOLDER_NAME.pattern} {_CARD}", line)
                and index + 1 < len(lines)
                and lines[index + 1] == _HEADER
            )
            or re.fullmatch(rf"Total .+ {_CARD} R\$ {_MONEY}", line)
        ):
            continue
        if not ready:
            raise ValueError("header")
        if line.startswith("Valor e símbolo da moeda de origem:"):
            match = re.fullmatch(
                rf"Valor e símbolo da moeda de origem: ({_MONEY}) ([A-Z]{{3}})", line
            )
            if (
                match is None
                or not rows
                or rows[-1].original_currency is not None
                or not foreign_ready
            ):
                raise ValueError("currency")
            row = rows[-1]
            rows[-1] = replace(
                row,
                original_currency=match[2],
                original_scale=2,
                original_minor_units=_cents(match[1]) * (1 if row.amount_cents > 0 else -1),
            )
            continue
        if line.startswith("Valor em dólar"):
            if not foreign_ready or rows[-1].original_currency is None:
                raise ValueError("dollar")
            if not re.fullmatch(rf"Valor em dólar .+?: \$ {_MONEY}", line):
                raise ValueError("dollar")
            continue
        if line.startswith("Cotação"):
            match = re.fullmatch(r"Cotação .+?: R\$ ([0-9]+,[0-9]{4})", line)
            if match is None or not foreign_ready or rows[-1].original_currency is None:
                raise ValueError("rate")
            rows[-1] = replace(rows[-1], exchange_rate_decimal=match[1].replace(",", "."))
            foreign_ready = False
            continue
        if re.match(r"[0-9]{2} de ", line):
            if pending:
                raise ValueError("incomplete row")
            pending = line
        elif pending:
            pending += " " + line
        else:
            # Até valores sem data são erro: a soma, sozinha, não detecta perdas compensadas.
            raise ValueError("unknown current line")
        if "R$" in pending:
            parsed = _row(pending)
            if isinstance(parsed, StatementPayment):
                payments.append(parsed)
                foreign_ready = False
            else:
                rows.append(parsed)
                foreign_ready = True
            pending = ""
    if pending or not rows:
        raise ValueError("empty or incomplete")
    parsed_total = -sum(row.amount_cents for row in rows)
    if parsed_total != total:
        raise PdfReadError("total_divergente")
    return ImportBatch(
        rows=tuple(rows),
        namespace="pdf:inter:card",
        parser_version="inter-card-v1",
        card_statement=CardStatementMetadata(
            bank="inter",
            competence_month=competence,
            closes_on=closes,
            due_on=due,
            informed_total_cents=total,
            parsed_total_cents=parsed_total,
            difference_cents=0,
            previous_payments=tuple(payments),
        ),
    )


def parse_text(text: str) -> ImportBatch:
    try:
        return _parse(text)
    except PdfReadError:
        raise
    except (ValueError, KeyError, IndexError, TypeError):
        # Não incluir linhas privadas nas exceções ou nos logs.
        raise PdfReadError("pdf_layout_unknown") from None
