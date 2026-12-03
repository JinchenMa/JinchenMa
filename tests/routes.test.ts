import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET as projectsRoute } from "@/app/api/projects/route";
import { siteUrl } from "@/lib/site";

afterEach(() => vi.unstubAllGlobals());

describe("GET /api/health", () => {
  it("reports ok without caching", async () => {
    const res = health();
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("ok");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

describe("GET /api/projects", () => {
  it("serves curated projects even when GitHub is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const res = await projectsRoute();
    expect(res.status).toBe(200);
    const { projects } = await res.json();
    expect(projects.length).toBeGreaterThan(0);
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
  });
});

describe("siteUrl", () => {
  it("prefers SITE_URL, then Vercel's production domain, then localhost", () => {
    expect(siteUrl({ SITE_URL: "https://jinchen.dev/", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://jinchen.dev");
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
});
