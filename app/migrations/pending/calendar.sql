CREATE TABLE calendar_connection (
    id INTEGER PRIMARY KEY CHECK(id=1),
    scopes TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'atrasada',
    last_error_code TEXT
);
CREATE TABLE calendar_sync (
    connection_id INTEGER NOT NULL REFERENCES calendar_connection(id) ON DELETE CASCADE,
    calendar_id TEXT NOT NULL,
    name TEXT NOT NULL,
    timezone TEXT NOT NULL,
    selected INTEGER NOT NULL CHECK(selected IN (0,1)),
    sync_token TEXT,
    parameters_version INTEGER NOT NULL DEFAULT 1,
    generation INTEGER NOT NULL DEFAULT 0,
    last_success_at TEXT,
    status TEXT NOT NULL DEFAULT 'atrasada',
    last_error_code TEXT,
    PRIMARY KEY(connection_id,calendar_id)
);
CREATE TABLE external_event (
    connection_id INTEGER NOT NULL,
    calendar_id TEXT NOT NULL,
    external_id TEXT NOT NULL,
    generation INTEGER NOT NULL,
    event_json TEXT NOT NULL,
    fetched_at TEXT NOT NULL,
    PRIMARY KEY(connection_id,calendar_id,external_id,generation),
    FOREIGN KEY(connection_id,calendar_id) REFERENCES calendar_sync(connection_id,calendar_id) ON DELETE CASCADE
);
INSERT OR IGNORE INTO integration_state(name,status) VALUES('google','desligada');
