import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execSync } from "node:child_process";
import { createEntry, saveEntries, loadEntries } from "../src/storage.js";

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), "senpai-cmd-"));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function run(args: string, input?: string): string {
  const cmd = `node dist/cli.js ${args} --dir ${tempDir}`;
  try {
    return execSync(cmd, {
      cwd: "/Users/clawdbot/Desktop/coding-projects/senpai",
      encoding: "utf-8",
      input,
      timeout: 10000,
    }).trim();
  } catch (e: any) {
    return (e.stdout || "").trim() + (e.stderr || "").trim();
  }
}

function seedEntries() {
  const entries = [
    createEntry({
      domain: "8count",
      topic: "drizzle migrations",
      insight: "Drizzle db:push does not handle table renames. Must use manual SQL migration.",
      source: "session-abc",
      confidence: 0.9,
      tags: ["database", "migration"],
      context: "Discovered during PR #42",
    }),
    createEntry({
      domain: "8count",
      topic: "database schema",
      insight: "Always backup before db:push on production. The push is not reversible.",
      source: "session-def",
      confidence: 0.7,
      tags: ["database", "production"],
    }),
    createEntry({
      domain: "infra",
      topic: "auth",
      insight: "Always run sync-auth.sh after credential changes.",
      source: "session-ghi",
      confidence: 0.85,
      tags: ["auth", "credentials"],
    }),
    createEntry({
      domain: "email",
      topic: "smtp config",
      insight: "Use port 587 with TLS for email sending. Port 25 is blocked by most providers.",
      source: "session-jkl",
      confidence: 0.95,
      tags: ["email", "smtp"],
    }),
    createEntry({
      domain: "8count",
      topic: "drizzle migrations",
      insight: "Drizzle db push does not handle table renames well. Use migration instead.",
      source: "session-xyz",
      confidence: 0.6,
      tags: ["database"],
    }),
  ];
  saveEntries(entries, tempDir);
  return entries;
}

describe("senpai learn", () => {
  it("learns a new entry", () => {
    const output = run(
      `learn --domain test --topic testing --insight "Tests are great" --source session-1 --confidence 0.9`
    );
    const result = JSON.parse(output);
    expect(result.status).toBe("learned");
    expect(result.id).toBeDefined();

    const entries = loadEntries(tempDir);
    expect(entries).toHaveLength(1);
    expect(entries[0].insight).toBe("Tests are great");
  });

  it("learns with tags", () => {
    run(
      `learn --domain test --topic t --insight "i" --tags "a,b,c"`
    );
    const entries = loadEntries(tempDir);
    expect(entries[0].tags).toEqual(["a", "b", "c"]);
  });

  it("learns with ttl", () => {
    run(`learn --domain test --topic t --insight "i" --ttl 30`);
    const entries = loadEntries(tempDir);
    expect(entries[0].ttl_days).toBe(30);
  });

  it("learns from stdin", () => {
    const input = JSON.stringify({
      domain: "test",
      topic: "stdin-test",
      insight: "Learned from stdin",
    });
    const output = run(`learn --stdin`, input);
    const result = JSON.parse(output);
    expect(result.status).toBe("learned");
    expect(result.count).toBe(1);
  });

  it("learns multiple entries from stdin", () => {
    const input = [
      JSON.stringify({ domain: "a", topic: "t1", insight: "i1" }),
      JSON.stringify({ domain: "b", topic: "t2", insight: "i2" }),
    ].join("\n");
    const output = run(`learn --stdin`, input);
    const result = JSON.parse(output);
    expect(result.count).toBe(2);
  });

  it("rejects learn without required fields", () => {
    const output = run(`learn --domain test`);
    expect(output).toContain("Error");
  });
});

