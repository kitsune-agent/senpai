import { loadEntries } from "../storage.js";
import { saveEntries } from "../storage.js";
import { bm25Search } from "../bm25.js";
import { isExpired } from "../storage.js";
import type { KnowledgeEntry, OutputFormat } from "../types.js";

interface RecallOptions {
  query: string;
  domain?: string;
  tag?: string;
  minConfidence?: number;
  limit?: number;
  format?: OutputFormat;
  since?: string;
  source?: string;
  dir?: string;
}

export function recall(opts: RecallOptions): void {
  let entries = loadEntries(opts.dir);

  // Filter out expired
  entries = entries.filter((e) => !isExpired(e));

  // Apply filters
  if (opts.domain) {
    entries = entries.filter((e) => e.domain === opts.domain);
  }
  if (opts.tag) {
    entries = entries.filter((e) => e.tags.includes(opts.tag!));
  }
  if (opts.minConfidence !== undefined) {
    entries = entries.filter((e) => e.confidence >= opts.minConfidence!);
  }
  if (opts.since) {
    const sinceDate = new Date(opts.since).getTime();
    entries = entries.filter((e) => new Date(e.created).getTime() >= sinceDate);
  }
  if (opts.source) {
    entries = entries.filter((e) => e.source === opts.source);
  }

  // BM25 search
  const results = bm25Search(entries, opts.query);
  const limited = results.slice(0, opts.limit || 10);

  // Update access counts
  const allEntries = loadEntries(opts.dir);
  const resultIds = new Set(limited.map((r) => r.entry.id));
  for (const entry of allEntries) {
    if (resultIds.has(entry.id)) {
      entry.access_count++;
      entry.last_accessed = new Date().toISOString();
    }
  }
  saveEntries(allEntries, opts.dir);

  // Output
  const format = opts.format || "json";
  switch (format) {
    case "json":
      console.log(
        JSON.stringify(
          limited.map((r) => ({ ...r.entry, _score: r.score })),
          null,
          2
        )
      );
      break;
    case "text":
      for (const r of limited) {
        console.log(
          `[${r.entry.domain}] ${r.entry.topic} (confidence: ${r.entry.confidence})`
        );
        console.log(`  ${r.entry.insight}`);
        console.log();
      }
      break;
    case "prompt":
      console.log("## Relevant Prior Knowledge (senpai)\n");
      for (const r of limited) {
        const date = r.entry.created.split("T")[0];
        console.log(
          `### ${r.entry.topic} [${r.entry.domain}] (confidence: ${r.entry.confidence})`
        );
        console.log(r.entry.insight);
        console.log(`Source: ${r.entry.source} | Learned: ${date}`);
        console.log();
      }
      break;
    case "markdown":
      console.log("# Recall Results\n");
      for (const r of limited) {
        const date = r.entry.created.split("T")[0];
        console.log(
          `## ${r.entry.topic} [${r.entry.domain}]\n`
        );
        console.log(`- **Confidence:** ${r.entry.confidence}`);
        console.log(`- **Insight:** ${r.entry.insight}`);
        if (r.entry.context) console.log(`- **Context:** ${r.entry.context}`);
        console.log(`- **Source:** ${r.entry.source}`);
        console.log(`- **Learned:** ${date}`);
        console.log();
      }
      break;
  }
}
