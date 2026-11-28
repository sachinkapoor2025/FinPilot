import Link from "next/link";

const packs = [
  {
    title: "AML / KYC Investigation",
    body: "Evidence gathering, typology assist, and SAR narrative drafts with human approval gates.",
  },
  {
    title: "Credit Memo Assist",
    body: "Spread extraction, policy fit checks, and memo drafting with citations.",
  },
  {
    title: "Claims & Ops",
    body: "FNOL triage, coverage Q&A, reconciliations — same governed runtime.",
  },
];

const docs = [
  { href: "/blueprint/prd/", label: "Product requirements" },
  { href: "/blueprint/features/", label: "Feature breakdown" },
  { href: "/blueprint/architecture/", label: "Architecture" },
  { href: "/blueprint/database/", label: "Database design" },
  { href: "/blueprint/agents/", label: "AI agent design" },
  { href: "/blueprint/milestones/", label: "Milestones" },
  { href: "/blueprint/gtm/", label: "Go-to-market" },
];

export default function Home() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-6 pb-24 pt-8">
      <header className="flex items-center justify-between gap-4">
        <p
          className="text-2xl tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          FinPilot<span style={{ color: "var(--accent)" }}> AI</span>
        </p>
        <nav className="flex gap-5 text-sm text-[color:var(--muted)]">
          <a href="#platform">Platform</a>
          <a href="#deploy">Deploy</a>
          <Link href="/blueprint/prd/">Blueprint</Link>
          <Link href="/app/login/">Launch app</Link>
        </nav>
      </header>

      <section className="mt-20 grid gap-10 md:grid-cols-[1.2fr_0.8fr] md:items-end">
        <div>
          <p
            className="text-5xl leading-[1.05] tracking-tight md:text-6xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Governed AI for every financial institution.
          </p>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[color:var(--muted)]">
            Complete multi-agent platform for risk, compliance, credit, and ops —
            deployable as cloud SaaS or on-premises with the same product surface.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/app/login/"
              className="rounded-md px-5 py-3 text-sm font-semibold text-[#041018]"
              style={{ background: "var(--accent)" }}
            >
              Open platform
            </Link>
            <Link
              href="/blueprint/prd/"
              className="rounded-md border px-5 py-3 text-sm font-semibold"
              style={{ borderColor: "var(--line)" }}
            >
              Read the blueprint
            </Link>
          </div>
        </div>
        <aside
          className="rounded-2xl border p-5"
          style={{
            borderColor: "var(--line)",
            background: "rgba(12, 26, 46, 0.7)",
          }}
        >
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--muted)]">
            Locked decisions
          </p>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed">
            <li>Customers: all financial services companies</li>
            <li>Product: complete FinPilot AI platform</li>
            <li>Deployment: SaaS and on-premises / air-gap</li>
          </ul>
        </aside>
      </section>

      <section id="platform" className="mt-24">
        <h2
          className="text-3xl tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          One runtime. Vertical packs.
        </h2>
        <p className="mt-3 max-w-2xl text-[color:var(--muted)]">
          Cases, agents, RAG, approvals, connectors, and audit — then AML, credit,
          and claims packs on shared governance.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {packs.map((pack) => (
            <article
              key={pack.title}
              className="rounded-xl border p-5"
              style={{
                borderColor: "var(--line)",
                background: "rgba(12, 26, 46, 0.55)",
              }}
            >
              <h3 className="text-lg font-semibold">{pack.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]">
                {pack.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="deploy" className="mt-24">
        <h2
          className="text-3xl tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Dual deployment by design
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div
            className="rounded-xl border p-6"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.55)" }}
          >
            <p className="text-sm uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Cloud SaaS
            </p>
            <p className="mt-3 text-[color:var(--muted)]">
              Multi-tenant control plane, optional dedicated data plane, CMK, BYO LLM.
              This preview ships via S3 + CloudFront + API Gateway Lambda.
            </p>
          </div>
          <div
            className="rounded-xl border p-6"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.55)" }}
          >
            <p className="text-sm uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
              On-premises
            </p>
            <p className="mt-3 text-[color:var(--muted)]">
              Helm on customer Kubernetes, private LLM endpoints, air-gap image
              bundles, offline license — same agents and policy engine.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-24">
        <h2
          className="text-3xl tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Product blueprint
        </h2>
        <div className="mt-6 flex flex-wrap gap-3">
          {docs.map((doc) => (
            <Link
              key={doc.href}
              href={doc.href}
              className="rounded-full border px-4 py-2 text-sm"
              style={{ borderColor: "var(--line)" }}
            >
              {doc.label}
            </Link>
          ))}
        </div>
      </section>

      <footer
        className="mt-24 border-t pt-6 text-sm text-[color:var(--muted)]"
        style={{ borderColor: "var(--line)" }}
      >
        FinPilot AI · serverless AWS preview · blueprint source of truth in-repo
      </footer>
    </div>
  );
}
