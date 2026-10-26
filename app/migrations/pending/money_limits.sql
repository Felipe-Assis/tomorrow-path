-- WP 1.8: limites por competência e previsões explícitas no singleton existente.
ALTER TABLE settings ADD COLUMN money_forecasts_json TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(money_forecasts_json) AND json_type(money_forecasts_json) = 'array');

CREATE TABLE monthly_limit (
    month TEXT NOT NULL CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(month, 6) BETWEEN '01' AND '12'),
    category_id INTEGER NOT NULL REFERENCES category(id),
    limit_cents INTEGER NOT NULL CHECK (typeof(limit_cents) = 'integer'
        AND limit_cents BETWEEN 0 AND 9007199254740991),
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    deleted_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (month, category_id)
);

CREATE TRIGGER monthly_limit_insert BEFORE INSERT ON monthly_limit
WHEN NEW.deleted_at IS NULL BEGIN
    SELECT RAISE(ABORT, 'limit_category') WHERE NOT EXISTS
        (SELECT 1 FROM category WHERE id = NEW.category_id AND type = 'despesa');
    SELECT RAISE(ABORT, 'limit_overlap') WHERE EXISTS (
        SELECT 1 FROM monthly_limit l JOIN category c ON c.id = NEW.category_id
        WHERE l.month = NEW.month AND l.deleted_at IS NULL
        AND (l.category_id = c.parent_id OR l.category_id IN
            (SELECT id FROM category WHERE parent_id = c.id)));
END;

CREATE TRIGGER monthly_limit_update BEFORE UPDATE ON monthly_limit
WHEN NEW.deleted_at IS NULL BEGIN
    SELECT RAISE(ABORT, 'limit_category') WHERE NOT EXISTS
        (SELECT 1 FROM category WHERE id = NEW.category_id AND type = 'despesa');
    SELECT RAISE(ABORT, 'limit_overlap') WHERE EXISTS (
        SELECT 1 FROM monthly_limit l JOIN category c ON c.id = NEW.category_id
        WHERE l.month = NEW.month AND l.deleted_at IS NULL
        AND NOT (l.month = OLD.month AND l.category_id = OLD.category_id)
        AND (l.category_id = c.parent_id OR l.category_id IN
            (SELECT id FROM category WHERE parent_id = c.id)));
END;

CREATE TRIGGER category_limit_parent BEFORE UPDATE OF parent_id ON category
WHEN NEW.parent_id IS NOT NULL BEGIN
    SELECT RAISE(ABORT, 'limit_overlap') WHERE EXISTS (
        SELECT 1 FROM monthly_limit child JOIN monthly_limit parent ON parent.month = child.month
        WHERE child.category_id = NEW.id AND parent.category_id = NEW.parent_id
        AND child.deleted_at IS NULL AND parent.deleted_at IS NULL);
END;
