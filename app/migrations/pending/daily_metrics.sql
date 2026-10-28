-- WP X-3: passos e frequência cardíaca de repouso do Gadgetbridge (R11 §6.4). Desligado por padrão;
-- a tabela só recebe linhas com a opção ligada. Um número por dia e tipo, sem meta.
ALTER TABLE settings ADD COLUMN daily_metrics_enabled INTEGER NOT NULL DEFAULT 0 CHECK (daily_metrics_enabled IN (0,1));

CREATE TABLE daily_metric (
    local_date TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('passos','fc_repouso')),
    value INTEGER NOT NULL CHECK (value > 0),
    source TEXT NOT NULL CHECK (source IN ('gadgetbridge')),
    PRIMARY KEY (local_date, kind, source)
) WITHOUT ROWID;
