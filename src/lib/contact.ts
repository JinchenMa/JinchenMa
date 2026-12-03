export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  messageMin: 10,
  messageMax: 5000,
  /** Humans take longer than this to fill the form. Measured on the client's monotonic clock, so skew cannot matter. */
  minFillMs: 3000,
  /** Raw request bytes allowed before the handler stops reading. */
  maxBodyBytes: 16_384,
} as const;

/** Honeypot field name: deliberately meaningless so browser autofill leaves it alone. */
export const HONEYPOT_FIELD = "hp_check";

export type ContactInput = { name: string; email: string; message: string };
export type ContactFields = Partial<Record<keyof ContactInput, string>>;

export type ContactValidation =
  | { ok: true; value: ContactInput }
  | { ok: false; reason: "spam" }
  | { ok: false; reason: "too_fast" }
  | { ok: false; reason: "invalid"; fields: ContactFields };

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;
// Control characters except tab/newline; CR is dropped so a name can never inject an email header line.
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function validateContact(raw: unknown): ContactValidation {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: "invalid", fields: { message: "Invalid request." } };
  }
  const body = raw as Record<string, unknown>;

  // Silent rejects are reserved for signals a human using this site's form cannot produce:
  // a filled hidden field, or a missing timer (the real form always sends one).
  if (str(body[HONEYPOT_FIELD]).trim() !== "") return { ok: false, reason: "spam" };
  const elapsed = body.elapsedMs;
  if (typeof elapsed !== "number" || !Number.isFinite(elapsed) || elapsed < 0) return { ok: false, reason: "spam" };
  // Too fast can be a person with autofill, so it gets a visible, retryable answer instead of a silent drop.
  if (elapsed < CONTACT_LIMITS.minFillMs) return { ok: false, reason: "too_fast" };

  const name = str(body.name).replace(CONTROL, "").replace(/\s+/g, " ").trim();
  const email = str(body.email).trim();
  const message = str(body.message).replace(CONTROL, "").replace(/\r\n?/g, "\n").trim();

  const fields: ContactFields = {};
  if (!name) fields.name = "Please add your name.";
  else if (name.length > CONTACT_LIMITS.name) fields.name = `Keep the name under ${CONTACT_LIMITS.name} characters.`;

  if (!email) fields.email = "Please add an email so I can reply.";
  else if (email.length > CONTACT_LIMITS.email || !EMAIL.test(email)) fields.email = "That email address does not look valid.";

  if (message.length < CONTACT_LIMITS.messageMin) fields.message = `Please write at least ${CONTACT_LIMITS.messageMin} characters.`;
  else if (message.length > CONTACT_LIMITS.messageMax) fields.message = `Please keep it under ${CONTACT_LIMITS.messageMax} characters.`;

  if (Object.keys(fields).length > 0) return { ok: false, reason: "invalid", fields };
  return { ok: true, value: { name, email, message } };
}
