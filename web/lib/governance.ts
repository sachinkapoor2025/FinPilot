import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export const GB = "/api/v1/governance-builder";

/** Loads a Governance Builder resource; `reload` fetches it again. */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const res = await api<T>(`${GB}${path}`);
    setError(res.error?.message ?? null);
    if (!res.error) setData(res.data ?? null);
  }, [path]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, reload };
}

/** POST/PATCH helper that returns an error message or null. */
export async function send(path: string, method: "POST" | "PATCH", body: unknown) {
  const res = await api(`${GB}${path}`, { method, body: JSON.stringify(body) });
  return res.error?.message ?? null;
}
