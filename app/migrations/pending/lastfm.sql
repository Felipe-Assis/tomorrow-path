-- X-9: Last.fm só leitura. A chave fica no cofre (`lastfm.api_key`); aqui entram o usuário público,
-- um resumo por ano e, em `integration_state`, o estado da última leitura como nas outras integrações.
-- Sem linha em `lastfm_config` a fonte está desligada. `connection` muda a cada conexão, mesmo com o
-- mesmo usuário: uma leitura iniciada antes de desconectar não grava nada na conexão seguinte.
CREATE TABLE lastfm_config (
    id INTEGER PRIMARY KEY CHECK (id=1),
    username TEXT NOT NULL,
    connection TEXT NOT NULL
);
CREATE TABLE lastfm_year (
    year INTEGER PRIMARY KEY CHECK (year BETWEEN 2000 AND 2100),
    scrobbles INTEGER NOT NULL CHECK (scrobbles >= 0),
    artists_json TEXT NOT NULL CHECK (json_valid(artists_json)),
    tracks_json TEXT NOT NULL CHECK (json_valid(tracks_json)),
    fetched_at TEXT NOT NULL
);
INSERT INTO integration_state(name,status) VALUES ('lastfm','desligada');
