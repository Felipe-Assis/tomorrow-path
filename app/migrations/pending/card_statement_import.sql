-- Metadados do documento e prova dos efeitos reversíveis pertencem ao lote.
ALTER TABLE import_batch ADD COLUMN card_statement_json TEXT
    CHECK(card_statement_json IS NULL OR
          (json_valid(card_statement_json) AND json_type(card_statement_json)='object'));
ALTER TABLE import_batch ADD COLUMN card_statement_undo_json TEXT
    CHECK(card_statement_undo_json IS NULL OR
          (json_valid(card_statement_undo_json) AND json_type(card_statement_undo_json)='object'));
