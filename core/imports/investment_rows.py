"""`InvestmentRow`: o contrato entre os leitores de investimentos e a importação.

Consumido por 1.14 (Relatório Consolidado da B3), 1.15 (CSVs da OKX) e V-8 (extrato da
DriveWealth). O leitor entrega o que o arquivo diz, já em texto decimal com ponto e em centavos
inteiros de real, sem decidir duplicata nem ID de banco: o ativo vai por referência
(`AssetRef`, mercado e símbolo) e o serviço resolve ou cria o `asset`.

Três linhas (ADR-11 itens 3, 4 e 8): `PositionRow` (foto datada), `MovementRow`
(movimentação com tipo fechado) e `PriceRow` (cotação de fechamento). Ativo `futuro` ou
`direito` é recusado aqui, para o leitor avisar na prévia em vez de gravar.

Sinal de `amount_cents`: positivo quando o real entra no investimento (depósito, aplicação,
compra, rendimento), negativo quando sai (saque, resgate, venda, taxa, imposto). Valor em
reais ausente fica `None` e sem `brl_quality`, nunca zero.
"""

from dataclasses import dataclass
from datetime import date

from core.investments.decimals import optional_decimal_text
from core.investments.types import (
    AssetKind,
    BrlQuality,
    FxSource,
    Market,
    MovementKind,
    PositionOrigin,
    PositionQuality,
    PriceSource,
    QuoteCurrency,
    Situation,
    Venue,
)
from core.investments.valuation import FX_FOR_CURRENCY, FxQuote
from core.money.cents import ensure_cents

REFUSED_KINDS = frozenset({AssetKind.futuro, AssetKind.direito})
POSITIVE_KINDS = frozenset(
    {
        MovementKind.entrada_de_dinheiro,
        MovementKind.compra,
        MovementKind.rendimento,
        MovementKind.airdrop,
    }
)
NEGATIVE_KINDS = frozenset(
    {
        MovementKind.retirada,
        MovementKind.venda,
        MovementKind.vencimento,
        MovementKind.imposto_retido,
        MovementKind.taxa,
    }
)


@dataclass(frozen=True, slots=True)
class AssetRef:
    name: str
    kind: AssetKind
    market: Market
    quote_currency: QuoteCurrency
    price_source: PriceSource
    symbol: str | None = None
    issuer: str | None = None
    indexer: str | None = None
    maturity_on: date | None = None
    contracted_rate: str | None = None

    def __post_init__(self) -> None:
        if not self.name.strip():
            raise ValueError("Ativo sem nome.")
        if self.symbol is not None and not self.symbol.strip():
            raise ValueError("Símbolo vazio: use None.")
        if self.price_source is PriceSource.manual:
            raise ValueError("A fonte de cotação do ativo não pode ser manual.")


def _refuse_kind(asset: AssetRef | None) -> None:
    if asset is not None and asset.kind in REFUSED_KINDS:
        raise ValueError(f"Ativo do tipo {asset.kind} não entra na carteira; avise na prévia.")


def _check_fx(asset: AssetRef | None, fx: FxQuote | None) -> None:
    if fx is None or asset is None:
        return
    # A taxa efetiva da remessa vale para qualquer moeda estrangeira (R12 §8.5, regra 1).
    expected = FX_FOR_CURRENCY.get(asset.quote_currency)
    if expected is None or fx.source not in (expected, FxSource.remessa):
        raise ValueError(f"Câmbio {fx.source} não serve para {asset.quote_currency}.")


@dataclass(frozen=True, slots=True)
class PositionRow:
    asset: AssetRef
    as_of: date
    quantity: str | None = None
    value_native: str | None = None
    value_cents: int | None = None
    applied_cents: int | None = None
    venue: Venue = Venue.none
    situation: Situation = Situation.none
    origin: PositionOrigin = PositionOrigin.arquivo
    quality: PositionQuality = PositionQuality.medida
    fx: FxQuote | None = None

    def __post_init__(self) -> None:
        _refuse_kind(self.asset)
        optional_decimal_text(self.quantity, "Quantidade")
        optional_decimal_text(self.value_native, "Valor na moeda do ativo")
        if self.value_cents is not None:
            ensure_cents(self.value_cents)
        if self.applied_cents is not None:
            ensure_cents(self.applied_cents)
        _check_fx(self.asset, self.fx)


@dataclass(frozen=True, slots=True)
class MovementRow:
    kind: MovementKind
    posted_on: date
    asset: AssetRef | None = None
    quantity: str | None = None
    amount_cents: int | None = None
    brl_quality: BrlQuality | None = None
    native_amount: str | None = None
    native_currency: QuoteCurrency | None = None
    fee_cents: int | None = None
    fx: FxQuote | None = None
    external_id: str | None = None
    description: str | None = None

    def __post_init__(self) -> None:
        _refuse_kind(self.asset)
        optional_decimal_text(self.quantity, "Quantidade")
        optional_decimal_text(self.native_amount, "Valor original")
        if (self.amount_cents is None) != (self.brl_quality is None):
            raise ValueError("Valor em reais exige a qualidade (medido ou estimado), e vice-versa.")
        if self.amount_cents is not None:
            ensure_cents(self.amount_cents)
            if self.kind in POSITIVE_KINDS and self.amount_cents < 0:
                raise ValueError("Esse tipo de movimentação entra no investimento: valor positivo.")
            if self.kind in NEGATIVE_KINDS and self.amount_cents > 0:
                raise ValueError("Esse tipo de movimentação sai do investimento: valor negativo.")
        if self.fee_cents is not None:
            ensure_cents(self.fee_cents)
        if (self.native_amount is None) != (self.native_currency is None):
            raise ValueError("Valor original exige moeda, e vice-versa.")
        if self.external_id is not None and not isinstance(self.external_id, str):
            raise TypeError("ID externo é texto: nunca converta para número.")
        if self.external_id is not None and not self.external_id.strip():
            raise ValueError("ID externo não pode ser vazio.")
        _check_fx(self.asset, self.fx)

    @property
    def has_brl(self) -> bool:
        return self.amount_cents is not None


@dataclass(frozen=True, slots=True)
class PriceRow:
    asset: AssetRef
    date: date
    price: str
    currency: QuoteCurrency
    source: PriceSource

    def __post_init__(self) -> None:
        _refuse_kind(self.asset)
        if not isinstance(self.price, str):
            raise TypeError("Cotação precisa ser texto decimal, nunca número de ponto flutuante.")
        optional_decimal_text(self.price, "Cotação")
        if self.currency != self.asset.quote_currency:
            raise ValueError("A moeda da cotação difere da moeda do ativo.")
        if self.source is PriceSource.nenhuma:
            raise ValueError("Cotação precisa de fonte.")


InvestmentRow = PositionRow | MovementRow | PriceRow
