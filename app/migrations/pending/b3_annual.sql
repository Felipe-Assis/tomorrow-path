-- Um marcador por fonte/ano, inclusive quando todas as linhas são futuros ou ignoradas.
CREATE TABLE b3_annual_import (
    account_id INTEGER NOT NULL REFERENCES account(id),
    source TEXT NOT NULL CHECK (source IN ('b3-movimentacao', 'b3-negociacao')),
    year INTEGER NOT NULL CHECK (year BETWEEN 1 AND 9999),
    PRIMARY KEY (account_id, source, year)
) STRICT;
