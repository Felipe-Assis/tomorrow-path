-- Modelo de dinheiro (WP 1.1): 03-arquitetura §4.1, ADR-03, ADR-04, ADR-11 item 1.
-- Dinheiro só em centavos inteiros; débito negativo e crédito positivo, também no cartão.
-- Cadastros referenciados são arquivados, nunca apagados (FKs com exclusão restrita).

CREATE TABLE account (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) > 0),
    institution TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('corrente', 'cartao', 'carteira', 'investimento')),
    currency TEXT NOT NULL DEFAULT 'BRL' CHECK (currency IN ('BRL', 'USD')),
    custodian TEXT,
    opening_balance_cents INTEGER NOT NULL DEFAULT 0
        CHECK (typeof(opening_balance_cents) = 'integer'),
    opening_date TEXT NOT NULL,
    closing_day INTEGER CHECK (closing_day IS NULL OR closing_day BETWEEN 1 AND 31),
    due_day INTEGER CHECK (due_day IS NULL OR due_day BETWEEN 1 AND 31),
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE category (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) > 0),
    type TEXT NOT NULL CHECK (type IN ('receita', 'despesa')),
    parent_id INTEGER REFERENCES category(id),
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX category_parent ON category(parent_id);

CREATE TABLE invoice (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    competence_month TEXT NOT NULL CHECK (competence_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(competence_month, 6) BETWEEN '01' AND '12'),
    closes_on TEXT NOT NULL,
    due_on TEXT NOT NULL,
    informed_total_cents INTEGER
        CHECK (informed_total_cents IS NULL OR typeof(informed_total_cents) = 'integer'),
    previous_balance_cents INTEGER
        CHECK (previous_balance_cents IS NULL OR typeof(previous_balance_cents) = 'integer'),
    informed_adjustments_cents INTEGER
        CHECK (informed_adjustments_cents IS NULL OR typeof(informed_adjustments_cents) = 'integer'),
    statement_status TEXT NOT NULL CHECK (statement_status IN ('aberta', 'fechada')),
    reconciled_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1,
    UNIQUE (account_id, competence_month)
);

