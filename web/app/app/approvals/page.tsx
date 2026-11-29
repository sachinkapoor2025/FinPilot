"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Approval = {
  id: string;
  type: string;
  title: string;
  status: string;
  caseId: string | null;
  requestedByUserId: string | null;
  payload: Record<string, unknown> | null;
  createdAt: string;
};

export default function ApprovalsPage() {
  const [items, setItems] = useState<Approval[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await api<{ items: Approval[] }>("/api/v1/approvals?status=pending");
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, decision: "approved" | "rejected") {
    setBusyId(id);
    setNotice(null);
    const res = await api<{ notice?: string }>(`/api/v1/approvals/${id}/decide`, {
      method: "POST",
      body: JSON.stringify({
        decision,
        note: decision === "approved" ? "Dual-control approved" : "Returned for more investigation",
      }),
    });
    setBusyId(null);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setNotice(res.data?.notice || `Marked ${decision}`);
    await load();
  }

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Approvals
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Human dual-control queue. Requesters cannot approve their own items (register a second
        analyst/admin for demos). SAR approvals never auto-transmit to regulators.
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      {notice && <p className="mt-4 text-sm text-teal-200">{notice}</p>}
      <div className="mt-6 space-y-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border p-4"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-[color:var(--muted)]">{item.type}</p>
            </div>
            <p className="mt-2 text-sm text-[color:var(--muted)]">Status: {item.status}</p>
            {item.caseId && (
              <Link
                href={`/app/aml/detail/?id=${item.caseId}`}
                className="mt-2 inline-block text-sm"
                style={{ color: "var(--accent)" }}
              >
                Open related case →
              </Link>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyId === item.id}
                className="rounded-md px-4 py-2 text-sm font-medium"
                style={{ background: "var(--accent)", color: "#04212a" }}
                onClick={() => decide(item.id, "approved")}
              >
                Approve
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                className="rounded-md border px-4 py-2 text-sm"
                style={{ borderColor: "var(--line)" }}
                onClick={() => decide(item.id, "rejected")}
              >
                Reject
              </button>
            </div>
          </article>
        ))}
        {!items.length && (
          <p className="text-sm text-[color:var(--muted)]">No pending approvals.</p>
        )}
      </div>
    </div>
  );
}
