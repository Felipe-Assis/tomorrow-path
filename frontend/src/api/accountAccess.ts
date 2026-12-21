import { ApiError } from "./client";

export function isAccountDenied(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || (error.status === 403 && error.code === "not_owner"));
}
