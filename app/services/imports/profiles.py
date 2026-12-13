"""Perfis confirmados e revisão usada por cada prévia."""

import json
import sqlite3

from app.errors import api_error
from app.models.import_profiles import ProfileIn, ProfileOut, ProfilePatch
from app.services.money import now_iso
from core.imports.account_statement import Layout, statement_config
from core.imports.statement_groups import StatementConfig
from core.imports.tabular import TabularInspection, fingerprints_at


def to_profile(row: sqlite3.Row) -> ProfileOut:
    data = dict(row)
    data["mapping"] = json.loads(data.pop("mapping_json"))
    data["category_map"] = json.loads(data.pop("category_map_json"))
    return ProfileOut.model_validate(data)


def get_profile(con: sqlite3.Connection, profile_id: int) -> ProfileOut:
    row = con.execute("SELECT * FROM import_profile WHERE id = ?", (profile_id,)).fetchone()
    if row is None:
        raise api_error(404, "not_found", "Perfil de importação não encontrado.")
    return to_profile(row)


def list_profiles(con: sqlite3.Connection, fingerprint: str | None = None) -> list[ProfileOut]:
    return [
        to_profile(row)
        for row in con.execute(
            (
                "SELECT * FROM import_profile WHERE (? IS NULL OR header_fingerprint = "
                "?) ORDER BY id"
            ),
            (fingerprint, fingerprint),
        )
    ]


def statement_profile(
    con: sqlite3.Connection, layout: Layout
) -> tuple[ProfileOut, StatementConfig] | None:
    """O perfil do extrato de um banco: o nome do titular e as escolhas por contraparte."""
    row = con.execute(
        "SELECT * FROM import_profile WHERE header_fingerprint = ? ORDER BY id LIMIT 1",
        (layout.fingerprint,),
    ).fetchone()
    if row is None:
        return None
    profile = to_profile(row)
    config = statement_config(profile.mapping)
    return None if config is None else (profile, config)


def recognize(
    con: sqlite3.Connection, content: bytes, inspection: TabularInspection
) -> list[ProfileOut]:
    """Perfis do cabeçalho detectado e perfis salvos com aba ou cabeçalho escolhido à mão cujo
    cabeçalho, lido neste arquivo na posição do próprio perfil, tem o mesmo fingerprint."""
    found = {item.id: item for item in list_profiles(con, inspection.header_fingerprint)}
    detected = {
        "kind": inspection.kind,
        "encoding": inspection.encoding,
        "delimiter": inspection.delimiter,
        "sheet": inspection.sheet,
        "header_row": inspection.header_row,
    }
    others = []
    for item in list_profiles(con):
        file = item.mapping.get("file")
        if item.id in found or not isinstance(file, dict) or file.get("kind") != inspection.kind:
            continue
        # Na mesma posição e com a mesma leitura, o cabeçalho é o detectado, que já não bateu.
        first_sheet = inspection.sheets[0] if inspection.sheets else None
        position = {**file, "sheet": file.get("sheet") or first_sheet}
        if position == detected:
            continue
        others.append(item)
    for item, value in zip(
        others, fingerprints_at(content, [item.mapping["file"] for item in others]), strict=True
    ):
        if value == item.header_fingerprint:
            found[item.id] = item
    return [found[key] for key in sorted(found)]


def create_profile(con: sqlite3.Connection, body: ProfileIn) -> ProfileOut:
    validate_categories(con, body)
    now = now_iso()
    cursor = con.execute(
        (
            "INSERT INTO import_profile(name, header_fingerprint, mapping_json, origin, "
            "created_at, updated_at, category_map_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ),
        (
            body.name,
            body.header_fingerprint,
            json.dumps(body.mapping, ensure_ascii=False),
            body.origin,
            now,
            now,
            json.dumps(body.category_map, ensure_ascii=False),
        ),
    )
    assert cursor.lastrowid is not None
    return get_profile(con, cursor.lastrowid)


def update_profile(con: sqlite3.Connection, profile_id: int, body: ProfilePatch) -> ProfileOut:
    profile = get_profile(con, profile_id)
    check_revision(profile, body.expected_revision)
    changes = body.model_dump(exclude_unset=True, exclude={"expected_revision"})
    if not changes or any(value is None for value in changes.values()):
        raise api_error(422, "validation_error", "Preencha os campos do perfil.")
    updated = ProfileIn.model_validate(
        profile.model_dump(include=set(ProfileIn.model_fields)) | changes
    )
    validate_categories(con, updated)
    con.execute(
        (
            "UPDATE import_profile SET name=?, header_fingerprint=?, mapping_json=?, "
            "origin=?, category_map_json=?, revision=revision+1, updated_at=? WHERE id=?"
        ),
        (
            updated.name,
            updated.header_fingerprint,
            json.dumps(updated.mapping, ensure_ascii=False),
            updated.origin,
            json.dumps(updated.category_map, ensure_ascii=False),
            now_iso(),
            profile_id,
        ),
    )
    return get_profile(con, profile_id)


def validate_categories(con: sqlite3.Connection, body: ProfileIn) -> None:
    for category_id in set(body.category_map.values()) - {None}:
        if (
            con.execute(
                "SELECT 1 FROM category WHERE id=? AND archived_at IS NULL", (category_id,)
            ).fetchone()
            is None
        ):
            raise api_error(422, "category_unknown", "Escolha uma categoria ativa.")


def check_revision(profile: ProfileOut, revision: int) -> None:
    if profile.revision != revision:
        raise api_error(409, "revision_conflict", "O perfil mudou desde a última leitura.")


def delete_profile(con: sqlite3.Connection, profile_id: int, expected_revision: int) -> None:
    check_revision(get_profile(con, profile_id), expected_revision)
    if con.execute(
        "SELECT 1 FROM import_batch WHERE profile_id=? AND state IN ('preview','committed')",
        (profile_id,),
    ).fetchone():
        raise api_error(409, "perfil_em_uso", "Este perfil está em uso por um lote ativo.")
    con.execute("DELETE FROM import_profile WHERE id=?", (profile_id,))
