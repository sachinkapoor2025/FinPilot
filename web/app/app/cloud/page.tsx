"use client";

import { FindingsModulePage } from "@/components/FindingsModulePage";

export default function CloudPage() {
  return (
    <FindingsModulePage
      title="Cloud & Infrastructure"
      module="cloud"
      blurb="Fingerprint and exposure signals useful for inventory. Live AWS/Azure/GCP inventory still needs read-only connectors."
    />
  );
}
