CREATE TABLE room_summary_cache (
    room TEXT NOT NULL CHECK (room IN ('reading', 'gaming')),
    reader_key TEXT NOT NULL,
    year INTEGER NOT NULL CHECK (year BETWEEN 2000 AND 2100),
    schema_version INTEGER,
    generated_at TEXT,
    fetched_at TEXT,
    payload TEXT,
    last_error_code TEXT,
    last_attempt_at TEXT NOT NULL,
    PRIMARY KEY (room, reader_key, year),
    CHECK ((room = 'gaming' AND reader_key = '') OR (room = 'reading' AND reader_key <> '')),
    CHECK ((payload IS NULL AND schema_version IS NULL AND generated_at IS NULL AND fetched_at IS NULL)
        OR (payload IS NOT NULL AND schema_version = 1 AND generated_at IS NOT NULL AND fetched_at IS NOT NULL))
);
