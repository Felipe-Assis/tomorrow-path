"""Enums de domínio do dinheiro (03-arquitetura §4.1). Os valores são os gravados no SQLite."""

from enum import StrEnum


class AccountKind(StrEnum):
    corrente = "corrente"
    cartao = "cartao"
    carteira = "carteira"
    investimento = "investimento"


class Currency(StrEnum):
    BRL = "BRL"
    USD = "USD"


class CategoryType(StrEnum):
    receita = "receita"
    despesa = "despesa"


class CategorySource(StrEnum):
    regra = "regra"
    manual = "manual"


class TransactionKind(StrEnum):
    receita = "receita"
    despesa = "despesa"
    estorno = "estorno"
    transferencia = "transferencia"


class ReviewState(StrEnum):
    pendente = "pendente"
    revisado = "revisado"


class Source(StrEnum):
    ofx = "ofx"
    csv = "csv"
    xlsx = "xlsx"
    pdf = "pdf"
    api = "api"
    manual = "manual"


class ExchangeRateSource(StrEnum):
    informada = "informada"
    inferida = "inferida"


class IofMode(StrEnum):
    separate = "separate"
    included = "included"
