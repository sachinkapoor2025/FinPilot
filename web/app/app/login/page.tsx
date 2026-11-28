"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, setSession, type AuthSession } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [form, setForm] = useState({
    tenantName: "",
    tenantSlug: "",
    email: "",
    displayName: "",
    password: "",
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const path =
      mode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login";
    const body =
      mode === "register"
        ? form
        : {
            tenantSlug: form.tenantSlug,
            email: form.email,
            password: form.password,
          };
    const result = await api<AuthSession>(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(result.error?.message || "Authentication failed");
      return;
    }
    setSession(result.data);
    router.push("/app/");
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <Link href="/" className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
        FinPilot<span style={{ color: "var(--accent)" }}> AI</span>
      </Link>
      <h1 className="mt-8 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        {mode === "login" ? "Sign in" : "Create tenant"}
      </h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Multi-tenant access. Server enforces isolation — UI is not the security boundary.
      </p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        {mode === "register" && (
          <>
            <Field
              label="Organisation name"
              value={form.tenantName}
              onChange={(v) => setForm({ ...form, tenantName: v })}
            />
            <Field
              label="Display name"
              value={form.displayName}
              onChange={(v) => setForm({ ...form, displayName: v })}
            />
          </>
        )}
        <Field
          label="Tenant slug"
          value={form.tenantSlug}
          onChange={(v) =>
            setForm({ ...form, tenantSlug: v.toLowerCase().replace(/[^a-z0-9-]/g, "") })
          }
        />
        <Field
          label="Email"
          type="email"
          value={form.email}
          onChange={(v) => setForm({ ...form, email: v })}
        />
        <Field
          label="Password"
          type="password"
          value={form.password}
          onChange={(v) => setForm({ ...form, password: v })}
        />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md px-4 py-3 text-sm font-semibold text-[#041018]"
          style={{ background: "var(--accent)" }}
        >
          {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Register tenant"}
        </button>
      </form>
      <button
        type="button"
        className="mt-4 text-sm text-[color:var(--muted)]"
        onClick={() => setMode(mode === "login" ? "register" : "login")}
      >
        {mode === "login" ? "Need a tenant? Register" : "Already registered? Sign in"}
      </button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="text-[color:var(--muted)]">{label}</span>
      <input
        className="mt-1 w-full rounded-md border bg-transparent px-3 py-2"
        style={{ borderColor: "var(--line)" }}
        type={type}
        value={value}
        required
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
