import { createHash, randomBytes } from "node:crypto";
import { env } from "../env.js";

export type OidcConfig = {
  issuer: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  successRedirect: string;
};

export function getOidcConfig(): OidcConfig | null {
  const issuer = process.env.OIDC_ISSUER?.trim();
  const clientId = process.env.OIDC_CLIENT_ID?.trim();
  const clientSecret = process.env.OIDC_CLIENT_SECRET?.trim();
  const redirectUri = process.env.OIDC_REDIRECT_URI?.trim();
  if (!issuer || !clientId || !clientSecret || !redirectUri) return null;
  return {
    issuer: issuer.replace(/\/$/, ""),
    clientId,
    clientSecret,
    redirectUri,
    successRedirect:
      process.env.OIDC_SUCCESS_REDIRECT?.trim() ||
      process.env.APP_LOGIN_URL?.trim() ||
      "https://d39td0s11wesmw.cloudfront.net/app/login/",
  };
}

export function oidcConfigured(): boolean {
  return getOidcConfig() !== null;
}

type Discovery = {
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri?: string;
  userinfo_endpoint?: string;
};

const discoveryCache = new Map<string, { at: number; doc: Discovery }>();

export async function discoverOidc(issuer: string): Promise<Discovery> {
  const cached = discoveryCache.get(issuer);
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached.doc;
  const url = `${issuer}/.well-known/openid-configuration`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OIDC discovery failed: ${res.status}`);
  const doc = (await res.json()) as Discovery;
  discoveryCache.set(issuer, { at: Date.now(), doc });
  return doc;
}

export function pkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function randomNonce() {
  return randomBytes(16).toString("base64url");
}

export async function exchangeCode(opts: {
  tokenEndpoint: string;
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  codeVerifier: string;
}): Promise<{ access_token?: string; id_token?: string }> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: opts.code,
    redirect_uri: opts.redirectUri,
    client_id: opts.clientId,
    client_secret: opts.clientSecret,
    code_verifier: opts.codeVerifier,
  });
  const res = await fetch(opts.tokenEndpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`OIDC token exchange failed: ${res.status} ${t.slice(0, 200)}`);
  }
  return (await res.json()) as { access_token?: string; id_token?: string };
}

export async function fetchUserInfo(
  userinfoEndpoint: string,
  accessToken: string,
): Promise<{ email?: string; name?: string; sub?: string }> {
  const res = await fetch(userinfoEndpoint, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`OIDC userinfo failed: ${res.status}`);
  return (await res.json()) as { email?: string; name?: string; sub?: string };
}

/** Decode JWT payload without verify (IdP already validated via TLS token endpoint). */
export function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const part = jwt.split(".")[1];
  if (!part) return {};
  const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString(
    "utf8",
  );
  try {
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function webOriginHint() {
  return env.corsOrigin === "*" ? undefined : env.corsOrigin.split(",")[0];
}
