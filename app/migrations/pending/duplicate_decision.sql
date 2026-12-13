-- Decisão da pessoa sobre um par de possíveis repetidos. kept_id nulo: "São diferentes".
CREATE TABLE duplicate_decision (
    id INTEGER PRIMARY KEY,
    first_id INTEGER NOT NULL REFERENCES [transaction](id),
    second_id INTEGER NOT NULL REFERENCES [transaction](id),
    kept_id INTEGER REFERENCES [transaction](id),
    voided_id INTEGER UNIQUE REFERENCES [transaction](id),
    -- O que o desfazer precisa: revisão deixada pela anulação, fatura e vínculo do Pluggy movido.
    voided_revision INTEGER,
    -- Sem FK: a fatura pode ser apagada ao desfazer a importação dela.
    voided_invoice_id INTEGER,
    pluggy_moved INTEGER NOT NULL DEFAULT 0 CHECK (pluggy_moved IN (0, 1)),
    -- A importação do anulado foi desfeita: a decisão fica só como registro e não vale mais.
    ended_at TEXT,
    decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (first_id, second_id),
    CHECK (first_id < second_id),
    CHECK ((kept_id IS NULL AND voided_id IS NULL AND voided_revision IS NULL)
        OR (kept_id = first_id AND voided_id = second_id AND voided_revision IS NOT NULL)
        OR (kept_id = second_id AND voided_id = first_id AND voided_revision IS NOT NULL))
);
