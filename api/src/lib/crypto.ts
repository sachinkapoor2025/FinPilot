import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../env.js";

const encoder = new TextEncoder();

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export type JwtClaims = {
  sub: string;
  tenantId: string;
  email: string;
  roles: string[];
};

export async function signAccessToken(claims: JwtClaims) {
  return new SignJWT({
    tenantId: claims.tenantId,
    email: claims.email,
    roles: claims.roles,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(encoder.encode(env.jwtSecret));
}

export async function verifyAccessToken(token: string): Promise<JwtClaims> {
  const { payload } = await jwtVerify(token, encoder.encode(env.jwtSecret));
  return {
    sub: String(payload.sub),
    tenantId: String(payload.tenantId),
    email: String(payload.email),
    roles: Array.isArray(payload.roles) ? payload.roles.map(String) : [],
  };
}

/** Short-lived token after password OK when MFA is required */
export async function signMfaChallengeToken(userId: string, tenantId: string) {
  return new SignJWT({ purpose: "mfa_challenge", tenantId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(encoder.encode(env.jwtSecret));
}

export async function verifyMfaChallengeToken(
  token: string,
): Promise<{ sub: string; tenantId: string }> {
  const { payload } = await jwtVerify(token, encoder.encode(env.jwtSecret));
  if (payload.purpose !== "mfa_challenge") {
    throw new Error("invalid_mfa_challenge");
  }
  return { sub: String(payload.sub), tenantId: String(payload.tenantId) };
}

/** Signed OIDC state (stateless Lambda) */
export async function signOidcState(data: {
  tenantSlug: string;
  nonce: string;
  codeVerifier: string;
}) {
  return new SignJWT({
    purpose: "oidc_state",
    tenantSlug: data.tenantSlug,
    nonce: data.nonce,
    codeVerifier: data.codeVerifier,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(encoder.encode(env.jwtSecret));
}

export async function verifyOidcState(token: string): Promise<{
  tenantSlug: string;
  nonce: string;
  codeVerifier: string;
}> {
  const { payload } = await jwtVerify(token, encoder.encode(env.jwtSecret));
  if (payload.purpose !== "oidc_state") throw new Error("invalid_oidc_state");
  return {
    tenantSlug: String(payload.tenantSlug),
    nonce: String(payload.nonce),
    codeVerifier: String(payload.codeVerifier),
  };
}
