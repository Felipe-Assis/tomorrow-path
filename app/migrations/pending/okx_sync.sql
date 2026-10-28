-- Cursores e eventos normalizados da API; os três segredos ficam somente no cofre.
CREATE TABLE okx_connection (
    id INTEGER PRIMARY KEY CHECK (id=1),
    account_id INTEGER NOT NULL REFERENCES account(id),
    enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
    revision INTEGER NOT NULL DEFAULT 1,
    last_success_at TEXT,
    last_attempt_at TEXT,
    funding_ts TEXT,
    fills_id TEXT,
    history_gap_start TEXT,
    history_gap_end TEXT,
    error_code TEXT,
    warnings_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(warnings_json))
);
ALTER TABLE position ADD COLUMN value_source TEXT;
CREATE TABLE okx_api_event (
    account_id INTEGER NOT NULL REFERENCES account(id),
    source TEXT NOT NULL CHECK (source IN ('funding','deposits','withdrawals','fills')),
    external_id TEXT NOT NULL,
    ts TEXT NOT NULL,
    symbol TEXT,
    quantity TEXT,
    kind TEXT NOT NULL,
    amount_cents INTEGER,
    PRIMARY KEY (account_id,source,external_id)
);
