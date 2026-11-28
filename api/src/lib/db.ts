import { createDb, type Db } from "@finpilot/db";
import { env } from "../env.js";

let cached: { db: Db } | null = null;

export function getDb() {
  if (!cached) {
    cached = createDb(env.databaseUrl);
  }
  return cached.db;
}

export function resetDbCache() {
  cached = null;
}
