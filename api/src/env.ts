export function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env: ${name}`);
  }
  return value;
}

function buildDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const host = process.env.DATABASE_HOST;
  const user = process.env.DATABASE_USER;
  const password = process.env.DATABASE_PASSWORD;
  const name = process.env.DATABASE_NAME || "finpilot";
  const port = process.env.DATABASE_PORT || "5432";
  const sslmode = process.env.DATABASE_SSLMODE || "require";

  if (host && user && password) {
    return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${name}?sslmode=${sslmode}`;
  }

  return "postgres://finpilot:finpilot@127.0.0.1:5433/finpilot";
}

export const env = {
  get databaseUrl() {
    return buildDatabaseUrl();
  },
  get jwtSecret() {
    return requireEnv("JWT_SECRET", "dev-only-change-me-finpilot-jwt");
  },
  get appVersion() {
    return process.env.APP_VERSION || "0.5.4";
  },
  get corsOrigin() {
    return process.env.CORS_ORIGIN || "*";
  },
  get oidcConfigured() {
    return Boolean(
      process.env.OIDC_ISSUER &&
        process.env.OIDC_CLIENT_ID &&
        process.env.OIDC_CLIENT_SECRET &&
        process.env.OIDC_REDIRECT_URI,
    );
  },
};
