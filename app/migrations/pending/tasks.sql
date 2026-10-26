CREATE TABLE task (
    id INTEGER PRIMARY KEY,
    client_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 500),
    planned_on TEXT,
    due_on TEXT,
    state TEXT NOT NULL DEFAULT 'aberta' CHECK (state IN ('aberta', 'feita', 'largada')),
    estimate_min INTEGER CHECK (estimate_min IS NULL OR
        (typeof(estimate_min) = 'integer' AND estimate_min BETWEEN 1 AND 9007199254740991)),
    actual_min INTEGER CHECK (actual_min IS NULL OR
        (typeof(actual_min) = 'integer' AND actual_min BETWEEN 0 AND 9007199254740991)),
    done_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    CHECK ((state = 'feita' AND done_at IS NOT NULL) OR (state <> 'feita' AND done_at IS NULL))
);
CREATE INDEX task_planned_state ON task(planned_on, state);
CREATE INDEX task_due ON task(due_on);
CREATE INDEX task_state ON task(state);
