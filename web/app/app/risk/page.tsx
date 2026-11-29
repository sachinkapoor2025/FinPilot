"use client";

import { FindingsModulePage } from "@/components/FindingsModulePage";

export default function RiskPage() {
  return (
    <FindingsModulePage
      title="Risk & Compliance"
      module="risk"
      blurb="Risk register signals from digital-channel scans. Scanner signals are not exam-ready control evidence until human-validated."
    />
  );
}
