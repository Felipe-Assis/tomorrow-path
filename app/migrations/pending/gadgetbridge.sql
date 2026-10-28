-- WP V-10: sono pelo Gadgetbridge (R11 §6.4). Lote próprio das noites importadas, para desfazer
-- só o que ele trouxe, e o estado da pasta configurada.
CREATE TABLE sleep_import_batch (
    id INTEGER PRIMARY KEY,
    state TEXT NOT NULL DEFAULT 'committed' CHECK (state IN ('committed','undone')),
    -- Fim da última sessão do lote; o maior valor vira o "depois de" da próxima leitura.
    cursor_wake_at TEXT NOT NULL,
    night_count INTEGER NOT NULL CHECK (night_count >= 0),
    created_at TEXT NOT NULL,
    undone_at TEXT,
    -- Aparelho lido: o "depois de" é por aparelho, para uma troca de escolha não perder noites.
    device_id INTEGER,
    -- Versões das noites que este lote substituiu; desfazer o lote as devolve.
    replaced TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(replaced))
);

ALTER TABLE sleep_night ADD COLUMN import_batch_id INTEGER REFERENCES sleep_import_batch(id);

-- Singleton. Guarda a pasta e o aparelho escolhidos e a última versão do arquivo vista.
CREATE TABLE band_import_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    folder TEXT,
    device_id INTEGER,
    file_size INTEGER,
    file_mtime_ns INTEGER,
    -- Data do arquivo que não foi possível ler (aviso de Ajustes).
    unreadable_file_date TEXT,
    devices_seen TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(devices_seen)),
    last_checked_at TEXT
);
INSERT INTO band_import_state(id) VALUES (1);

UPDATE integration_state SET detail = 'arquivo' WHERE name = 'band';
