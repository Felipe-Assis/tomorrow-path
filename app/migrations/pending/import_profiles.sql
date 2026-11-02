-- Perfis de leitura confirmados pelo usuário; revisões invalidam prévias antigas.
CREATE TABLE import_profile (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
    header_fingerprint TEXT NOT NULL CHECK(length(header_fingerprint) = 64),
    mapping_json TEXT NOT NULL CHECK(json_valid(mapping_json)),
    origin TEXT NOT NULL CHECK(origin IN ('manual','ia')),
    revision INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_used_at TEXT
);
CREATE INDEX import_profile_fingerprint ON import_profile(header_fingerprint);
CREATE TABLE import_batch_new (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    -- `import_profile` nasce na 1.4; a FK entra lá, quando a tabela existir.
    profile_id INTEGER REFERENCES import_profile(id) ON DELETE SET NULL,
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
    revision INTEGER NOT NULL DEFAULT 1,
    profile_revision INTEGER
);
INSERT INTO import_batch_new(id,account_id,profile_id,file_sha256,display_name,format,parser_version,namespace,period_key,competence_month,state,job_id,error_code,row_count,created_count,linked_count,changed_count,ignored_count,created_at,updated_at,committed_at,undo_at,revision) SELECT id,account_id,profile_id,file_sha256,display_name,format,parser_version,namespace,period_key,competence_month,state,job_id,error_code,row_count,created_count,linked_count,changed_count,ignored_count,created_at,updated_at,committed_at,undo_at,revision FROM import_batch;
DROP TABLE import_batch;
ALTER TABLE import_batch_new RENAME TO import_batch;
CREATE INDEX import_batch_account_hash ON import_batch(account_id, file_sha256, state);
CREATE INDEX import_batch_period ON import_batch(account_id, namespace, period_key, state);

ALTER TABLE import_row ADD COLUMN category_hint TEXT;
