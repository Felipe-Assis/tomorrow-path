"""Enums de domínio dos investimentos (ADR-11 itens 2 a 4, 6 e 8).

Os valores são os gravados no SQLite.
"""

from enum import StrEnum


class AssetKind(StrEnum):
    acao = "acao"
    fii = "fii"
    etf = "etf"
    reit = "reit"
    tesouro = "tesouro"
    renda_fixa = "renda_fixa"
    cripto = "cripto"
    moeda = "moeda"
    outro = "outro"
    # Só para o leitor recusar com aviso; nunca entram na carteira.
    futuro = "futuro"
    direito = "direito"


class Market(StrEnum):
    b3 = "b3"
    eua = "eua"
    okx = "okx"
    nenhum = "nenhum"


class QuoteCurrency(StrEnum):
    BRL = "BRL"
    USD = "USD"
    USDT = "USDT"


class PriceSource(StrEnum):
    """Fonte de cotação do ativo (ADR-11 item 2) e de uma cotação gravada (item 8)."""

    b3_consolidado = "b3-consolidado"
    drivewealth_extrato = "drivewealth-extrato"
    okx = "okx"
    tiingo = "tiingo"
    alpha_vantage = "alpha-vantage"
    coingecko = "coingecko"
    bcb = "bcb"
    # Só em `asset.price_source`: renda fixa e Tesouro não têm cotação.
    nenhuma = "nenhuma"
    # Só em `price.source`: PTAX e saldo digitados no MVP (ajuste de 26/10/2026 do ADR-11).
    manual = "manual"


class Venue(StrEnum):
    none = ""
    trading = "trading"
    funding = "funding"
    earn = "earn"


class Situation(StrEnum):
    none = ""
    livre = "livre"
    emprestada = "emprestada"
    staking = "staking"


class PositionOrigin(StrEnum):
    arquivo = "arquivo"
    manual = "manual"
    api = "api"
    calculada = "calculada"


class PositionQuality(StrEnum):
    medida = "medida"
    estimada = "estimada"
    desconhecida = "desconhecida"


class MovementKind(StrEnum):
    entrada_de_dinheiro = "entrada_de_dinheiro"
    retirada = "retirada"
    compra = "compra"
    venda = "venda"
    conversao = "conversao"
    rendimento = "rendimento"
    imposto_retido = "imposto_retido"
    taxa = "taxa"
    vencimento = "vencimento"
    cambio = "cambio"
    evento = "evento"
    aplicacao_interna = "aplicacao_interna"
    # Moeda recebida sem aporte: fica fora do guardado e do rendimento de staking.
    airdrop = "airdrop"


class FxSource(StrEnum):
    ptax = "ptax"
    usdt_brl = "usdt-brl"
    remessa = "remessa"


class BrlQuality(StrEnum):
    medido = "medido"
    estimado = "estimado"


class GuardadoBasis(StrEnum):
    """Como o guardado é medido (ADR-11 item 5): pelo dinheiro que entrou e saiu ou, na B3,
    pelas compras, vendas e resgates do arquivo, porque a B3 não vê o dinheiro sair do banco."""

    fluxo = "fluxo"
    negociacao = "negociacao"
