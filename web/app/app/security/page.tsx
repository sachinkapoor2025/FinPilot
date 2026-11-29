"use client";

import { FindingsModulePage } from "@/components/FindingsModulePage";

export default function SecurityPage() {
  return (
    <FindingsModulePage
      title="Cybersecurity"
      module="cyber"
      blurb="External attack-surface findings (TLS, headers, exposure paths). Not a replacement for SIEM/EDR connectors."
    />
  );
}
