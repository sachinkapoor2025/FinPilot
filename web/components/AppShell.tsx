"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getSession, setSession } from "@/lib/api";

const nav = [
  { href: "/app/", label: "Overview" },
  { href: "/app/scans/", label: "Scans" },
  { href: "/app/applications/", label: "Applications" },
  { href: "/app/aml/", label: "AML/KYC" },
  { href: "/app/approvals/", label: "Approvals" },
  { href: "/app/risk/", label: "Risk & Compliance" },
  { href: "/app/security/", label: "Cybersecurity" },
  { href: "/app/cloud/", label: "Cloud & Infrastructure" },
  { href: "/app/data/", label: "Data Governance" },
  { href: "/app/ops/", label: "IT Operations" },
  { href: "/app/ai-governance/", label: "AI Governance" },
  { href: "/app/credit/", label: "Credit Intelligence" },
  { href: "/app/claims/", label: "Insurance Claims" },
  { href: "/app/problems/", label: "Problem library" },
  { href: "/app/capabilities/", label: "Capability registry" },
  { href: "/app/compliance/", label: "SOC 2 pack" },
  { href: "/app/integrations/", label: "Integrations" },
  { href: "/app/admin/", label: "Administration" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (!session && !pathname?.startsWith("/app/login")) {
      router.replace("/app/login/");
      return;
    }
    setEmail(session?.user.email ?? null);
    setReady(true);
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

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl gap-8 px-6 py-8">
      <aside className="hidden w-56 shrink-0 md:block">
        <Link href="/" className="text-lg" style={{ fontFamily: "var(--font-display)" }}>
          FinPilot<span style={{ color: "var(--accent)" }}> AI</span>
        </Link>
        <p className="mt-2 text-xs text-[color:var(--muted)]">{email}</p>
        <nav className="mt-8 space-y-1 text-sm">
          {nav.map((item) => {
            const active =
              item.href === "/app/"
                ? pathname === "/app" || pathname === "/app/"
                : Boolean(pathname?.startsWith(item.href.replace(/\/$/, "")));
            return (
              <Link
                key={item.href}
                href={item.href}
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
