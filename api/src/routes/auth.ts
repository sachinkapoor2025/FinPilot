import { Hono } from "hono";
import { z } from "zod";
import { roles, tenants, users } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import {
  hashPassword,
  signAccessToken,
  signMfaChallengeToken,
  signOidcState,
  verifyMfaChallengeToken,
  verifyOidcState,
  verifyPassword,
} from "../lib/crypto.js";
import { writeAudit } from "../lib/audit.js";
import { open, seal } from "../lib/secret-box.js";
import { generateTotpSecret, otpauthUrl, verifyTotp } from "../lib/totp.js";
import {
  discoverOidc,
  exchangeCode,
  fetchUserInfo,
  decodeJwtPayload,
  getOidcConfig,
  oidcConfigured,
  pkcePair,
  randomNonce,
} from "../lib/oidc.js";
import {
  assignRole,
  ensureSystemCatalog,
  getUserRoleKeys,
} from "../services/roles.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const registerSchema = z.object({
  tenantName: z.string().min(2).max(200),
  tenantSlug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  email: z.string().email(),
  displayName: z.string().min(1).max(200),
  password: z.string().min(10).max(200),
});

const loginSchema = z.object({
  tenantSlug: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(1),
  totp: z.string().optional(),
});

export const authRoutes = new Hono<{ Variables: AuthVariables }>();

async function sessionPayload(
  db: ReturnType<typeof getDb>,
  user: typeof users.$inferSelect,
  tenant: typeof tenants.$inferSelect,
) {
  const roleKeys = await getUserRoleKeys(db, user.id, tenant.id);
  const token = await signAccessToken({
    sub: user.id,
    tenantId: tenant.id,
    email: user.email,
    roles: roleKeys,
  });
  return {
    token,
    tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: roleKeys,
      mfaEnabled: user.mfaEnabled,
    },
  };
}

authRoutes.get("/sso/status", (c) => {
  return ok(c, {
    oidcConfigured: oidcConfigured(),
    mfaAvailable: true,
  });
});

authRoutes.post("/register", async (c) => {
  const parsed = registerSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid registration payload", parsed.error.flatten());
  }
  const body = parsed.data;
  const db = getDb();

  const existing = await db.query.tenants.findFirst({
    where: eq(tenants.slug, body.tenantSlug),
  });
  if (existing) {
    return fail(c, 409, "tenant_exists", "Tenant slug already registered");
  }

  const [tenant] = await db
    .insert(tenants)
    .values({
      name: body.tenantName,
      slug: body.tenantSlug,
      status: "active",
      deployMode: "saas",
    })
    .returning();

  const adminRole = await ensureSystemCatalog(db, tenant.id);
  const passwordHash = await hashPassword(body.password);
  const [user] = await db
    .insert(users)
    .values({
      tenantId: tenant.id,
      email: body.email.toLowerCase(),
      displayName: body.displayName,
      passwordHash,
      status: "active",
    })
    .returning();

  if (adminRole) {
    await assignRole(db, user.id, adminRole.id);
  }

  await writeAudit({
    tenantId: tenant.id,
    actorUserId: user.id,
    action: "auth.register",
    resourceType: "tenant",
    resourceId: tenant.id,
    ip: c.req.header("x-forwarded-for") || undefined,
  });

  return ok(c, await sessionPayload(db, user, tenant), 201);
});

authRoutes.post("/login", async (c) => {
  const parsed = loginSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid login payload", parsed.error.flatten());
  }
  const body = parsed.data;
  const db = getDb();

  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.slug, body.tenantSlug),
  });
  if (!tenant || tenant.status !== "active") {
    return fail(c, 401, "invalid_credentials", "Invalid tenant or credentials");
  }

  const user = await db.query.users.findFirst({
    where: and(
      eq(users.tenantId, tenant.id),
      eq(users.email, body.email.toLowerCase()),
    ),
  });
  if (!user || user.status !== "active") {
    return fail(c, 401, "invalid_credentials", "Invalid tenant or credentials");
  }

  const valid = await verifyPassword(body.password, user.passwordHash);
  if (!valid) {
    return fail(c, 401, "invalid_credentials", "Invalid tenant or credentials");
  }

  if (user.mfaEnabled && user.mfaSecret) {
    if (!body.totp) {
      const mfaToken = await signMfaChallengeToken(user.id, tenant.id);
      return ok(c, {
        mfaRequired: true,
        mfaToken,
        notice: "Enter the 6-digit code from your authenticator app.",
      });
    }
    let secret: string;
    try {
      secret = open(user.mfaSecret);
    } catch {
      return fail(c, 500, "mfa_config_error", "MFA secret could not be read");
    }
    if (!verifyTotp(secret, body.totp)) {
      return fail(c, 401, "invalid_mfa", "Invalid MFA code");
    }
  }

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await writeAudit({
    tenantId: tenant.id,
    actorUserId: user.id,
    action: "auth.login",
    resourceType: "user",
    resourceId: user.id,
    ip: c.req.header("x-forwarded-for") || undefined,
    detail: { mfa: Boolean(user.mfaEnabled) },
  });

  return ok(c, await sessionPayload(db, user, tenant));
});

