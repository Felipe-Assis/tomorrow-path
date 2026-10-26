from typing import Literal

from fastapi import APIRouter, Response

from app.routers.money_core import Db
from app.services.money.exports import export_data

router = APIRouter(prefix="/api", tags=["exports"])


@router.get(
    "/exports",
    response_class=Response,
    responses={
        200: {
            "content": {
                "application/zip": {},
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {},
            }
        }
    },
)
def export(con: Db, format: Literal["csv", "xlsx"] = "csv") -> Response:
    data = export_data(con, format)
    media_type = (
        "application/zip"
        if format == "csv"
        else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    extension = "zip" if format == "csv" else "xlsx"
    return Response(
        content=data,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="tomorrowpath.{extension}"',
            "Cache-Control": "no-store",
        },
    )
