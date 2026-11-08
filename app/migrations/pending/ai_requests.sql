CREATE TABLE ai_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
    model TEXT NOT NULL DEFAULT 'gpt-6-luna',
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1)
);
INSERT INTO ai_settings(id) VALUES (1);

CREATE TABLE ai_request (
    id INTEGER PRIMARY KEY,
    created_at TEXT NOT NULL,
    destino TEXT NOT NULL,
    modelo TEXT NOT NULL,
    finalidade TEXT NOT NULL CHECK (finalidade = 'mapeamento_planilha'),
    linhas INTEGER NOT NULL CHECK (linhas BETWEEN 0 AND 30),
    payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64),
    payload_mascarado TEXT,
    tokens_entrada INTEGER CHECK (tokens_entrada >= 0),
    tokens_saida INTEGER CHECK (tokens_saida >= 0),
    custo_usd TEXT,
    resultado TEXT NOT NULL CHECK (resultado IN ('ok', 'recusada', 'erro')),
    codigo_erro TEXT
);
CREATE INDEX ai_request_created ON ai_request(created_at, id);
