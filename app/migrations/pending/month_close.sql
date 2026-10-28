-- F-17, 03 §4.1 e ADR-11 item 9: o estado aponta para o último fechamento;
-- cada transição conserva seu evento e cada fechamento conserva sua própria foto.
CREATE TABLE month_close (
    month TEXT PRIMARY KEY NOT NULL CHECK (
        month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(month,1,4) BETWEEN '0001' AND '9999'
        AND substr(month,6,2) BETWEEN '01' AND '12'
    ),
    state TEXT NOT NULL DEFAULT 'importado' CHECK (state IN ('importado','revisado','fechado')),
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
    account_ids_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(account_ids_json)),
    invoice_ids_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(invoice_ids_json)),
    review_hash TEXT,
    snapshot_json TEXT CHECK (snapshot_json IS NULL OR json_valid(snapshot_json)),
    closed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE month_event (
    id INTEGER PRIMARY KEY,
    month TEXT NOT NULL REFERENCES month_close(month),
    from_state TEXT NOT NULL CHECK (from_state IN ('importado','revisado','fechado')),
    to_state TEXT NOT NULL CHECK (to_state IN ('importado','revisado','fechado')),
    occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    reason TEXT,
    snapshot_json TEXT CHECK (snapshot_json IS NULL OR json_valid(snapshot_json)),
    operation_id TEXT NOT NULL UNIQUE
);
CREATE INDEX month_event_month ON month_event(month,id);
CREATE TRIGGER month_event_no_update BEFORE UPDATE ON month_event BEGIN
    SELECT RAISE(ABORT,'Evento de fechamento não pode ser alterado.');
END;
CREATE TRIGGER month_event_no_delete BEFORE DELETE ON month_event BEGIN
    SELECT RAISE(ABORT,'Evento de fechamento não pode ser apagado.');
END;
CREATE TRIGGER month_closed_snapshot_immutable BEFORE UPDATE OF snapshot_json ON month_close
    WHEN OLD.state='fechado' AND NEW.snapshot_json IS NOT OLD.snapshot_json
BEGIN
    SELECT RAISE(ABORT,'Reabra o mês antes de substituir o fechamento.');
END;
