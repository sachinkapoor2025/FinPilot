import { assertSafeScanUrl } from "./ssrf.js";
import { runExposureScan, runHttpSurfaceScan } from "./http-probe.js";
import type { FindingDraft, ScannerResult } from "./types.js";

export const SCAN_DISCLAIMER =
  "Built-in serverless scanners produce signals from outbound HTTP probes only. They are not a pen-test, not live SIEM/EDR/cloud inventory, and do not replace vendor connectors.";

export async function runAllScanners(rawUrl: string): Promise<{
  url: string;
  results: ScannerResult[];
  findings: FindingDraft[];
  scores: Record<string, number>;
  disclaimer: string;
}> {
  const safe = await assertSafeScanUrl(rawUrl);
  const url = safe.toString();
  const results: ScannerResult[] = [];
  results.push(await runHttpSurfaceScan(url));
  results.push(await runExposureScan(url));

  const findings = results.flatMap((r) => r.findings);
  const scores: Record<string, number> = {};
  for (const r of results) Object.assign(scores, r.scores);

  const sevWeight = { critical: 40, high: 25, medium: 12, low: 5, info: 0 } as const;
  let riskPenalty = 0;
  for (const f of findings) {
    riskPenalty += sevWeight[f.severity] || 0;
  }
  scores.overall = Math.max(0, 100 - Math.min(90, riskPenalty / 3));

  return { url, results, findings, scores, disclaimer: SCAN_DISCLAIMER };
}
