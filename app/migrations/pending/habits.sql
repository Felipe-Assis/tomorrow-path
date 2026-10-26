-- Hábitos, registros e pausas (WP 2.4, F-23; 03 §4.2, ADR-09).
-- A força não é gravada: sai dos registros (core/time/habits.py).
-- `area_id` e `goal_id` ficam sem FK até as tabelas de áreas e metas existirem (fase 3).
CREATE TABLE habit (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    trigger TEXT CHECK (trigger IS NULL OR length(trigger) <= 120),
    minimum TEXT CHECK (minimum IS NULL OR length(minimum) <= 120),
    -- Segmento atual; o histórico de frequências fica em `frequency_segments`.
    frequency_n INTEGER NOT NULL,
    frequency_days INTEGER NOT NULL,
    period_anchor TEXT NOT NULL,
    frequency_segments TEXT NOT NULL CHECK (json_valid(frequency_segments)),
    target TEXT,
    unit TEXT CHECK (unit IS NULL OR length(unit) <= 30),
    start_date TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
    area_id INTEGER,
    -- Regra automática da janela de sono (2.11; R11 §3.3).
    auto_rule TEXT CHECK (auto_rule IS NULL OR json_valid(auto_rule)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (frequency_n > 0 AND frequency_n <= frequency_days AND frequency_days <= 365),
    CHECK (period_anchor >= start_date)
);

CREATE TABLE habit_record (
    habit_id INTEGER NOT NULL REFERENCES habit(id),
    local_date TEXT NOT NULL,
    result TEXT NOT NULL CHECK (result IN ('feito', 'minimo', 'falta')),
    value TEXT,
    actual_min INTEGER CHECK (actual_min IS NULL OR actual_min BETWEEN 0 AND 1440),
    recorded_at TEXT NOT NULL,
    origin TEXT NOT NULL DEFAULT 'pc' CHECK (origin IN ('pc', 'celular')),
    PRIMARY KEY (habit_id, local_date)
) WITHOUT ROWID;

CREATE TABLE pause (
    id INTEGER PRIMARY KEY,
    habit_id INTEGER REFERENCES habit(id),
    goal_id INTEGER,
    start_date TEXT NOT NULL,
    end_date TEXT,
    reason TEXT CHECK (reason IS NULL OR length(reason) <= 200),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK ((habit_id IS NULL) <> (goal_id IS NULL)),
    -- Fim exclusivo; fim igual ao início é pausa desfeita no mesmo dia.
    CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX pause_habit ON pause(habit_id, start_date);
CREATE INDEX pause_goal ON pause(goal_id, start_date);

-- Períodos sem sobreposição no mesmo alvo (03 §4.2).
CREATE TRIGGER pause_no_overlap_insert BEFORE INSERT ON pause
WHEN COALESCE(NEW.end_date, '9999-12-31') > NEW.start_date AND EXISTS (
    SELECT 1 FROM pause AS p
    WHERE p.habit_id IS NEW.habit_id AND p.goal_id IS NEW.goal_id
      AND COALESCE(p.end_date, '9999-12-31') > p.start_date
      AND p.start_date < COALESCE(NEW.end_date, '9999-12-31')
      AND NEW.start_date < COALESCE(p.end_date, '9999-12-31')
)
BEGIN
    SELECT RAISE(ABORT, 'pause_overlap');
END;

CREATE TRIGGER pause_no_overlap_update BEFORE UPDATE ON pause
WHEN COALESCE(NEW.end_date, '9999-12-31') > NEW.start_date AND EXISTS (
    SELECT 1 FROM pause AS p
    WHERE p.id <> NEW.id AND p.habit_id IS NEW.habit_id AND p.goal_id IS NEW.goal_id
      AND COALESCE(p.end_date, '9999-12-31') > p.start_date
      AND p.start_date < COALESCE(NEW.end_date, '9999-12-31')
      AND NEW.start_date < COALESCE(p.end_date, '9999-12-31')
)
BEGIN
    SELECT RAISE(ABORT, 'pause_overlap');
END;
