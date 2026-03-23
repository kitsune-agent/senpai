import { loadEntries, isExpired } from "../storage.js";

interface StatsOptions {
  dir?: string;
}

export function stats(opts: StatsOptions): void {
  const entries = loadEntries(opts.dir);

  if (entries.length === 0) {
    console.log("No knowledge entries found.");
    return;
  }

  // Domain counts
  const domains = new Map<string, number>();
  const sources = new Set<string>();
  let totalConfidence = 0;
  let staleCount = 0;
  let oldest = entries[0].created;
  let newest = entries[0].created;

  for (const e of entries) {
    domains.set(e.domain, (domains.get(e.domain) || 0) + 1);
    sources.add(e.source);
    totalConfidence += e.confidence;
    if (isExpired(e)) staleCount++;
    if (e.created < oldest) oldest = e.created;
    if (e.created > newest) newest = e.created;
  }

  const domainStr = [...domains]
    .map(([d, c]) => `${d}: ${c}`)
    .join(", ");

  console.log(`Entries: ${entries.length}`);
  console.log(`Domains: ${domains.size} (${domainStr})`);
  console.log(`Sources: ${sources.size} unique sessions`);
  console.log(`Avg confidence: ${(totalConfidence / entries.length).toFixed(2)}`);
  console.log(`Stale (past TTL): ${staleCount}`);
  console.log(`Oldest: ${oldest.split("T")[0]}, Newest: ${newest.split("T")[0]}`);
}
