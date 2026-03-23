import { readFileSync } from "node:fs";
import { loadEntries, saveEntries, createEntry } from "../storage.js";
import { jaccardSimilarity } from "../bm25.js";
import type { KnowledgeEntry } from "../types.js";

interface ImportOptions {
  file: string;
  merge?: boolean;
  dir?: string;
}

export function importCmd(opts: ImportOptions): void {
  const content = readFileSync(opts.file, "utf-8").trim();
  if (!content) {
    console.error("Error: empty file");
    process.exit(1);
  }

  const lines = content.split("\n");
  const newEntries: KnowledgeEntry[] = [];

  for (const line of lines) {
    try {
      const data = JSON.parse(line);
      // If it has an id, treat as a full entry
      if (data.id) {
        newEntries.push(data as KnowledgeEntry);
      } else {
        // Create a new entry from partial data
        newEntries.push(
          createEntry({
            domain: data.domain,
            topic: data.topic,
            insight: data.insight,
            source: data.source,
            confidence: data.confidence,
            tags: data.tags,
            context: data.context,
            ttl_days: data.ttl_days,
          })
        );
      }
    } catch {
      console.error("Skipping invalid JSON line");
    }
  }

  const existing = loadEntries(opts.dir);
  let combined = [...existing, ...newEntries];

  if (opts.merge) {
    // Deduplicate by insight similarity
    const deduped: KnowledgeEntry[] = [];
    const merged = new Set<number>();

    for (let i = 0; i < combined.length; i++) {
      if (merged.has(i)) continue;
      let current = combined[i];

      for (let j = i + 1; j < combined.length; j++) {
        if (merged.has(j)) continue;
        const sim = jaccardSimilarity(current.insight, combined[j].insight);
        if (sim >= 0.6 && current.domain === combined[j].domain) {
          // Keep higher confidence, newer timestamp
          if (combined[j].confidence > current.confidence) {
            current = { ...combined[j], access_count: current.access_count + combined[j].access_count };
          }
          merged.add(j);
        }
      }
      deduped.push(current);
    }
    combined = deduped;
  }

  saveEntries(combined, opts.dir);
  console.log(
    JSON.stringify({
      status: "imported",
      added: newEntries.length,
      total: combined.length,
    })
  );
}
