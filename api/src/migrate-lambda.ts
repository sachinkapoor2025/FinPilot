import { runMigrations } from "./lib/migrate.js";

/**
 * Runs Drizzle migrations (Aurora public + SSL).
 * Invoked by CI: aws lambda invoke --function-name ...-migrate
 */
export async function handler() {
  const result = await runMigrations();
  return result;
}
