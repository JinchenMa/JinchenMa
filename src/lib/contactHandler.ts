import { CONTACT_LIMITS, validateContact } from "./contact";
import { mailConfigFromEnv, sendContactEmail } from "./mailer";
import { createRateLimiter, type RateLimiter } from "./rateLimit";
import { isAllowedOrigin } from "./site";

type Env = Record<string, string | undefined>;
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type ContactDeps = {
  env?: () => Env;
  fetchImpl?: FetchLike;
  now?: () => number;
  /** Per-client attempts. */
  limiter?: RateLimiter;
  /** Per-instance cap on send attempts (failed ones count too). Not deployment-wide: see DEPLOY.md. */
  deliveryBudget?: RateLimiter;
  log?: (message: string) => void;
};

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/**
 * Client identity for rate limiting. Trusted only behind Vercel, whose ingress overwrites these
 * headers; when self-hosting, put a proxy in front that does the same (see DEPLOY.md).
 */
function clientKey(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function isJson(req: Request): boolean {
  const type = (req.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase();
  return type === "application/json";
}

type BodyRead = { ok: true; text: string } | { ok: false; status: 400 | 413 };

/** Read at most `max` raw bytes, whatever Content-Length claims. Unreadable or non-UTF-8 bodies are a 400. */
async function readBody(req: Request, max: number): Promise<BodyRead> {
  if (!req.body) return { ok: true, text: "" };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, status: 400 };
  }
}

export function createContactHandler(deps: ContactDeps = {}) {
  const env = deps.env ?? (() => process.env);
  const now = deps.now ?? Date.now;
  const limiter = deps.limiter ?? createRateLimiter({ limit: 8, windowMs: 10 * 60_000, now });
  const deliveryBudget = deps.deliveryBudget ?? createRateLimiter({ limit: 30, windowMs: 60 * 60_000, now, maxKeys: 1 });
  const log = deps.log ?? ((m: string) => console.warn(m));

  return async function POST(req: Request): Promise<Response> {
    if (!isAllowedOrigin(req.headers.get("origin"), env())) {
      return json(403, { ok: false, error: "Cross-origin requests are not allowed." });
    }
    if (!isJson(req)) return json(415, { ok: false, error: "Send JSON." });

    const declared = Number(req.headers.get("content-length") ?? "0");
    if (declared > CONTACT_LIMITS.maxBodyBytes) return json(413, { ok: false, error: "Message is too large." });

    const rate = limiter.check(clientKey(req));
    if (!rate.allowed) {
      return json(429, { ok: false, error: "Too many messages. Please try again later." }, { "Retry-After": String(rate.retryAfterSec) });
    }

    const body = await readBody(req, CONTACT_LIMITS.maxBodyBytes);
    if (!body.ok) {
      return body.status === 413
        ? json(413, { ok: false, error: "Message is too large." })
        : json(400, { ok: false, error: "Invalid request." });
    }
    let raw: unknown;
    try {
      raw = JSON.parse(body.text);
    } catch {
      return json(400, { ok: false, error: "Invalid JSON." });
    }

    const result = validateContact(raw);
    if (!result.ok) {
      // Bots get a bare success with no `delivered` flag, so the real form never treats it as sent.
      if (result.reason === "spam") return json(200, { ok: true });
      if (result.reason === "too_fast") return json(400, { ok: false, error: "That was quick. Please take a moment and send it again." });
      return json(400, { ok: false, error: "Please fix the highlighted fields.", fields: result.fields });
    }

    const cfg = mailConfigFromEnv(env());
    if (!cfg) {
      log("contact: RESEND_API_KEY / CONTACT_TO_EMAIL not set; message not delivered");
      return json(503, { ok: false, error: "The contact form is not set up yet. Please reach out on LinkedIn." });
    }

    const budget = deliveryBudget.check("site");
    if (!budget.allowed) {
      log("contact: per-instance send budget exhausted");
      return json(429, { ok: false, error: "The inbox is busy right now. Please try again later or reach out on LinkedIn." }, { "Retry-After": String(budget.retryAfterSec) });
    }

    const sent = await sendContactEmail(cfg, result.value, deps.fetchImpl ?? fetch);
    if (!sent.ok) {
      log(`contact: delivery failed with status ${sent.status}`);
      return json(502, { ok: false, error: "Your message could not be sent right now. Please try LinkedIn." });
    }
    // `delivered` means the provider accepted the message for delivery, not that it reached the inbox.
    return json(200, { ok: true, delivered: true });
  };
}
