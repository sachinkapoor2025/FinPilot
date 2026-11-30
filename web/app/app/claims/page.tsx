"use client";

import { PackWorkbench } from "@/components/PackWorkbench";

export default function ClaimsPage() {
  return (
    <PackWorkbench
      title="Insurance Claims"
      blurb="Governed claims investigation assist. AI never settles or denies a claim — dual-control required."
      apiBase="/api/v1/claims"
      detailBase="/app/claims/detail"
      findingsModule="claims"
      findingsBlurb="Scan-fed findings for claims portals. Not an FNOL/settlement system."
    />
  );
}
