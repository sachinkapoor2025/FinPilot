export function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env: ${name}`);
  }
  return value;
}

export const env = {
  get databaseUrl() {
    return requireEnv(
      "DATABASE_URL",
      "postgres://finpilot:finpilot@127.0.0.1:5433/finpilot",
    );
  },
  get jwtSecret() {
    return requireEnv("JWT_SECRET", "dev-only-change-me-finpilot-jwt");
  },
  get appVersion() {
    return process.env.APP_VERSION || "0.2.0";
  },
  get corsOrigin() {
    return process.env.CORS_ORIGIN || "*";
  },
};