authRoutes.post("/mfa/verify", async (c) => {
  const parsed = z
    .object({
      mfaToken: z.string().min(10),
      totp: z.string().min(6).max(8),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid MFA verify payload", parsed.error.flatten());
  }
  let challenge: { sub: string; tenantId: string };
  try {
    challenge = await verifyMfaChallengeToken(parsed.data.mfaToken);
  } catch {
    return fail(c, 401, "invalid_mfa_token", "MFA challenge expired or invalid");
  }

  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, challenge.sub), eq(users.tenantId, challenge.tenantId)),
  });
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, challenge.tenantId),
  });
  if (!user || !tenant || !user.mfaEnabled || !user.mfaSecret) {
    return fail(c, 401, "invalid_mfa", "MFA not available for user");
  }
  let secret: string;
  try {
    secret = open(user.mfaSecret);
  } catch {
    return fail(c, 500, "mfa_config_error", "MFA secret could not be read");
  }
  if (!verifyTotp(secret, parsed.data.totp)) {
    return fail(c, 401, "invalid_mfa", "Invalid MFA code");
  }

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await writeAudit({
    tenantId: tenant.id,
    actorUserId: user.id,
    action: "auth.login",
    resourceType: "user",
    resourceId: user.id,
    ip: c.req.header("x-forwarded-for") || undefined,
    detail: { mfa: true },
  });

  return ok(c, await sessionPayload(db, user, tenant));
});

authRoutes.post("/mfa/enroll", requireAuth, async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, auth.sub), eq(users.tenantId, auth.tenantId)),
  });
  if (!user) return fail(c, 404, "not_found", "User not found");
  if (user.mfaEnabled) {
    return fail(c, 409, "mfa_already_enabled", "MFA is already enabled");
  }

  const secret = generateTotpSecret();
  await db
    .update(users)
    .set({ mfaSecret: seal(secret), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "auth.mfa.enroll_start",
    resourceType: "user",
    resourceId: user.id,
  });

  return ok(c, {
    secret,
    otpauthUrl: otpauthUrl({ secret, email: user.email, issuer: "FinPilot" }),
    notice: "Scan with an authenticator app, then POST /auth/mfa/confirm with a code.",
  });
});

authRoutes.post("/mfa/confirm", requireAuth, async (c) => {
  const auth = c.get("auth");
  const parsed = z.object({ totp: z.string().min(6).max(8) }).safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "TOTP required", parsed.error.flatten());
  }
  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, auth.sub), eq(users.tenantId, auth.tenantId)),
  });
  if (!user?.mfaSecret) {
    return fail(c, 400, "mfa_not_started", "Call /auth/mfa/enroll first");
  }
  let secret: string;
  try {
    secret = open(user.mfaSecret);
  } catch {
    return fail(c, 500, "mfa_config_error", "MFA secret could not be read");
  }
  if (!verifyTotp(secret, parsed.data.totp)) {
    return fail(c, 401, "invalid_mfa", "Invalid MFA code");
  }

  await db
    .update(users)
    .set({ mfaEnabled: true, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "auth.mfa.enable",
    resourceType: "user",
    resourceId: user.id,
  });

  return ok(c, { mfaEnabled: true });
});

authRoutes.post("/mfa/disable", requireAuth, async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      totp: z.string().min(6).max(8),
      password: z.string().min(1),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Password and TOTP required", parsed.error.flatten());
  }
  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, auth.sub), eq(users.tenantId, auth.tenantId)),
  });
  if (!user) return fail(c, 404, "not_found", "User not found");
  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return fail(c, 401, "invalid_credentials", "Invalid password");
  }
  if (user.mfaEnabled && user.mfaSecret) {
    try {
      const secret = open(user.mfaSecret);
      if (!verifyTotp(secret, parsed.data.totp)) {
        return fail(c, 401, "invalid_mfa", "Invalid MFA code");
      }
    } catch {
      return fail(c, 401, "invalid_mfa", "Invalid MFA code");
    }
  }

  await db
    .update(users)
    .set({ mfaEnabled: false, mfaSecret: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "auth.mfa.disable",
    resourceType: "user",
    resourceId: user.id,
  });

  return ok(c, { mfaEnabled: false });
});

