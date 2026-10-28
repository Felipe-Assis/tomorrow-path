-- X-10: humor de um toque no encerramento. Categoria, não nota: nada de número nem média.
ALTER TABLE day_close ADD COLUMN mood TEXT CHECK (mood IS NULL OR mood IN ('leve','normal','pesado'));
