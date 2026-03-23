import { readFileSync } from "node:fs";
import { createEntry, appendEntry, loadEntries, saveEntries } from "../storage.js";

interface LearnOptions {
  domain?: string;
  topic?: string;
  insight?: string;
  source?: string;
  confidence?: number;
  tags?: string;
  context?: string;
  ttl?: number;
  stdin?: boolean;
  dir?: string;
}

export function learn(opts: LearnOptions): void {
  if (opts.stdin) {
    learnFromStdin(opts.dir);
    return;
  }

  if (!opts.domain || !opts.topic || !opts.insight) {
    console.error("Error: --domain, --topic, and --insight are required");
    process.exit(1);
  }

  const entry = createEntry({
    domain: opts.domain,
    topic: opts.topic,
    insight: opts.insight,
    source: opts.source,
    confidence: opts.confidence,
    tags: opts.tags ? opts.tags.split(",").map((t) => t.trim()) : [],
    context: opts.context || null,
    ttl_days: opts.ttl ?? null,
  });

  appendEntry(entry, opts.dir);
  console.log(JSON.stringify({ id: entry.id, status: "learned" }));
}

function learnFromStdin(dir?: string): void {
  const input = readFileSync(0, "utf-8").trim();
  if (!input) {
    console.error("Error: no input received from stdin");
    process.exit(1);
  }

  const lines = input.split("\n");
  const entries = loadEntries(dir);
  let count = 0;

  for (const line of lines) {
    try {
      const data = JSON.parse(line);
      if (!data.domain || !data.topic || !data.insight) {
        console.error(`Skipping invalid entry: missing required fields`);
        continue;
      }
      const entry = createEntry({
        domain: data.domain,
        topic: data.topic,
        insight: data.insight,
        source: data.source,
        confidence: data.confidence,
        tags: data.tags,
        context: data.context || null,
        ttl_days: data.ttl_days ?? null,
      });
      entries.push(entry);
      count++;
    } catch {
      console.error(`Skipping invalid JSON line`);
    }
  }

  saveEntries(entries, dir);
  console.log(JSON.stringify({ status: "learned", count }));
}
