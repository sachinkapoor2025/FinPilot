/**
 * Fixed one-minute window per client IP, held in memory. Each Lambda instance counts
 * separately, so this slows abuse but is not a strict global limit (use WAF or API
 * Gateway throttling for that).
 */
import { createMiddleware } from "hono/factory";
import { fail } from "../lib/http.js";

const SIGN_IN = /^\/api\/v1\/auth\/(login|register|mfa\/verify)\/?$/;
const WINDOW_MS = 60_000;

/** Only the platform-reported address: forwarding headers can be forged by the caller. */
function clientIp(env: any): string | undefined {
  return (
    env?.event?.requestContext?.http?.sourceIp ??
    env?.event?.requestContext?.identity?.sourceIp ??
    env?.incoming?.socket?.remoteAddress
  );
}

export function rateLimit() {
  let window = 0;
  const hits = new Map<string, number>();
  return createMiddleware(async (c, next) => {
    const ip = clientIp(c.env);
    // No address means an in-process call (tests), never a network request.
    if (!ip || c.req.method === "OPTIONS") return next();

    const now = Date.now();
    const current = Math.floor(now / WINDOW_MS);
    if (current !== window) {
      window = current;
      hits.clear();
    }
    const signIn = c.req.method === "POST" && SIGN_IN.test(c.req.path);
    const limit = signIn
      ? Number(process.env.AUTH_RATE_LIMIT_PER_MINUTE) || 20
      : Number(process.env.RATE_LIMIT_PER_MINUTE) || 600;
    const key = `${signIn ? "auth" : "api"}:${ip}`;
    const count = (hits.get(key) ?? 0) + 1;
    hits.set(key, count);
    if (count > limit) {
      c.header("retry-after", String(Math.ceil(((current + 1) * WINDOW_MS - now) / 1000)));
      return fail(c, 429, "rate_limited", "Too many requests. Wait a minute and try again");
    }
    await next();
  });
}
