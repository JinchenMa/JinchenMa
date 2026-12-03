import { describe, expect, it, vi } from "vitest";
import { HONEYPOT_FIELD } from "@/lib/contact";
import { createContactHandler } from "@/lib/contactHandler";
import { createRateLimiter } from "@/lib/rateLimit";

const NOW = 1_800_000_000_000;
const ORIGIN = "https://site.test";
const base = { SITE_URL: ORIGIN, VERCEL: "1" };
const configured = { ...base, RESEND_API_KEY: "re_test", CONTACT_TO_EMAIL: "me@example.com", CONTACT_FROM_EMAIL: "Site <site@example.com>" };
const body = { name: "Ada", email: "ada@example.com", message: "Hello there, let's talk.", [HONEYPOT_FIELD]: "", elapsedMs: 10_000 };
const URL_ = `${ORIGIN}/api/contact`;

function request(payload: unknown, headers: Record<string, string | null> = {}): Request {
  const text = typeof payload === "string" ? payload : JSON.stringify(payload);
  const merged: Record<string, string | null> = { "content-type": "application/json", origin: ORIGIN, "x-real-ip": "203.0.113.7", ...headers };
  const h = new Headers();
  for (const [k, v] of Object.entries(merged)) if (v !== null) h.set(k, v);
  return new Request(URL_, { method: "POST", headers: h, body: text });
}

function streamRequest(chunks: Uint8Array[], opts: { fail?: boolean } = {}): Request {
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      if (opts.fail) return c.error(new Error("connection reset"));
      for (const chunk of chunks) c.enqueue(chunk);
      c.close();
    },
  });
  const init = { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, "x-real-ip": "203.0.113.9" }, body: stream, duplex: "half" };
  return new Request(URL_, init as RequestInit);
}

function setup(env: Record<string, string> = configured, status = 200, budget = 30) {
  const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}", { status }));
  const log = vi.fn();
  const handler = createContactHandler({
    env: () => env,
    fetchImpl,
    now: () => NOW,
    log,
    limiter: createRateLimiter({ limit: 3, windowMs: 60_000, now: () => NOW }),
    deliveryBudget: createRateLimiter({ limit: budget, windowMs: 3_600_000, now: () => NOW, maxKeys: 1 }),
  });
  return { handler, fetchImpl, log };
}

describe("POST /api/contact", () => {
  it("delivers a valid message through Resend and acknowledges delivery", async () => {
    const { handler, fetchImpl } = setup();
    const res = await handler(request(body));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: true });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(init.body))).toMatchObject({ from: "Site <site@example.com>", to: ["me@example.com"], reply_to: "ada@example.com" });
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
  });

  it("gives bots a bare success with no delivery acknowledgment and sends nothing", async () => {
    const { handler, fetchImpl } = setup();
    const res = await handler(request({ ...body, [HONEYPOT_FIELD]: "spam" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("asks a too-fast sender to retry instead of dropping the message", async () => {
    const { handler, fetchImpl } = setup();
    const res = await handler(request({ ...body, elapsedMs: 500 }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/send it again/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns 503 and sends nothing when delivery is not configured", async () => {
    const { handler, fetchImpl, log } = setup(base);
    expect((await handler(request(body))).status).toBe(503);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
  });

  it("returns 400 with field errors for invalid input", async () => {
    const { handler, fetchImpl } = setup();
    const res = await handler(request({ ...body, email: "nope" }));
    expect(res.status).toBe(400);
    expect((await res.json()).fields.email).toBeTruthy();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("enforces exact same-origin", async () => {
    const { handler } = setup();
    for (const origin of [null, "null", "https://evil.test", "http://site.test", "https://site.test:8443", "https://site.test.evil.test", "not a url"]) {
      expect((await handler(request(body, { origin }))).status, String(origin)).toBe(403);
    }
  });

  it("allows extra configured origins", async () => {
    const { handler } = setup({ ...configured, CONTACT_ALLOWED_ORIGINS: "https://www.site.test" });
    expect((await handler(request(body, { origin: "https://www.site.test" }))).status).toBe(200);
  });

  it("allows loopback origins only off Vercel", async () => {
    const offVercel = setup({ SITE_URL: ORIGIN, RESEND_API_KEY: "k", CONTACT_TO_EMAIL: "me@example.com" });
    expect((await offVercel.handler(request(body, { origin: "http://localhost:3123" }))).status).toBe(200);
    const onVercel = setup();
    expect((await onVercel.handler(request(body, { origin: "http://localhost:3123" }))).status).toBe(403);
  });

  it("accepts only the application/json media type", async () => {
    const { handler } = setup();
    expect((await handler(request(body, { "content-type": "application/json; charset=utf-8" }))).status).toBe(200);
    for (const type of ["text/plain", "application/jsonp", "application/x-www-form-urlencoded", "text/plain; x=application/json"]) {
      expect((await handler(request(body, { "content-type": type }))).status, type).toBe(415);
    }
  });

  it("rejects invalid JSON and oversized bodies", async () => {
    const { handler } = setup();
    expect((await handler(request("{not json"))).status).toBe(400);
    expect((await handler(request({ ...body, message: "x".repeat(20_000) }))).status).toBe(413);
  });

  it("stops reading a streamed body at the cap even without Content-Length", async () => {
    const { handler } = setup();
    const chunk = new Uint8Array(4096).fill(0x61);
    const res = await handler(streamRequest(Array.from({ length: 10 }, () => chunk)));
    expect(res.status).toBe(413);
  });

  it("answers unreadable or non-UTF-8 bodies with a generic 400", async () => {
    const { handler } = setup();
    expect((await handler(streamRequest([], { fail: true }))).status).toBe(400);
    expect((await handler(streamRequest([new Uint8Array([0x7b, 0xff, 0xfe, 0x7d])]))).status).toBe(400);
  });

  it("rate limits per client and sets Retry-After", async () => {
    const { handler } = setup();
    for (let i = 0; i < 3; i++) expect((await handler(request(body))).status).toBe(200);
    const res = await handler(request(body));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await handler(request(body, { "x-real-ip": "198.51.100.1" }))).status).toBe(200);
  });

  it("caps site-wide deliveries regardless of client", async () => {
    const { handler, fetchImpl } = setup(configured, 200, 2);
    expect((await handler(request(body, { "x-real-ip": "198.51.100.1" }))).status).toBe(200);
    expect((await handler(request(body, { "x-real-ip": "198.51.100.2" }))).status).toBe(200);
    const res = await handler(request(body, { "x-real-ip": "198.51.100.3" }));
    expect(res.status).toBe(429);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("returns 502 when the mail provider rejects the message", async () => {
    const { handler, log } = setup(configured, 500);
    expect((await handler(request(body))).status).toBe(502);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("500"));
  });

  it("never caches responses", async () => {
    const { handler } = setup();
    expect((await handler(request(body))).headers.get("cache-control")).toBe("no-store");
  });
});
