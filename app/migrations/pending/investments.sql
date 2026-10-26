-- Modelo de investimentos (WP 1.13): ADR-11 itens 2 a 4, 8 e 12, com os ajustes de 26/10/2026
-- (seção "Ajustes" do ADR-11); R12 §4.1 e §8.5; R15 §6.3 e §10.5.
-- Real em centavos inteiros; quantidade, cotação, câmbio e valor na moeda do ativo em texto
-- decimal (só o real tem unidade menor fixa: USDT não tem). Valor ausente é NULL, nunca zero.
-- Cadastros referenciados são arquivados, nunca apagados.

CREATE TABLE asset (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) > 0),
    -- futuro e direito existem só para o leitor recusar com aviso (ADR-11 item 2).
    kind TEXT NOT NULL CHECK (kind IN ('acao', 'fii', 'etf', 'reit', 'tesouro', 'renda_fixa',
        'cripto', 'moeda', 'outro', 'futuro', 'direito')),
    market TEXT NOT NULL CHECK (market IN ('b3', 'eua', 'okx', 'nenhum')),
    -- Código de negociação, símbolo da cripto ou ISIN do Tesouro; nulo em lote de renda fixa.
    symbol TEXT CHECK (symbol IS NULL OR length(symbol) > 0),
    quote_currency TEXT NOT NULL CHECK (quote_currency IN ('BRL', 'USD', 'USDT')),
    price_source TEXT NOT NULL CHECK (price_source IN ('b3-consolidado', 'drivewealth-extrato',
        'okx', 'tiingo', 'bcb', 'nenhuma')),
    -- O ativo cujo preço vale para este, 1 para 1 (BETH -> ETH, OKSOL -> SOL).
    price_asset_id INTEGER REFERENCES asset(id),
    issuer TEXT,
    indexer TEXT,
    maturity_on TEXT,
    -- Taxa contratada é texto descritivo ("100% do CDI"), nunca rentabilidade medida.
    contracted_rate TEXT,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (price_asset_id IS NULL OR price_asset_id <> id)
);
CREATE UNIQUE INDEX asset_symbol_active ON asset(market, symbol)
    WHERE symbol IS NOT NULL AND archived_at IS NULL;

-- Pares de câmbio como ativos do tipo moeda (R12 §4.1): PTAX de venda (bcb) e USDT-BRL (okx).
INSERT INTO asset(name, kind, market, symbol, quote_currency, price_source) VALUES
    ('Dólar (PTAX de venda)', 'moeda', 'nenhum', 'USD', 'BRL', 'bcb'),
    ('USDT em reais', 'moeda', 'okx', 'USDT', 'BRL', 'okx');

-- Foto datada e append-only. A atual é a mais recente de cada par conta-ativo, somando
-- venue e situation. Posição informada (arquivo, manual, api) vence a calculada.
CREATE TABLE position (
    account_id INTEGER NOT NULL REFERENCES account(id),
    asset_id INTEGER NOT NULL REFERENCES asset(id),
    as_of TEXT NOT NULL,
    -- Lugar dentro da OKX; vazio fora dela.
    venue TEXT NOT NULL DEFAULT '' CHECK (venue IN ('', 'trading', 'funding', 'earn')),
    -- Parte livre, emprestada ou em staking do mesmo ativo na mesma data; vazio quando não há.
    situation TEXT NOT NULL DEFAULT ''
        CHECK (situation IN ('', 'livre', 'emprestada', 'staking')),
    quantity TEXT CHECK (quantity IS NULL OR typeof(quantity) = 'text'),
    value_native TEXT CHECK (value_native IS NULL OR typeof(value_native) = 'text'),
    value_cents INTEGER CHECK (value_cents IS NULL OR typeof(value_cents) = 'integer'),
    -- Valor aplicado informado pelo arquivo (Tesouro Direto), guardado à parte (R15 §6.2).
    applied_cents INTEGER CHECK (applied_cents IS NULL OR typeof(applied_cents) = 'integer'),
    fx_rate TEXT CHECK (fx_rate IS NULL OR typeof(fx_rate) = 'text'),
    fx_source TEXT CHECK (fx_source IS NULL OR fx_source IN ('ptax', 'usdt-brl', 'remessa')),
    fx_date TEXT,
    origin TEXT NOT NULL CHECK (origin IN ('arquivo', 'manual', 'api', 'calculada')),
    quality TEXT NOT NULL CHECK (quality IN ('medida', 'estimada', 'desconhecida')),
    -- Lote de origem (arquivo e mês); reimportar o mesmo lote substitui (ADR-11 item 10).
    batch_key TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (account_id, asset_id, as_of, venue, situation),
    CHECK ((fx_rate IS NULL) = (fx_source IS NULL) AND (fx_rate IS NULL) = (fx_date IS NULL))
);
CREATE INDEX position_asset ON position(asset_id);
CREATE INDEX position_batch ON position(batch_key);

