"use client";

import { FindingsModulePage } from "@/components/FindingsModulePage";

export default function AiGovPage() {
  return (
    <FindingsModulePage
      title="AI Governance"
      module="ai_gov"
      blurb="AI-era threat signals on auth surfaces (credential stuffing, etc.). Model inventory connectors come later."
    />
  );
}
