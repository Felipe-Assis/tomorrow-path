-- W-3: três lembretes independentes, todos desligados. Saem pelo app desktop (um por dia, cada).
ALTER TABLE settings ADD COLUMN reminder_day_enabled INTEGER NOT NULL DEFAULT 0 CHECK (reminder_day_enabled IN (0,1));
ALTER TABLE settings ADD COLUMN reminder_day_time TEXT NOT NULL DEFAULT '22:00' CHECK (reminder_day_time GLOB '[0-2][0-9]:[0-5][0-9]' AND substr(reminder_day_time,1,2) <= '23');
ALTER TABLE settings ADD COLUMN reminder_week_enabled INTEGER NOT NULL DEFAULT 0 CHECK (reminder_week_enabled IN (0,1));
ALTER TABLE settings ADD COLUMN reminder_week_time TEXT NOT NULL DEFAULT '18:00' CHECK (reminder_week_time GLOB '[0-2][0-9]:[0-5][0-9]' AND substr(reminder_week_time,1,2) <= '23');
ALTER TABLE settings ADD COLUMN reminder_month_enabled INTEGER NOT NULL DEFAULT 0 CHECK (reminder_month_enabled IN (0,1));
ALTER TABLE settings ADD COLUMN reminder_month_time TEXT NOT NULL DEFAULT '09:00' CHECK (reminder_month_time GLOB '[0-2][0-9]:[0-5][0-9]' AND substr(reminder_month_time,1,2) <= '23');
