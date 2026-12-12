"""Hábitos e marcas do dia (F-23; 03 §4.2, §5.2, §6).

Os registros são a fonte; a força sai de `core.time.habits` a cada leitura. Mudar a frequência
abre um segmento datado em `frequency_segments`, sem tocar no passado (ADR-09).
"""

import json
import sqlite3
from datetime import UTC, date, timedelta
from typing import Any

from app.db import write_tx
from app.errors import api_error
from app.services.routine_ids import RoutineIdAllocator, routine_id_allocator
from core import clock as wall_clock
from core.time.habits import Pause, Segment, habit_strength

DIAS_NA_FAIXA = 7
EDITAVEIS = ("name", "trigger", "minimum", "target", "unit", "auto_rule", "archived")


def now_utc() -> str:
    return wall_clock.now(UTC).isoformat(timespec="seconds")


def not_found() -> Exception:
    return api_error(404, "habit_not_found", "Hábito não encontrado.")


def _row(con: sqlite3.Connection, habit_id: int) -> sqlite3.Row:
    row = con.execute("SELECT * FROM habit WHERE id = ?", (habit_id,)).fetchone()
    if row is None:
        raise not_found()
    return row


def pause_view(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "habit_id": row["habit_id"],
        "start_date": row["start_date"],
        "end_date": row["end_date"],
        "reason": row["reason"],
        "revision": row["revision"],
    }


def _inputs(
    con: sqlite3.Connection, row: sqlite3.Row
) -> tuple[dict[date, str], list[sqlite3.Row], list[Pause], list[Segment]]:
    records = {
        date.fromisoformat(r["local_date"]): r["result"]
        for r in con.execute(
            "SELECT local_date, result FROM habit_record WHERE habit_id = ?", (row["id"],)
        )
    }
    pause_rows = con.execute(
        "SELECT * FROM pause WHERE habit_id = ? ORDER BY start_date", (row["id"],)
    ).fetchall()
    pauses = [
        Pause(
            start=date.fromisoformat(p["start_date"]),
            end=date.fromisoformat(p["end_date"]) if p["end_date"] else None,
        )
        for p in pause_rows
    ]
    segments = [
        Segment(start=date.fromisoformat(s["start"]), n=s["n"], d=s["d"])
        for s in json.loads(row["frequency_segments"])
    ]
    return records, pause_rows, pauses, segments


def habit_view(con: sqlite3.Connection, row: sqlite3.Row, today: date) -> dict[str, Any]:
    records, pause_rows, pauses, segments = _inputs(con, row)
    result = habit_strength(
        segments=segments,
        records=records,
        pauses=pauses,
        today=today,
        unknown_without_record=row["auto_rule"] is not None,
    )

    def paused(day: date) -> bool:
        return any(p.start <= day and (p.end is None or day < p.end) for p in pauses)

    current = next(
        (
            p
            for p, model in zip(pause_rows, pauses, strict=True)
            if model.start <= today and (model.end is None or today < model.end)
        ),
        None,
    )
    days = [today - timedelta(days=offset) for offset in range(DIAS_NA_FAIXA - 1, -1, -1)]
    period = result.open_period
    return {
        "id": row["id"],
        "name": row["name"],
        "trigger": row["trigger"],
        "minimum": row["minimum"],
        "frequency_n": row["frequency_n"],
        "frequency_days": row["frequency_days"],
        "start_date": row["start_date"],
        "target": row["target"],
        "unit": row["unit"],
        "archived": bool(row["archived"]),
        "auto_rule": json.loads(row["auto_rule"]) if row["auto_rule"] else None,
        "revision": row["revision"],
        "strength": result.strength,
        "missed_in_row": result.missed_in_row,
        "paused": result.paused_today,
        "pause": pause_view(current) if current is not None else None,
        "open_period": (
            {"start": period.start, "end": period.end, "done": period.done, "target": period.target}
            if period is not None
            else None
        ),
        "days": [{"date": day, "result": records.get(day), "paused": paused(day)} for day in days],
    }


def list_habits(con: sqlite3.Connection, today: date) -> list[dict[str, Any]]:
    rows = con.execute("SELECT * FROM habit WHERE archived = 0 ORDER BY id").fetchall()
    return [habit_view(con, row, today) for row in rows]


def get_habit(con: sqlite3.Connection, habit_id: int, today: date) -> dict[str, Any]:
    return habit_view(con, _row(con, habit_id), today)


def _blank(value: Any) -> Any:
    return None if isinstance(value, str) and value == "" else value


def insert_habit(
    con: sqlite3.Connection,
    data: dict[str, Any],
    today: date,
    *,
    allocate_id: RoutineIdAllocator | None = None,
) -> int:
    """Insere na transação de escrita usando o próximo ID, calculado uma vez por lote."""
    start = data.get("start_date") or today
    if start < today:
        raise api_error(422, "before_today", "O hábito começa hoje ou numa data futura.")
    n, d = data["frequency_n"], data["frequency_days"]
    segments = [{"start": start.isoformat(), "n": n, "d": d}]
    stamp = now_utc()
    habit_id = (allocate_id or routine_id_allocator(con))("habit")
    con.execute(
        "INSERT INTO habit(id, name, trigger, minimum, frequency_n, frequency_days, period_anchor,"
        " frequency_segments, target, unit, start_date, auto_rule, created_at, updated_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            habit_id,
            data["name"],
            _blank(data.get("trigger")),
            _blank(data.get("minimum")),
            n,
            d,
            start.isoformat(),
            json.dumps(segments),
            data.get("target"),
            _blank(data.get("unit")),
            start.isoformat(),
            json.dumps(data["auto_rule"]) if data.get("auto_rule") else None,
            stamp,
            stamp,
        ),
    )
    return habit_id


