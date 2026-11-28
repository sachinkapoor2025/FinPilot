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
