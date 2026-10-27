-- WP 3.6: meta que conta pelo resumo anual de uma sala (03 §4.3, goal_link resumo_sala:
-- sala + leitor + ano + medida). O CHECK de goal_link só muda reconstruindo a tabela.

CREATE TABLE goal_link_new (
    -- A identidade do vínculo faz parte das chaves das observações imutáveis.
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    milestone_id INTEGER,
    kind TEXT NOT NULL CHECK (kind IN ('tarefa','habito','lista','item_lista','investimento','resumo_sala')),
    task_id INTEGER REFERENCES task(id),
    habit_id INTEGER REFERENCES habit(id),
    list_id INTEGER REFERENCES finite_list(id),
    list_item_id INTEGER REFERENCES list_item(id),
    account_id INTEGER REFERENCES account(id),
    asset_id INTEGER REFERENCES asset(id),
    room TEXT CHECK (room IN ('reading','gaming')),
    -- Leitor explícito no Reading Room e vazio no Gaming Room, como em room_summary_cache.
    room_reader TEXT,
    room_year INTEGER CHECK (room_year BETWEEN 2000 AND 2100),
    measure TEXT CHECK (measure IN ('books_finished','pages_read','games_finished','play_minutes')),
    role TEXT NOT NULL CHECK (role IN ('apoio','progresso')),
    FOREIGN KEY(milestone_id, goal_id) REFERENCES milestone(id, goal_id),
    CHECK ((kind='resumo_sala') = (room IS NOT NULL)),
    CHECK (kind!='resumo_sala' OR (role='progresso' AND room_year IS NOT NULL AND measure IS NOT NULL
        AND task_id IS NULL AND habit_id IS NULL AND list_id IS NULL AND list_item_id IS NULL
        AND account_id IS NULL AND asset_id IS NULL
        AND ((room='reading' AND room_reader<>'' AND measure IN ('books_finished','pages_read'))
            OR (room='gaming' AND room_reader='' AND measure IN ('games_finished','play_minutes'))))),
    CHECK (kind='resumo_sala' OR (room_reader IS NULL AND room_year IS NULL AND measure IS NULL)),
    CHECK (kind='resumo_sala' OR (kind='investimento' AND account_id IS NOT NULL AND asset_id IS NOT NULL
        AND task_id IS NULL AND habit_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (account_id IS NULL AND asset_id IS NULL AND ((kind='tarefa' AND task_id IS NOT NULL AND habit_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (kind='habito' AND habit_id IS NOT NULL AND task_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (kind='lista' AND list_id IS NOT NULL AND task_id IS NULL AND habit_id IS NULL AND list_item_id IS NULL)
        OR (kind='item_lista' AND list_item_id IS NOT NULL AND task_id IS NULL AND habit_id IS NULL AND list_id IS NULL))))
);
INSERT INTO goal_link_new(id,goal_id,milestone_id,kind,task_id,habit_id,list_id,list_item_id,account_id,asset_id,role)
SELECT id,goal_id,milestone_id,kind,task_id,habit_id,list_id,list_item_id,account_id,asset_id,role FROM goal_link;
-- IDs apagados não voltam a ser usados, mesmo com a tabela vazia.
INSERT INTO sqlite_sequence(name,seq) SELECT 'goal_link_new',0
WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name='goal_link_new');
UPDATE sqlite_sequence SET seq=max(seq,coalesce((SELECT seq FROM sqlite_sequence WHERE name='goal_link'),0))
WHERE name='goal_link_new';
DROP TABLE goal_link;
ALTER TABLE goal_link_new RENAME TO goal_link;

CREATE UNIQUE INDEX goal_task_primary ON goal_link(task_id) WHERE task_id IS NOT NULL;
CREATE UNIQUE INDEX goal_habit_primary ON goal_link(habit_id) WHERE habit_id IS NOT NULL;
CREATE UNIQUE INDEX goal_list_once ON goal_link(goal_id,list_id) WHERE list_id IS NOT NULL;
CREATE UNIQUE INDEX goal_item_once ON goal_link(goal_id,list_item_id) WHERE list_item_id IS NOT NULL;
-- Sem regra de agregação explícita, só uma fonte de progresso por meta.
CREATE UNIQUE INDEX goal_progress_link ON goal_link(goal_id) WHERE role='progresso' AND kind!='investimento';
CREATE UNIQUE INDEX goal_investment_once ON goal_link(goal_id,account_id,asset_id) WHERE kind='investimento';
CREATE UNIQUE INDEX goal_investment_primary ON goal_link(account_id,asset_id) WHERE kind='investimento' AND role='progresso';
CREATE INDEX goal_link_room ON goal_link(room,room_reader,room_year) WHERE kind='resumo_sala';
CREATE TRIGGER goal_source_exclusive BEFORE INSERT ON goal_link
WHEN NEW.role='progresso' AND EXISTS (
    SELECT 1 FROM goal_link WHERE goal_id=NEW.goal_id AND role='progresso'
    AND (kind!='investimento' OR NEW.kind!='investimento')
)
BEGIN SELECT RAISE(ABORT, 'mixed_progress_sources'); END;
