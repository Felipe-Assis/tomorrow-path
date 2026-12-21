-- O descarte apaga a prévia inteira. Jobs e outras prévias da mesma sincronização
-- ainda podem apontar para um lote que já não existe na versão 52.
CREATE TABLE import_job_sequence (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    batch_sign INTEGER NOT NULL CHECK (batch_sign IN (-1, 1)),
    last_batch_id INTEGER NOT NULL CHECK (last_batch_id BETWEEN 0 AND 9007199254740991),
    last_job_id INTEGER NOT NULL CHECK (last_job_id BETWEEN 0 AND 9007199254740991)
);
INSERT INTO import_job_sequence
-- Um lote exigia uma conta, mas o descarte podia não deixar rastro do ID positivo.
-- Nessas bases o sinal separa as gerações e o módulo mantém a ordem de criação.
SELECT 1, CASE WHEN EXISTS (SELECT 1 FROM account) THEN -1 ELSE 1 END, MAX(
    COALESCE((SELECT MAX(id) FROM import_batch), 0),
    COALESCE((SELECT MAX(CAST(dedup_key AS INTEGER)) FROM job WHERE kind='import_parse'), 0),
    COALESCE((SELECT MAX(result_id) FROM job WHERE kind='pluggy_sync'), 0),
    COALESCE((SELECT MAX(j.value) FROM pluggy_batch p, json_each(p.initial_batch_ids) j
              WHERE j.type='integer'), 0)
), COALESCE((SELECT MAX(id) FROM job), 0);

-- O INSERT e a reserva são atômicos, inclusive para quem fornece o ID diretamente.
CREATE TRIGGER import_batch_reserve_id AFTER INSERT ON import_batch
BEGIN
    UPDATE import_job_sequence SET last_batch_id=NEW.id * batch_sign
        WHERE last_batch_id < NEW.id * batch_sign;
    SELECT RAISE(ABORT, 'import_batch_id_reused') WHERE changes() = 0;
END;

CREATE TRIGGER job_reserve_id AFTER INSERT ON job
BEGIN
    UPDATE import_job_sequence SET last_job_id=NEW.id WHERE last_job_id < NEW.id;
    SELECT RAISE(ABORT, 'job_id_reused') WHERE changes() = 0;
END;
