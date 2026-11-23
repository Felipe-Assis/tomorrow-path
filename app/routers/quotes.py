import re
from collections.abc import Iterator
from datetime import datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Response
from pydantic import Field, SecretStr, StrictBool, field_validator

from app.models.money import Strict
from app.routers.money_core import Db
from app.services.investments import prices
from core import clock as wall_clock

router = APIRouter(prefix="/api/quotes", tags=["quotes"])


def get_client() -> Iterator[httpx.Client]:
    with httpx.Client(trust_env=False, follow_redirects=False) as client:
        yield client


def get_now() -> datetime:
    return wall_clock.now(prices.TZ)


class KeyIn(Strict):
    key: SecretStr = Field(min_length=1, max_length=1024)

    @field_validator("key")
    @classmethod
    def valid_key(cls, key: SecretStr) -> SecretStr:
        if not re.fullmatch(r"[\x21-\x7e]+", key.get_secret_value()):
            raise ValueError("A chave deve conter apenas caracteres visíveis, sem espaços.")
        return key


class FallbackIn(Strict):
    enabled: StrictBool


@router.get("")
def settings(con: Db, response: Response) -> prices.QuotesSettings:
    response.headers["Cache-Control"] = "no-store"
    return prices.get_settings(con)


@router.put("/keys/{provider}")
def save_key(
    provider: prices.Provider, body: KeyIn, con: Db, response: Response
) -> prices.QuotesSettings:
    response.headers["Cache-Control"] = "no-store"
    return prices.save_key(con, provider, body.key.get_secret_value())


@router.delete("/keys/{provider}")
def delete_key(provider: prices.Provider, con: Db, response: Response) -> prices.QuotesSettings:
    response.headers["Cache-Control"] = "no-store"
    return prices.save_key(con, provider, None)


@router.patch("/fallback")
def fallback(body: FallbackIn, con: Db, response: Response) -> prices.QuotesSettings:
    response.headers["Cache-Control"] = "no-store"
    with con:
        con.execute("UPDATE quote_config SET fallback_enabled=? WHERE id=1", (body.enabled,))
        if not body.enabled:
            con.execute(
                "UPDATE integration_state SET status='desligada' WHERE name='alpha_vantage'"
            )
    return prices.get_settings(con)


@router.post("/refresh")
def refresh(
    con: Db,
    response: Response,
    client: Annotated[httpx.Client, Depends(get_client)],
    now: Annotated[datetime, Depends(get_now)],
) -> prices.QuotesSettings:
    response.headers["Cache-Control"] = "no-store"
    return prices.refresh(con, client, now=now)


@router.get("/evolution")
def evolution(
    con: Db, response: Response, now: Annotated[datetime, Depends(get_now)]
) -> prices.Evolution:
    response.headers["Cache-Control"] = "no-store"
    return prices.evolution(con, on=now.astimezone(prices.TZ).date())
