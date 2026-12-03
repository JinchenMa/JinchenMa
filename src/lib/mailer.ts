import type { ContactInput } from "./contact";

type Env = Record<string, string | undefined>;
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type MailConfig = { apiKey: string; to: string; from: string };

export function mailConfigFromEnv(env: Env): MailConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = env.CONTACT_TO_EMAIL?.trim();
  if (!apiKey || !to) return null;
  return { apiKey, to, from: env.CONTACT_FROM_EMAIL?.trim() || "Portfolio <onboarding@resend.dev>" };
}

/** Send through Resend's REST API (no SDK dependency). Never throws; returns whether it was accepted. */
export async function sendContactEmail(cfg: MailConfig, input: ContactInput, fetchImpl: FetchLike = fetch): Promise<{ ok: boolean; status: number }> {
  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: cfg.from,
        to: [cfg.to],
        reply_to: input.email,
        subject: `Site contact from ${input.name}`,
        text: `From: ${input.name} <${input.email}>\n\n${input.message}\n`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}
