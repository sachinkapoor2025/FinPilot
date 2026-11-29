import type { FindingDraft, ScannerResult } from "./types.js";

const SECURITY_HEADERS = [
  "strict-transport-security",
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
] as const;

async function fetchWithTimeout(url: string, ms = 8000, redirect: RequestRedirect = "manual") {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      method: "GET",
      redirect,
      signal: ctrl.signal,
      headers: { "user-agent": "FinPilot-ScanBot/0.5 (+serverless-assessment)" },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function runHttpSurfaceScan(targetUrl: string): Promise<ScannerResult> {
  const findings: FindingDraft[] = [];
  const meta: Record<string, unknown> = { url: targetUrl };
  let headerScore = 100;
  let tlsScore = 100;

  try {
    const res = await fetchWithTimeout(targetUrl, 10000, "follow");
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    meta.status = res.status;
    meta.finalUrl = res.url;
    meta.headers = Object.fromEntries(
      Object.entries(headers).filter(([k]) =>
        [
          "server",
          "x-powered-by",
          "content-type",
          ...SECURITY_HEADERS,
          "set-cookie",
        ].includes(k),
      ),
    );

    if (!targetUrl.startsWith("https://") || !res.url.startsWith("https://")) {
      tlsScore -= 40;
      findings.push({
        module: "cyber",
        severity: "high",
        title: "Site not served exclusively over HTTPS",
        detail: `Requested ${targetUrl}; final URL ${res.url}`,
        category: "tls",
        confidence: "confirmed",
        evidence: { finalUrl: res.url },
        remediation: "Enforce HTTPS redirects and HSTS.",
        problemLibraryId: "FP-P-0681",
      });
      findings.push({
        module: "risk",
        severity: "high",
        title: "Transport security gap on digital channel",
        detail: "Customer/app channel may expose data in transit.",
        category: "channel_risk",
        confidence: "scanner_signal",
        evidence: { finalUrl: res.url },
      });
    }

    for (const h of SECURITY_HEADERS) {
      if (!headers[h]) {
        headerScore -= 12;
        findings.push({
          module: "cyber",
          severity: h === "strict-transport-security" || h === "content-security-policy" ? "high" : "medium",
          title: `Missing security header: ${h}`,
          detail: `Response did not include ${h}.`,
          category: "headers",
          confidence: "confirmed",
          evidence: { header: h, status: res.status },
          remediation: `Add ${h} with a hardened policy.`,
        });
      }
    }

    if (headers["server"] || headers["x-powered-by"]) {
      findings.push({
        module: "cloud",
        severity: "low",
        title: "Technology fingerprint exposed",
        detail: `Server/X-Powered-By headers may aid attackers: server=${headers["server"] || "n/a"}; x-powered-by=${headers["x-powered-by"] || "n/a"}`,
        category: "fingerprint",
        confidence: "confirmed",
        evidence: {
          server: headers["server"] || null,
          xPoweredBy: headers["x-powered-by"] || null,
        },
        remediation: "Remove or genericize Server/X-Powered-By headers.",
      });
      findings.push({
        module: "ops",
        severity: "info",
        title: "Stack disclosure for CMDB inventory",
        detail: "Use fingerprint as inventory signal only — not a confirmed CVE.",
        category: "inventory",
        confidence: "scanner_signal",
        evidence: {
          server: headers["server"] || null,
          xPoweredBy: headers["x-powered-by"] || null,
        },
      });
    }

    const setCookie = headers["set-cookie"] || "";
    if (setCookie) {
      if (!/;\s*secure/i.test(setCookie)) {
        findings.push({
          module: "cyber",
          severity: "medium",
          title: "Cookie missing Secure flag",
          detail: "Set-Cookie observed without Secure attribute.",
          category: "cookies",
          confidence: "scanner_signal",
          evidence: { setCookie: setCookie.slice(0, 200) },
        });
        headerScore -= 8;
      }
      if (!/;\s*httponly/i.test(setCookie)) {
        findings.push({
          module: "data",
          severity: "medium",
          title: "Cookie missing HttpOnly flag",
          detail: "Session/cookie material may be readable by scripts.",
          category: "privacy",
          confidence: "scanner_signal",
          evidence: { setCookie: setCookie.slice(0, 200) },
        });
      }
    }

    const body = (await res.text()).slice(0, 200_000);
    meta.bodyBytesSampled = body.length;
    if (/<form[\s>]/i.test(body) && /type=["']?password["']?/i.test(body)) {
      findings.push({
        module: "data",
        severity: "info",
        title: "Password form detected on surface",
        detail: "Login/capture form present — ensure MFA, bot protection, and privacy notices.",
        category: "privacy",
        confidence: "scanner_signal",
        evidence: { hasPasswordForm: true },
      });
      findings.push({
        module: "ai_gov",
        severity: "low",
        title: "Auth surface may be targeted by AI-assisted credential stuffing",
        detail: "Protect login with rate limits, MFA, and anomaly detection.",
        category: "ai_threat",
        confidence: "scanner_signal",
        evidence: { hasPasswordForm: true },
      });
    }
    if (/http:\/\//i.test(body) && res.url.startsWith("https://")) {
      findings.push({
        module: "cyber",
        severity: "medium",
        title: "Possible mixed-content references",
        detail: "Page HTML contains http:// URLs while served over HTTPS.",
        category: "mixed_content",
        confidence: "scanner_signal",
        evidence: {},
      });
      headerScore -= 5;
    }
  } catch (err) {
    meta.error = err instanceof Error ? err.message : String(err);
    findings.push({
      module: "ops",
      severity: "high",
      title: "Digital channel unreachable during scan",
      detail: meta.error as string,
      category: "availability",
      confidence: "confirmed",
      evidence: { url: targetUrl },
    });
    findings.push({
      module: "risk",
      severity: "high",
      title: "Customer channel availability risk",
      detail: "Scan could not complete HTTP probe — treat as operational risk signal.",
      category: "availability",
      confidence: "scanner_signal",
      evidence: { url: targetUrl },
    });
    tlsScore = 20;
    headerScore = 20;
  }

  return {
    key: "http_surface",
    ok: true,
    scores: {
      tls: Math.max(0, tlsScore),
      headers: Math.max(0, headerScore),
    },
    findings,
    meta,
  };
}

const SENSITIVE_PATHS = [
  "/.env",
  "/.git/HEAD",
  "/admin",
  "/actuator/health",
  "/wp-login.php",
  "/server-status",
  "/phpinfo.php",
];

export async function runExposureScan(targetUrl: string): Promise<ScannerResult> {
  const findings: FindingDraft[] = [];
  const base = new URL(targetUrl);
  const probed: Array<{ path: string; status?: number; error?: string }> = [];
  let exposureScore = 100;

  for (const path of SENSITIVE_PATHS) {
    const url = new URL(path, base).toString();
    try {
      const res = await fetchWithTimeout(url, 5000, "manual");
      probed.push({ path, status: res.status });
      if (res.status > 0 && res.status < 400) {
        exposureScore -= 15;
        findings.push({
          module: "cyber",
          severity: path.includes(".env") || path.includes(".git") ? "critical" : "high",
          title: `Potentially exposed path: ${path}`,
          detail: `HTTP ${res.status} for ${url}. This is a scanner signal — verify manually; not proof of exploitability.`,
          category: "exposure",
          confidence: "scanner_signal",
          evidence: { path, status: res.status, url },
          remediation: "Restrict or remove public access; monitor for abuse.",
        });
        findings.push({
          module: "risk",
          severity: "high",
          title: `Attack surface exposure signal: ${path}`,
          detail: "Map to risk register and assign owner.",
          category: "attack_surface",
          confidence: "scanner_signal",
          evidence: { path, status: res.status },
        });
        if (path.includes("admin") || path.includes("actuator")) {
          findings.push({
            module: "ops",
            severity: "medium",
            title: `Ops console/path publicly reachable: ${path}`,
            detail: "Confirm whether intended; add WAF/IP allowlist if required.",
            category: "ops_exposure",
            confidence: "scanner_signal",
            evidence: { path, status: res.status },
          });
        }
      }
    } catch (err) {
      probed.push({
        path,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // FS pack hints for credit/claims/aml digital channels
  findings.push({
    module: "credit",
    severity: "info",
    title: "Credit digital channel surface assessed",
    detail: "External scan completed. Use for underwriting portal hygiene — not credit decisioning.",
    category: "channel_hygiene",
    confidence: "scanner_signal",
    evidence: { probedCount: probed.length },
  });
  findings.push({
    module: "claims",
    severity: "info",
    title: "Claims digital channel surface assessed",
    detail: "External scan completed. Validate FNOL/portal controls separately.",
    category: "channel_hygiene",
    confidence: "scanner_signal",
    evidence: { probedCount: probed.length },
  });
  findings.push({
    module: "aml",
    severity: "info",
    title: "Customer channel scan — AML portal hygiene signal",
    detail: "No live TM alert generated. Treat as channel control input for investigations.",
    category: "channel_hygiene",
    confidence: "scanner_signal",
    evidence: { probedCount: probed.length },
  });
  findings.push({
    module: "admin",
    severity: "info",
    title: "Scan inventory updated",
    detail: "Serverless scan run recorded for tenant administration metrics.",
    category: "inventory",
    confidence: "confirmed",
    evidence: { probed },
  });

  return {
    key: "exposure",
    ok: true,
    scores: { exposure: Math.max(0, exposureScore) },
    findings,
    meta: { probed },
  };
}
