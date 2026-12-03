type Env = Record<string, string | undefined>;

/** Canonical origin, no trailing slash. SITE_URL wins, then Vercel's production domain, then localhost. */
export function siteUrl(env: Env = process.env): string {
  const explicit = env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

/** Exact origins allowed to POST the contact form: the canonical site, Vercel deployment URLs, and any extras. */
export function allowedOrigins(env: Env = process.env): Set<string> {
  const origins = new Set<string>();
  const add = (value: string | undefined) => {
    if (!value) return;
    try {
      origins.add(new URL(value).origin);
    } catch {
      // ignore malformed configuration entries
    }
  };
  add(siteUrl(env));
  for (const key of ["VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"]) {
    const host = env[key]?.trim();
    if (host) add(`https://${host}`);
  }
  for (const extra of (env.CONTACT_ALLOWED_ORIGINS ?? "").split(",")) add(extra.trim() || undefined);
  return origins;
}

/** Full same-origin check on scheme, host and port. A missing, "null" or malformed Origin is rejected. */
export function isAllowedOrigin(origin: string | null, env: Env = process.env): boolean {
  if (!origin) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.origin !== origin) return false;
  if (allowedOrigins(env).has(origin)) return true;
  // Local runs only (not on Vercel): any http loopback origin, so `next dev` / `next start -p N` work.
  const loopback = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  return !env.VERCEL && parsed.protocol === "http:" && loopback;
}
