export type FindingDraft = {
  module:
    | "risk"
    | "cyber"
    | "cloud"
    | "data"
    | "ops"
    | "ai_gov"
    | "credit"
    | "claims"
    | "aml"
    | "admin";
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  detail: string;
  category: string;
  confidence: "scanner_signal" | "confirmed";
  evidence: Record<string, unknown>;
  problemLibraryId?: string;
  remediation?: string;
};

export type ScannerResult = {
  key: string;
  ok: boolean;
  scores: Record<string, number>;
  findings: FindingDraft[];
  meta: Record<string, unknown>;
};
