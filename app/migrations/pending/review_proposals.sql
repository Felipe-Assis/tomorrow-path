-- O recibo participa da transação de aplicação; repetir um toque não duplica dados.
CREATE TABLE proposal_application (
    id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=32),
    digest TEXT NOT NULL CHECK(length(digest)=64),
    applied_at TEXT NOT NULL
);
