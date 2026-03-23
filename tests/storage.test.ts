import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  loadEntries,
  saveEntries,
  appendEntry,
  createEntry,
  isExpired,
  getStoragePath,
} from "../src/storage.js";

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), "senpai-test-"));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe("createEntry", () => {
  it("creates entry with all required fields", () => {
    const entry = createEntry({
      domain: "test",
      topic: "testing",
      insight: "Tests are important",
    });

    expect(entry.id).toBeDefined();
    expect(entry.domain).toBe("test");
    expect(entry.topic).toBe("testing");
    expect(entry.insight).toBe("Tests are important");
    expect(entry.confidence).toBe(0.8);
    expect(entry.source).toBe("unknown");
    expect(entry.tags).toEqual([]);
    expect(entry.context).toBeNull();
    expect(entry.ttl_days).toBeNull();
    expect(entry.access_count).toBe(0);
    expect(entry.last_accessed).toBeNull();
    expect(entry.created).toBeDefined();
    expect(entry.updated).toBeDefined();
  });

  it("creates entry with optional fields", () => {
    const entry = createEntry({
      domain: "test",
      topic: "testing",
      insight: "Tests are important",
      source: "session-1",
      confidence: 0.95,
      tags: ["unit", "vitest"],
      context: "During CI setup",
      ttl_days: 30,
    });

    expect(entry.source).toBe("session-1");
    expect(entry.confidence).toBe(0.95);
    expect(entry.tags).toEqual(["unit", "vitest"]);
    expect(entry.context).toBe("During CI setup");
    expect(entry.ttl_days).toBe(30);
  });

  it("generates unique IDs", () => {
    const a = createEntry({ domain: "d", topic: "t", insight: "i" });
    const b = createEntry({ domain: "d", topic: "t", insight: "i" });
    expect(a.id).not.toBe(b.id);
  });
});

describe("loadEntries / saveEntries", () => {
  it("returns empty array for nonexistent file", () => {
    const entries = loadEntries(tempDir);
    expect(entries).toEqual([]);
  });

  it("round-trips entries through save/load", () => {
    const entry = createEntry({
      domain: "test",
      topic: "roundtrip",
      insight: "Data persists",
    });

    saveEntries([entry], tempDir);
    const loaded = loadEntries(tempDir);

    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(entry.id);
    expect(loaded[0].insight).toBe("Data persists");
  });

  it("saves multiple entries", () => {
    const entries = [
      createEntry({ domain: "a", topic: "t1", insight: "i1" }),
      createEntry({ domain: "b", topic: "t2", insight: "i2" }),
      createEntry({ domain: "c", topic: "t3", insight: "i3" }),
    ];

    saveEntries(entries, tempDir);
    const loaded = loadEntries(tempDir);

    expect(loaded).toHaveLength(3);
  });

  it("handles empty save", () => {
    saveEntries([], tempDir);
    const loaded = loadEntries(tempDir);
    expect(loaded).toEqual([]);
  });
});

describe("appendEntry", () => {
  it("appends to existing entries", () => {
    const first = createEntry({ domain: "d", topic: "t1", insight: "first" });
    const second = createEntry({ domain: "d", topic: "t2", insight: "second" });

    appendEntry(first, tempDir);
    appendEntry(second, tempDir);

    const loaded = loadEntries(tempDir);
    expect(loaded).toHaveLength(2);
    expect(loaded[0].insight).toBe("first");
    expect(loaded[1].insight).toBe("second");
  });

  it("creates file if it does not exist", () => {
    const entry = createEntry({ domain: "d", topic: "t", insight: "i" });
    appendEntry(entry, tempDir);

    const loaded = loadEntries(tempDir);
    expect(loaded).toHaveLength(1);
  });
});

describe("isExpired", () => {
  it("returns false when ttl_days is null", () => {
    const entry = createEntry({ domain: "d", topic: "t", insight: "i" });
    expect(isExpired(entry)).toBe(false);
  });

  it("returns false for non-expired entry", () => {
    const entry = createEntry({ domain: "d", topic: "t", insight: "i" });
    entry.ttl_days = 30;
    expect(isExpired(entry)).toBe(false);
  });

  it("returns true for expired entry", () => {
    const entry = createEntry({ domain: "d", topic: "t", insight: "i" });
    entry.ttl_days = 1;
    // Set created to 2 days ago
    entry.created = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    expect(isExpired(entry)).toBe(true);
  });
});

describe("getStoragePath", () => {
  it("returns correct path for given dir", () => {
    const path = getStoragePath("/tmp/test-senpai");
    expect(path).toBe("/tmp/test-senpai/knowledge.jsonl");
  });
});
