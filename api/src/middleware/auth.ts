import { createMiddleware } from "hono/factory";
import { verifyAccessToken, type JwtClaims } from "../lib/crypto.js";
import { fail } from "../lib/http.js";

export type AuthVariables = {
  auth: JwtClaims;
};

export const requireAuth = createMiddleware<{ Variables: AuthVariables }>(
  async (c, next) => {
    const header = c.req.header("authorization") || "";
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return fail(c, 401, "unauthorized", "Missing Bearer token");
    }
    try {
      const claims = await verifyAccessToken(match[1]);
      c.set("auth", claims);
      await next();
    } catch {
      return fail(c, 401, "unauthorized", "Invalid or expired token");
    }
  },
);

export function requireRoles(...roles: string[]) {
  return createMiddleware<{ Variables: AuthVariables }>(async (c, next) => {
    const auth = c.get("auth");
    const okRole =
      auth.roles.includes("platform_super_admin") ||
      auth.roles.includes("tenant_admin") ||
      roles.some((r) => auth.roles.includes(r));
    if (!okRole) {
      return fail(c, 403, "forbidden", "Insufficient role");
    }
    await next();
  });
}
