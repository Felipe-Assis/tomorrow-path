-- X-14: cotação da CoinGecko para cripto sem par na OKX. Só `price.source` aceita o valor novo;
-- `asset.price_source` não muda, porque a escolha da fonte é decidida pelo job.
CREATE TABLE price_coingecko (
    asset_id INTEGER NOT NULL REFERENCES asset(id),
    date TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('b3-consolidado','drivewealth-extrato','okx','tiingo','bcb','manual','alpha-vantage','coingecko')),
    price TEXT NOT NULL CHECK(typeof(price) = 'text'),
    currency TEXT NOT NULL CHECK(currency IN ('BRL','USD','USDT')),
    fetched_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY(asset_id,date,source)
);
INSERT INTO price_coingecko SELECT * FROM price;
DROP TABLE price;
ALTER TABLE price_coingecko RENAME TO price;
INSERT INTO integration_state(name,status) VALUES ('coingecko','desligada');
