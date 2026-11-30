"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, setSession, type AuthSession } from "@/lib/api";

type LoginResult = AuthSession & {
  mfaRequired?: boolean;
  mfaToken?: string;
  notice?: string;
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [oidcReady, setOidcReady] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [totp, setTotp] = useState("");
  const [form, setForm] = useState({
    tenantName: "",
    tenantSlug: "",
    email: "",
    displayName: "",
    password: "",
  });

  useEffect(() => {
    api<{ oidcConfigured: boolean }>("/api/v1/auth/sso/status").then((res) => {
      if (res.data?.oidcConfigured) setOidcReady(true);
    });

    // OIDC callback lands with hash payload
    if (typeof window === "undefined") return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash.includes("token=")) return;
    const params = new URLSearchParams(hash);
    const token = params.get("token");
    const tenantRaw = params.get("tenant");
    const userRaw = params.get("user");
    if (token && tenantRaw && userRaw) {
      try {
        setSession({
          token: decodeURIComponent(token),
          tenant: JSON.parse(decodeURIComponent(tenantRaw)),
          user: JSON.parse(decodeURIComponent(userRaw)),
        });
        window.history.replaceState({}, "", "/app/");
        router.push("/app/");
      } catch {
        setError("SSO session could not be restored");
      }
    }
  }, [router]);

  function finish(session: AuthSession) {
    setSession(session);
    router.push("/app/");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    if (mfaToken) {
      const result = await api<AuthSession>("/api/v1/auth/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ mfaToken, totp }),
      });
      setPending(false);
      if (result.error || !result.data?.token) {
        setError(result.error?.message || "MFA verification failed");
        return;
      }
      finish(result.data);
      return;
    }

    const path =
      mode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login";
    const body =
      mode === "register"
        ? form
        : {
            tenantSlug: form.tenantSlug,
            email: form.email,
            password: form.password,
            totp: totp || undefined,
          };
    const result = await api<LoginResult>(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(result.error?.message || "Authentication failed");
      return;
    }
    if (result.data.mfaRequired && result.data.mfaToken) {
      setMfaToken(result.data.mfaToken);
      setError(null);
      return;
    }
    if (!result.data.token) {
      setError("Authentication failed");
      return;
    }
    finish(result.data);
  }

  function startSso() {
    if (!form.tenantSlug) {
      setError("Enter tenant slug before SSO");
      return;
    }
    const base =
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "https://kwt9qxz2b7.execute-api.ap-south-1.amazonaws.com";
    window.location.href = `${base}/api/v1/auth/oidc/start?tenantSlug=${encodeURIComponent(form.tenantSlug)}`;
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <Link href="/" className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
        FinPilot<span style={{ color: "var(--accent)" }}> AI</span>
      </Link>
      <h1 className="mt-8 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        {mfaToken
          ? "MFA verification"
          : mode === "login"
            ? "Sign in"
            : "Create tenant"}
      </h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        Multi-tenant access with optional MFA and OIDC SSO. Server enforces isolation.
      </p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        {!mfaToken && mode === "register" && (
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
        {!mfaToken && (
          <>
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
          </>
        )}
        {(mfaToken || mode === "login") && (
          <Field
            label={mfaToken ? "Authenticator code" : "MFA code (if enabled)"}
            value={totp}
            onChange={setTotp}
            required={Boolean(mfaToken)}
          />
        )}
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md px-4 py-3 text-sm font-semibold text-[#041018]"
          style={{ background: "var(--accent)" }}
        >
          {pending
            ? "Please wait…"
            : mfaToken
              ? "Verify MFA"
              : mode === "login"
                ? "Sign in"
                : "Register tenant"}
        </button>
      </form>
      {!mfaToken && oidcReady && mode === "login" && (
        <button
          type="button"
          className="mt-3 w-full rounded-md border px-4 py-3 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={startSso}
        >
          Sign in with SSO (OIDC)
        </button>
      )}
      {!mfaToken && (
        <button
          type="button"
          className="mt-4 text-sm text-[color:var(--muted)]"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Need a tenant? Register" : "Already registered? Sign in"}
        </button>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="text-[color:var(--muted)]">{label}</span>
      <input
        className="mt-1 w-full rounded-md border bg-transparent px-3 py-2"
        style={{ borderColor: "var(--line)" }}
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
