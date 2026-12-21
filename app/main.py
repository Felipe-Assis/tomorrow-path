# Origem: gaming-room@07eab5c, app/main.py, 2026-10-26;
# factory sem domínio dos jogos e I/O no lifespan.
from asyncio import Lock
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, closing
from datetime import UTC

from fastapi import FastAPI
from fastapi.responses import FileResponse

from app.db import get_conn, init_db
from app.errors import ERROR_RESPONSES, api_error, install_error_handlers
from app.jobs.band_watch import BandWatch
from app.jobs.benchmarks import DailyBenchmarks
from app.jobs.google_calendar import install as install_google
from app.jobs.lastfm import DailyLastFm, make_work
from app.jobs.lastfm import open_client as open_lastfm
from app.jobs.okx_sync import DailyOkx, open_client
from app.jobs.prices import DailyPrices
from app.jobs.queue import JobQueue
from app.routers import goals, goals_fit, goals_portfolio, lists, pauses, time_habits, time_sleep
from app.routers.ai_import import router as ai_import_router
from app.routers.ai_settings import router as ai_settings_router
from app.routers.backups import router as backups_router
from app.routers.exports import router as exports_router
from app.routers.health import router
from app.routers.import_profiles import router as import_profiles_router
from app.routers.imports import router as imports_router
from app.routers.investment_benchmarks import router as investment_benchmarks_router
from app.routers.investment_imports import router as investment_imports_router
from app.routers.investments import router as investments_router
from app.routers.jobs import router as jobs_router
from app.routers.lastfm import router as lastfm_router
from app.routers.mobile import router as mobile_router
from app.routers.money_core import router as money_core_router
from app.routers.money_invoices import router as money_invoices_router
from app.routers.money_limits import router as money_limits_router
from app.routers.money_recurring import router as money_recurring_router
from app.routers.money_rules import router as money_rules_router
from app.routers.money_suggest import router as money_suggest_router
from app.routers.money_transfers import router as money_transfers_router
from app.routers.okx import router as okx_router
from app.routers.pluggy import router as pluggy_router
from app.routers.quotes import router as quotes_router
from app.routers.reminders import router as reminders_router
from app.routers.review_proposals import router as review_proposals_router
from app.routers.reviews import router as reviews_router
from app.routers.rituals_calendar import router as calendar_router
from app.routers.rituals_day import router as rituals_day_router
from app.routers.rituals_journal import router as rituals_journal_router
from app.routers.rituals_month import router as rituals_month_router
from app.routers.rituals_week import router as rituals_week_router
from app.routers.rituals_year import router as rituals_year_router
from app.routers.room_capture import CaptureLinks
from app.routers.room_capture import router as room_capture_router
from app.routers.room_local_summary import router as room_local_summary_router
from app.routers.rooms import router as rooms_router
from app.routers.rooms_summary import router as rooms_summary_router
from app.routers.routine_import import router as routine_import_router
from app.routers.settings import router as settings_router
from app.routers.time_band import router as time_band_router
from app.routers.time_blocks import router as time_blocks_router
from app.routers.time_calendar import router as time_calendar_router
from app.routers.time_google_tasks import router as time_google_tasks_router
from app.routers.time_tasks import router as tasks_router
from app.routers.weather import router as weather_router
from app.security import LocalOnlyMiddleware
from app.services.ai.storage import purge_payloads
from app.services.imports.pluggy import enqueue_if_due as enqueue_pluggy
from app.settings import Settings
from core import clock as wall_clock
from core.integrations.room_capture import capture_owner_id
from core.time.capacity import FUSO
from mcp_server.audit import cleanup_logs


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        init_db(config.app_db_path)
        with closing(get_conn(config.app_db_path)) as con:
            purge_payloads(con, app.state.ai_now())
        cleanup_logs(config.app_db_path.parent / "logs", wall_clock.now(FUSO).date())
        jobs = JobQueue(config.app_db_path)
        app.state.jobs = jobs
        jobs.start()
        app.state.google.start()
        daily_okx = DailyOkx(app)
        daily_okx.start()
        daily_prices = DailyPrices(jobs)
        daily_prices.start()
        daily_benchmarks = DailyBenchmarks(jobs)
        daily_benchmarks.start()
        daily_lastfm = DailyLastFm(jobs, make_work(app))
        daily_lastfm.start()
        band = BandWatch(config.app_db_path)
        band.start()
        try:
            enqueue_pluggy(config, jobs)
            yield
        finally:
            app.state.capture_links.links.clear()
            app.state.google.stop()
            band.stop()
            daily_okx.stop()
            daily_prices.stop()
            daily_benchmarks.stop()
            daily_lastfm.stop()
            jobs.stop()

    app = FastAPI(
        title="TomorrowPath",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url="/api/openapi.json",
        responses=ERROR_RESPONSES,
    )
    app.state.settings = config
    app.state.capture_links = CaptureLinks(capture_owner_id(config.tailscale_owner))
    app.state.ai_previews = {}
    app.state.ai_operation_lock = Lock()
    app.state.ai_now = lambda: wall_clock.now(UTC)
    install_google(app)
    app.state.okx_client_factory = open_client
    app.state.lastfm_client_factory = open_lastfm
    app.state.lastfm_now = lambda: wall_clock.now(UTC)
    install_error_handlers(app)
    app.add_middleware(
        LocalOnlyMiddleware,
        port=config.port,
        mobile_port=config.mobile_port,
        allowed_hosts=config.allowed_hosts,
        tailscale_owner=config.tailscale_owner,
    )
    app.include_router(router)
    app.include_router(ai_settings_router)
    app.include_router(ai_import_router)
    app.include_router(backups_router)
    app.include_router(exports_router)
    app.include_router(tasks_router)
    app.include_router(time_calendar_router)
    app.include_router(time_blocks_router)
    app.include_router(mobile_router)
    app.include_router(time_google_tasks_router)
    app.include_router(rooms_router)
    app.include_router(room_local_summary_router)
    app.include_router(rooms_summary_router)
    app.include_router(money_core_router)
    app.include_router(money_invoices_router)
    app.include_router(money_limits_router)
    app.include_router(calendar_router)
    app.include_router(money_recurring_router)
    app.include_router(settings_router)
    app.include_router(reminders_router)
    app.include_router(quotes_router)
    app.include_router(reviews_router)
    app.include_router(review_proposals_router)
    app.include_router(weather_router)
    app.include_router(okx_router)
    app.include_router(lastfm_router)
    app.include_router(money_transfers_router)
    app.include_router(money_rules_router)
    app.include_router(money_suggest_router)
    app.include_router(investments_router)
    app.include_router(investment_imports_router)
    app.include_router(investment_benchmarks_router)
    app.include_router(time_habits.router)
    app.include_router(time_sleep.router)
    app.include_router(time_band_router)
    app.include_router(rituals_day_router)
    app.include_router(rituals_journal_router)
    app.include_router(rituals_month_router)
    app.include_router(rituals_week_router)
    app.include_router(rituals_year_router)
    app.include_router(pauses.router)
    app.include_router(goals.router)
    app.include_router(goals_fit.router)
    app.include_router(goals_portfolio.router)
    app.include_router(lists.router)
    app.include_router(import_profiles_router)
    app.include_router(imports_router)
    app.include_router(routine_import_router)
    app.include_router(pluggy_router)
    app.include_router(jobs_router)
    app.include_router(room_capture_router)

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise api_error(404, "not_found", "Recurso não encontrado.")
        # Validar antes de resolver: um UNC pode abrir SMB no Windows.
        if (
            path.startswith("/")
            or "\\" in path
            or ":" in path
            or "\0" in path
            or ".." in path.split("/")
        ):
            raise api_error(400, "invalid_path", "Caminho inválido.")
        root = config.frontend_dist_path.resolve()
        target = (root / path).resolve()
        if not target.is_relative_to(root):
            raise api_error(400, "invalid_path", "Caminho inválido.")
        if target.is_file():
            # Assets com hash no nome podem viver para sempre; o resto (sw.js,
            # preferencias.js, ícones) revalida com o ETag a cada pedido.
            immutable = path.startswith("assets/")
            return FileResponse(
                target,
                headers={
                    "Cache-Control": "public, max-age=31536000, immutable"
                    if immutable
                    else "no-cache"
                },
            )
        index = root / "index.html"
        if not index.is_file():
            raise api_error(404, "frontend_missing", "A interface ainda não foi compilada.")
        # Sem isto o navegador guarda o HTML por heurística e, depois de uma
        # atualização, pede assets de um build que não existe mais (tela quebrada).
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return app
