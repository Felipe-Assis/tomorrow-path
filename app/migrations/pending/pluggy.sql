-- Meu Pluggy opcional (F-40). Credenciais nunca entram no SQLite.
-- Amplia apenas o formato do lote; preserva todas as linhas e as referências.
CREATE TABLE import_batch_new (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    -- `import_profile` nasce na 1.4; a FK entra lá, quando a tabela existir.
    profile_id INTEGER,
    file_sha256 TEXT NOT NULL CHECK (length(file_sha256) = 64),
    display_name TEXT NOT NULL CHECK (length(display_name) > 0),
    format TEXT NOT NULL CHECK (format IN ('ofx', 'csv', 'xlsx', 'pdf', 'api')),
    parser_version TEXT NOT NULL,
    -- Escopo do FITID (ADR-05): namespace do arquivo, ex.: 'ofx:077'.
    namespace TEXT NOT NULL CHECK (length(namespace) > 0),
    -- Lote de mês inteiro com chave composta (B3, DriveWealth): o commit de um lote com a mesma
    -- conta, namespace e período substitui o anterior em vez de somar (ADR-11 item 10).
    period_key TEXT,
    -- Competência aplicada às linhas quando o documento é uma fatura (mês da fatura, 03 §4.1).
    competence_month TEXT CHECK (competence_month IS NULL
        OR (competence_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
            AND substr(competence_month, 6) BETWEEN '01' AND '12')),
    state TEXT NOT NULL CHECK (state IN ('preview', 'committed', 'undone', 'failed')),
    job_id INTEGER REFERENCES job(id),
    error_code TEXT,
    row_count INTEGER NOT NULL DEFAULT 0,
    created_count INTEGER NOT NULL DEFAULT 0,
    linked_count INTEGER NOT NULL DEFAULT 0,
    changed_count INTEGER NOT NULL DEFAULT 0,
    ignored_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    committed_at TEXT,
    undo_at TEXT,
    revision INTEGER NOT NULL DEFAULT 1
);
INSERT INTO import_batch_new(id,account_id,profile_id,file_sha256,display_name,format,parser_version,namespace,period_key,competence_month,state,job_id,error_code,row_count,created_count,linked_count,changed_count,ignored_count,created_at,updated_at,committed_at,undo_at,revision) SELECT id,account_id,profile_id,file_sha256,display_name,format,parser_version,namespace,period_key,competence_month,state,job_id,error_code,row_count,created_count,linked_count,changed_count,ignored_count,created_at,updated_at,committed_at,undo_at,revision FROM import_batch;
DROP TABLE import_batch;
ALTER TABLE import_batch_new RENAME TO import_batch;
CREATE INDEX import_batch_account_hash ON import_batch(account_id, file_sha256, state);
CREATE INDEX import_batch_period ON import_batch(account_id, namespace, period_key, state);

CREATE TABLE pluggy_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
    client_id TEXT NOT NULL DEFAULT '',
    revision INTEGER NOT NULL DEFAULT 1
);
INSERT INTO pluggy_config(id) VALUES (1);
INSERT INTO integration_state(name,status) VALUES ('pluggy','desligada');

CREATE TABLE pluggy_item (
    item_id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'desligada',
    last_success_at TEXT,
    bank_updated_at TEXT,
    consent_expires_at TEXT,
    error_code TEXT,
    archived_at TEXT
);
CREATE TRIGGER pluggy_five_items BEFORE INSERT ON pluggy_item
WHEN NEW.archived_at IS NULL AND (SELECT COUNT(*) FROM pluggy_item WHERE archived_at IS NULL) >= 5
BEGIN SELECT RAISE(ABORT, 'pluggy_limit'); END;
CREATE TRIGGER pluggy_five_items_reactivate BEFORE UPDATE OF archived_at ON pluggy_item
WHEN OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL
    AND (SELECT COUNT(*) FROM pluggy_item WHERE archived_at IS NULL) >= 5
BEGIN SELECT RAISE(ABORT, 'pluggy_limit'); END;

CREATE TABLE pluggy_account (
    external_id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES pluggy_item(item_id),
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('BANK','CREDIT')),
    account_id INTEGER UNIQUE REFERENCES account(id),
    last_fetch_at TEXT
);
-- O ID externo atual e o histórico pertencem à fonte; o FITID de um OFX nunca é trocado.
CREATE TABLE pluggy_link (
    transaction_id INTEGER PRIMARY KEY REFERENCES [transaction](id),
    account_id INTEGER NOT NULL REFERENCES account(id),
    external_id TEXT NOT NULL,
    external_id_history TEXT NOT NULL DEFAULT '[]',
    source_missing INTEGER NOT NULL DEFAULT 0 CHECK (source_missing IN (0,1,2)),
    revision INTEGER NOT NULL DEFAULT 1,
    UNIQUE(account_id, external_id)
);
CREATE TABLE pluggy_batch (
    batch_id INTEGER PRIMARY KEY REFERENCES import_batch(id),
    external_account_id TEXT NOT NULL REFERENCES pluggy_account(external_id),
    window_from TEXT NOT NULL,
    window_to TEXT NOT NULL,
    -- A janela só reduz depois de aplicar todos os lotes da carga inicial.
    initial_batch_ids TEXT NOT NULL DEFAULT '[]',
    bills_json TEXT NOT NULL DEFAULT '[]',
    missing_json TEXT NOT NULL DEFAULT '[]',
    before_json TEXT NOT NULL DEFAULT '{}',
    after_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE pluggy_row (
    batch_id INTEGER NOT NULL,
    row_number INTEGER NOT NULL,
    external_id TEXT NOT NULL,
    bill_id TEXT,
    expected_transaction_revision INTEGER,
    expected_link_revision INTEGER,
    PRIMARY KEY(batch_id,row_number),
    FOREIGN KEY(batch_id,row_number) REFERENCES import_row(batch_id,row_number)
);