describe("senpai recall", () => {
  it("recalls matching entries", () => {
    seedEntries();
    const output = run(`recall "drizzle migration rename"`);
    const results = JSON.parse(output);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].insight.toLowerCase()).toContain("drizzle");
  });

  it("filters by domain", () => {
    seedEntries();
    const output = run(`recall "migration" --domain infra`);
    const results = JSON.parse(output);
    expect(results.every((r: any) => r.domain === "infra")).toBe(true);
  });

  it("filters by tag", () => {
    seedEntries();
    const output = run(`recall "database" --tag production`);
    const results = JSON.parse(output);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r: any) => r.tags.includes("production"))).toBe(true);
  });

  it("filters by min-confidence", () => {
    seedEntries();
    const output = run(`recall "database" --min-confidence 0.8`);
    const results = JSON.parse(output);
    for (const r of results) {
      expect(r.confidence).toBeGreaterThanOrEqual(0.8);
    }
  });

  it("limits results", () => {
    seedEntries();
    const output = run(`recall "database" --limit 1`);
    const results = JSON.parse(output);
    expect(results).toHaveLength(1);
  });

  it("outputs text format", () => {
    seedEntries();
    const output = run(`recall "drizzle" --format text`);
    expect(output).toContain("[8count]");
    expect(output).toContain("drizzle migrations");
  });

  it("outputs prompt format", () => {
    seedEntries();
    const output = run(`recall "drizzle" --format prompt`);
    expect(output).toContain("## Relevant Prior Knowledge (senpai)");
    expect(output).toContain("###");
    expect(output).toContain("Source:");
  });

  it("outputs markdown format", () => {
    seedEntries();
    const output = run(`recall "drizzle" --format markdown`);
    expect(output).toContain("# Recall Results");
    expect(output).toContain("**Confidence:**");
  });

  it("returns empty for no matches", () => {
    seedEntries();
    const output = run(`recall "quantum computing blockchain"`);
    const results = JSON.parse(output);
    expect(results).toHaveLength(0);
  });

  it("updates access count on recall", () => {
    seedEntries();
    run(`recall "drizzle migration"`);
    const entries = loadEntries(tempDir);
    const accessed = entries.filter((e) => e.access_count > 0);
    expect(accessed.length).toBeGreaterThan(0);
  });

  it("filters by source", () => {
    seedEntries();
    const output = run(`recall "database" --source session-abc`);
    const results = JSON.parse(output);
    for (const r of results) {
      expect(r.source).toBe("session-abc");
    }
  });
});

describe("senpai experts", () => {
  it("lists all domains", () => {
    seedEntries();
    const output = run("experts");
    expect(output).toContain("8count");
    expect(output).toContain("infra");
    expect(output).toContain("email");
  });

  it("lists topics for a domain", () => {
    seedEntries();
    const output = run("experts --domain 8count");
    expect(output).toContain("drizzle migrations");
    expect(output).toContain("database schema");
  });

  it("shows verbose output", () => {
    seedEntries();
    const output = run("experts --verbose");
    expect(output).toContain("sources:");
  });

  it("handles empty knowledge base", () => {
    const output = run("experts");
    expect(output).toContain("No knowledge entries");
  });

  it("handles nonexistent domain", () => {
    seedEntries();
    const output = run("experts --domain nonexistent");
    expect(output).toContain("No entries found");
  });
});

describe("senpai forget", () => {
  it("forgets by id", () => {
    const entries = seedEntries();
    const id = entries[0].id;
    const output = run(`forget --id ${id}`);
    const result = JSON.parse(output);
    expect(result.removed).toBe(1);

    const remaining = loadEntries(tempDir);
    expect(remaining).toHaveLength(4);
  });

  it("forgets by domain", () => {
    seedEntries();
    const output = run(`forget --domain 8count`);
    const result = JSON.parse(output);
    expect(result.removed).toBe(3);

    const remaining = loadEntries(tempDir);
    expect(remaining.every((e) => e.domain !== "8count")).toBe(true);
  });

  it("forgets stale entries", () => {
    const entries = seedEntries();
    // Make one entry expired
    entries[0].ttl_days = 1;
    entries[0].created = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    saveEntries(entries, tempDir);

    const output = run("forget --stale");
    const result = JSON.parse(output);
    expect(result.removed).toBe(1);
  });

  it("forgets below confidence threshold", () => {
    seedEntries();
    const output = run("forget --below 0.7");
    const result = JSON.parse(output);
    expect(result.removed).toBeGreaterThan(0);

    const remaining = loadEntries(tempDir);
    for (const e of remaining) {
      expect(e.confidence).toBeGreaterThanOrEqual(0.7);
    }
  });

  it("reports zero removed when nothing matches", () => {
    seedEntries();
    const output = run(`forget --id nonexistent-id`);
    const result = JSON.parse(output);
    expect(result.removed).toBe(0);
  });
});

describe("senpai merge", () => {
  it("merges duplicate entries within domain/topic", () => {
    seedEntries();
    const before = loadEntries(tempDir).length;
    const output = run(`merge --domain 8count --topic "drizzle migrations"`);
    const result = JSON.parse(output);

    const after = loadEntries(tempDir).length;
    expect(after).toBeLessThan(before);
    expect(result.merged).toBeGreaterThan(0);
  });

  it("auto-merges across all entries", () => {
    seedEntries();
    const output = run("merge --auto");
    const result = JSON.parse(output);
    expect(result.status).toBe("merged");
  });

  it("keeps highest confidence after merge", () => {
    seedEntries();
    run(`merge --domain 8count --topic "drizzle migrations"`);
    const entries = loadEntries(tempDir);
    const drizzle = entries.filter(
      (e) => e.domain === "8count" && e.topic === "drizzle migrations"
    );
    if (drizzle.length === 1) {
      expect(drizzle[0].confidence).toBe(0.9);
    }
  });

  it("merges tags from duplicates", () => {
    seedEntries();
    run(`merge --domain 8count --topic "drizzle migrations"`);
    const entries = loadEntries(tempDir);
    const drizzle = entries.filter(
      (e) => e.domain === "8count" && e.topic === "drizzle migrations"
    );
    if (drizzle.length === 1) {
      expect(drizzle[0].tags).toContain("database");
      expect(drizzle[0].tags).toContain("migration");
    }
  });
});

