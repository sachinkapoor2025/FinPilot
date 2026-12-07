import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../env.js";

const REQUIRED_TABLES = ["scan_targets", "scan_runs", "findings"] as const;

export function resolveMigrationsFolder(): string | null {
  const candidates = [
    path.join(__dirname, "drizzle"),
    path.join(__dirname, "..", "drizzle"),
    path.join(process.cwd(), "drizzle"),
    path.join(process.cwd(), "packages", "db", "drizzle"),
    path.join(process.cwd(), "..", "packages", "db", "drizzle"),
  ];
  for (const folder of candidates) {
    if (existsSync(path.join(folder, "meta", "_journal.json"))) {
      return folder;
    }
  }
  return null;
}

async function listRequiredTables(client: postgres.Sql): Promise<string[]> {
  const rows = await client<{ tablename: string }[]>`
    select tablename
    from pg_tables
    where schemaname = 'public'
      and tablename in ${client(REQUIRED_TABLES)}
  `;
  return rows.map((r) => r.tablename).sort();
}

/** Re-apply scan migration SQL when journal is ahead of the actual schema. */
async function repairScanTables(
  client: postgres.Sql,
  migrationsFolder: string,
): Promise<void> {
  const sqlPath = path.join(migrationsFolder, "0003_motionless_titania.sql");
  if (!existsSync(sqlPath)) {
    throw new Error(`Missing scan migration file: ${sqlPath}`);
  }
  const raw = readFileSync(sqlPath, "utf8");
  const statements = raw
    .split(/-->\s*statement-breakpoint/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) =>
      s
        .replace(/CREATE TABLE "/g, 'CREATE TABLE IF NOT EXISTS "')
        .replace(/CREATE INDEX "/g, 'CREATE INDEX IF NOT EXISTS "'),
    );

  for (const statement of statements) {
    // Skip FK adds that may already exist; IF NOT EXISTS covers tables/indexes.
    if (/ADD CONSTRAINT/i.test(statement)) {
      await client.unsafe(statement).catch((err: { code?: string }) => {
        if (err?.code !== "42710") throw err; // duplicate_object
      });
      continue;
    }
    await client.unsafe(statement);
  }
}

async function applyIdempotentSqlFile(
  client: postgres.Sql,
  sqlPath: string,
): Promise<void> {
  if (!existsSync(sqlPath)) return;
  const raw = readFileSync(sqlPath, "utf8");
  const statements = raw
    .split(/-->\s*statement-breakpoint/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) =>
      s
        .replace(/CREATE TABLE "/g, 'CREATE TABLE IF NOT EXISTS "')
        .replace(/CREATE UNIQUE INDEX "/g, 'CREATE UNIQUE INDEX IF NOT EXISTS "')
        .replace(/CREATE INDEX "/g, 'CREATE INDEX IF NOT EXISTS "'),
    );

  for (const statement of statements) {
    if (/ADD CONSTRAINT/i.test(statement) || /^DO \$\$/i.test(statement)) {
      await client.unsafe(statement).catch((err: { code?: string }) => {
        if (err?.code !== "42710") throw err;
      });
      continue;
    }
    await client.unsafe(statement).catch((err: { code?: string }) => {
      if (err?.code !== "42P07" && err?.code !== "42710") throw err;
    });
  }
}

async function repairAiUseCasesTable(
  client: postgres.Sql,
  migrationsFolder: string,
): Promise<void> {
  await applyIdempotentSqlFile(
    client,
    path.join(migrationsFolder, "0005_ai_use_cases.sql"),
  );
}

async function repairAiGovComplete(
  client: postgres.Sql,
  migrationsFolder: string,
): Promise<void> {
  await applyIdempotentSqlFile(
    client,
    path.join(migrationsFolder, "0006_ai_gov_complete.sql"),
  );
}

/**
 * Apply pending Drizzle migrations and verify scan/findings tables exist.
 * Safe to call repeatedly (no-op when already applied).
 */
export async function runMigrations(databaseUrl = env.databaseUrl): Promise<{
  ok: true;
  migrationsFolder: string;
  tables: string[];
  repaired: boolean;
}> {
  const migrationsFolder = resolveMigrationsFolder();
  if (!migrationsFolder) {
    throw new Error("Drizzle migrations folder not found next to the Lambda bundle");
  }

  const local =
    /127\.0\.0\.1|localhost/i.test(databaseUrl) ||
    databaseUrl.includes("sslmode=disable");
  const client = postgres(databaseUrl, {
    max: 1,
    ssl: local ? false : "require",
    connect_timeout: 30,
  });

  try {
    const db = drizzle(client);
    await migrate(db, { migrationsFolder });

    let tables = await listRequiredTables(client);
    let repaired = false;
    const missing = REQUIRED_TABLES.filter((t) => !tables.includes(t));
    if (missing.length) {
      console.warn("Repairing missing scan tables:", missing.join(", "));
      await repairScanTables(client, migrationsFolder);
      repaired = true;
      tables = await listRequiredTables(client);
      const stillMissing = REQUIRED_TABLES.filter((t) => !tables.includes(t));
      if (stillMissing.length) {
        throw new Error(
          `Migrations finished but tables still missing: ${stillMissing.join(", ")}`,
        );
      }
    }

    // Ensure MFA column exists even if journal drifted
    await client
      .unsafe(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfa_secret" text`)
      .catch(() => undefined);

    // Ensure AI use-case register exists even if journal drifted
    await repairAiUseCasesTable(client, migrationsFolder);
    await repairAiGovComplete(client, migrationsFolder);
    await applyIdempotentSqlFile(
      client,
      path.join(migrationsFolder, "0007_ai_gov_v2.sql"),
    );

    return { ok: true, migrationsFolder, tables, repaired };
  } finally {
    await client.end({ timeout: 5 });
  }
}

let ensurePromise: Promise<void> | null = null;

/** Once per Lambda container — heals missing scan/findings tables after CFN/DB drift. */
export function ensureMigrated(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = runMigrations()
      .then((result) => {
        console.log(
          "DB migrations ready",
          result.tables.join(","),
          result.repaired ? "(repaired)" : "",
        );
      })
      .catch((err) => {
        // Allow retry on next invoke if cold-start migrate failed (e.g. Aurora waking).
        ensurePromise = null;
        console.error("DB migrate failed", err);
        throw err;
      });
  }
  return ensurePromise;
}
