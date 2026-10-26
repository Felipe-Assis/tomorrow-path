-- WP 3.9: carteira como fonte de progresso e alvo da reserva na meta.

DROP TRIGGER milestone_target_insert;
DROP TRIGGER milestone_target_update;
DROP TRIGGER goal_milestone_unit_update;
CREATE TABLE goal_new (
    id INTEGER PRIMARY KEY,
    area_id INTEGER NOT NULL REFERENCES life_area(id),
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 500),
    reason TEXT,
    unit TEXT NOT NULL CHECK (unit IN ('item','livro','jogo','filme','pagina','minuto','BRL')),
    -- Sem afinidade: BRL mantém INTEGER; outras unidades mantêm texto decimal exato.
    target NOT NULL,
    initial_value NOT NULL,
    start_date TEXT NOT NULL,
    pace,
    period_days INTEGER CHECK (period_days > 0),
    tolerance NOT NULL,
    due_date TEXT,
    remaining_minutes INTEGER CHECK (remaining_minutes >= 0),
    remaining_cents INTEGER CHECK (remaining_cents >= 0),
    effort_minutes INTEGER CHECK (effort_minutes >= 0),
    contribution_cents INTEGER CHECK (contribution_cents >= 0),
    progress_source TEXT NOT NULL DEFAULT 'manual' CHECK (progress_source IN ('manual','lista','sala','carteira')),
    state TEXT NOT NULL DEFAULT 'ativa' CHECK (state IN ('ativa','pausada','concluida','desisti')),
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (due_date IS NULL OR due_date >= start_date),
    CHECK ((unit='BRL' AND typeof(target)='integer' AND typeof(initial_value)='integer'
            AND typeof(tolerance)='integer' AND (pace IS NULL OR typeof(pace)='integer'))
        OR (unit!='BRL' AND typeof(target)='text' AND typeof(initial_value)='text'
            AND typeof(tolerance)='text' AND (pace IS NULL OR typeof(pace)='text'))),
    CHECK ((pace IS NULL) = (period_days IS NULL)),
    CHECK (state != 'ativa' OR remaining_minutes IS NOT NULL OR remaining_cents IS NOT NULL
           OR effort_minutes IS NOT NULL OR contribution_cents IS NOT NULL)
);
INSERT INTO goal_new SELECT * FROM goal;
DROP TABLE goal;
ALTER TABLE goal_new RENAME TO goal;


