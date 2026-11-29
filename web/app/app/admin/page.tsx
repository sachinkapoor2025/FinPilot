"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getSession } from "@/lib/api";
import { FindingsModulePage } from "@/components/FindingsModulePage";

export default function AdminPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [stats, setStats] = useState<{ runs: number; openFindings: number } | null>(null);

  useEffect(() => {
    setEmail(getSession()?.user.email ?? null);
    api<{ runs: number; openFindings: number }>("/api/v1/scans/stats/summary").then((res) => {
      if (res.data) setStats(res.data);
    });
  }, []);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Administration
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Tenant admin snapshot. Infra stays serverless (Lambda, API Gateway, S3/CloudFront,
          Aurora scale-to-zero / Neon) — no always-on EC2 or NAT.
        </p>
        <dl className="mt-6 grid gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
            <dt className="text-[color:var(--muted)]">Signed-in user</dt>
            <dd className="mt-1 font-medium">{email || "—"}</dd>
          </div>
          <div className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
            <dt className="text-[color:var(--muted)]">Scan runs</dt>
            <dd className="mt-1 font-medium">{stats?.runs ?? "—"}</dd>
          </div>
          <div className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
            <dt className="text-[color:var(--muted)]">Open findings</dt>
            <dd className="mt-1 font-medium">{stats?.openFindings ?? "—"}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm">
          <Link href="/app/capabilities/" style={{ color: "var(--accent)" }}>
            Capability registry →
          </Link>
        </p>
      </div>
      <FindingsModulePage
        title="Admin findings feed"
        module="admin"
        blurb="Inventory-style findings emitted by scan runs for admin metrics."
      />
    </div>
  );
}