def create_habit(con: sqlite3.Connection, data: dict[str, Any], today: date) -> dict[str, Any]:
    with write_tx(con):
        habit_id = insert_habit(con, data, today)
    return get_habit(con, habit_id, today)


def update_habit(
    con: sqlite3.Connection,
    habit_id: int,
    expected_revision: int,
    changes: dict[str, Any],
    today: date,
) -> dict[str, Any]:
    with write_tx(con):
        row = _row(con, habit_id)
        if row["revision"] != expected_revision:
            raise api_error(
                409,
                "revision_conflict",
                "O hábito mudou em outra tela. Recarregue e tente de novo.",
            )
        values: dict[str, Any] = {}
        for field in EDITAVEIS:
            if field in changes:
                value = _blank(changes[field])
                if field == "auto_rule":
                    value = json.dumps(value) if value else None
                elif field == "archived":
                    value = int(bool(value))
                values[field] = value
        if "name" in values and values["name"] is None:
            raise api_error(422, "validation_error", "O hábito precisa de um nome.")
        n = changes.get("frequency_n") or row["frequency_n"]
        d = changes.get("frequency_days") or row["frequency_days"]
        if not 0 < n <= d:
            raise api_error(
                422, "invalid_frequency", "A frequência precisa ser de 1 a D vezes em D dias."
            )
        if (n, d) != (row["frequency_n"], row["frequency_days"]):
            segments = json.loads(row["frequency_segments"])
            start = _new_segment_start(con, row, d, today)
            # Segmento que começaria no mesmo dia (ou ainda não começou) é trocado.
            if date.fromisoformat(segments[-1]["start"]) >= start:
                segments[-1] = {**segments[-1], "start": start.isoformat(), "n": n, "d": d}
            else:
                segments.append({"start": start.isoformat(), "n": n, "d": d})
            values.update(
                frequency_n=n,
                frequency_days=d,
                period_anchor=segments[-1]["start"],
                frequency_segments=json.dumps(segments),
            )
        if values:
            assignments = ", ".join(f"{name} = ?" for name in values)
            con.execute(
                f"UPDATE habit SET {assignments}, updated_at = ?, revision = revision + 1"
                " WHERE id = ?",
                (*values.values(), now_utc(), habit_id),
            )
    return get_habit(con, habit_id, today)


def _new_segment_start(con: sqlite3.Connection, row: sqlite3.Row, d: int, today: date) -> date:
    """Início do segmento da frequência nova.

    Com um período flexível aberto, o segmento novo começa nele: as marcas desse período passam a
    contar para o alvo novo, e os períodos fechados ficam intactos (ADR-09). Para diário, começa
    hoje: reagrupar o período aberto em dias puniria os dias de descanso que ele permitia.
    """
    start = date.fromisoformat(row["start_date"])
    if start > today:
        return start
    records, _, pauses, segments = _inputs(con, row)
    period = habit_strength(segments=segments, records=records, pauses=pauses, today=today)
    if d > 1 and period.open_period is not None:
        return period.open_period.start
    return today


def put_record(
    con: sqlite3.Connection,
    habit_id: int,
    day: date,
    data: dict[str, Any],
    today: date,
) -> dict[str, Any]:
    with write_tx(con):
        row = _row(con, habit_id)
        if row["archived"]:
            raise api_error(409, "habit_archived", "Este hábito está arquivado.")
        if day > today:
            raise api_error(422, "future_date", "Só dá para marcar hoje ou um dia que já passou.")
        if day.isoformat() < row["start_date"]:
            raise api_error(422, "before_start", "Este dia é anterior ao início do hábito.")
        con.execute(
            "INSERT INTO habit_record(habit_id, local_date, result, value, actual_min, recorded_at,"
            " origin) VALUES (?, ?, ?, ?, ?, ?, 'pc')"
            " ON CONFLICT(habit_id, local_date) DO UPDATE SET result = excluded.result,"
            " value = excluded.value, actual_min = excluded.actual_min,"
            " recorded_at = excluded.recorded_at, origin = 'pc'",
            (
                habit_id,
                day.isoformat(),
                data["result"],
                data.get("value"),
                data.get("actual_min"),
                now_utc(),
            ),
        )
    return get_habit(con, habit_id, today)


def delete_record(con: sqlite3.Connection, habit_id: int, day: date, today: date) -> dict[str, Any]:
    with write_tx(con):
        _row(con, habit_id)
        # Mesmo sem marca atual, a exclusão do PC vence uma fila ainda não recebida.
        con.execute(
            "INSERT OR IGNORE INTO mobile_habit_deleted(habit_id, local_date) VALUES (?, ?)",
            (habit_id, day.isoformat()),
        )
        con.execute(
            "DELETE FROM habit_record WHERE habit_id = ? AND local_date = ?",
            (habit_id, day.isoformat()),
        )
    return get_habit(con, habit_id, today)
