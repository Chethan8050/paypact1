export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const badRequest = (m = "Bad request", c = "BAD_REQUEST") => new AppError(400, c, m);
export const forbidden = (m = "Forbidden", c = "FORBIDDEN") => new AppError(403, c, m);
export const notFound = (m = "Not found", c = "NOT_FOUND") => new AppError(404, c, m);
export const conflict = (m = "Conflict", c = "CONFLICT") => new AppError(409, c, m);
export const unauthorized = (m = "Sign in required", c = "UNAUTHORIZED") => new AppError(401, c, m);

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };
