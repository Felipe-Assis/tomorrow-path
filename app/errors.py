# Origem: gaming-room@07eab5c, app/errors.py, 2026-10-26; erro plano e validação sem payload.
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException


class ApiError(BaseModel):
    code: str
    message: str


ERROR_RESPONSES: dict[int | str, dict[str, Any]] = {
    status: {"model": ApiError} for status in (400, 403, 404, 405, 409, 422, 500, 503)
}


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"code": code, "message": message}, status_code=status)


def api_error(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


async def http_exception(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    if isinstance(exc.detail, dict) and set(exc.detail) == {"code", "message"}:
        return error_response(exc.status_code, exc.detail["code"], exc.detail["message"])
    messages = {404: "Recurso não encontrado.", 405: "Método não permitido nesta rota."}
    return error_response(
        exc.status_code,
        f"http_{exc.status_code}",
        messages.get(exc.status_code, "Requisição recusada."),
    )


async def validation_error(request: Request, exc: Exception) -> JSONResponse:
    return error_response(422, "validation_error", "Dados inválidos na requisição.")


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(StarletteHTTPException, http_exception)
    app.add_exception_handler(RequestValidationError, validation_error)
