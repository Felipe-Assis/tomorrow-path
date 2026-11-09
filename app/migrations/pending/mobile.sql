-- UUIDs não expiram: um celular pode reenviar uma captura antiga após perder a resposta.
CREATE TABLE mobile_receipt (
    client_id TEXT PRIMARY KEY NOT NULL
) WITHOUT ROWID;

CREATE TABLE mobile_habit_deleted (
    habit_id INTEGER NOT NULL REFERENCES habit(id),
    local_date TEXT NOT NULL,
    PRIMARY KEY (habit_id, local_date)
) WITHOUT ROWID;

-- DELETE do PC não pode permitir que uma marca atrasada do celular volte a existir.
-- A marca automática do sono é recalculada a cada noite; apagá-la não é decisão do usuário
-- (a exclusão manual dela grava a lápide em habits.delete_record).
CREATE TRIGGER mobile_preserve_habit_deletion AFTER DELETE ON habit_record
WHEN OLD.origin <> 'sono'
BEGIN
    INSERT OR IGNORE INTO mobile_habit_deleted(habit_id, local_date)
    VALUES (OLD.habit_id, OLD.local_date);
END;