authRoutes.get("/oidc/start", async (c) => {
  const cfg = getOidcConfig();
  if (!cfg) {
    return fail(
      c,
      503,
      "oidc_not_configured",
      "Set OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_REDIRECT_URI",
    );
  }
  const tenantSlug = c.req.query("tenantSlug");
  if (!tenantSlug) {
    return fail(c, 400, "validation_error", "tenantSlug query param required");
  }
  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.slug, tenantSlug.toLowerCase()),
  });
  if (!tenant || tenant.status !== "active") {
    return fail(c, 404, "not_found", "Tenant not found");
  }

  const discovery = await discoverOidc(cfg.issuer);
  const { verifier, challenge } = pkcePair();
  const nonce = randomNonce();
  const state = await signOidcState({
    tenantSlug: tenant.slug,
    nonce,
    codeVerifier: verifier,
  });

  const url = new URL(discovery.authorization_endpoint);
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("redirect_uri", cfg.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");

  return c.redirect(url.toString(), 302);
});

authRoutes.get("/oidc/callback", async (c) => {
  const cfg = getOidcConfig();
  if (!cfg) {
    return fail(c, 503, "oidc_not_configured", "OIDC not configured");
  }
  const code = c.req.query("code");
  const state = c.req.query("state");
  const err = c.req.query("error");
  if (err) {
    return fail(c, 401, "oidc_error", String(err));
  }
  if (!code || !state) {
    return fail(c, 400, "validation_error", "code and state required");
  }

  let oidcState: { tenantSlug: string; nonce: string; codeVerifier: string };
  try {
    oidcState = await verifyOidcState(state);
  } catch {
    return fail(c, 401, "invalid_state", "OIDC state invalid or expired");
  }

  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.slug, oidcState.tenantSlug),
  });
  if (!tenant) return fail(c, 404, "not_found", "Tenant not found");

  const discovery = await discoverOidc(cfg.issuer);
  const tokens = await exchangeCode({
    tokenEndpoint: discovery.token_endpoint,
    code,
    redirectUri: cfg.redirectUri,
    clientId: cfg.clientId,
    clientSecret: cfg.clientSecret,
    codeVerifier: oidcState.codeVerifier,
  });

  let email = "";
  let displayName = "";
  if (tokens.id_token) {
    const claims = decodeJwtPayload(tokens.id_token);
    if (claims.nonce && String(claims.nonce) !== oidcState.nonce) {
      return fail(c, 401, "invalid_nonce", "OIDC nonce mismatch");
    }
    email = String(claims.email || "").toLowerCase();
    displayName = String(claims.name || claims.preferred_username || email || "SSO User");
  }
  if (!email && tokens.access_token && discovery.userinfo_endpoint) {
    const info = await fetchUserInfo(discovery.userinfo_endpoint, tokens.access_token);
    email = String(info.email || "").toLowerCase();
    displayName = String(info.name || email || "SSO User");
  }
  if (!email) {
    return fail(c, 401, "oidc_no_email", "IdP did not return an email claim");
  }

  let user = await db.query.users.findFirst({
    where: and(eq(users.tenantId, tenant.id), eq(users.email, email)),
  });
  if (!user) {
    await ensureSystemCatalog(db, tenant.id);
    const officer = await db.query.roles.findFirst({
      where: and(eq(roles.tenantId, tenant.id), eq(roles.key, "compliance_officer")),
    });
    const passwordHash = await hashPassword(randomPassword());
    const [created] = await db
      .insert(users)
      .values({
        tenantId: tenant.id,
        email,
        displayName: displayName || email,
        passwordHash,
        status: "active",
      })
      .returning();
    user = created;
    if (officer) await assignRole(db, user.id, officer.id);
  }

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  const session = await sessionPayload(db, user, tenant);

  await writeAudit({
    tenantId: tenant.id,
    actorUserId: user.id,
    action: "auth.oidc.login",
    resourceType: "user",
    resourceId: user.id,
    ip: c.req.header("x-forwarded-for") || undefined,
  });

  const dest = new URL(cfg.successRedirect);
  dest.searchParams.set("sso", "1");
  dest.hash = `token=${encodeURIComponent(session.token)}&tenant=${encodeURIComponent(
    JSON.stringify(session.tenant),
  )}&user=${encodeURIComponent(JSON.stringify(session.user))}`;
  return c.redirect(dest.toString(), 302);
});

authRoutes.get("/me", requireAuth, async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, auth.sub), eq(users.tenantId, auth.tenantId)),
  });
  if (!user) {
    return fail(c, 404, "not_found", "User not found");
  }
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  return ok(c, {
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: auth.roles,
      mfaEnabled: user.mfaEnabled,
    },
    tenant: tenant
      ? { id: tenant.id, name: tenant.name, slug: tenant.slug }
      : null,
  });
});

function randomPassword() {
  return `sso-${crypto.randomUUID()}-${Date.now()}`;
}
