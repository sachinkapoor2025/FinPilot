const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://kwt9qxz2b7.execute-api.ap-south-1.amazonaws.com";

export type AuthSession = {
  token: string;
  tenant: { id: string; name: string; slug: string };
  user: {
    id: string;
    email: string;
    displayName: string;
    roles: string[];
  };
};

const SESSION_KEY = "finpilot.session";

export function getSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function setSession(session: AuthSession | null) {
  if (typeof window === "undefined") return;
  if (!session) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function api<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data?: T; error?: { code: string; message: string } }> {
  const session = getSession();
  const headers = new Headers(init.headers || {});
  if (!headers.has("content-type") && init.body) {
    headers.set("content-type", "application/json");
  }
  if (session?.token) headers.set("authorization", `Bearer ${session.token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      error: json.error || { code: "http_error", message: res.statusText },
    };
  }
  return json;
}

/** Fetch an authenticated HTML export and open/print it. */
export async function openExport(path: string) {
  const session = getSession();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: session?.token ? { authorization: `Bearer ${session.token}` } : {},
  });
  const html = await res.text();
  if (!res.ok) {
    throw new Error(html.slice(0, 200) || res.statusText);
  }
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
}

export { API_BASE };
