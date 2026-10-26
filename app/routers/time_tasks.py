from typing import Annotated

from fastapi import APIRouter, Path, Query, Request, Response

from app.services.time.tasks import (
    MAX_INTEGER,
    CivilDate,
    Task,
    TaskCreate,
    TaskPage,
    TaskPatch,
    TaskState,
    create_task,
    list_tasks,
    patch_task,
)

router = APIRouter(prefix="/api/time/tasks", tags=["tasks"])


@router.get("", response_model=TaskPage)
def index(
    request: Request,
    response: Response,
    planned_on: CivilDate | None = None,
    due_on: CivilDate | None = None,
    state: TaskState | None = None,
    unscheduled: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=MAX_INTEGER)] = 0,
) -> TaskPage:
    response.headers["Cache-Control"] = "no-store"
    return list_tasks(
        request.app.state.settings.app_db_path,
        planned_on=planned_on,
        due_on=due_on,
        state=state,
        unscheduled=unscheduled,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=Task, status_code=201, responses={200: {"model": Task}})
def create(request: Request, response: Response, body: TaskCreate) -> Task:
    task, created = create_task(request.app.state.settings.app_db_path, body)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return task


@router.patch("/{task_id}", response_model=Task)
def update(
    request: Request,
    response: Response,
    body: TaskPatch,
    task_id: Annotated[int, Path(ge=1, le=MAX_INTEGER)],
) -> Task:
    response.headers["Cache-Control"] = "no-store"
    return patch_task(request.app.state.settings.app_db_path, task_id, body)
