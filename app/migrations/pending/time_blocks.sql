-- Só o identificador retornado por calendars.insert pode receber blocos.
CREATE TABLE block_calendar (
    id INTEGER PRIMARY KEY CHECK(id=1),
    connection_id INTEGER NOT NULL REFERENCES calendar_connection(id) ON DELETE CASCADE,
    enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
    revocation_pending INTEGER NOT NULL DEFAULT 0 CHECK(revocation_pending IN (0,1)),
    calendar_id TEXT CHECK(calendar_id IS NULL OR (length(calendar_id)>0 AND calendar_id!='primary'))
);
CREATE TABLE time_block (
    id TEXT PRIMARY KEY,
    calendar_id INTEGER NOT NULL DEFAULT 1 REFERENCES block_calendar(id) ON DELETE CASCADE,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    title TEXT NOT NULL,
    start TEXT NOT NULL,
    end TEXT NOT NULL
);
