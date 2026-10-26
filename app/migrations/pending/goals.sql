-- Metas e listas finitas (WP 3.1, F-30 e F-33; 03 §4.3).
CREATE TABLE life_area (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 500),
    position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
    revision INTEGER NOT NULL DEFAULT 1
);
ALTER TABLE task ADD COLUMN area_id INTEGER REFERENCES life_area(id);
CREATE INDEX task_area ON task(area_id);

CREATE TABLE goal (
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
    progress_source TEXT NOT NULL DEFAULT 'manual' CHECK (progress_source IN ('manual','lista','sala')),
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
CREATE TABLE milestone (
    id INTEGER PRIMARY KEY,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 500),
    position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
    target,
    due_date TEXT,
    done_at TEXT,
    revision INTEGER NOT NULL DEFAULT 1,
    UNIQUE(id, goal_id)
);
-- A unidade pertence à meta; CHECK não pode consultar a tabela pai.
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
CREATE TABLE finite_list (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 500),
    domain TEXT NOT NULL CHECK (domain IN ('filme','serie','curso')),
    description TEXT,
    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
    revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE list_item (
    -- IDs não voltam a identificar outro item depois da remoção.
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id INTEGER NOT NULL REFERENCES finite_list(id),
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 500),
    position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
    state TEXT NOT NULL DEFAULT 'quero' CHECK (state IN ('quero','em_andamento','concluido','desisti')),
    progress TEXT,
    total TEXT,
    unit TEXT,
    completed_at TEXT,
    revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE goal_link (
    -- A identidade do vínculo faz parte das chaves das observações imutáveis.
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    milestone_id INTEGER,
    kind TEXT NOT NULL CHECK (kind IN ('tarefa','habito','lista','item_lista')),
    task_id INTEGER REFERENCES task(id),
    habit_id INTEGER REFERENCES habit(id),
    list_id INTEGER REFERENCES finite_list(id),
    list_item_id INTEGER REFERENCES list_item(id),
    role TEXT NOT NULL CHECK (role IN ('apoio','progresso')),
    FOREIGN KEY(milestone_id, goal_id) REFERENCES milestone(id, goal_id),
    CHECK ((kind='tarefa' AND task_id IS NOT NULL AND habit_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (kind='habito' AND habit_id IS NOT NULL AND task_id IS NULL AND list_id IS NULL AND list_item_id IS NULL)
        OR (kind='lista' AND list_id IS NOT NULL AND task_id IS NULL AND habit_id IS NULL AND list_item_id IS NULL)
        OR (kind='item_lista' AND list_item_id IS NOT NULL AND task_id IS NULL AND habit_id IS NULL AND list_id IS NULL))
);
CREATE UNIQUE INDEX goal_task_primary ON goal_link(task_id) WHERE task_id IS NOT NULL;
CREATE UNIQUE INDEX goal_habit_primary ON goal_link(habit_id) WHERE habit_id IS NOT NULL;
CREATE UNIQUE INDEX goal_list_once ON goal_link(goal_id,list_id) WHERE list_id IS NOT NULL;
CREATE UNIQUE INDEX goal_item_once ON goal_link(goal_id,list_item_id) WHERE list_item_id IS NOT NULL;
-- Sem regra de agregação explícita, só uma fonte de progresso por meta.
CREATE UNIQUE INDEX goal_progress_link ON goal_link(goal_id) WHERE role='progresso';

CREATE TABLE goal_progress (
    id INTEGER PRIMARY KEY,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    observed_at TEXT NOT NULL,
    value,
    unit TEXT NOT NULL CHECK (unit IN ('item','livro','jogo','filme','pagina','minuto','BRL')),
    source TEXT NOT NULL CHECK (source IN ('manual','lista','sala')),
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
CREATE TABLE goal_state_event (
    id INTEGER PRIMARY KEY,
    goal_id INTEGER NOT NULL REFERENCES goal(id),
    from_state TEXT NOT NULL CHECK (from_state IN ('ativa','pausada','concluida','desisti')),
    to_state TEXT NOT NULL CHECK (to_state IN ('ativa','pausada','concluida','desisti')),
    happened_at TEXT NOT NULL,
    reason TEXT,
    operation_id TEXT NOT NULL UNIQUE,
    CHECK (from_state != to_state)
);
CREATE TRIGGER goal_progress_no_update BEFORE UPDATE ON goal_progress
BEGIN SELECT RAISE(ABORT, 'append_only'); END;
CREATE TRIGGER goal_progress_no_delete BEFORE DELETE ON goal_progress
BEGIN SELECT RAISE(ABORT, 'append_only'); END;
CREATE TRIGGER goal_event_no_update BEFORE UPDATE ON goal_state_event
BEGIN SELECT RAISE(ABORT, 'append_only'); END;
CREATE TRIGGER goal_event_no_delete BEFORE DELETE ON goal_state_event
BEGIN SELECT RAISE(ABORT, 'append_only'); END;