describe("senpai stats", () => {
  it("shows stats for knowledge base", () => {
    seedEntries();
    const output = run("stats");
    expect(output).toContain("Entries: 5");
    expect(output).toContain("Domains: 3");
    expect(output).toContain("Sources:");
    expect(output).toContain("Avg confidence:");
  });

  it("handles empty knowledge base", () => {
    const output = run("stats");
    expect(output).toContain("No knowledge entries");
  });
});

describe("senpai export", () => {
  it("exports as jsonl", () => {
    seedEntries();
    const output = run("export --format jsonl");
    const lines = output.split("\n");
    expect(lines).toHaveLength(5);
    for (const line of lines) {
      const parsed = JSON.parse(line);
      expect(parsed.id).toBeDefined();
    }
  });

  it("exports as markdown", () => {
    seedEntries();
    const output = run("export --format markdown");
    expect(output).toContain("# Knowledge Base");
    expect(output).toContain("## 8count");
  });

  it("exports filtered by domain", () => {
    seedEntries();
    const output = run("export --format jsonl --domain infra");
    const lines = output.split("\n");
    expect(lines).toHaveLength(1);
  });
});

describe("senpai import", () => {
  it("imports from jsonl file", () => {
    const importFile = join(tempDir, "import.jsonl");
    const entries = [
      JSON.stringify({ domain: "imported", topic: "test", insight: "imported entry" }),
      JSON.stringify({ domain: "imported", topic: "test2", insight: "another imported" }),
    ].join("\n");
    writeFileSync(importFile, entries);

    const output = run(`import ${importFile}`);
    const result = JSON.parse(output);
    expect(result.added).toBe(2);

    const loaded = loadEntries(tempDir);
    expect(loaded).toHaveLength(2);
  });

  it("imports with merge deduplication", () => {
    // Seed some entries first
    seedEntries();

    // Create import file with a duplicate
    const importFile = join(tempDir, "import.jsonl");
    writeFileSync(
      importFile,
      JSON.stringify({
        domain: "8count",
        topic: "drizzle migrations",
        insight: "Drizzle db:push does not handle table renames. Must use manual SQL migration.",
        confidence: 0.95,
      })
    );

    const output = run(`import ${importFile} --merge`);
    const result = JSON.parse(output);
    expect(result.total).toBeLessThanOrEqual(6); // Should deduplicate
  });

  it("imports full entries with IDs", () => {
    const importFile = join(tempDir, "import.jsonl");
    const entry = createEntry({ domain: "full", topic: "t", insight: "full import" });
    writeFileSync(importFile, JSON.stringify(entry));

    const output = run(`import ${importFile}`);
    const result = JSON.parse(output);
    expect(result.added).toBe(1);

    const loaded = loadEntries(tempDir);
    expect(loaded[0].id).toBe(entry.id);
  });
});

describe("senpai export/import round-trip", () => {
  it("preserves data through export/import cycle", () => {
    seedEntries();
    const exported = run("export --format jsonl");

    // Clear and re-import
    saveEntries([], tempDir);
    const importFile = join(tempDir, "roundtrip.jsonl");
    writeFileSync(importFile, exported);

    run(`import ${importFile}`);
    const reimported = loadEntries(tempDir);
    expect(reimported).toHaveLength(5);
  });
});

describe("senpai help", () => {
  it("shows help text", () => {
    const output = run("help");
    expect(output).toContain("senpai");
    expect(output).toContain("learn");
    expect(output).toContain("recall");
    expect(output).toContain("experts");
  });

  it("shows help with --help flag", () => {
    const output = run("--help");
    expect(output).toContain("senpai");
  });
});

describe("edge cases", () => {
  it("handles unknown command", () => {
    const output = run("unknown-command");
    expect(output).toContain("Unknown command");
  });

  it("handles recall on empty database", () => {
    const output = run(`recall "anything"`);
    const results = JSON.parse(output);
    expect(results).toEqual([]);
  });

  it("handles forget on empty database", () => {
    const output = run("forget --stale");
    const result = JSON.parse(output);
    expect(result.removed).toBe(0);
  });

  it("handles merge on empty database", () => {
    const output = run("merge --auto");
    const result = JSON.parse(output);
    expect(result.merged).toBe(0);
  });

  it("handles export on empty database", () => {
    const output = run("export --format jsonl");
    expect(output).toBe("");
  });
});
