ALTER TABLE settings ADD COLUMN weather_enabled INTEGER NOT NULL DEFAULT 1 CHECK (weather_enabled IN (0,1));
CREATE TABLE weather_cache (
    id INTEGER PRIMARY KEY CHECK (id=1),
    provider TEXT CHECK (provider IN ('open_meteo','met_norway')),
    payload TEXT CHECK (payload IS NULL OR json_valid(payload)),
    fetched_at TEXT,
    last_attempt_at TEXT
);
INSERT INTO weather_cache(id) VALUES (1);
INSERT INTO integration_state(name,status) VALUES ('weather','atrasada');
