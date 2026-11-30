/**
 * Optional invite email. Uses Resend HTTP API when RESEND_API_KEY + MAIL_FROM are set.
 * No-op otherwise — callers keep out-of-band password sharing.
 */
export async function sendInviteEmail(input: {
  to: string;
  displayName: string;
  tenantSlug: string;
  tempPassword: string;
  loginUrl?: string;
}): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!key || !from) {
    return { sent: false };
  }

  const loginUrl =
    input.loginUrl ||
    process.env.APP_LOGIN_URL ||
    "https://d39td0s11wesmw.cloudfront.net/app/login/";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `FinPilot invite — tenant ${input.tenantSlug}`,
        text: [
          `Hello ${input.displayName},`,
          "",
          "You have been invited to FinPilot AI.",
          `Tenant slug: ${input.tenantSlug}`,
          `Email: ${input.to}`,
          `Temporary password: ${input.tempPassword}`,
          "",
          `Sign in: ${loginUrl}`,
          "",
          "Change your password after first login. Enable MFA in Administration.",
          "This message may contain credentials — treat as confidential.",
        ].join("\n"),
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { sent: false, provider: "resend", error: body.slice(0, 200) };
    }
    return { sent: true, provider: "resend" };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      error: err instanceof Error ? err.message : "send_failed",
    };
  }
}
