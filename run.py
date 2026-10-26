# Origem: gaming-room@07eab5c, run.py, 2026-10-26; funda??o local sem jogos.
import argparse
from collections.abc import Sequence

import uvicorn

from app.settings import Settings

settings = Settings()

# O SSE /api/events fica aberto enquanto houver aba; sem prazo, desligar (ou o --reload) esperaria
# todas as abas fecharem. Passado o prazo, o uvicorn cancela as conexões que sobraram.
SHUTDOWN_GRACE_SECONDS = 3


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Sobe o backend do TomorrowPath (FastAPI/uvicorn)."
    )
    parser.add_argument(
        "--reload",
        action="store_true",
        help="Recarrega ao mudar arquivos (modo dev; o run_dev.ps1 usa). Desligado por padrão: "
        "o reload vigia a árvore toda, inclusive frontend/node_modules.",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> None:
    args = parse_args(argv)
    uvicorn.run(
        "app.main:create_app",
        factory=True,
        host=settings.host,
        port=settings.port,
        reload=args.reload,
        timeout_graceful_shutdown=SHUTDOWN_GRACE_SECONDS,
        access_log=False,
    )


if __name__ == "__main__":
    main()
