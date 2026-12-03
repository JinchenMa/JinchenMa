import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/rateLimit";

describe("createRateLimiter", () => {
  it("allows up to the limit, then blocks with a retry hint", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => t });
    expect(rl.check("ip").allowed).toBe(true);
    t = 1000;
    expect(rl.check("ip").allowed).toBe(true);
    t = 2000;
    expect(rl.check("ip")).toEqual({ allowed: false, retryAfterSec: 58 });
  });

  it("frees capacity once the window slides past old hits", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 10_000, now: () => t });
    expect(rl.check("ip").allowed).toBe(true);
    expect(rl.check("ip").allowed).toBe(false);
    t = 10_000;
    expect(rl.check("ip").allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 10_000, now: () => 0 });
    expect(rl.check("a").allowed).toBe(true);
    expect(rl.check("b").allowed).toBe(true);
    expect(rl.check("a").allowed).toBe(false);
  });

  it("hard-caps the key map even when every key is still active", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0, maxKeys: 3 });
    for (let i = 0; i < 100; i++) rl.check(`ip-${i}`);
    expect(rl.size()).toBe(3);
  });

  it("evicts the least recently used key first", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0, maxKeys: 2 });
    rl.check("a");
    rl.check("b");
    rl.check("a"); // blocked, but touches "a" so "b" becomes the oldest
    rl.check("c"); // evicts "b"
    expect(rl.check("a").allowed).toBe(false);
    expect(rl.check("b").allowed).toBe(true);
  });

  it("drops expired keys before evicting live ones", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 1000, now: () => t, maxKeys: 2 });
    rl.check("old");
    t = 5000;
    rl.check("live");
    rl.check("new");
    expect(rl.check("live").allowed).toBe(false);
    expect(rl.size()).toBe(2);
  });
});
