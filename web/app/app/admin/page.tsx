"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getSession } from "@/lib/api";
import { FindingsModulePage } from "@/components/FindingsModulePage";

type UserRow = {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: string[];
};

export default function AdminPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [stats, setStats] = useState<{ runs: number; openFindings: number } | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<Array<{ key: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [invite, setInvite] = useState({
    email: "",
    displayName: "",
    password: "",
    roleKey: "compliance_officer",
  });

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
    loadUsers();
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

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Administration
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Tenant admin: invite a second user for SAR dual-control demos. Infra stays serverless
          (no NAT / no EC2).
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

      <section
        className="rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <h2 className="text-lg font-semibold">Invite user (dual-control)</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Create a second analyst/admin. Share tenant slug + temp password out of band (no SMTP yet).
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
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

      <FindingsModulePage
        title="Admin findings feed"
        module="admin"
        blurb="Inventory-style findings emitted by scan runs for admin metrics."
      />
    </div>
  );
}
