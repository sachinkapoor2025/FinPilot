/**
 * Read-only framework catalogue: one reviewed JSON file per framework version in
 * data/governance-frameworks. Add a file to add a version.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const frameworkSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9.-]+$/),
    key: z.string(),
    name: z.string(),
    version: z.string(),
    publisher: z.string(),
    publishedOn: z.string(),
    status: z.enum(["current", "superseded", "draft"]),
    sourceUrl: z.url(),
    retrievedOn: z.string(),
    licenseNote: z.string(),
    textPolicy: z.enum(["official_text", "titles_and_summaries", "metadata_only"]),
    /** Later AI steps must not put this framework's content in a prompt when false. */
    aiPromptingAllowed: z.boolean(),
    applicability: z.string(),
    categories: z.array(z.strictObject({ ref: z.string(), title: z.string() })),
    requirements: z.array(
      z.strictObject({
        ref: z.string(),
        categoryRef: z.string().optional(),
        title: z.string().optional(),
        text: z.string().optional(),
        textOrigin: z.enum(["official", "finpilot_summary"]).optional(),
      }),
    ),
    /** FinPilot advice. Never presented as framework text. */
    recommendations: z.array(
      z.strictObject({ id: z.string(), refs: z.array(z.string()), title: z.string(), text: z.string() }),
    ),
  })
  .strict();

export type Framework = z.infer<typeof frameworkSchema>;

let cache: Framework[] | null = null;

function catalogDir() {
  const candidates = [
    process.env.DATA_DIR ? join(process.env.DATA_DIR, "governance-frameworks") : "",
    join(process.cwd(), "data/governance-frameworks"),
    join(process.cwd(), "../data/governance-frameworks"),
  ].filter(Boolean);
  const found = candidates.find((dir) => existsSync(dir));
  if (!found) throw new Error(`Framework catalogue not found. Tried: ${candidates.join(", ")}`);
  return found;
}

export function loadFrameworks(): Framework[] {
  if (!cache) {
    const dir = catalogDir();
    cache = readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .map((file) => frameworkSchema.parse(JSON.parse(readFileSync(join(dir, file), "utf8"))))
      .sort((a, b) => a.name.localeCompare(b.name) || b.publishedOn.localeCompare(a.publishedOn));
  }
  return cache;
}

export const findFramework = (id: string) => loadFrameworks().find((f) => f.id === id);
