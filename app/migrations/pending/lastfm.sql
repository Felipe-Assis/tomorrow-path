-- X-9: Last.fm só leitura. A chave fica no cofre (`lastfm.api_key`); aqui entram o usuário público,
-- o estado da última leitura e um resumo por ano. Sem linha em `lastfm_config` a fonte está desligada.
CREATE TABLE lastfm_config (
    id INTEGER PRIMARY KEY CHECK (id=1),
    username TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'atrasada' CHECK (status IN ('ok','atrasada','precisa_entrar')),
    last_success_at TEXT,
    error_code TEXT CHECK (error_code IS NULL OR error_code IN ('unavailable','unauthorized','invalid_response'))
);
CREATE TABLE lastfm_year (
    year INTEGER PRIMARY KEY CHECK (year BETWEEN 2000 AND 2100),
    scrobbles INTEGER NOT NULL CHECK (scrobbles >= 0),
    artists_json TEXT NOT NULL CHECK (json_valid(artists_json)),
    tracks_json TEXT NOT NULL CHECK (json_valid(tracks_json)),
    fetched_at TEXT NOT NULL
);
