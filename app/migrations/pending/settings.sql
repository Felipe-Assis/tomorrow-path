-- Singleton local; os demais campos de Ajustes entram nos WPs que os consomem.
CREATE TABLE settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    reading_reader_id INTEGER NOT NULL DEFAULT 1 CHECK (reading_reader_id >= 1),
    revision INTEGER NOT NULL DEFAULT 1
);
INSERT INTO settings(id) VALUES (1);
