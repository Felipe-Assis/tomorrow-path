-- A correspondência é local ao perfil e não altera o contrato de leitura da IA.
ALTER TABLE import_profile ADD COLUMN category_map_json TEXT NOT NULL DEFAULT '{}'
    CHECK(json_valid(category_map_json) AND json_type(category_map_json)='object');
ALTER TABLE import_batch ADD COLUMN historical INTEGER NOT NULL DEFAULT 0
    CHECK(historical IN (0,1));
ALTER TABLE import_batch ADD COLUMN cutoff_on TEXT;
ALTER TABLE import_batch ADD COLUMN cutoff_excluded_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_batch ADD COLUMN first_row_on TEXT;
ALTER TABLE import_batch ADD COLUMN last_row_on TEXT;
ALTER TABLE import_batch ADD COLUMN overlap_by_month_json TEXT NOT NULL DEFAULT '[]'
    CHECK(json_valid(overlap_by_month_json));
ALTER TABLE import_batch ADD COLUMN reviewed_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_batch ADD COLUMN unreviewed_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_batch ADD COLUMN skipped_duplicate_count INTEGER NOT NULL DEFAULT 0;
