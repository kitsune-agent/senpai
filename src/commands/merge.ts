import { loadEntries, saveEntries } from "../storage.js";
import { jaccardSimilarity } from "../bm25.js";
import type { KnowledgeEntry } from "../types.js";

interface MergeOptions {
  domain?: string;
  topic?: string;
  auto?: boolean;
  threshold?: number;
  dir?: string;
}

function mergeTwo(a: KnowledgeEntry, b: KnowledgeEntry): KnowledgeEntry {
  // Keep the one with higher confidence, merge metadata
  const primary = a.confidence >= b.confidence ? a : b;
  const secondary = a.confidence >= b.confidence ? b : a;

  const mergedTags = [...new Set([...primary.tags, ...secondary.tags])];
  const mergedContext = [primary.context, secondary.context]
    .filter(Boolean)
    .join(" | ");

  return {
    ...primary,
    tags: mergedTags,
    context: mergedContext || null,
    confidence: Math.max(a.confidence, b.confidence),
    updated: new Date().toISOString(),
    access_count: a.access_count + b.access_count,
  };
}

export function merge(opts: MergeOptions): void {
  let entries = loadEntries(opts.dir);
  const threshold = opts.threshold ?? 0.6;
  let mergeCount = 0;

  if (opts.auto) {
    // Auto-detect duplicates across all entries
    entries = deduplicateEntries(entries, threshold);
    mergeCount = countMerges(loadEntries(opts.dir).length, entries.length);
  } else if (opts.domain) {
    const domainEntries = entries.filter((e) => e.domain === opts.domain);
    const otherEntries = entries.filter((e) => e.domain !== opts.domain);

    let filtered = domainEntries;
    if (opts.topic) {
      const topicEntries = domainEntries.filter((e) => e.topic === opts.topic);
      const nonTopicEntries = domainEntries.filter((e) => e.topic !== opts.topic);
      filtered = [...deduplicateEntries(topicEntries, threshold), ...nonTopicEntries];
    } else {
      filtered = deduplicateEntries(domainEntries, threshold);
    }

    const beforeLen = entries.length;
    entries = [...filtered, ...otherEntries];
    mergeCount = beforeLen - entries.length;
  }

  saveEntries(entries, opts.dir);
  console.log(JSON.stringify({ status: "merged", merged: mergeCount }));
}

function deduplicateEntries(
  entries: KnowledgeEntry[],
  threshold: number
): KnowledgeEntry[] {
  if (entries.length <= 1) return entries;

  const merged = new Set<number>();
  const result: KnowledgeEntry[] = [];

  for (let i = 0; i < entries.length; i++) {
    if (merged.has(i)) continue;

    let current = entries[i];
    for (let j = i + 1; j < entries.length; j++) {
      if (merged.has(j)) continue;

      const sim = jaccardSimilarity(current.insight, entries[j].insight);
      if (sim >= threshold) {
        current = mergeTwo(current, entries[j]);
        merged.add(j);
      }
    }
    result.push(current);
  }

  return result;
}

function countMerges(before: number, after: number): number {
  return before - after;
}
