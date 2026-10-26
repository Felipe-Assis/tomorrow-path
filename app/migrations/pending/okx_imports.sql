-- IDs do CSV permitem unir períodos sobrepostos antes de agregar dia/moeda e ordem.
-- Só campos normalizados; nunca a linha de UID nem os saldos da conta.
CREATE TABLE okx_import_record (
    account_id INTEGER NOT NULL REFERENCES account(id) ON DELETE RESTRICT,
    source TEXT NOT NULL CHECK (source IN ('funding', 'trading')),
    external_id TEXT NOT NULL CHECK (length(external_id) > 0),
    payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
    PRIMARY KEY (account_id, source, external_id)
);
