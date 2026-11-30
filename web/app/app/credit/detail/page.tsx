"use client";

import { Suspense } from "react";
import { PackCaseDetail } from "@/components/PackCaseDetail";

export default function CreditDetailPage() {
  return (
    <Suspense fallback={<p className="text-sm text-[color:var(--muted)]">Loading…</p>}>
      <PackCaseDetail
        apiBase="/api/v1/credit"
        listHref="/app/credit/"
        listLabel="Credit cases"
      />
    </Suspense>
  );
}
