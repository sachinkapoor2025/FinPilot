"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, getSession, setSession } from "@/lib/api";

type Entitlements = {
  suites: { finance: boolean; ai_governance: boolean };
  packs: { aml_kyc: boolean; credit: boolean; claims: boolean; scans: boolean };
};

type NavItem = {
  href: string;
  label: string;
  suite?: "finance" | "ai_governance" | "platform";
  pack?: keyof Entitlements["packs"];
};

const ALL_NAV: NavItem[] = [
  { href: "/app/", label: "Overview", suite: "platform" },
  { href: "/app/scans/", label: "Scans", suite: "finance", pack: "scans" },
  { href: "/app/applications/", label: "Applications", suite: "platform" },
  { href: "/app/aml/", label: "AML/KYC", suite: "finance", pack: "aml_kyc" },
  { href: "/app/approvals/", label: "Approvals", suite: "platform" },
  { href: "/app/risk/", label: "Risk & Compliance", suite: "finance", pack: "scans" },
  { href: "/app/security/", label: "Cybersecurity", suite: "finance", pack: "scans" },
  { href: "/app/cloud/", label: "Cloud & Infrastructure", suite: "finance", pack: "scans" },
  { href: "/app/data/", label: "Data Governance", suite: "finance", pack: "scans" },
  { href: "/app/ops/", label: "IT Operations", suite: "finance", pack: "scans" },
  { href: "/app/ai-governance/", label: "AI Governance", suite: "ai_governance" },
  { href: "/app/governance-builder/", label: "Governance Overview", suite: "ai_governance" },
  { href: "/app/governance-builder/organisation/", label: "Organisation Profile", suite: "ai_governance" },
  { href: "/app/governance-builder/systems/", label: "AI System Inventory", suite: "ai_governance" },
  { href: "/app/governance-builder/frameworks/", label: "Governance Frameworks", suite: "ai_governance" },
  { href: "/app/governance-builder/risks/", label: "Risk Assessments", suite: "ai_governance" },
  { href: "/app/governance-builder/policies/", label: "Policies", suite: "ai_governance" },
  { href: "/app/governance-builder/controls/", label: "Controls", suite: "ai_governance" },
  { href: "/app/governance-builder/evidence/", label: "Evidence", suite: "ai_governance" },
  { href: "/app/governance-builder/agent/", label: "Governance Builder Agent", suite: "ai_governance" },
  { href: "/app/ai-governance/agents/", label: "Agent Governance", suite: "ai_governance" },
  { href: "/app/ai-governance/discovery/", label: "Shadow AI Discovery", suite: "ai_governance" },
  { href: "/app/ai-governance/controls/", label: "Control Assurance", suite: "ai_governance" },
  { href: "/app/ai-governance/security/", label: "AI Security", suite: "ai_governance" },
  { href: "/app/ai-governance/eval/", label: "AI Evaluation", suite: "ai_governance" },
  { href: "/app/ai-governance/supply-chain/", label: "AI Supply Chain", suite: "ai_governance" },
  { href: "/app/ai-governance/regulatory/", label: "Regulatory Intel", suite: "ai_governance" },
  { href: "/app/ai-governance/evidence/", label: "Evidence Centre", suite: "ai_governance" },
  { href: "/app/ai-governance/cicd/", label: "Governance CI/CD", suite: "ai_governance" },
  { href: "/app/ai-governance/finops/", label: "AI FinOps", suite: "ai_governance" },
  { href: "/app/credit/", label: "Credit Intelligence", suite: "finance", pack: "credit" },
  { href: "/app/claims/", label: "Insurance Claims", suite: "finance", pack: "claims" },
  { href: "/app/problems/", label: "Problem library", suite: "platform" },
  { href: "/app/capabilities/", label: "Capability registry", suite: "platform" },
  { href: "/app/compliance/", label: "SOC 2 pack", suite: "platform" },
  { href: "/app/integrations/", label: "Integrations", suite: "platform" },
  { href: "/app/admin/", label: "Administration", suite: "platform" },
];

function visibleNav(ent: Entitlements | null): NavItem[] {
  if (!ent) return ALL_NAV;
  return ALL_NAV.filter((item) => {
    if (!item.suite || item.suite === "platform") return true;
    if (item.suite === "finance" && !ent.suites.finance) return false;
    if (item.suite === "ai_governance" && !ent.suites.ai_governance) return false;
    if (item.pack && !ent.packs[item.pack]) return false;
    return true;
  });
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session && !pathname?.startsWith("/app/login")) {
      router.replace("/app/login/");
      return;
    }
    setEmail(session?.user.email ?? null);
    setReady(true);
    if (session) {
      api<{ suites: Entitlements["suites"]; packs: Entitlements["packs"] }>(
        "/api/v1/tenants/me/entitlements",
      ).then((res) => {
        if (res.data?.suites && res.data?.packs) {
          setEnt({ suites: res.data.suites, packs: res.data.packs });
        }
      });
    }
  }, [pathname, router]);

  if (!ready && !pathname?.startsWith("/app/login")) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-20 text-[color:var(--muted)]">
        Loading FinPilot…
      </div>
    );
  }

  if (pathname?.startsWith("/app/login")) {
    return <>{children}</>;
  }

  const nav = visibleNav(ent);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row md:gap-8 md:px-6 md:py-8">
      <div className="flex items-center justify-between md:hidden">
        <span className="text-lg" style={{ fontFamily: "var(--font-display)" }}>
          FinPilot<span style={{ color: "var(--accent)" }}> AI</span>
        </span>
        <button
          type="button"
          className="rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          aria-expanded={menuOpen}
          aria-controls="app-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? "Close menu" : "Menu"}
        </button>
      </div>
      <aside id="app-menu" className={`${menuOpen ? "block" : "hidden"} shrink-0 md:block md:w-56`}>
        <Link href="/" className="text-lg" style={{ fontFamily: "var(--font-display)" }}>
          FinPilot<span style={{ color: "var(--accent)" }}> AI</span>
        </Link>
        <p className="mt-2 text-xs text-[color:var(--muted)]">{email}</p>
        {ent && (
          <p className="mt-2 text-[10px] uppercase tracking-wide text-[color:var(--muted)]">
            {[
              ent.suites.finance ? "Finance" : null,
              ent.suites.ai_governance ? "AI Gov" : null,
            ]
              .filter(Boolean)
              .join(" · ") || "Platform"}
          </p>
        )}
        <nav className="mt-8 space-y-1 text-sm">
          {nav.map((item) => {
            const active =
              item.href === "/app/" || item.href === "/app/governance-builder/"
                ? pathname === item.href || pathname === item.href.replace(/\/$/, "")
                : Boolean(pathname?.startsWith(item.href.replace(/\/$/, "")));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-md px-3 py-2"
                style={{
                  background: active ? "rgba(61,214,198,0.12)" : "transparent",
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="mt-8 text-sm text-[color:var(--muted)]"
          onClick={() => {
            setSession(null);
            router.push("/app/login/");
          }}
        >
          Log out
        </button>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
