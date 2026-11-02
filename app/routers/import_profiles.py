from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.db import write_tx
from app.models.import_profiles import ProfileIn, ProfileOut, ProfilePatch
from app.routers.money_core import Db
from app.services.imports import profiles

router = APIRouter(prefix="/api/imports/profiles", tags=["imports"])


@router.get("")
def list_profiles(con: Db) -> list[ProfileOut]:
    return profiles.list_profiles(con)


@router.post("", status_code=201)
def create_profile(body: ProfileIn, con: Db) -> ProfileOut:
    with write_tx(con):
        return profiles.create_profile(con, body)


@router.patch("/{profile_id}")
def update_profile(profile_id: int, body: ProfilePatch, con: Db) -> ProfileOut:
    with write_tx(con):
        return profiles.update_profile(con, profile_id, body)


@router.delete("/{profile_id}", status_code=204)
def delete_profile(
    profile_id: int, expected_revision: Annotated[int, Query(ge=1)], con: Db
) -> Response:
    with write_tx(con):
        profiles.delete_profile(con, profile_id, expected_revision)
    return Response(status_code=204)
