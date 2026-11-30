"use client";

import { PackWorkbench } from "@/components/PackWorkbench";

export default function CreditPage() {
  return (
    <PackWorkbench
      title="Credit Intelligence"
      blurb="Governed credit memo / underwriting assist. AI never approves or denies credit — dual-control required for decisions."
      apiBase="/api/v1/credit"
      detailBase="/app/credit/detail"
      findingsModule="credit"
      findingsBlurb="Scan-fed findings for lending portals. Not a credit decision engine."
    />
  );
}
