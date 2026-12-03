import { describe, expect, it } from "vitest";
import { CONTACT_LIMITS, HONEYPOT_FIELD, validateContact } from "@/lib/contact";

const valid = { name: "Ada Lovelace", email: "ada@example.com", message: "Hello, I'd like to talk about a role.", [HONEYPOT_FIELD]: "", elapsedMs: 10_000 };

describe("validateContact", () => {
  it("accepts a well-formed message and normalizes it", () => {
    const r = validateContact({ ...valid, name: "  Ada \t Lovelace ", message: "line one\r\nline two  " });
    expect(r).toEqual({ ok: true, value: { name: "Ada Lovelace", email: "ada@example.com", message: "line one\nline two" } });
  });

  it("flags the honeypot as spam", () => {
    expect(validateContact({ ...valid, [HONEYPOT_FIELD]: "http://spam.example" })).toEqual({ ok: false, reason: "spam" });
  });

  it("flags a missing, non-numeric or negative timer as spam", () => {
    for (const elapsedMs of [undefined, "soon", -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validateContact({ ...valid, elapsedMs }), String(elapsedMs)).toEqual({ ok: false, reason: "spam" });
    }
  });

  it("answers a too-fast submission visibly instead of dropping it", () => {
    expect(validateContact({ ...valid, elapsedMs: CONTACT_LIMITS.minFillMs - 1 })).toEqual({ ok: false, reason: "too_fast" });
    expect(validateContact({ ...valid, elapsedMs: CONTACT_LIMITS.minFillMs }).ok).toBe(true);
  });

  it("reports each invalid field", () => {
    const r = validateContact({ ...valid, name: "", email: "not-an-email", message: "short" });
    if (r.ok || r.reason !== "invalid") throw new Error("expected field errors");
    expect(Object.keys(r.fields).sort()).toEqual(["email", "message", "name"]);
  });

  it("enforces length limits", () => {
    const r = validateContact({ ...valid, name: "x".repeat(CONTACT_LIMITS.name + 1), message: "y".repeat(CONTACT_LIMITS.messageMax + 1) });
    if (r.ok || r.reason !== "invalid") throw new Error("expected field errors");
    expect(r.fields.name).toBeTruthy();
    expect(r.fields.message).toBeTruthy();
  });

  it("strips carriage returns and control characters from the name", () => {
    const r = validateContact({ ...valid, name: "Eve\r\nBcc: victim@example.com\u0007" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.value.name).not.toMatch(/[\r\n\u0007]/);
  });

  it("rejects non-object bodies", () => {
    for (const body of [null, "x", 3, []]) expect(validateContact(body).ok).toBe(false);
  });

  it("rejects malformed email shapes", () => {
    for (const email of ["a@b", "a b@c.com", "<a@b.com>", "a@b.c", "a@@b.com"]) {
      expect(validateContact({ ...valid, email }).ok, email).toBe(false);
    }
  });
});
