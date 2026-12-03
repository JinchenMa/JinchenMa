import { describe, expect, it, vi } from "vitest";
import { projects } from "@/content/profile";
import { fetchRepoStats, formatMonth, getProjectsWithStats } from "@/lib/github";

const sample = [
  { name: "agent-foundry", stargazers_count: 12, language: "Python", pushed_at: "2026-11-30T10:00:00Z", archived: false, private: false },
  { name: "secret-repo", stargazers_count: 99, language: "Go", pushed_at: "2026-11-30T10:00:00Z", archived: false, private: true },
  { name: 42 },
  null,
];

function ok(body: unknown) {
  return vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }));
}

describe("fetchRepoStats", () => {
  it("maps public repos and skips private or malformed entries", async () => {
    const stats = await fetchRepoStats({ fetchImpl: ok(sample) });
    expect(stats?.get("agent-foundry")).toEqual({ stars: 12, language: "Python", pushedAt: "2026-11-30T10:00:00Z", archived: false });
    expect(stats?.has("secret-repo")).toBe(false);
    expect(stats?.size).toBe(1);
  });

  it("sends the token when one is configured", async () => {
    const fetchImpl = ok([]);
    await fetchRepoStats({ fetchImpl, token: "t0k" });
    const init = fetchImpl.mock.calls[0]?.[1] as RequestInit | undefined;
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer t0k");
  });

  it("returns null on HTTP errors, bad shapes and network failures", async () => {
    expect(await fetchRepoStats({ fetchImpl: vi.fn(async () => new Response("rate limited", { status: 403 })) })).toBeNull();
    expect(await fetchRepoStats({ fetchImpl: ok({ message: "nope" }) })).toBeNull();
    expect(await fetchRepoStats({ fetchImpl: vi.fn(async () => { throw new Error("offline"); }) })).toBeNull();
  });
});

describe("getProjectsWithStats", () => {
  it("always returns the curated list, enriched when GitHub answers", async () => {
    const list = await getProjectsWithStats({ fetchImpl: ok(sample) });
    expect(list.map((p) => p.slug)).toEqual(projects.map((p) => p.slug));
    expect(list.find((p) => p.slug === "agent-foundry")?.stats?.stars).toBe(12);
    expect(list.find((p) => p.slug === "reflect-mcp")?.stats).toBeNull();
    expect(list[0]?.repoUrl).toBe("https://github.com/jeffma8888/agent-foundry");
  });

  it("falls back to curated content when GitHub is down", async () => {
    const list = await getProjectsWithStats({ fetchImpl: vi.fn(async () => { throw new Error("down"); }) });
    expect(list).toHaveLength(projects.length);
    expect(list.every((p) => p.stats === null)).toBe(true);
  });
});

describe("formatMonth", () => {
  it("formats in UTC and tolerates bad input", () => {
    expect(formatMonth("2026-11-30T23:59:00Z")).toBe("Nov 2026");
    expect(formatMonth(null)).toBeNull();
    expect(formatMonth("not a date")).toBeNull();
  });
});
