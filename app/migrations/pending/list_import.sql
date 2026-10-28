-- Itens importados de CSV (WP X-8; 03 §4.3): origem e chave do site, para repetir sem duplicar.
ALTER TABLE list_item ADD COLUMN origin TEXT CHECK (origin IN ('letterboxd','imdb','trakt'));
ALTER TABLE list_item ADD COLUMN external_key TEXT;
-- Um envio é um lote: desfazer a importação apaga só os itens dele.
ALTER TABLE list_item ADD COLUMN import_batch TEXT;
CREATE UNIQUE INDEX list_item_external ON list_item(list_id, origin, external_key)
    WHERE external_key IS NOT NULL;
