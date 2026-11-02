-- Carga de rotina por planilha (WP R-1): um lote por arquivo importado e o que ele criou,
-- para desfazer só o que não mudou desde a carga.
CREATE TABLE routine_import_batch (
    id INTEGER PRIMARY KEY,
    created_at TEXT NOT NULL,
    file_sha256 TEXT NOT NULL CHECK (length(file_sha256) = 64),
    areas INTEGER NOT NULL CHECK (areas >= 0),
    tasks INTEGER NOT NULL CHECK (tasks >= 0),
    habits INTEGER NOT NULL CHECK (habits >= 0),
    goals INTEGER NOT NULL CHECK (goals >= 0),
    undone_at TEXT
);
-- O mesmo arquivo não entra duas vezes enquanto o lote estiver ativo.
CREATE UNIQUE INDEX routine_import_batch_active ON routine_import_batch(file_sha256)
    WHERE undone_at IS NULL;

CREATE TABLE routine_import_item (
    batch_id INTEGER NOT NULL REFERENCES routine_import_batch(id),
    kind TEXT NOT NULL CHECK (kind IN ('area','tarefa','habito','meta')),
    entity_id INTEGER NOT NULL,
    PRIMARY KEY (batch_id, kind, entity_id)
) WITHOUT ROWID;
