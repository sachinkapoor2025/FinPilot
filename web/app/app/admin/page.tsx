"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_BASE, api, getSession, openExport } from "@/lib/api";
import { FindingsModulePage } from "@/components/FindingsModulePage";

type UserRow = {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: string[];
};

type Entitlements = {
  suites: { finance: boolean; ai_governance: boolean };
  packs: { aml_kyc: boolean; credit: boolean; claims: boolean; scans: boolean };
};

export default function AdminPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [stats, setStats] = useState<{ runs: number; openFindings: number } | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<Array<{ key: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [enroll, setEnroll] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totp, setTotp] = useState("");
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const [invite, setInvite] = useState({
    email: "",
    displayName: "",
    password: "",
    roleKey: "compliance_officer",
  });

  async function loadEntitlements() {
    const res = await api<Entitlements>("/api/v1/tenants/me/entitlements");
    if (res.data?.suites && res.data?.packs) setEnt(res.data);
  }

  async function saveEntitlements(next: Entitlements) {
    setError(null);
    setNotice(null);
    const res = await api<Entitlements>("/api/v1/tenants/me/entitlements", {
      method: "PATCH",
      body: JSON.stringify(next),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    if (res.data?.suites) setEnt(res.data);
    setNotice("Product suites updated. Refresh navigation if needed.");
  }

  async function loadUsers() {
    const res = await api<{
      items: UserRow[];
      availableRoles: Array<{ key: string; name: string }>;
    }>("/api/v1/users");
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setUsers(res.data?.items || []);
    setRoles(res.data?.availableRoles || []);
  }

  useEffect(() => {
    setEmail(getSession()?.user.email ?? null);
    api<{ runs: number; openFindings: number }>("/api/v1/scans/stats/summary").then((res) => {
      if (res.data) setStats(res.data);
    });
    api<{ user: { mfaEnabled?: boolean } }>("/api/v1/auth/me").then((res) => {
      if (res.data?.user?.mfaEnabled) setMfaEnabled(true);
    });
    loadUsers();
    loadEntitlements();
  }, []);

  async function createUser() {
    setError(null);
    setNotice(null);
    const res = await api<{ notice?: string }>("/api/v1/users/invite", {
      method: "POST",
      body: JSON.stringify(invite),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setNotice(res.data?.notice || "User created");
    setInvite({
      email: "",
      displayName: "",
      password: "",
      roleKey: "compliance_officer",
    });
    await loadUsers();
  }

  async function startMfa() {
    setError(null);
    setNotice(null);
    const res = await api<{ secret: string; otpauthUrl: string; notice?: string }>(
      "/api/v1/auth/mfa/enroll",
      { method: "POST", body: "{}" },
    );
    if (res.error || !res.data) {
      setError(res.error?.message || "MFA enroll failed");
      return;
    }
    setEnroll({ secret: res.data.secret, otpauthUrl: res.data.otpauthUrl });
    setNotice(res.data.notice || "Scan the secret, then confirm with a code.");
  }

  async function confirmMfa() {
    setError(null);
    const res = await api<{ mfaEnabled: boolean }>("/api/v1/auth/mfa/confirm", {
      method: "POST",
      body: JSON.stringify({ totp }),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setMfaEnabled(true);
    setEnroll(null);
    setTotp("");
    setNotice("MFA enabled for your account.");
  }

  async function downloadAudit(format: "json" | "csv" | "html") {
    setError(null);
    try {
      if (format === "html") {
        await openExport("/api/v1/audit/export?format=html");
        return;
      }
      const session = getSession();
      const res = await fetch(`${API_BASE}/api/v1/audit/export?format=${format}`, {
        headers: session?.token ? { authorization: `Bearer ${session.token}` } : {},
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message || res.statusText);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finpilot-audit.${format === "csv" ? "csv" : "json"}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Audit export failed");
    }
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Administration
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Invite users for dual-control, enable MFA, and export audit evidence for exams.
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
            <dt className="text-[color:var(--muted)]">MFA</dt>
            <dd className="mt-1 font-medium">{mfaEnabled ? "Enabled" : "Off"}</dd>
          </div>
        </dl>
        <p className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link href="/app/capabilities/" style={{ color: "var(--accent)" }}>
            Capability registry →
          </Link>
          <Link href="/app/compliance/" style={{ color: "var(--accent)" }}>
            SOC 2 questionnaire pack →
          </Link>
          <Link href="/app/ai-governance/" style={{ color: "var(--accent)" }}>
            AI governance inventory →
          </Link>
        </p>
      </div>

      {ent && (
        <section
          className="rounded-xl border p-4"
          style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
        >
          <h2 className="text-lg font-semibold">Product suites (SKU toggles)</h2>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            Enable Finance Workbench, AI Governance, or both. Packs under Finance can be toggled
            independently. Platform (auth, audit, admin) stays on.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
            {(
              [
                ["finance", "Finance Workbench"],
                ["ai_governance", "AI Governance"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 rounded-md border px-3 py-2"
                style={{ borderColor: "var(--line)" }}
              >
                <input
                  type="checkbox"
                  checked={ent.suites[key]}
                  onChange={(e) =>
                    saveEntitlements({
                      ...ent,
                      suites: { ...ent.suites, [key]: e.target.checked },
                    })
                  }
                />
                {label}
              </label>
            ))}
          </div>
          {ent.suites.finance && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2 text-sm">
              {(
                [
                  ["aml_kyc", "AML/KYC pack"],
                  ["credit", "Credit pack"],
                  ["claims", "Claims pack"],
                  ["scans", "URL scans pack"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded-md border px-3 py-2"
                  style={{ borderColor: "var(--line)" }}
                >
                  <input
                    type="checkbox"
                    checked={ent.packs[key]}
                    onChange={(e) =>
                      saveEntitlements({
                        ...ent,
                        packs: { ...ent.packs, [key]: e.target.checked },
                      })
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          )}
        </section>
      )}

      <section
        className="rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <h2 className="text-lg font-semibold">MFA (TOTP)</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Authenticator-app MFA for your user. Required step-up after password when enabled.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        {!mfaEnabled && !enroll && (
          <button
            type="button"
            className="mt-4 rounded-md px-4 py-2 text-sm font-medium"
            style={{ background: "var(--accent)", color: "#04212a" }}
            onClick={startMfa}
          >
            Enroll MFA
          </button>
        )}
        {enroll && (
          <div className="mt-4 space-y-2 text-sm">
            <p className="break-all text-[color:var(--muted)]">Secret: {enroll.secret}</p>
            <p className="break-all text-xs text-[color:var(--muted)]">{enroll.otpauthUrl}</p>
            <input
              className="rounded-md border bg-transparent px-3 py-2 text-sm"
              style={{ borderColor: "var(--line)" }}
              placeholder="6-digit code"
              value={totp}
              onChange={(e) => setTotp(e.target.value)}
            />
            <button
              type="button"
              className="ml-2 rounded-md px-4 py-2 text-sm font-medium"
              style={{ background: "var(--accent)", color: "#04212a" }}
              onClick={confirmMfa}
            >
              Confirm MFA
            </button>
          </div>
        )}
      </section>

      <section
        className="rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <h2 className="text-lg font-semibold">Audit export (exam pack)</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Last 30 days of append-only audit events for this tenant.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={() => downloadAudit("json")}
          >
            JSON
          </button>
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={() => downloadAudit("csv")}
          >
            CSV
          </button>
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={() => downloadAudit("html")}
          >
            Print / PDF
          </button>
        </div>
      </section>

      <section
        className="rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <h2 className="text-lg font-semibold">Invite user (dual-control)</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Create a second analyst/admin. Emails send when RESEND_API_KEY + MAIL_FROM are configured.
        </p>
        <div className="mt-4 grid gap-2">
          <input
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Email"
            value={invite.email}
            onChange={(e) => setInvite({ ...invite, email: e.target.value })}
          />
          <input
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Display name"
            value={invite.displayName}
            onChange={(e) => setInvite({ ...invite, displayName: e.target.value })}
          />
          <input
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Temporary password (10+ chars)"
            type="password"
            value={invite.password}
            onChange={(e) => setInvite({ ...invite, password: e.target.value })}
          />
          <select
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            value={invite.roleKey}
            onChange={(e) => setInvite({ ...invite, roleKey: e.target.value })}
          >
            {(roles.length
              ? roles
              : [{ key: "compliance_officer", name: "Compliance Officer" }]
            ).map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="w-fit rounded-md px-4 py-2 text-sm font-medium"
            style={{ background: "var(--accent)", color: "#04212a" }}
            onClick={createUser}
          >
            Create user
          </button>
        </div>
        <ul className="mt-6 space-y-2 text-sm text-[color:var(--muted)]">
          {users.map((u) => (
            <li key={u.id}>
              {u.displayName} · {u.email} · {(u.roles || []).join(", ") || "no roles"}
            </li>
          ))}
        </ul>
      </section>

      {ent?.suites.finance && ent?.packs.scans && (
        <FindingsModulePage
          title="Admin findings feed"
          module="admin"
          blurb="Inventory-style findings emitted by scan runs for admin metrics."
        />
      )}
    </div>
  );
}
