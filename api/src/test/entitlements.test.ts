import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENTITLEMENTS,
  hasPack,
  hasSuite,
  mergeEntitlementsPatch,
  parseEntitlements,
} from "../lib/entitlements.js";

describe("entitlements", () => {
  it("defaults both suites on", () => {
    const ent = parseEntitlements({});
    expect(ent).toEqual(DEFAULT_ENTITLEMENTS);
    expect(hasSuite(ent, "finance")).toBe(true);
    expect(hasSuite(ent, "ai_governance")).toBe(true);
  });

  it("disables packs when finance suite is off", () => {
    const ent = parseEntitlements({
      suites: { finance: false, ai_governance: true },
      packs: { aml_kyc: true, scans: true },
    });
    expect(hasSuite(ent, "finance")).toBe(false);
    expect(hasPack(ent, "aml_kyc")).toBe(false);
    expect(hasPack(ent, "scans")).toBe(false);
    expect(hasSuite(ent, "ai_governance")).toBe(true);
  });

  it("merges patch and clears packs under disabled suite", () => {
    const next = mergeEntitlementsPatch(DEFAULT_ENTITLEMENTS, {
      suites: { finance: false },
      packs: { aml_kyc: true },
    });
    expect(next.suites.finance).toBe(false);
    expect(next.packs.aml_kyc).toBe(false);
    expect(next.suites.ai_governance).toBe(true);
  });
});
