"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/app/ai-governance/", label: "AI Governance" },
  { href: "/app/ai-governance/agents/", label: "Agents" },
  { href: "/app/ai-governance/discovery/", label: "Discovery" },
  { href: "/app/ai-governance/controls/", label: "Controls" },
  { href: "/app/ai-governance/security/", label: "Security" },
  { href: "/app/ai-governance/eval/", label: "Evaluation" },
  { href: "/app/ai-governance/supply-chain/", label: "Supply chain" },
  { href: "/app/ai-governance/regulatory/", label: "Regulatory" },
  { href: "/app/ai-governance/evidence/", label: "Evidence" },
  { href: "/app/ai-governance/cicd/", label: "CI/CD gates" },
  { href: "/app/ai-governance/finops/", label: "FinOps" },
];

export function AiGovSubnav() {
  const pathname = usePathname() || "";
  return (
    <nav className="mb-8 flex flex-wrap gap-1 border-b pb-3 text-xs" style={{ borderColor: "var(--line)" }}>
      {LINKS.map((l) => {
        const base = l.href.replace(/\/$/, "");
        const active =
          l.href === "/app/ai-governance/"
            ? pathname === "/app/ai-governance" || pathname === "/app/ai-governance/"
            : pathname.startsWith(base);
        return (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-md px-2.5 py-1.5"
            style={{
              background: active ? "rgba(61,214,198,0.14)" : "transparent",
              color: active ? "inherit" : "var(--muted)",
            }}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
