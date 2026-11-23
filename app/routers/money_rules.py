"""Regras de categoria (03 §6): toda escrita fica em transação curta."""

from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.db import write_tx
from app.models.money_rules import (
    CategoryCoverage,
    RuleApplied,
    RuleApplyIn,
    RuleIn,
    RuleOrderIn,
    RuleOut,
    RulePatch,
    RulePreviewIn,
    RulePreviewOut,
)
from app.routers.money_core import Db
from app.services.money import rules
from core.money.cents import JS_SAFE_MAX

router = APIRouter(prefix="/api/money/category-rules", tags=["money"])


@router.get("")
def list_rules(con: Db) -> list[RuleOut]:
    return rules.list_rules(con)


@router.post("", status_code=201)
def create_rule(body: RuleIn, con: Db) -> RuleOut:
    with write_tx(con):
        return rules.create_rule(con, body)


@router.get("/coverage")
def coverage(
    con: Db, month: Annotated[str, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
) -> CategoryCoverage:
    return rules.coverage(con, month)


@router.post("/preview")
def preview_rule(body: RulePreviewIn, con: Db) -> RulePreviewOut:
    return rules.preview_rule(con, body)


@router.post("/apply")
def apply_rule(body: RuleApplyIn, con: Db) -> RuleApplied:
    with write_tx(con):
        return rules.apply_rule(con, body)


@router.put("/order")
def reorder_rules(body: RuleOrderIn, con: Db) -> list[RuleOut]:
    with write_tx(con):
        return rules.reorder_rules(con, body)


@router.patch("/{rule_id}")
def update_rule(
    rule_id: Annotated[int, Path(ge=1, le=JS_SAFE_MAX)], body: RulePatch, con: Db
) -> RuleOut:
    with write_tx(con):
        return rules.update_rule(con, rule_id, body)
