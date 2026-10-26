import json
import sqlite3
from collections.abc import Callable
from datetime import datetime, timedelta

import httpx
from pydantic import BaseModel

from app.db import write_tx
from app.models.settings import IntegrationState
from core.integrations.weather import (
    ATTRIBUTIONS,
    Provider,
    WeatherPoint,
    at_hour,
    fetch_weather,
    parse_weather,
)


class WeatherOut(BaseModel):
    enabled: bool
    city: str = "Rio de Janeiro"
    provider: Provider | None
    attribution: str | None
    fetched_at: datetime | None
    stale: bool
    data: WeatherPoint | None
    integration: IntegrationState


def cached_weather(
    con: sqlite3.Connection, *, now: datetime, at: datetime | None = None
) -> WeatherOut:
    enabled = bool(con.execute("SELECT weather_enabled FROM settings WHERE id=1").fetchone()[0])
    row = con.execute("SELECT * FROM weather_cache WHERE id=1").fetchone()
    integration = IntegrationState(
        **dict(con.execute("SELECT * FROM integration_state WHERE name='weather'").fetchone())
    )
    fetched = datetime.fromisoformat(row["fetched_at"]) if row["fetched_at"] else None
    age = now - fetched if fetched else None
    stale = age is None or age > timedelta(minutes=60)
    usable = age is not None and timedelta(0) <= age <= timedelta(hours=6)
    point = None
    if enabled and usable and row["payload"]:
        try:
            point = at_hour(parse_weather(row["provider"], json.loads(row["payload"])), at or now)
        except ValueError:
            usable = False
    if not enabled:
        integration.status = "desligada"
    elif not usable and fetched:
        integration.status = "erro"
    elif stale and integration.status == "ok":
        integration.status = "atrasada"
    return WeatherOut(
        enabled=enabled,
        provider=row["provider"],
        attribution=ATTRIBUTIONS.get(row["provider"]),
        fetched_at=fetched,
        stale=stale,
        data=point,
        integration=integration,
    )


def set_enabled(con: sqlite3.Connection, enabled: bool, *, now: datetime) -> WeatherOut:
    with write_tx(con):
        con.execute(
            "UPDATE settings SET weather_enabled=?,revision=revision+1 "
            "WHERE id=1 AND weather_enabled!=?",
            (enabled, enabled),
        )
        row = con.execute("SELECT fetched_at FROM weather_cache WHERE id=1").fetchone()
        status = "desligada"
        if enabled:
            status = (
                "ok"
                if row[0] and now - datetime.fromisoformat(row[0]) <= timedelta(minutes=60)
                else "atrasada"
            )
        con.execute("UPDATE integration_state SET status=? WHERE name='weather'", (status,))
    return cached_weather(con, now=now)


async def refresh_weather(
    con: sqlite3.Connection,
    client: httpx.AsyncClient,
    *,
    clock: Callable[[], datetime],
    contact: str = "",
    at: datetime | None = None,
) -> WeatherOut:
    now = clock()
    # Reserva no banco antes do HTTP: PC, celular e abas compartilham o mesmo limite.
    with write_tx(con):
        cached = cached_weather(con, now=now, at=at)
        row = con.execute("SELECT last_attempt_at FROM weather_cache WHERE id=1").fetchone()
        recent_attempt = row[0] and now - datetime.fromisoformat(row[0]) < timedelta(minutes=60)
        if not cached.enabled or not cached.stale or recent_attempt:
            return cached
        con.execute("UPDATE weather_cache SET last_attempt_at=? WHERE id=1", (now.isoformat(),))
    result = await fetch_weather(client, contact=contact)
    finished = clock()
    with write_tx(con):
        setting = con.execute("SELECT weather_enabled FROM settings WHERE id=1").fetchone()
        # Desligar durante uma busca vence o resultado que ainda está em trânsito.
        if not setting[0]:
            return cached_weather(con, now=finished, at=at)
        if result.payload is not None:
            con.execute(
                "UPDATE weather_cache SET provider=?,payload=?,fetched_at=? WHERE id=1",
                (
                    result.provider,
                    json.dumps(result.payload, ensure_ascii=False),
                    finished.isoformat(),
                ),
            )
            con.execute(
                "UPDATE integration_state SET status='ok',last_success_at=?,last_error_code=NULL "
                "WHERE name='weather'",
                (finished.isoformat(),),
            )
        else:
            usable = cached.fetched_at is not None and finished - cached.fetched_at <= timedelta(
                hours=6
            )
            con.execute(
                "UPDATE integration_state SET status=?,last_error_code=? WHERE name='weather'",
                ("atrasada" if usable else "erro", result.error_code),
            )
    return cached_weather(con, now=finished, at=at)
