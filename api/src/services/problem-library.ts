import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export type ProblemSummary = {
  id: string;
  name: string;
  categoryKey: string;
  category: string;
  severity: string;
  likelihood: string;
  automationLevel: string;
  moduleMapping: string;
  maturity: string;
  description: string;
};

type ProblemFull = ProblemSummary & {
  businessImpact: string;
  scenario: Record<string, unknown>;
  detectionSignals: string[];
  proposedSolution: string;
};

let cache: ProblemFull[] | null = null;
let indexCache: Record<string, unknown> | null = null;

function libraryRoot() {
  if (process.env.DATA_DIR) return join(process.env.DATA_DIR, "problem-library");
  const here = (() => {
    try {
      return dirname(fileURLToPath(import.meta.url));
    } catch {
      return process.cwd();
    }
  })();
  const candidates = [
    join(process.cwd(), "data/problem-library"),
    join(here, "data/problem-library"),
    join(process.cwd(), "../data/problem-library"),
    join(here, "../../../data/problem-library"),
    join(here, "../../data/problem-library"),
  ];
  for (const p of candidates) {
    try {
      readFileSync(join(p, "index.json"), "utf8");
      return p;
    } catch {
      /* try next */
    }
  }
  throw new Error(
    `Problem library data not found (set DATA_DIR). Tried: ${candidates.join(", ")}`,
  );
}

export function loadProblemIndex() {
  if (!indexCache) {
    indexCache = JSON.parse(
      readFileSync(join(libraryRoot(), "index.json"), "utf8"),
    ) as Record<string, unknown>;
  }
  return indexCache;
}

export function loadProblems(): ProblemFull[] {
  if (!cache) {
    cache = JSON.parse(
      readFileSync(join(libraryRoot(), "problems.json"), "utf8"),
    ) as ProblemFull[];
  }
  return cache;
}

export function listProblems(opts: {
  q?: string;
  category?: string;
  severity?: string;
  module?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, opts.page || 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize || 20));
  let rows = loadProblems();
  if (opts.category) rows = rows.filter((p) => p.categoryKey === opts.category);
  if (opts.severity) rows = rows.filter((p) => p.severity === opts.severity);
  if (opts.module) rows = rows.filter((p) => p.moduleMapping === opts.module);
  if (opts.q) {
    const q = opts.q.toLowerCase();
    rows = rows.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }
  const total = rows.length;
  const start = (page - 1) * pageSize;
  const items = rows.slice(start, start + pageSize).map((p) => ({
    id: p.id,
    name: p.name,
    categoryKey: p.categoryKey,
    category: p.category,
    severity: p.severity,
    likelihood: p.likelihood,
    automationLevel: p.automationLevel,
    moduleMapping: p.moduleMapping,
    maturity: p.maturity,
    description: p.description,
  }));
  return { items, page, pageSize, total };
}

export function getProblem(id: string) {
  return loadProblems().find((p) => p.id === id) || null;
}
