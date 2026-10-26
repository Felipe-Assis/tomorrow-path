-- WP 2.5: encerramento do dia (03 §4.2 `day_close`) e a última abertura do Hoje, para a volta.
CREATE TABLE day_close (
    local_date TEXT PRIMARY KEY,
    state TEXT NOT NULL CHECK (state IN ('rascunho','encerrado')),
    -- Decisões com ID, data anterior e nova e revisão de cada tarefa (03 §4.2).
    decisions TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(decisions)),
    diary TEXT CHECK (diary IS NULL OR length(diary) <= 500),
    closed_at TEXT,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    CHECK ((state = 'encerrado') = (closed_at IS NOT NULL))
) WITHOUT ROWID;

CREATE TABLE day_visit (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    last_on TEXT NOT NULL,
    previous_on TEXT
);
