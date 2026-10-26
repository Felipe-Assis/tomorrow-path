-- WP 2.11: estende o singleton sem substituir preferências existentes.
ALTER TABLE settings ADD COLUMN sleep_enabled INTEGER NOT NULL DEFAULT 0 CHECK (sleep_enabled IN (0,1));
ALTER TABLE settings ADD COLUMN sleep_window TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(sleep_window));
ALTER TABLE settings ADD COLUMN day_window TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(day_window));
ALTER TABLE settings ADD COLUMN short_night_min INTEGER NOT NULL DEFAULT 360 CHECK (short_night_min BETWEEN 1 AND 1439);
ALTER TABLE settings ADD COLUMN margin_pct INTEGER NOT NULL DEFAULT 30 CHECK (margin_pct IN (20,30,40));
ALTER TABLE settings ADD COLUMN sky_city TEXT NOT NULL DEFAULT 'Rio de Janeiro, RJ' CHECK (sky_city='Rio de Janeiro, RJ');

CREATE TABLE sleep_night (
    id INTEGER PRIMARY KEY,
    wake_date TEXT NOT NULL,
    bed_at TEXT NOT NULL,
    wake_at TEXT NOT NULL,
    asleep_min INTEGER CHECK (asleep_min IS NULL OR asleep_min BETWEEN 0 AND 1439),
    source TEXT NOT NULL CHECK (source IN ('manual','confirmado','gadgetbridge','garmin','google_health')),
    source_ref TEXT,
    recorded_at TEXT NOT NULL,
    UNIQUE (wake_date, source),
    CHECK (source NOT IN ('manual','confirmado') OR asleep_min IS NULL)
);

CREATE TABLE day_override (
    local_date TEXT PRIMARY KEY,
    folga INTEGER NOT NULL CHECK (folga IN (20,30,40))
) WITHOUT ROWID;

-- init_db faz backup SQLite antes desta reconstrução.
CREATE TABLE habit_record_sleep (
    habit_id INTEGER NOT NULL REFERENCES habit(id),
    local_date TEXT NOT NULL,
    result TEXT NOT NULL CHECK (result IN ('feito','minimo','falta')),
    value TEXT,
    actual_min INTEGER CHECK (actual_min IS NULL OR actual_min BETWEEN 0 AND 1440),
    recorded_at TEXT NOT NULL,
    origin TEXT NOT NULL DEFAULT 'pc' CHECK (origin IN ('pc','celular','sono')),
    PRIMARY KEY (habit_id,local_date)
) WITHOUT ROWID;
INSERT INTO habit_record_sleep SELECT * FROM habit_record;
DROP TABLE habit_record;
ALTER TABLE habit_record_sleep RENAME TO habit_record;