CREATE TABLE investment_movement (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    asset_id INTEGER REFERENCES asset(id),
    posted_on TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('entrada_de_dinheiro', 'retirada', 'compra', 'venda',
        'conversao', 'rendimento', 'imposto_retido', 'taxa', 'vencimento', 'cambio', 'evento',
        'aplicacao_interna')),
    description TEXT,
    quantity TEXT CHECK (quantity IS NULL OR typeof(quantity) = 'text'),
    -- Real que entrou (+) ou saiu (-) de verdade; ausente fica nulo e marcado, nunca zero.
    amount_cents INTEGER CHECK (amount_cents IS NULL OR typeof(amount_cents) = 'integer'),
    native_amount TEXT CHECK (native_amount IS NULL OR typeof(native_amount) = 'text'),
    native_currency TEXT CHECK (native_currency IS NULL OR native_currency IN ('BRL', 'USD', 'USDT')),
    fee_cents INTEGER CHECK (fee_cents IS NULL OR typeof(fee_cents) = 'integer'),
    fx_rate TEXT CHECK (fx_rate IS NULL OR typeof(fx_rate) = 'text'),
    fx_source TEXT CHECK (fx_source IS NULL OR fx_source IN ('ptax', 'usdt-brl', 'remessa')),
    fx_date TEXT,
    brl_quality TEXT CHECK (brl_quality IS NULL OR brl_quality IN ('medido', 'estimado')),
    -- imposto_retido liga-se ao provento do mesmo dia e ativo (ADR-11 item 4).
    linked_movement_id INTEGER REFERENCES investment_movement(id),
    -- Aplicação, resgate e remessa são transferência (ADR-11 item 7).
    transfer_id INTEGER REFERENCES transfer(id),
    external_namespace TEXT,
    external_id TEXT,
    batch_key TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CHECK ((native_amount IS NULL) = (native_currency IS NULL)),
    CHECK ((fx_rate IS NULL) = (fx_source IS NULL) AND (fx_rate IS NULL) = (fx_date IS NULL)),
    CHECK ((amount_cents IS NULL) = (brl_quality IS NULL)),
    CHECK (external_id IS NULL OR (external_namespace IS NOT NULL
        AND length(trim(external_namespace)) > 0 AND length(trim(external_id)) > 0)),
    CHECK (linked_movement_id IS NULL OR linked_movement_id <> id)
);
CREATE UNIQUE INDEX investment_movement_external
    ON investment_movement(account_id, external_namespace, external_id)
    WHERE external_id IS NOT NULL;
CREATE INDEX investment_movement_account_date ON investment_movement(account_id, posted_on);
CREATE INDEX investment_movement_asset ON investment_movement(asset_id);
CREATE INDEX investment_movement_batch ON investment_movement(batch_key);

-- Cotação uma por dia, de fechamento (ADR-11 item 8).
CREATE TABLE price (
    asset_id INTEGER NOT NULL REFERENCES asset(id),
    date TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('b3-consolidado', 'drivewealth-extrato', 'okx',
        'tiingo', 'bcb', 'manual')),
    price TEXT NOT NULL CHECK (typeof(price) = 'text'),
    currency TEXT NOT NULL CHECK (currency IN ('BRL', 'USD', 'USDT')),
    fetched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (asset_id, date, source)
);