CREATE TABLE goal_link_new (
    -- A identidade do vínculo faz parte das chaves das observações imutáveis.
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    milestone_id INTEGER,
    kind TEXT NOT NULL CHECK (kind IN ('tarefa','habito','lista','item_lista','investimento')),
    task_id INTEGER REFERENCES task(id),
    habit_id INTEGER REFERENCES habit(id),
    list_id INTEGER REFERENCES finite_list(id),
    list_item_id INTEGER REFERENCES list_item(id),
    account_id INTEGER REFERENCES account(id),
    asset_id INTEGER REFERENCES asset(id),
    role TEXT NOT NULL CHECK (role IN ('apoio','progresso')),
    FOREIGN KEY(milestone_id, goal_id) REFERENCES milestone(id, goal_id),
    CHECK ((kind='investimento' AND account_id IS NOT NULL AND asset_id IS NOT NULL
        AND task_id IS NULL AND habit_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (account_id IS NULL AND asset_id IS NULL AND ((kind='tarefa' AND task_id IS NOT NULL AND habit_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (kind='habito' AND habit_id IS NOT NULL AND task_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (kind='lista' AND list_id IS NOT NULL AND task_id IS NULL AND habit_id IS NULL AND list_item_id IS NULL)
        OR (kind='item_lista' AND list_item_id IS NOT NULL AND task_id IS NULL AND habit_id IS NULL AND list_id IS NULL))))
);
INSERT INTO goal_link_new(id,goal_id,milestone_id,kind,task_id,habit_id,list_id,list_item_id,role) SELECT * FROM goal_link;
UPDATE sqlite_sequence SET seq=max(seq,coalesce((SELECT seq FROM sqlite_sequence WHERE name='goal_link'),0)) WHERE name='goal_link_new';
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
CREATE TRIGGER goal_source_exclusive BEFORE INSERT ON goal_link
WHEN NEW.role='progresso' AND EXISTS (
    SELECT 1 FROM goal_link WHERE goal_id=NEW.goal_id AND role='progresso'
    AND (kind!='investimento' OR NEW.kind!='investimento')
)
BEGIN SELECT RAISE(ABORT, 'mixed_progress_sources'); END;

CREATE TABLE goal_progress_new (
    id INTEGER PRIMARY KEY,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    observed_at TEXT NOT NULL,
    value,
    unit TEXT NOT NULL CHECK (unit IN ('item','livro','jogo','filme','pagina','minuto','BRL')),
    source TEXT NOT NULL CHECK (source IN ('manual','lista','sala','carteira')),
    quality TEXT NOT NULL CHECK (quality IN ('measured','estimated','unknown')),
    source_key TEXT NOT NULL,
    supersedes_id INTEGER,
    UNIQUE(goal_id,source_key),
    UNIQUE(id,goal_id),
    FOREIGN KEY(supersedes_id,goal_id) REFERENCES goal_progress(id,goal_id),
    CHECK ((value IS NULL) = (quality='unknown')),
    CHECK (value IS NULL OR (unit='BRL' AND typeof(value)='integer')
        OR (unit!='BRL' AND typeof(value)='text'))
);
INSERT INTO goal_progress_new SELECT * FROM goal_progress;
DROP TABLE goal_progress;
ALTER TABLE goal_progress_new RENAME TO goal_progress;


CREATE TRIGGER milestone_target_insert BEFORE INSERT ON milestone
WHEN NEW.target IS NOT NULL AND typeof(NEW.target) != (
    SELECT CASE WHEN unit='BRL' THEN 'integer' ELSE 'text' END FROM goal WHERE id=NEW.goal_id
)
BEGIN SELECT RAISE(ABORT, 'invalid_milestone_target'); END;
CREATE TRIGGER milestone_target_update BEFORE UPDATE OF target,goal_id ON milestone
WHEN NEW.target IS NOT NULL AND typeof(NEW.target) != (
    SELECT CASE WHEN unit='BRL' THEN 'integer' ELSE 'text' END FROM goal WHERE id=NEW.goal_id
)
BEGIN SELECT RAISE(ABORT, 'invalid_milestone_target'); END;
CREATE TRIGGER goal_milestone_unit_update BEFORE UPDATE OF unit ON goal
WHEN EXISTS (
    SELECT 1 FROM milestone WHERE goal_id=NEW.id AND target IS NOT NULL
    AND typeof(target) != CASE WHEN NEW.unit='BRL' THEN 'integer' ELSE 'text' END
)
BEGIN SELECT RAISE(ABORT, 'invalid_milestone_target'); END;

CREATE TRIGGER goal_progress_no_update BEFORE UPDATE ON goal_progress
BEGIN SELECT RAISE(ABORT, 'append_only'); END;
CREATE TRIGGER goal_progress_no_delete BEFORE DELETE ON goal_progress
BEGIN SELECT RAISE(ABORT, 'append_only'); END;


ALTER TABLE settings ADD COLUMN reserve_goal_id INTEGER REFERENCES goal(id);
INSERT INTO life_area(name)
SELECT 'Dinheiro' WHERE EXISTS (SELECT 1 FROM settings WHERE reserve_target_cents>0)
AND NOT EXISTS (SELECT 1 FROM life_area WHERE name='Dinheiro' AND archived=0);
INSERT INTO goal(area_id,title,unit,target,initial_value,start_date,tolerance,remaining_minutes)
SELECT (SELECT id FROM life_area WHERE name='Dinheiro' AND archived=0 ORDER BY id LIMIT 1),
    'Reserva de emergência','BRL',reserve_target_cents,0,date('now'),0,0
FROM settings WHERE reserve_target_cents>0;
UPDATE settings SET reserve_goal_id=last_insert_rowid() WHERE reserve_target_cents>0;
ALTER TABLE settings DROP COLUMN reserve_target_cents;
