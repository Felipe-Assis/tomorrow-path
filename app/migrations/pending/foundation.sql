-- Fundação do TomorrowPath, sem tabelas do catálogo do Gaming Room.
CREATE TABLE job (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    dedup_key TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
    stage TEXT,
    result_id INTEGER,
    error_code TEXT
);
CREATE UNIQUE INDEX job_in_flight ON job(kind, dedup_key)
    WHERE status IN ('queued', 'running');
