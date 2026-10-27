-- WP 2.7: revisão da semana (03 §4.2 `weekly_review`, F-24). Semana de segunda a domingo.
CREATE TABLE weekly_review (
    week_start TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('completa','curta')),
    step TEXT NOT NULL CHECK (step IN ('limpar','rever','planejar')),
    -- Respostas por etapa ({"limpar": "...", ...}); ficam fora de logs e erros.
    answers TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(answers)),
    -- Ficha da semana no momento da conclusão: cobertura e minutos, nunca atividade inventada.
    snapshot_json TEXT CHECK (snapshot_json IS NULL OR json_valid(snapshot_json)),
    finished_at TEXT,
    updated_at TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    CHECK ((finished_at IS NULL) = (snapshot_json IS NULL))
) WITHOUT ROWID;
