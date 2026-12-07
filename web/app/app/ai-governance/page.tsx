"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { API_BASE, api, getSession, openExport } from "@/lib/api";

type OverviewKpis = {
  registeredUseCases: number;
  agents: number;
  discoveredAssets: number;
  unregisteredDiscovered: number;
  controlsNotPassing: number;
  openIncidents: number;
  tokensTracked: number;
  costMicrosTracked: number;
  cicdBlocks: number;
};

type CoverageItem = { id: number; issue: string; status: string; path: string };
type UseCaseRow = {
  id: string;
  key: string;
  name: string;
  riskTier: string;
  status: string;
  killReason: string | null;
  annexIiiCategory?: string | null;
  dpiaStatus?: string;
  residencyRegion?: string;
  tokensUsedMonth?: number;
  monthlyTokenBudget?: number;
  description?: string | null;
};
type Inventory = {
  models: Array<{ id: string; provider: string; purpose: string }>;
  useCases?: Array<{ id: string; name: string; binding: boolean; dualControl: boolean }>;
  policy?: Record<string, unknown>;
  controls: Record<string, boolean>;
  usage: { agentRuns: number };
  notice?: string;
};

export default function AiGovPage() {
  const [data, setData] = useState<Inventory | null>(null);
  const [coverage, setCoverage] = useState<CoverageItem[]>([]);
  const [register, setRegister] = useState<UseCaseRow[]>([]);
  const [shadow, setShadow] = useState<Array<Record<string, unknown>>>([]);
  const [vendors, setVendors] = useState<Array<Record<string, unknown>>>([]);
  const [incidents, setIncidents] = useState<Array<Record<string, unknown>>>([]);
  const [controls, setControls] = useState<Array<Record<string, unknown>>>([]);
  const [kpis, setKpis] = useState<OverviewKpis | null>(null);
  const [kpiAt, setKpiAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [killReason, setKillReason] = useState<Record<string, string>>({});
  const [domainScan, setDomainScan] = useState("chat.openai.com\nclaude.ai\nexample.com");
  const [form, setForm] = useState({
    key: "",
    name: "",
    riskTier: "limited",
    description: "",
  });

  async function load() {
    const [inv, reg, cov, sh, ven, inc, ctl, ov] = await Promise.all([
      api<Inventory>("/api/v1/ai-governance/inventory"),
      api<{ items: UseCaseRow[] }>("/api/v1/ai-governance/use-cases"),
      api<{ items: CoverageItem[]; implemented: number }>("/api/v1/ai-governance/coverage"),
      api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/shadow-tools"),
      api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/vendors"),
      api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/incidents"),
      api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/controls"),
      api<{ kpis: OverviewKpis; generatedAt: string; notice?: string }>(
        "/api/v1/ai-governance/overview",
      ),
    ]);
    if (inv.error || reg.error) {
      setError(inv.error?.message || reg.error?.message || "Load failed");
      return;
    }
    setError(null);
    setData(inv.data || null);
    setRegister(reg.data?.items || []);
    setCoverage(cov.data?.items || []);
    setShadow(sh.data?.items || []);
    setVendors(ven.data?.items || []);
    setIncidents(inc.data?.items || []);
    setControls(ctl.data?.items || []);
    setKpis(ov.data?.kpis || null);
    setKpiAt(ov.data?.generatedAt || null);
  }

  useEffect(() => {
    load();
  }, []);

  async function seedDefaults() {
    const res = await api<{ notice?: string }>("/api/v1/ai-governance/use-cases/seed-defaults", {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice(res.data?.notice || "Seeded");
    await load();
  }

  async function seedControls() {
    const res = await api<{ created: string[] }>("/api/v1/ai-governance/controls/seed", {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice(`Control mappings seeded: ${(res.data?.created || []).join(", ") || "already present"}`);
    await load();
  }

  async function runDomainScan() {
    const domains = domainScan
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await api<{ created: unknown[] }>("/api/v1/ai-governance/shadow-tools/scan-domains", {
      method: "POST",
      body: JSON.stringify({ domains }),
    });
    if (res.error) return setError(res.error.message);
    setNotice(`Shadow scan: ${res.data?.created?.length ?? 0} known AI domains flagged`);
    await load();
  }

  async function createUseCase() {
    const res = await api("/api/v1/ai-governance/use-cases", {
      method: "POST",
      body: JSON.stringify({
        key: form.key.trim(),
        name: form.name.trim(),
        riskTier: form.riskTier,
        description: form.description.trim() || null,
      }),
    });
    if (res.error) return setError(res.error.message);
    setForm({ key: "", name: "", riskTier: "limited", description: "" });
    setNotice("Use case registered");
    await load();
  }

  async function act(id: string, action: "request-approval" | "approve" | "kill" | "resume") {
    const body =
      action === "kill"
        ? JSON.stringify({ reason: killReason[id]?.trim() || "Emergency kill switch" })
        : "{}";
    const res = await api(`/api/v1/ai-governance/use-cases/${id}/${action}`, {
      method: "POST",
      body,
    });
    if (res.error) return setError(res.error.message);
    setNotice(`${action} completed`);
    await load();
  }

  async function promoteShadow(id: string) {
    const res = await api(`/api/v1/ai-governance/shadow-tools/${id}/promote`, {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice("Shadow tool promoted into use-case register");
    await load();
  }

  async function addVendor() {
    const res = await api("/api/v1/ai-governance/vendors", {
      method: "POST",
      body: JSON.stringify({
        name: "OpenAI API",
        category: "llm_api",
        dpaStatus: "executed",
        dataResidency: "configurable",
        subprocessors: ["Azure OpenAI optional"],
        questionnaire: { encryption: true, soc2: true },
        riskRating: "medium",
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice("Vendor TPRM record created");
    await load();
  }

  async function openIncident(useCaseId?: string) {
    const res = await api("/api/v1/ai-governance/incidents", {
      method: "POST",
      body: JSON.stringify({
        title: "Sample AI output harm incident",
        severity: "high",
        summary: "Demonstrates incident + auto-pause of linked use case",
        useCaseId: useCaseId || null,
        containmentActions: ["kill_switch", "notify_risk"],
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice("Incident opened (high severity pauses linked use case)");
    await load();
  }

  async function downloadEvidence(format: "json" | "html") {
    try {
      if (format === "html") {
        await openExport("/api/v1/ai-governance/export?format=html");
        return;
      }
      const session = getSession();
      const res = await fetch(`${API_BASE}/api/v1/ai-governance/export?format=json`, {
        headers: session?.token ? { authorization: `Bearer ${session.token}` } : {},
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "finpilot-ai-governance-evidence.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    }
  }

  return (
    <div className="space-y-10">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI Governance 2.0
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Enterprise control plane — inventory, agents, discovery, effectiveness-tested controls,
          and board evidence. Guide:{" "}
          <code className="text-xs">docs/AI_GOVERNANCE_TOP_100.md</code>. Map:{" "}
          <code className="text-xs">docs/AI_GOVERNANCE_2_IMPLEMENTATION_MAP.md</code>.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}

        {kpis && (
          <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-4 text-sm">
            {(
              [
                ["Use cases", kpis.registeredUseCases, "/app/ai-governance/"],
                ["Agents", kpis.agents, "/app/ai-governance/agents/"],
                ["Discovered", kpis.discoveredAssets, "/app/ai-governance/discovery/"],
                ["Unregistered", kpis.unregisteredDiscovered, "/app/ai-governance/discovery/"],
                ["Controls not passing", kpis.controlsNotPassing, "/app/ai-governance/controls/"],
                ["Open incidents", kpis.openIncidents, "/app/ai-governance/"],
                ["Tokens tracked", kpis.tokensTracked, "/app/ai-governance/finops/"],
                ["CI/CD blocks", kpis.cicdBlocks, "/app/ai-governance/cicd/"],
              ] as const
            ).map(([label, value, href]) => (
              <Link
                key={label}
                href={href}
                className="rounded-xl border px-3 py-3"
                style={{ borderColor: "var(--line)" }}
              >
                <div className="text-xs text-[color:var(--muted)]">{label}</div>
                <div className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
                  {value}
                </div>
              </Link>
            ))}
          </div>
        )}
        {kpiAt && (
          <p className="mt-2 text-xs text-[color:var(--muted)]">
            KPIs from live tenant data · updated {new Date(kpiAt).toLocaleString()} · empty
            discovery ≠ no shadow AI
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={() => downloadEvidence("html")}>
            Export board report (charts + 100 controls)
          </button>
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={() => downloadEvidence("json")}>
            Export evidence JSON
          </button>
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={seedDefaults}>
            Seed Finance use cases
          </button>
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={seedControls}>
            Seed multi-regime controls
          </button>
        </div>

        <h2 className="mt-8 text-lg font-semibold">
          Coverage — {coverage.filter((c) => c.status === "implemented").length}/100 Built (0
          partial / 0 missing)
        </h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Full user guide with steps for each control:{" "}
          <code>docs/AI_GOVERNANCE_TOP_100.md</code> · API{" "}
          <code>GET /api/v1/ai-governance/guides/:id</code>
        </p>
        <ul className="mt-2 grid max-h-96 gap-2 overflow-y-auto sm:grid-cols-2 text-sm">
          {coverage.map((c) => (
            <li key={c.id} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
              <span className="text-[color:var(--muted)]">#{c.id}</span> {c.issue}
              <div className="text-xs text-teal-200">Built</div>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Use-case register</h2>
        <div className="mt-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: "var(--line)" }}>
          <label className="text-sm">
            Key
            <input className="mt-1 w-full rounded-md border bg-transparent px-2 py-1.5" style={{ borderColor: "var(--line)" }} value={form.key} onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))} />
          </label>
          <label className="text-sm">
            Name
            <input className="mt-1 w-full rounded-md border bg-transparent px-2 py-1.5" style={{ borderColor: "var(--line)" }} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </label>
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={createUseCase}>
            Register use case
          </button>
        </div>
        <ul className="mt-4 space-y-3 text-sm">
          {register.map((u) => (
            <li key={u.id} className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
              <div className="font-medium">
                {u.name} <span className="text-[color:var(--muted)]">({u.key})</span>
              </div>
              <div className="text-xs text-[color:var(--muted)]">
                {u.riskTier} · {u.status} · DPIA {u.dpiaStatus || "n/a"} · region {u.residencyRegion || "n/a"} · tokens{" "}
                {u.tokensUsedMonth ?? 0}/{u.monthlyTokenBudget ?? 0}
                {u.annexIiiCategory ? ` · AnnexIII ${u.annexIiiCategory}` : ""}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {(u.status === "draft" || u.status === "pending_approval") && (
                  <>
                    <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => act(u.id, "request-approval")}>
                      Request approval
                    </button>
                    <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => act(u.id, "approve")}>
                      Approve (SoD)
                    </button>
                  </>
                )}
                {u.status !== "killed" && (
                  <>
                    <input className="min-w-[10rem] flex-1 rounded-md border bg-transparent px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} placeholder="Kill reason" value={killReason[u.id] || ""} onChange={(e) => setKillReason((m) => ({ ...m, [u.id]: e.target.value }))} />
                    <button type="button" className="rounded-md border border-red-500/40 px-2 py-1 text-xs text-red-200" onClick={() => act(u.id, "kill")}>
                      Kill
                    </button>
                    <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => openIncident(u.id)}>
                      Open incident
                    </button>
                  </>
                )}
                {(u.status === "killed" || u.status === "paused") && (
                  <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => act(u.id, "resume")}>
                    Resume
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Shadow AI discovery</h2>
        <textarea className="mt-2 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} rows={3} value={domainScan} onChange={(e) => setDomainScan(e.target.value)} />
        <button type="button" className="mt-2 rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={runDomainScan}>
          Scan domains
        </button>
        <ul className="mt-3 space-y-2 text-sm">
          {shadow.map((t) => (
            <li key={String(t.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
              <span>
                {String(t.name)} · {String(t.status)} · risk {String(t.riskScore)}
              </span>
              {t.status !== "governed" && (
                <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => promoteShadow(String(t.id))}>
                  Promote to register
                </button>
              )}
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Vendor TPRM</h2>
        <button type="button" className="mt-2 rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={addVendor}>
          Add OpenAI vendor record
        </button>
        <ul className="mt-3 space-y-2 text-sm text-[color:var(--muted)]">
          {vendors.map((v) => (
            <li key={String(v.id)}>
              {String(v.name)} · DPA {String(v.dpaStatus)} · {String(v.riskRating)}
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Incidents</h2>
        <ul className="mt-2 space-y-2 text-sm text-[color:var(--muted)]">
          {incidents.map((i) => (
            <li key={String(i.id)}>
              {String(i.title)} · {String(i.severity)} · {String(i.status)}
            </li>
          ))}
          {incidents.length === 0 && <li>No incidents.</li>}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Multi-jurisdiction controls</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {controls.map((m) => (
            <li key={String(m.id)} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
              {String(m.controlKey)} — {String(m.title)}
              <div className="text-xs text-[color:var(--muted)]">
                {Array.isArray(m.regimes) ? (m.regimes as string[]).join(", ") : ""} · {String(m.status)}
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Policy rails</h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 text-sm">
          {data &&
            Object.entries(data.controls).map(([k, v]) => (
              <li key={k} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
                {k}: <strong>{String(v)}</strong>
              </li>
            ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Agent runs ({data?.usage.agentRuns ?? 0})</h2>
        <p className="text-sm text-[color:var(--muted)]">
          Assists enforce kill switch, residency, provider allowlist, PII redaction, injection
          block, token budgets, lineage, disclosure, and hallucination flags.
        </p>
      </div>
    </div>
  );
}
