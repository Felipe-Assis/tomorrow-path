"""CoinGecko diária; sem moeda fora da OKX não há consulta de rede."""

import time
from contextlib import closing
from datetime import datetime

import httpx

from app.db import get_conn
from app.jobs.queue import JobRun
from app.services.investments import coingecko
from app.services.investments.prices import TZ
from core.integrations.coingecko import CoinGecko
from core.integrations.okx import OkxClient


def sync(run: JobRun) -> int | None:
    with closing(get_conn(run.path)) as conn:
        if not coingecko.candidates(conn):
            return None
        with httpx.Client(trust_env=False, follow_redirects=False) as client:
            coingecko.refresh(
                conn,
                CoinGecko(client),
                OkxClient(client, sleep=time.sleep),
                now=datetime.now(TZ),
            )
    return None
