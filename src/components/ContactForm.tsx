"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { HONEYPOT_FIELD } from "@/lib/contact";

type Field = "name" | "email" | "message";
type Fields = Partial<Record<Field, string>>;
type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "error"; message: string; fields: Fields };

const FIELD_ORDER: Field[] = ["name", "email", "message"];

/**
 * The server-rendered form is inert: method="post" so nothing can ever land in a URL, and the
 * submit button stays disabled until hydration, which also blocks implicit (Enter key) submission.
 */
export function ContactForm() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [ready, setReady] = useState(false);
  const mountedAt = useRef(0);

  useEffect(() => {
    mountedAt.current = performance.now();
    setReady(true);
  }, []);

  useEffect(() => {
    if (status.kind !== "error") return;
    const first = FIELD_ORDER.find((f) => status.fields[f]);
    if (first) document.getElementById(`cf-${first}`)?.focus();
  }, [status]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          message: data.get("message"),
          [HONEYPOT_FIELD]: data.get(HONEYPOT_FIELD),
          elapsedMs: Math.round(performance.now() - mountedAt.current),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { delivered?: boolean; error?: string; fields?: Fields };
      if (res.ok && body.delivered === true) {
        form.reset();
        setStatus({ kind: "sent" });
        return;
      }
      const fallback = res.ok
        ? "Your message could not be confirmed as delivered. Please reach out on LinkedIn."
        : "Something went wrong. Please try LinkedIn instead.";
      setStatus({ kind: "error", message: body.error ?? fallback, fields: body.fields ?? {} });
    } catch {
      setStatus({ kind: "error", message: "Network error. Please try again, or reach out on LinkedIn.", fields: {} });
    }
  }

  const fields = status.kind === "error" ? status.fields : {};
  const sending = status.kind === "sending";

  return (
    <form className="contact-form" method="post" action="/api/contact" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="cf-name">Name</label>
        <input id="cf-name" name="name" autoComplete="name" required maxLength={100}
          aria-invalid={Boolean(fields.name)} aria-describedby={fields.name ? "cf-name-error" : undefined} />
        {fields.name ? <p id="cf-name-error" className="field-error">{fields.name}</p> : null}
      </div>
      <div className="field">
        <label htmlFor="cf-email">Email</label>
        <input id="cf-email" name="email" type="email" autoComplete="email" required maxLength={254}
          aria-invalid={Boolean(fields.email)} aria-describedby={fields.email ? "cf-email-error" : undefined} />
        {fields.email ? <p id="cf-email-error" className="field-error">{fields.email}</p> : null}
      </div>
      <div className="field">
        <label htmlFor="cf-message">Message</label>
        <textarea id="cf-message" name="message" rows={6} required minLength={10} maxLength={5000}
          aria-invalid={Boolean(fields.message)} aria-describedby={fields.message ? "cf-message-error" : undefined} />
        {fields.message ? <p id="cf-message-error" className="field-error">{fields.message}</p> : null}
      </div>
      <div className="hp" aria-hidden="true">
        <label htmlFor="cf-hp">Leave this field empty</label>
        <input id="cf-hp" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
      </div>
      <noscript>
        <p className="form-status">This form needs JavaScript. You can reach me on LinkedIn instead.</p>
      </noscript>
      <div className="form-actions">
        <button type="submit" className="button" disabled={!ready || sending}>
          {sending ? "Sending…" : "Send message"}
        </button>
        <p className="form-status" role="status" aria-live="polite">
          {status.kind === "sent" ? "Thanks, your message is on its way. I'll reply by email." : null}
          {status.kind === "error" ? <span className="form-status-error">{status.message}</span> : null}
        </p>
      </div>
    </form>
  );
}