CREATE TABLE installment_purchase (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    description TEXT NOT NULL,
    purchased_on TEXT,
    total_count INTEGER NOT NULL CHECK (total_count >= 1),
    total_cents INTEGER CHECK (total_cents IS NULL OR typeof(total_cents) = 'integer'),
    quality TEXT NOT NULL CHECK (quality IN ('informado', 'estimado')),
    first_month TEXT CHECK (first_month IS NULL OR first_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(first_month, 6) BETWEEN '01' AND '12'),
    cancelled_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE installment (
    id INTEGER PRIMARY KEY,
    purchase_id INTEGER NOT NULL REFERENCES installment_purchase(id),
    number INTEGER NOT NULL CHECK (number >= 1),
    expected_month TEXT NOT NULL CHECK (expected_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(expected_month, 6) BETWEEN '01' AND '12'),
    expected_amount_cents INTEGER NOT NULL CHECK (typeof(expected_amount_cents) = 'integer'),
    quality TEXT NOT NULL CHECK (quality IN ('informado', 'estimado')),
    state TEXT NOT NULL CHECK (state IN ('prevista', 'lancada', 'cancelada')),
    UNIQUE (purchase_id, number)
);
CREATE INDEX installment_month ON installment(expected_month, state);
-- 1 <= number <= total_count: o limite superior cruza tabelas, por isso é trigger e não CHECK.
CREATE TRIGGER installment_number_within_total BEFORE INSERT ON installment
    WHEN NEW.number > (SELECT total_count FROM installment_purchase WHERE id = NEW.purchase_id)
BEGIN
    SELECT RAISE(ABORT, 'Parcela fora do total da compra.');
END;
CREATE TRIGGER installment_number_within_total_update BEFORE UPDATE OF number, purchase_id
    ON installment
    WHEN NEW.number > (SELECT total_count FROM installment_purchase WHERE id = NEW.purchase_id)
BEGIN
    SELECT RAISE(ABORT, 'Parcela fora do total da compra.');
END;

-- "transaction" é palavra reservada: sempre entre colchetes ou aspas no SQL.
CREATE TABLE [transaction] (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES account(id),
    posted_on TEXT NOT NULL,
    competence_month TEXT NOT NULL CHECK (competence_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(competence_month, 6) BETWEEN '01' AND '12'),
    amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer'),
    kind TEXT NOT NULL CHECK (kind IN ('receita', 'despesa', 'estorno', 'transferencia')),
    description_original TEXT NOT NULL,
    description_normalized TEXT NOT NULL,
    category_id INTEGER REFERENCES category(id),
    category_source TEXT CHECK (category_source IS NULL OR category_source IN ('regra', 'manual')),
    review_state TEXT NOT NULL CHECK (review_state IN ('pendente', 'revisado')),
    invoice_id INTEGER REFERENCES invoice(id),
    installment_id INTEGER REFERENCES installment(id),
    reversal_of_id INTEGER REFERENCES [transaction](id),
    iof_of_id INTEGER REFERENCES [transaction](id),
    source TEXT NOT NULL CHECK (source IN ('ofx', 'csv', 'xlsx', 'pdf', 'api', 'manual')),
    external_namespace TEXT,
    fitid TEXT,
    content_key TEXT NOT NULL,
    original_currency TEXT CHECK (original_currency IS NULL OR length(original_currency) = 3),
    original_minor_units INTEGER
        CHECK (original_minor_units IS NULL OR typeof(original_minor_units) = 'integer'),
    original_scale INTEGER CHECK (original_scale IS NULL OR original_scale BETWEEN 0 AND 8),
    exchange_rate_decimal TEXT,
    exchange_rate_source TEXT
        CHECK (exchange_rate_source IS NULL OR exchange_rate_source IN ('informada', 'inferida')),
    iof_cents INTEGER CHECK (iof_cents IS NULL OR typeof(iof_cents) = 'integer'),
    iof_mode TEXT CHECK (iof_mode IS NULL OR iof_mode IN ('separate', 'included')),
    voided_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1,
    -- Débito negativo, crédito positivo; estorno é crédito; transferência tem as duas pontas.
    CHECK (
        (kind = 'despesa' AND amount_cents < 0)
        OR (kind = 'receita' AND amount_cents > 0)
        OR (kind = 'estorno' AND amount_cents > 0)
        OR (kind = 'transferencia' AND amount_cents <> 0)
    ),
    CHECK (reversal_of_id IS NULL OR reversal_of_id <> id),
    CHECK (iof_of_id IS NULL OR iof_of_id <> id),
    CHECK ((original_currency IS NULL) = (original_minor_units IS NULL)),
    CHECK ((original_minor_units IS NULL) = (original_scale IS NULL)),
    -- NULL é distinto no índice único: FITID sem namespace nunca seria deduplicado.
    CHECK (fitid IS NULL OR external_namespace IS NOT NULL)
);
-- FITID ativo é único por conta e namespace do arquivo (ADR-05); conteúdo é só índice de candidatos.
CREATE UNIQUE INDEX transaction_fitid_active
    ON [transaction](account_id, external_namespace, fitid)
    WHERE fitid IS NOT NULL AND voided_at IS NULL;
CREATE UNIQUE INDEX transaction_installment_active
    ON [transaction](installment_id)
    WHERE installment_id IS NOT NULL AND voided_at IS NULL;
CREATE INDEX transaction_content_key ON [transaction](content_key);
CREATE INDEX transaction_account_date ON [transaction](account_id, posted_on);
CREATE INDEX transaction_competence ON [transaction](competence_month, review_state);
CREATE INDEX transaction_category ON [transaction](category_id);
CREATE INDEX transaction_invoice ON [transaction](invoice_id);

CREATE TABLE transfer (
    id INTEGER PRIMARY KEY,
    from_account_id INTEGER NOT NULL REFERENCES account(id),
    to_account_id INTEGER NOT NULL REFERENCES account(id),
    amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
    out_transaction_id INTEGER UNIQUE REFERENCES [transaction](id),
    in_transaction_id INTEGER UNIQUE REFERENCES [transaction](id),
    invoice_id INTEGER REFERENCES invoice(id),
    kind TEXT NOT NULL CHECK (kind IN ('propria', 'pagamento_fatura')),
    state TEXT NOT NULL CHECK (state IN ('proposta', 'confirmada')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (from_account_id <> to_account_id),
    -- Ao menos uma ponta observada; nunca inventar lançamento.
    CHECK (out_transaction_id IS NOT NULL OR in_transaction_id IS NOT NULL),
    CHECK (out_transaction_id IS NULL OR in_transaction_id IS NULL
        OR out_transaction_id <> in_transaction_id)
);
CREATE INDEX transfer_invoice ON transfer(invoice_id);
-- Uma transação é ponta de no máximo uma transferência, em qualquer dos lados.
CREATE TRIGGER transfer_leg_once BEFORE INSERT ON transfer
    WHEN EXISTS (SELECT 1 FROM transfer
        WHERE in_transaction_id = NEW.out_transaction_id OR out_transaction_id = NEW.in_transaction_id)
BEGIN
    SELECT RAISE(ABORT, 'A transação já é ponta de outra transferência.');
END;
CREATE TRIGGER transfer_leg_once_update BEFORE UPDATE OF out_transaction_id, in_transaction_id
    ON transfer
    WHEN EXISTS (SELECT 1 FROM transfer WHERE id <> NEW.id
        AND (in_transaction_id = NEW.out_transaction_id OR out_transaction_id = NEW.in_transaction_id))
BEGIN
    SELECT RAISE(ABORT, 'A transação já é ponta de outra transferência.');
END;

-- Conjunto inicial em pt-BR (01 F-10): categorias do apêndice do brief, mais "Taxas › IOF"
-- (R01 §3.2) e duas de receita. O dono renomeia ou arquiva pela API.
INSERT INTO category(name, type) VALUES
    ('Moradia', 'despesa'),
    ('Mercado', 'despesa'),
    ('Restaurantes', 'despesa'),
    ('Transporte', 'despesa'),
    ('Assinaturas', 'despesa'),
    ('Lazer', 'despesa'),
    ('Saúde', 'despesa'),
    ('Casa e manutenção', 'despesa'),
    ('Educação', 'despesa'),
    ('Presentes', 'despesa'),
    ('Taxas', 'despesa'),
    ('Salário', 'receita'),
    ('Outras receitas', 'receita');
INSERT INTO category(name, type, parent_id)
    SELECT 'IOF', 'despesa', id FROM category WHERE name = 'Taxas';
