"use client";

import { FindingsModulePage } from "@/components/FindingsModulePage";

export default function OpsPage() {
  return (
    <FindingsModulePage
      title="IT Operations"
      module="ops"
      blurb="Availability and ops-console exposure signals from serverless probes."
    />
  );
}
