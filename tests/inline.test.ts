import { describe, expect, it } from "vitest";
import { stripInline, tokenizeInline } from "@/lib/inline";

describe("tokenizeInline", () => {
  it("splits bold, italic and code", () => {
    expect(tokenizeInline("a **b** *c* `d` e")).toEqual([
      { kind: "text", value: "a " },
      { kind: "strong", value: "b" },
      { kind: "text", value: " " },
      { kind: "em", value: "c" },
      { kind: "text", value: " " },
      { kind: "code", value: "d" },
      { kind: "text", value: " e" },
    ]);
  });

  it("leaves plain text alone", () => {
    expect(tokenizeInline("plain")).toEqual([{ kind: "text", value: "plain" }]);
    expect(tokenizeInline("")).toEqual([]);
  });

  it("does not treat arithmetic asterisks as italic", () => {
    expect(tokenizeInline("5 * 3 * 2")).toEqual([{ kind: "text", value: "5 * 3 * 2" }]);
  });

  it("keeps asterisks inside code", () => {
    expect(tokenizeInline("`a*b*c`")).toEqual([{ kind: "code", value: "a*b*c" }]);
  });

  it("strips markup to plain text", () => {
    expect(stripInline("the **bar** is *yours*, see `x`")).toBe("the bar is yours, see x");
  });
});
