from collections.abc import Iterator
from contextlib import closing
from sqlite3 import Connection
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request, Response

from app.db import get_conn
from app.services.goals import store
from app.services.goals.portfolio_progress import PairAllocation, PortfolioOut, replace_allocation
from core import clock as wall_clock
from core.goals import model as m
from core.time.capacity import FUSO

router = APIRouter(prefix="/api/goals", tags=["goals"])
Id = Annotated[int, Path(ge=1, le=m.MAX_INTEGER)]


def connection(request: Request, response: Response) -> Iterator[Connection]:
    response.headers["Cache-Control"] = "no-store"
    with closing(get_conn(request.app.state.settings.app_db_path)) as con:
        yield con


Database = Annotated[Connection, Depends(connection)]


@router.put("/portfolio/allocation")
def put_allocation(body: PairAllocation, con: Database) -> list[PortfolioOut]:
    return replace_allocation(con, body, wall_clock.now(FUSO).date())


@router.get("/areas")
def areas(con: Database) -> list[m.Area]:
    return store.list_areas(con)


@router.post("/areas", status_code=201)
def create_area(body: m.AreaCreate, con: Database) -> m.Area:
    return store.create_area(con, body)


@router.patch("/areas/{area_id}")
def patch_area(area_id: Id, body: m.AreaPatch, con: Database) -> m.Area:
    return store.patch_area(con, area_id, body)


@router.get("")
def index(
    con: Database,
    area_id: Annotated[int | None, Query(ge=1, le=m.MAX_INTEGER)] = None,
    state: m.GoalState | None = None,
) -> list[m.Goal]:
    return store.list_goals(con, area_id, state)


@router.post("", status_code=201)
def create(body: m.GoalCreate, con: Database) -> m.Goal:
    return store.create_goal(con, body)


@router.get("/{goal_id}")
def detail(goal_id: Id, con: Database) -> m.GoalDetail:
    con.execute("BEGIN")
    return store.goal_detail(con, goal_id)


@router.patch("/{goal_id}")
def patch(goal_id: Id, body: m.GoalPatch, con: Database) -> m.Goal:
    return store.patch_goal(con, goal_id, body)


@router.get("/{goal_id}/history")
def history(goal_id: Id, con: Database) -> m.GoalHistory:
    con.execute("BEGIN")
    return store.history(con, goal_id)


@router.post("/{goal_id}/milestones", status_code=201, summary="Criar etapa")
def create_milestone(goal_id: Id, body: m.MilestoneCreate, con: Database) -> m.Milestone:
    return store.create_milestone(con, goal_id, body)


@router.patch("/{goal_id}/milestones/{milestone_id}", summary="Editar etapa")
def patch_milestone(
    goal_id: Id, milestone_id: Id, body: m.MilestonePatch, con: Database
) -> m.Milestone:
    return store.patch_milestone(con, goal_id, milestone_id, body)


@router.post("/{goal_id}/links", status_code=201)
def create_link(goal_id: Id, body: m.LinkCreate, con: Database) -> m.Link:
    return store.create_link(con, goal_id, body)


@router.delete("/{goal_id}/links/{link_id}", status_code=204)
def delete_link(goal_id: Id, link_id: Id, con: Database) -> None:
    store.delete_link(con, goal_id, link_id)


@router.post("/{goal_id}/progress", status_code=201, responses={200: {"model": m.Progress}})
def progress(goal_id: Id, body: m.ProgressCreate, con: Database, response: Response) -> m.Progress:
    result, created = store.create_progress(con, goal_id, body)
    response.status_code = 201 if created else 200
    return result
