// Origem: gaming-room@07eab5c, frontend/src/api/client.ts, 2026-10-26; erro plano e destinos locais.
import type { components } from "./types";

export type Health = components["schemas"]["Health"];

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function send<T>(path: string, init: RequestInit, binary = false): Promise<T> {
  if (!path.startsWith("/api/") || path.includes("\\")) {
    throw new ApiError(0, "invalid_path", "Endereço não permitido.");
  }
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers: { ...init.headers, "X-TomorrowPath": "1" } });
  } catch {
    throw new ApiError(0, "network", "Não foi possível falar com o servidor local.");
  }
  if (response.status === 204) return undefined as T;
  if (response.ok && binary) return await response.blob() as T;
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = body as { code?: unknown; message?: unknown } | null;
    if (typeof error?.code === "string" && typeof error.message === "string") {
      throw new ApiError(response.status, error.code, error.message);
    }
    throw new ApiError(response.status, `http_${response.status}`, "Não foi possível concluir a operação.");
  }
  if (body === null) throw new ApiError(response.status, "invalid_response", "Resposta inválida do servidor.");
  return body as T;
}

export function download(path: string): Promise<Blob> {
  return send<Blob>(path, { method: "GET" }, true);
}

export function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  return send(path, { method: "GET", signal });
}

export function postJson<T>(path: string, body?: unknown): Promise<T> {
  return send(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

/** Upload por corpo bruto (decisão da 1.2): o arquivo vai como está, os parâmetros na query. */
export function postFile<T>(path: string, file: Blob): Promise<T> {
  return send(path, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file });
}

export function putJson<T>(path: string, body?: unknown): Promise<T> {
  return send(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export function patchJson<T>(path: string, body?: unknown): Promise<T> {
  return send(path, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export function del<T>(path: string): Promise<T> {
  return send(path, { method: "DELETE" });
}
