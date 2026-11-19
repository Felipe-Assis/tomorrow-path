-- Os recibos antigos não ligavam um aparelho à marca. Essas marcas continuam editáveis no PC.
ALTER TABLE habit_record ADD COLUMN mobile_client_id TEXT;
ALTER TABLE mobile_receipt ADD COLUMN kept INTEGER NOT NULL DEFAULT 0 CHECK (kept IN (0,1));
