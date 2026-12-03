# Personal site: develop, deploy, and point a domain at it

`README.md` in this repo is the **GitHub profile README** (GitHub renders it on github.com/jeffma8888).
Do not turn it into dev docs; this file is the dev guide.

## What is here

A Next.js 16 (App Router) site built for Vercel:

| Path | What it does |
|---|---|
| `src/content/profile.ts` | **All site copy.** Edit this, not the components. Mirrors `README.md`. |
| `src/app/page.tsx` | Home page, static, re-rendered at most hourly (ISR) to refresh GitHub stats |
| `src/app/projects/[slug]` | One static page per project |
| `src/app/api/contact` | `POST`: contact form, delivered by email through Resend |
| `src/app/api/projects` | `GET`: curated projects + live GitHub stats (stars, language, last push), CDN-cached 1h |
| `src/app/api/health` | `GET`: uptime check, returns the deployed commit |
| `src/app/sitemap.ts`, `robots.ts`, `opengraph-image.tsx` | SEO, crawler rules, generated social preview image |

Backend behavior worth knowing:
- **GitHub is optional.** If the GitHub API is down or rate-limited, pages render from curated content without stats.
- **Contact form defenses:**
  - Exact same-origin check: scheme, host and port must match `SITE_URL`, a Vercel deployment URL, or
    `CONTACT_ALLOWED_ORIGINS`. A missing Origin is rejected.
  - Only the `application/json` media type is accepted.
  - The body is read as a stream and cut off at 16 KB, whatever `Content-Length` claims.
  - A honeypot field silently fakes success for bots.
  - Submissions under 3 seconds get a visible "send it again" message rather than a silent drop. The timer
    runs on the visitor's own clock and is a nudge against careless bots, not an abuse control.
  - 8 attempts per 10 minutes per client, plus 30 send attempts per hour per server instance.
- **The form never leaks input into a URL.** It renders as `method="post"` with the submit button disabled
  until the page's JavaScript loads. `npm run check` verifies this against the built HTML.
- **The form clears only when Resend accepts the message** (accepted for delivery, not proof it reached the
  inbox). Any other outcome keeps the text and says what to do.
- **Rate limits live in memory, per serverless instance, and trust the client IP from `X-Real-IP`.** Vercel's
  ingress overwrites that header, so it is safe there. If you self-host, put a proxy in front that does the same,
  or clients can choose their own rate-limit bucket. **Neither limit is deployment-wide:** each warm instance
  counts on its own and resets when it recycles. Before relying on them to protect your inbox or Resend quota,
  add a shared limit (Vercel Firewall rate limiting on `/api/contact`, or Upstash Redis).
- **About the email address:** the built pages never contain it joined (`npm run check` scans the HTML, RSC
  payloads and bundles). Its two halves are in the home page's serialized props, so this stops naive
  scrapers only. The profile README lists the address in plain text anyway. If the inbox must stay private,
  remove `profile.email` and rely on the form.

## Local development

```bash
nvm install 22 && nvm use   # Node 22.12+ (Vitest 5 requires it; Next 16 needs >= 20.9)
npm ci
npm run dev        # http://localhost:3000
npm run check      # typecheck + tests + production build + built-output checks; run before every push
```

Copy `.env.example` to `.env.local` to try the contact form locally.

## Editing content

1. Change `src/content/profile.ts`. Inline markup works in every string: `**bold**`, `*italic*`, `` `code` ``.
2. If you add, remove, or re-feature a repo, make the same change in `README.md`.
   `tests/content.test.ts` fails when the two disagree, by design.
3. To hide the "Open to Senior / Staff roles" line, set `profile.availability.show = false`.

## Deploy to Vercel (about 10 minutes)

1. Sign in at vercel.com with GitHub, then **Add New → Project → Import** `jeffma8888/jeffma8888`.
2. Framework preset is detected as Next.js. Leave the build settings at their defaults.
3. Add environment variables (Project → Settings → Environment Variables):

   | Variable | Required | Value |
   |---|---|---|
   | `SITE_URL` | after a custom domain exists | `https://your-domain.com` |
   | `RESEND_API_KEY` | for the contact form | from resend.com → API Keys |
   | `CONTACT_TO_EMAIL` | for the contact form | the inbox that receives messages |
   | `CONTACT_FROM_EMAIL` | for the contact form | `Site <hello@your-domain.com>` (domain must be verified in Resend) |
   | `CONTACT_ALLOWED_ORIGINS` | only if both apex and `www` serve pages | e.g. `https://www.your-domain.com` |
   | `GITHUB_TOKEN` | optional | fine-grained token, public-repo read only; raises the API limit from 60/h |

   Without the Resend variables the site still works; the form returns a clear "not set up yet,
   use LinkedIn" message.
4. **Deploy.** Every push to `main` then redeploys production, and every pull request gets a preview URL.
5. Check `https://<project>.vercel.app/api/health`. It should return `{"status":"ok","commit":"..."}`.

The Vercel Hobby plan is free and covers a personal portfolio (non-commercial use).

## Custom domain

1. Buy the domain (Vercel → Domains, Cloudflare Registrar, or Porkbun all sell at or near cost).
2. Vercel → Project → Settings → **Domains → Add** `your-domain.com` and `www.your-domain.com`.
3. At your registrar, create exactly the DNS records Vercel shows. Typically that is an `A` record for the
   apex and a `CNAME` for `www`. If you bought the domain through Vercel, this step is automatic.
4. Vercel issues the HTTPS certificate on its own once DNS resolves (minutes to a few hours).
5. Set `SITE_URL=https://your-domain.com` and redeploy, so canonical URLs, the sitemap and social previews
   use the real domain.

### Contact email on your own domain (Resend)

1. resend.com → **Domains → Add** `your-domain.com`, then add the SPF/DKIM records it lists at your registrar.
2. When it shows Verified, set `CONTACT_FROM_EMAIL=Site <hello@your-domain.com>`.
3. Submit the form on the live site once and confirm the message arrives (replies go to the sender).

## CI

`.github/workflows/ci.yml` runs typecheck, tests, the production build and the built-output checks on every
push and pull request.
Vercel builds independently. CI is the gate that catches a broken change before it reaches the live site.
