import json
import sqlite3
from typing import Literal

from app.errors import api_error
from app.models.settings import IntegrationState, SettingsOut, SettingsPatch
from app.services.money import fetch_one, now_iso, require_revision
from app.settings import ROOT


def record_read(
    con: sqlite3.Connection,
    name: Literal["b3", "inter", "okx"],
    detail: Literal["arquivo", "manual"],
) -> None:
    """A leitura e seu estado pertencem à mesma transação do gravador."""
    con.execute(
        "UPDATE integration_state SET status='ok',last_success_at=?,"
        "last_error_code=NULL,detail=? WHERE name=?",
        (now_iso(), detail, name),
    )


def get_settings(con: sqlite3.Connection) -> SettingsOut:
    row = dict(con.execute("SELECT * FROM settings WHERE id=1").fetchone())
    row["mcp_command"] = (
        "claude mcp add --transport stdio --scope user tomorrowpath -- "
        f'uv --directory "{ROOT}" run tomorrowpath-mcp'
    )
    goal = con.execute("SELECT target FROM goal WHERE id=?", (row["reserve_goal_id"],)).fetchone()
    row["reserve_target_cents"] = goal["target"] if goal else None
    row["money_forecasts"] = json.loads(row.pop("money_forecasts_json"))
    for field in ("sleep_window", "day_window"):
        row[field] = json.loads(row[field])
    integrations = []
    for state in con.execute("SELECT * FROM integration_state ORDER BY name"):
        item = IntegrationState(**dict(state))
        if item.name in {"b3", "inter"}:
            market = "b3" if item.name == "b3" else "eua"
            origins = ("arquivo", "arquivo") if item.name == "b3" else ("arquivo", "manual")
            position = con.execute(
                "SELECT p.as_of, p.created_at FROM position p JOIN asset a ON a.id=p.asset_id"
                " WHERE a.market=? AND p.origin IN (?, ?)"
                " ORDER BY p.as_of DESC, p.created_at DESC LIMIT 1",
                (market, *origins),
            ).fetchone()
            if position:
                item.position_as_of = position["as_of"]
                if item.last_success_at is None:
                    item.last_success_at = position["created_at"]
                    if item.status == "desligada":
                        item.status = "ok"
        integrations.append(item)
    return SettingsOut(**row, integrations=integrations)


def update_settings(con: sqlite3.Connection, body: SettingsPatch) -> SettingsOut:
    require_revision(con, "settings", 1, body.expected_revision)
    for forecast in body.money_forecasts or []:
        ids = {
            expense.category_id for expense in forecast.expenses if expense.category_id is not None
        }
        for category_id in ids:
            category = fetch_one(con, "SELECT * FROM category WHERE id=?", category_id)
            if (
                category is None
                or category["type"] != "despesa"
                or category["archived_at"] is not None
            ):
                raise api_error(422, "forecast_category", "Escolha categorias de despesa ativas.")
            if category["parent_id"] in ids:
                raise api_error(
                    422, "forecast_overlap", "Preveja a despesa na categoria mãe ou nas filhas."
                )
    changes = body.model_dump(exclude_unset=True, exclude={"expected_revision"})
    for field in ("sleep_window", "day_window"):
        if field in changes:
            changes[field] = json.dumps(changes[field])
    if "reserve_target_cents" in changes:
        from app.services.goals.portfolio_progress import set_reserve_target

        set_reserve_target(con, changes.pop("reserve_target_cents"))
        changes["reserve_goal_id"] = con.execute(
            "SELECT reserve_goal_id FROM settings WHERE id=1"
        ).fetchone()[0]
    if "money_forecasts" in changes:
        changes["money_forecasts_json"] = json.dumps(
            changes.pop("money_forecasts"), ensure_ascii=False
        )
    if changes:
        columns = ", ".join(f"{name}=?" for name in changes)
        con.execute(
            f"UPDATE settings SET {columns},revision=revision+1 WHERE id=1", list(changes.values())
        )
    return get_settings(con)
