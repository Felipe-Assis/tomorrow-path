-- Importação, deduplicação e desfazer (WP 1.2): 03-arquitetura §4.1 (`import_batch`,
-- `import_row`, "Deduplicação", "Desfazer"), ADR-05 e ADR-11 item 10.
-- O lote guarda a proveniência por linha: candidatos, decisão, efeito e o snapshot dos campos
-- alterados, para que o undo restaure só o que ainda está na revisão esperada.

CREATE TABLE import_batch (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    -- `import_profile` nasce na 1.4; a FK entra lá, quando a tabela existir.
    profile_id INTEGER,
    file_sha256 TEXT NOT NULL CHECK (length(file_sha256) = 64),
    display_name TEXT NOT NULL CHECK (length(display_name) > 0),
    format TEXT NOT NULL CHECK (format IN ('ofx', 'csv', 'xlsx', 'pdf')),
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
CREATE INDEX import_batch_account_hash ON import_batch(account_id, file_sha256, state);
CREATE INDEX import_batch_period ON import_batch(account_id, namespace, period_key, state);

-- Upload bruto temporário como BLOB, atômico com o lote; apagado ao confirmar ou descartar
-- (decisão da WP 1.2, 26/10/2026, registrada no 03 §8).
CREATE TABLE import_upload (
    batch_id INTEGER PRIMARY KEY REFERENCES import_batch(id),
    content BLOB NOT NULL,
    size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0)
);

CREATE TABLE import_row (
    batch_id INTEGER NOT NULL REFERENCES import_batch(id),
    row_number INTEGER NOT NULL CHECK (row_number >= 1),
    posted_on TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer'),
    kind TEXT CHECK (kind IS NULL OR kind IN ('receita', 'despesa', 'estorno', 'transferencia')),
    description_original TEXT NOT NULL,
    description_normalized TEXT NOT NULL,
    fitid TEXT,
    original_currency TEXT CHECK (original_currency IS NULL OR length(original_currency) = 3),
    original_minor_units INTEGER
        CHECK (original_minor_units IS NULL OR typeof(original_minor_units) = 'integer'),
    original_scale INTEGER CHECK (original_scale IS NULL OR original_scale BETWEEN 0 AND 8),
    exchange_rate_decimal TEXT,
    installment_number INTEGER,
    installment_total INTEGER,
    content_key TEXT NOT NULL,
    -- Candidatos da deduplicação: lista JSON de {transaction_id, match} (fitid, conteudo, data).
    candidates_json TEXT NOT NULL DEFAULT '[]',
    -- nova: cria; duplicata: liga ao candidato; distinta: cria mesmo com candidato;
    -- conflito: FITID igual com conteúdo diferente, nunca sobrescreve; revisar: aguarda decisão.
    decision TEXT NOT NULL CHECK (decision IN ('nova', 'duplicata', 'distinta', 'conflito', 'revisar')),
    decided_by TEXT NOT NULL DEFAULT 'auto' CHECK (decided_by IN ('auto', 'usuario')),
    effect TEXT CHECK (effect IS NULL OR effect IN ('criar', 'vincular', 'alterar', 'ignorar')),
    transaction_id INTEGER REFERENCES [transaction](id),
    before_json TEXT,
    after_revision INTEGER,
    error_code TEXT,
    PRIMARY KEY (batch_id, row_number),
    CHECK ((installment_number IS NULL) = (installment_total IS NULL))
);
CREATE INDEX import_row_transaction ON import_row(transaction_id);
CREATE INDEX import_row_batch_decision ON import_row(batch_id, decision);
