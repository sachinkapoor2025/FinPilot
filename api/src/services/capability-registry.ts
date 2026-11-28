import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

type Registry = {
  version: string;
  updatedAt: string;
  maturityLevels: string[];
  capabilities: Array<Record<string, unknown>>;
};

let cache: Registry | null = null;

function root() {
  if (process.env.DATA_DIR) return join(process.env.DATA_DIR, "capabilities");
  const candidates = [
    join(process.cwd(), "data/capabilities"),
    join(process.cwd(), "../data/capabilities"),
    join(dirname(fileURLToPath(import.meta.url)), "../../../data/capabilities"),
    join(dirname(fileURLToPath(import.meta.url)), "../../data/capabilities"),
  ];
  for (const p of candidates) {
    try {
      readFileSync(join(p, "registry.json"), "utf8");
      return p;
    } catch {
      /* try next */
    }
  }
  return candidates[0];
}

export function loadCapabilityRegistry(): Registry {
  if (!cache) {
    cache = JSON.parse(
      readFileSync(join(root(), "registry.json"), "utf8"),
    ) as Registry;
  }
  return cache;
}

export function coverageSummary() {
  const reg = loadCapabilityRegistry();
  const caps = reg.capabilities;
  const byMaturity: Record<string, number> = {};
  for (const c of caps) {
    const m = String(c.maturity || "unknown");
    byMaturity[m] = (byMaturity[m] || 0) + 1;
  }
  return {
    version: reg.version,
    updatedAt: reg.updatedAt,
    totalCapabilities: caps.length,
    byMaturity,
    productionReady: caps.filter((c) => c.maturity === "production_ready").length,
    testedOrBetter: caps.filter((c) =>
      ["tested", "security_reviewed", "production_ready", "monitored"].includes(
        String(c.maturity),
      ),
    ).length,
    disclaimer:
      "Counts reflect registry honesty. Screens alone never equal production_ready.",
  };
}
