-- WP 1.7: regras simples e origem automática para medir categorização sem toque.
CREATE TABLE category_rule (
    id INTEGER PRIMARY KEY,
    priority INTEGER NOT NULL DEFAULT 100 CHECK (typeof(priority) = 'integer' AND priority >= 0),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    account_id INTEGER REFERENCES account(id),
    description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 500),
    match_mode TEXT NOT NULL CHECK (match_mode IN ('exact', 'contains')),
    min_amount_cents INTEGER CHECK (min_amount_cents IS NULL OR typeof(min_amount_cents) = 'integer'),
    max_amount_cents INTEGER CHECK (max_amount_cents IS NULL OR typeof(max_amount_cents) = 'integer'),
    category_id INTEGER NOT NULL REFERENCES category(id),
    origin TEXT NOT NULL CHECK (origin IN ('correcao', 'manual')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (min_amount_cents IS NULL OR max_amount_cents IS NULL OR min_amount_cents <= max_amount_cents)
);
CREATE INDEX category_rule_priority ON category_rule(active, priority, id);
ALTER TABLE import_row ADD COLUMN category_id INTEGER REFERENCES category(id);
ALTER TABLE import_row ADD COLUMN category_source TEXT CHECK (category_source IS NULL OR category_source IN ('regra', 'manual'));
ALTER TABLE import_row ADD COLUMN category_rule_id INTEGER REFERENCES category_rule(id);
ALTER TABLE import_row ADD COLUMN category_rule_revision INTEGER;
ALTER TABLE [transaction] ADD COLUMN category_automatic INTEGER NOT NULL DEFAULT 0 CHECK (category_automatic IN (0, 1));
