ALTER TABLE task ADD COLUMN source TEXT NOT NULL DEFAULT 'local'
    CHECK(source IN ('local','google_tasks'));
ALTER TABLE task ADD COLUMN external_account TEXT;
ALTER TABLE task ADD COLUMN external_list_id TEXT;
ALTER TABLE task ADD COLUMN external_id TEXT;
CREATE UNIQUE INDEX task_google_origin
    ON task(external_account,external_list_id,external_id)
    WHERE source='google_tasks';

CREATE TABLE google_tasks_config (
    id INTEGER PRIMARY KEY CHECK(id=1),
    connection_id INTEGER NOT NULL REFERENCES calendar_connection(id) ON DELETE CASCADE,
    account_key TEXT NOT NULL CHECK(length(account_key)=64),
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
    last_success_at TEXT,
    last_error_code TEXT,
    new_count INTEGER NOT NULL DEFAULT 0 CHECK(new_count >= 0),
    existing_count INTEGER NOT NULL DEFAULT 0 CHECK(existing_count >= 0)
);
