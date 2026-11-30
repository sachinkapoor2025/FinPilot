"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Soc2 = {
  title: string;
  notice: string;
  sections: Array<{
    id: string;
    name: string;
    items: Array<{
      id: string;
      question: string;
      finpilotEvidence: string;
      status: string;
    }>;
  }>;
};

export default function CompliancePage() {
  const [doc, setDoc] = useState<Soc2 | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Soc2>("/api/v1/compliance/soc2-questionnaire").then((res) => {
      if (res.error) setError(res.error.message);
      else setDoc(res.data || null);
    });
  }, []);

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        SOC 2 readiness pack
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        {doc?.notice || "Self-assessment questionnaire mapped to FinPilot evidence."}
      </p>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      <div className="mt-8 space-y-8">
        {(doc?.sections || []).map((section) => (
          <section key={section.id}>
            <h2 className="text-lg font-semibold">
              {section.id} — {section.name}
            </h2>
            <ul className="mt-3 space-y-3">
              {section.items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border px-4 py-3 text-sm"
                  style={{ borderColor: "var(--line)" }}
                >
                  <p className="font-medium">
                    {item.id}: {item.question}
                  </p>
                  <p className="mt-1 text-[color:var(--muted)]">{item.finpilotEvidence}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-[color:var(--muted)]">
                    {item.status}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
