-- WP 1.17: amplia o singleton da 3.5 sem perder as previsões da 1.8.
ALTER TABLE settings ADD COLUMN theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light','dark'));
ALTER TABLE settings ADD COLUMN keyboard_shortcuts INTEGER NOT NULL DEFAULT 1 CHECK (keyboard_shortcuts IN (0,1));
ALTER TABLE settings ADD COLUMN sidebar_state TEXT NOT NULL DEFAULT 'full' CHECK (sidebar_state IN ('full','rail','hidden'));
ALTER TABLE settings ADD COLUMN sidebar_side TEXT NOT NULL DEFAULT 'left' CHECK (sidebar_side IN ('left','right'));
ALTER TABLE settings ADD COLUMN reserve_target_cents INTEGER CHECK (reserve_target_cents IS NULL OR (typeof(reserve_target_cents)='integer' AND reserve_target_cents BETWEEN 0 AND 9007199254740991));

CREATE TABLE integration_state (
    name TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'desligada' CHECK (status IN ('desligada','ok','atrasada','precisa_entrar','erro')),
    last_success_at TEXT,
    last_error_code TEXT CHECK (last_error_code IS NULL OR last_error_code IN ('unavailable','unauthorized','invalid_response','timeout')),
    detail TEXT CHECK (detail IS NULL OR detail IN ('arquivo','manual','fase_2','v1'))
);
INSERT INTO integration_state(name, detail) VALUES
    ('b3','arquivo'), ('inter','manual'), ('google','fase_2'), ('okx','v1'),
    ('quotes','v1'), ('band','v1'), ('mcp','v1');
