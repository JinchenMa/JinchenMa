import { GITHUB_USER, projects, repoUrl, type Project } from "@/content/profile";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type RepoStats = { stars: number; language: string | null; pushedAt: string | null; archived: boolean };
export type ProjectWithStats = Project & { repoUrl: string; stats: RepoStats | null };

export const STATS_REVALIDATE_SECONDS = 3600;

/** Public repo stats keyed by repo name, or null when GitHub is unreachable or rate-limited. */
export async function fetchRepoStats(opts: { fetchImpl?: FetchLike; token?: string; user?: string } = {}): Promise<Map<string, RepoStats> | null> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const user = opts.user ?? GITHUB_USER;
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  try {
    const init: RequestInit & { next?: { revalidate: number } } = {
      headers,
      signal: AbortSignal.timeout(5000),
      next: { revalidate: STATS_REVALIDATE_SECONDS },
    };
    const res = await fetchImpl(`https://api.github.com/users/${user}/repos?per_page=100&type=owner&sort=pushed`, init);
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (!Array.isArray(data)) return null;
    const stats = new Map<string, RepoStats>();
    for (const repo of data) {
      if (typeof repo !== "object" || repo === null) continue;
      const r = repo as Record<string, unknown>;
      if (typeof r.name !== "string" || r.private === true) continue;
      stats.set(r.name, {
        stars: typeof r.stargazers_count === "number" ? r.stargazers_count : 0,
        language: typeof r.language === "string" ? r.language : null,
        pushedAt: typeof r.pushed_at === "string" ? r.pushed_at : null,
        archived: r.archived === true,
      });
    }
    return stats;
  } catch {
    return null;
  }
}

/** Curated content is the source of truth; GitHub only adds live stats when it answers. */
export async function getProjectsWithStats(opts: { fetchImpl?: FetchLike; token?: string } = {}): Promise<ProjectWithStats[]> {
  const stats = await fetchRepoStats({ ...opts, token: opts.token ?? process.env.GITHUB_TOKEN });
  return projects.map((p) => ({ ...p, repoUrl: repoUrl(p.slug), stats: stats?.get(p.slug) ?? null }));
}

export function formatMonth(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}
