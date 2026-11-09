-- Recria o gatilho da lápide de hábito num banco já migrado (a 39 foi corrigida no lugar,
-- mas um banco na versão 39 ou maior mantém o gatilho antigo). O recálculo do sono apaga e
-- regrava o registro origin='sono' a cada noite; essa exclusão não é decisão do usuário e
-- não pode gravar lápide, senão a marca feita no celular volta como 'kept' e é descartada.
-- A exclusão manual da marca automática continua protegida: habits.delete_record grava a
-- lápide por conta própria.
DROP TRIGGER IF EXISTS mobile_preserve_habit_deletion;
CREATE TRIGGER mobile_preserve_habit_deletion AFTER DELETE ON habit_record
WHEN OLD.origin <> 'sono'
BEGIN
    INSERT OR IGNORE INTO mobile_habit_deleted(habit_id, local_date)
    VALUES (OLD.habit_id, OLD.local_date);
END;
