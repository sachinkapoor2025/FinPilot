import type { Context } from "hono";

export function ok<T>(c: Context, data: T, status = 200) {
  return c.json({ data }, status);
}

export function fail(
  c: Context,
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return c.json({ error: { code, message, details } }, status);
}
