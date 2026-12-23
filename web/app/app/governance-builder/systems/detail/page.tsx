"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AiSystemForm, type AiSystem } from "@/components/AiSystemForm";
import { api } from "@/lib/api";

export default function AiSystemDetailPage() {
  const [system, setSystem] = useState<AiSystem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      setError("Missing AI system id");
      return;
    }
    api<AiSystem>(`/api/v1/governance-builder/ai-systems/${encodeURIComponent(id)}`).then((res) => {
      if (res.error) return setError(res.error.message);
      setSystem(res.data ?? null);
    });
  }, []);

  if (error) return <p className="text-red-300">{error}</p>;
  if (!system) return <p className="text-[color:var(--muted)]">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/app/governance-builder/systems/" className="text-sm text-[color:var(--muted)]">
          ← AI System Inventory
        </Link>
        <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          {system.name}
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          {system.missingInformation.length
            ? `Missing information: ${system.missingInformation.join(", ")}`
            : "All profile facts are filled in (user-provided, not verified)."}
        </p>
        {notice && <p className="mt-2 text-sm text-teal-200">{notice}</p>}
      </div>
      <AiSystemForm
        system={system}
        onSaved={(saved) => {
          setSystem(saved);
          setNotice("Changes saved");
        }}
      />
    </div>
  );
}
