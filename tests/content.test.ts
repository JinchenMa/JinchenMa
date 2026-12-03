import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { experience, GITHUB_USER, profile, projects, repoUrl, stack } from "@/content/profile";

const readme = readFileSync(join(process.cwd(), "README.md"), "utf8");

describe("content model", () => {
  it("has unique kebab-case slugs", () => {
    const slugs = projects.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("gives every featured project a lesson, points and tags", () => {
    const featured = projects.filter((p) => p.featured);
    expect(featured.length).toBeGreaterThanOrEqual(3);
    for (const p of featured) {
      expect(p.lesson, p.slug).toBeTruthy();
      expect(p.points.length, p.slug).toBeGreaterThan(0);
      expect(p.tags.length, p.slug).toBeGreaterThan(0);
    }
  });

  it("builds repo URLs under the GitHub handle", () => {
    expect(repoUrl("agent-foundry")).toBe(`https://github.com/${GITHUB_USER}/agent-foundry`);
  });

  // Rendered output (HTML, RSC, bundles) is checked after the build by scripts/verify-build.mjs.
  it("keeps the joined email address out of every content string", () => {
    const rendered = JSON.stringify({ profile: { ...profile, email: undefined }, experience, projects, stack });
    expect(rendered).not.toContain(`${profile.email.user}@${profile.email.domain}`);
  });
});

describe("README drift guard", () => {
  // The profile README and the site must list the same repos; update both or neither.
  const linked = new Set(
    [...readme.matchAll(new RegExp(`github\\.com/${GITHUB_USER}/([A-Za-z0-9_.-]+)`, "g"))]
      .map((m) => m[1]!)
      .filter((name) => name !== GITHUB_USER),
  );

  it("lists every README repo on the site", () => {
    for (const name of linked) expect(projects.map((p) => p.slug), `README links ${name}`).toContain(name);
  });

  it("lists every site repo in the README", () => {
    for (const p of projects) expect(linked.has(p.slug), `site lists ${p.slug}`).toBe(true);
  });

  it("keeps the same featured set as the README's headed sections", () => {
    const headed = [...readme.matchAll(/^### .*?\[([a-z0-9-]+)\]\(https:\/\/github\.com\//gm)].map((m) => m[1]);
    expect(projects.filter((p) => p.featured).map((p) => p.slug)).toEqual(headed);
  });
});
