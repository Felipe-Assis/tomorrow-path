CREATE TABLE benchmark_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1))
);
INSERT INTO benchmark_config(id) VALUES (1);

CREATE TABLE sgs_rate (
    series INTEGER NOT NULL CHECK (series IN (12, 433)),
    on_date TEXT NOT NULL,
    pct TEXT NOT NULL CHECK (typeof(pct) = 'text'),
    fetched_at TEXT NOT NULL,
    PRIMARY KEY (series, on_date)
);
-- Cobertura confirmada é separada da tentativa: uma falha não apaga o histórico.
CREATE TABLE sgs_sync (
    series INTEGER PRIMARY KEY CHECK (series IN (12, 433)),
    start_on TEXT,
    end_on TEXT,
    attempted_day TEXT
);
INSERT INTO sgs_sync(series) VALUES (12), (433);
INSERT INTO integration_state(name, status) VALUES
    ('sgs_cdi', 'desligada'), ('sgs_ipca', 'desligada');
