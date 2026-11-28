import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import path from "node:path";
import { env } from "./env.js";

/**
 * Runs Drizzle migrations inside the VPC (private Aurora).
 * Invoked by CI: aws lambda invoke --function-name ...-migrate
 */
export async function handler() {
  const url = env.databaseUrl;
  const client = postgres(url, {
    max: 1,
    ssl: "require",
    connect_timeout: 30,
  });
  const db = drizzle(client);
  const migrationsFolder = path.join(__dirname, "drizzle");
  await migrate(db, { migrationsFolder });
  await client.end({ timeout: 5 });
  return { ok: true, migrationsFolder };
}
