-- WP X-3: passos e frequência cardíaca de repouso do Gadgetbridge (R11 §6.4). Desligado por padrão;
-- a tabela só recebe linhas com a opção ligada. Um número por dia e tipo, sem meta.
ALTER TABLE settings ADD COLUMN daily_metrics_enabled INTEGER NOT NULL DEFAULT 0 CHECK (daily_metrics_enabled IN (0,1));

-- Números que o lote substituiu ou retirou; desfazer o lote os devolve (como `replaced`, nas noites).
ALTER TABLE sleep_import_batch ADD COLUMN replaced_metrics TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(replaced_metrics));

-- Dia local em que o arquivo foi avaliado. O dia corrente fica de fora dos números; quando a data
-- passa, o mesmo arquivo precisa ser lido de novo para que esse dia entre.
ALTER TABLE band_import_state ADD COLUMN metrics_day TEXT;

CREATE TABLE daily_metric (
    local_date TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('passos','fc_repouso')),
    value INTEGER NOT NULL CHECK (value > 0),
    source TEXT NOT NULL CHECK (source IN ('gadgetbridge')),
    -- Aparelho do número: trocar a escolha não mistura medidas do aparelho anterior.
    device_id INTEGER NOT NULL,
    import_batch_id INTEGER NOT NULL REFERENCES sleep_import_batch(id),
    PRIMARY KEY (local_date, kind, source)
) WITHOUT ROWID;
