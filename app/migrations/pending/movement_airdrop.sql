-- Airdrop ganha tipo próprio (ADR-11, ajuste 5 de 28/10/2026). O CHECK de `kind` é fechado,
-- então a tabela é reconstruída com as mesmas colunas, restrições e índices.
CREATE TABLE investment_movement_new (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    asset_id INTEGER REFERENCES asset(id),
    posted_on TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('entrada_de_dinheiro', 'retirada', 'compra', 'venda',
        'conversao', 'rendimento', 'imposto_retido', 'taxa', 'vencimento', 'cambio', 'evento',
        'aplicacao_interna', 'airdrop')),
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
-- No CSV de Funding, o leitor gravava `Received` como rendimento com o ID da própria linha;
-- o rendimento de staking sempre teve o ID `yield:<dia>:<moeda>`.
INSERT INTO investment_movement_new (
    id, account_id, asset_id, posted_on, kind, description, quantity, amount_cents,
    native_amount, native_currency, fee_cents, fx_rate, fx_source, fx_date, brl_quality,
    linked_movement_id, transfer_id, external_namespace, external_id, batch_key, created_at)
SELECT
    id, account_id, asset_id, posted_on,
    CASE WHEN kind = 'rendimento' AND external_namespace = 'okx:csv:funding'
        AND external_id NOT LIKE 'yield:%' THEN 'airdrop' ELSE kind END,
    description, quantity, amount_cents,
    native_amount, native_currency, fee_cents, fx_rate, fx_source, fx_date, brl_quality,
    linked_movement_id, transfer_id, external_namespace, external_id, batch_key, created_at
FROM investment_movement;
DROP TABLE investment_movement;
ALTER TABLE investment_movement_new RENAME TO investment_movement;
CREATE UNIQUE INDEX investment_movement_external
    ON investment_movement(account_id, external_namespace, external_id)
    WHERE external_id IS NOT NULL;
CREATE INDEX investment_movement_account_date ON investment_movement(account_id, posted_on);
CREATE INDEX investment_movement_asset ON investment_movement(asset_id);
CREATE INDEX investment_movement_batch ON investment_movement(batch_key);
