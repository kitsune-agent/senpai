import { describe, it, expect } from "vitest";
import { bm25Search, jaccardSimilarity } from "../src/bm25.js";
import { createEntry } from "../src/storage.js";

function makeEntry(insight: string, opts: { topic?: string; confidence?: number; tags?: string[]; context?: string } = {}) {
  return createEntry({
    domain: "test",
    topic: opts.topic || "general",
    insight,
    confidence: opts.confidence ?? 0.8,
    tags: opts.tags || [],
    context: opts.context || null,
  });
}

describe("bm25Search", () => {
  it("returns empty for empty corpus", () => {
    expect(bm25Search([], "test")).toEqual([]);
  });

  it("returns empty for empty query", () => {
    const entries = [makeEntry("some insight")];
    expect(bm25Search(entries, "")).toEqual([]);
  });

  it("finds exact match", () => {
    const entries = [
      makeEntry("drizzle migration rename tables"),
      makeEntry("react component lifecycle hooks"),
    ];
    const results = bm25Search(entries, "drizzle migration");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].entry.insight).toContain("drizzle");
  });

  it("ranks more relevant results higher", () => {
    const entries = [
      makeEntry("authentication uses OAuth2 tokens"),
      makeEntry("drizzle migration rename tables is tricky"),
      makeEntry("drizzle db push does not handle table renames so use migration"),
    ];
    const results = bm25Search(entries, "drizzle migration rename");
    expect(results[0].entry.insight).toContain("drizzle");
    expect(results[0].score).toBeGreaterThan(results[results.length - 1].score);
  });

  it("considers topic in search", () => {
    const entries = [
      makeEntry("general database advice", { topic: "drizzle migrations" }),
      makeEntry("unrelated stuff", { topic: "react" }),
    ];
    const results = bm25Search(entries, "drizzle");
    expect(results).toHaveLength(1);
    expect(results[0].entry.topic).toBe("drizzle migrations");
  });

  it("considers tags in search", () => {
    const entries = [
      makeEntry("some database insight", { tags: ["drizzle", "migration"] }),
      makeEntry("react hooks info", { tags: ["react"] }),
    ];
    const results = bm25Search(entries, "drizzle");
    expect(results).toHaveLength(1);
  });

  it("considers context in search", () => {
    const entries = [
      makeEntry("always backup first", { context: "discovered during drizzle upgrade" }),
      makeEntry("use react hooks", { context: "frontend refactor" }),
    ];
    const results = bm25Search(entries, "drizzle");
    expect(results).toHaveLength(1);
  });

  it("weights by confidence", () => {
    const entries = [
      makeEntry("drizzle migration advice", { confidence: 0.3 }),
      makeEntry("drizzle migration tip", { confidence: 0.95 }),
    ];
    const results = bm25Search(entries, "drizzle migration");
    expect(results[0].entry.confidence).toBe(0.95);
  });

  it("returns scores > 0 only", () => {
    const entries = [
      makeEntry("completely unrelated content about cooking"),
    ];
    const results = bm25Search(entries, "drizzle migration");
    expect(results).toHaveLength(0);
  });

  it("handles single entry corpus", () => {
    const entries = [makeEntry("the only entry about testing vitest")];
    const results = bm25Search(entries, "testing vitest");
    expect(results).toHaveLength(1);
    expect(results[0].score).toBeGreaterThan(0);
  });

  it("handles special characters in query", () => {
    const entries = [makeEntry("use db:push for drizzle")];
    const results = bm25Search(entries, "db:push");
    expect(results).toHaveLength(1);
  });
});

describe("jaccardSimilarity", () => {
  it("returns 1 for identical strings", () => {
    expect(jaccardSimilarity("hello world", "hello world")).toBe(1);
  });

  it("returns 0 for completely different strings", () => {
    expect(jaccardSimilarity("hello world", "foo bar baz")).toBe(0);
  });

  it("returns value between 0 and 1 for partial overlap", () => {
    const sim = jaccardSimilarity("hello world foo", "hello world bar");
    expect(sim).toBeGreaterThan(0);
    expect(sim).toBeLessThan(1);
  });

  it("returns 1 for two empty strings", () => {
    expect(jaccardSimilarity("", "")).toBe(1);
  });

  it("is case insensitive", () => {
    expect(jaccardSimilarity("Hello World", "hello world")).toBe(1);
  });
});
