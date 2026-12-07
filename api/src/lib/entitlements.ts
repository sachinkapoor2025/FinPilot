export type SuiteKey = "finance" | "ai_governance";
export type PackKey = "aml_kyc" | "credit" | "claims" | "scans";

export type Entitlements = {
  suites: Record<SuiteKey, boolean>;
  packs: Record<PackKey, boolean>;
};

export const DEFAULT_ENTITLEMENTS: Entitlements = {
  suites: {
    finance: true,
    ai_governance: true,
  },
  packs: {
    aml_kyc: true,
    credit: true,
    claims: true,
    scans: true,
  },
};

const SUITES: SuiteKey[] = ["finance", "ai_governance"];
const PACKS: PackKey[] = ["aml_kyc", "credit", "claims", "scans"];

/** Finance packs require the finance suite; scans is under finance. */
const PACK_SUITE: Record<PackKey, SuiteKey> = {
  aml_kyc: "finance",
  credit: "finance",
  claims: "finance",
  scans: "finance",
};

export function parseEntitlements(settings: unknown): Entitlements {
  const raw =
    settings && typeof settings === "object"
      ? (settings as Record<string, unknown>)
      : {};
  const suitesIn =
    raw.suites && typeof raw.suites === "object"
      ? (raw.suites as Record<string, unknown>)
      : {};
  const packsIn =
    raw.packs && typeof raw.packs === "object"
      ? (raw.packs as Record<string, unknown>)
      : {};

  const suites = { ...DEFAULT_ENTITLEMENTS.suites };
  for (const key of SUITES) {
    if (typeof suitesIn[key] === "boolean") suites[key] = suitesIn[key];
  }

  const packs = { ...DEFAULT_ENTITLEMENTS.packs };
  for (const key of PACKS) {
    if (typeof packsIn[key] === "boolean") packs[key] = packsIn[key];
  }

  // Pack cannot be on if its suite is off
  for (const key of PACKS) {
    if (!suites[PACK_SUITE[key]]) packs[key] = false;
  }

  return { suites, packs };
}

export function mergeEntitlementsPatch(
  current: Entitlements,
  patch: {
    suites?: Partial<Record<SuiteKey, boolean>>;
    packs?: Partial<Record<PackKey, boolean>>;
  },
): Entitlements {
  const suites = { ...current.suites, ...(patch.suites || {}) };
  const packs = { ...current.packs, ...(patch.packs || {}) };
  for (const key of PACKS) {
    if (!suites[PACK_SUITE[key]]) packs[key] = false;
  }
  return { suites, packs };
}

export function hasSuite(ent: Entitlements, suite: SuiteKey): boolean {
  return Boolean(ent.suites[suite]);
}

export function hasPack(ent: Entitlements, pack: PackKey): boolean {
  return Boolean(ent.packs[pack]) && hasSuite(ent, PACK_SUITE[pack]);
}

export function entitlementsPublicView(ent: Entitlements) {
  return {
    ...ent,
    skus: {
      platform: true,
      finance_workbench: ent.suites.finance,
      ai_governance: ent.suites.ai_governance,
    },
    notice:
      "Suites are independently enableable. Platform (auth, audit, admin) is always on.",
  };
}
