"use client";

import { Suspense } from "react";
import { PackCaseDetail } from "@/components/PackCaseDetail";

export default function ClaimsDetailPage() {
  return (
    <Suspense fallback={<p className="text-sm text-[color:var(--muted)]">Loading…</p>}>
      <PackCaseDetail
        apiBase="/api/v1/claims"
        listHref="/app/claims/"
        listLabel="Claims cases"
      />
    </Suspense>
  );
}
