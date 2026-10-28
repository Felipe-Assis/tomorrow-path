-- V-9: preferência sem segredo e limite diário inclusive quando a fonte falha.
CREATE TABLE quote_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    fallback_enabled INTEGER NOT NULL DEFAULT 0 CHECK (fallback_enabled IN (0, 1))
);
INSERT INTO quote_config(id) VALUES(1);
CREATE TABLE quote_attempt (
    provider TEXT NOT NULL CHECK (provider IN ('tiingo', 'ptax', 'alpha_vantage')),
    asset_id INTEGER NOT NULL REFERENCES asset(id),
    day TEXT NOT NULL,
    PRIMARY KEY(provider, asset_id, day)
);
INSERT INTO integration_state(name,status) VALUES ('tiingo','desligada'),('ptax','desligada'),('alpha_vantage','desligada');

CREATE TABLE price_quotes (
    asset_id INTEGER NOT NULL REFERENCES asset(id),
    date TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('b3-consolidado','drivewealth-extrato','okx','tiingo','bcb','manual','alpha-vantage')),
    price TEXT NOT NULL CHECK(typeof(price) = 'text'),
    currency TEXT NOT NULL CHECK(currency IN ('BRL','USD','USDT')),
    fetched_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY(asset_id,date,source)
);
INSERT INTO price_quotes SELECT * FROM price;
DROP TABLE price;
ALTER TABLE price_quotes RENAME TO price;
