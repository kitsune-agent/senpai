import { loadEntries } from "../storage.js";

interface ExpertsOptions {
  domain?: string;
  verbose?: boolean;
  dir?: string;
}

export function experts(opts: ExpertsOptions): void {
  const entries = loadEntries(opts.dir);

  if (entries.length === 0) {
    console.log("No knowledge entries found.");
    return;
  }

  if (opts.domain) {
    // List topics within a domain
    const domainEntries = entries.filter((e) => e.domain === opts.domain);
    if (domainEntries.length === 0) {
      console.log(`No entries found for domain: ${opts.domain}`);
      return;
    }

    const topics = new Map<string, { count: number; sources: Set<string>; latest: string }>();
    for (const e of domainEntries) {
      const existing = topics.get(e.topic) || {
        count: 0,
        sources: new Set<string>(),
        latest: "",
      };
      existing.count++;
      existing.sources.add(e.source);
      if (!existing.latest || e.created > existing.latest) {
        existing.latest = e.created;
      }
      topics.set(e.topic, existing);
    }

    console.log(`Domain: ${opts.domain} (${domainEntries.length} entries)\n`);
    for (const [topic, info] of topics) {
      if (opts.verbose) {
        console.log(
          `  ${topic}: ${info.count} entries, sources: ${[...info.sources].join(", ")}, latest: ${info.latest.split("T")[0]}`
        );
      } else {
        console.log(`  ${topic}: ${info.count} entries`);
      }
    }
  } else {
    // List all domains with entry counts
    const domains = new Map<string, { count: number; sources: Set<string>; latest: string }>();
    for (const e of entries) {
      const existing = domains.get(e.domain) || {
        count: 0,
        sources: new Set<string>(),
        latest: "",
      };
      existing.count++;
      existing.sources.add(e.source);
      if (!existing.latest || e.created > existing.latest) {
        existing.latest = e.created;
      }
      domains.set(e.domain, existing);
    }

    console.log(`Domains (${domains.size}):\n`);
    for (const [domain, info] of domains) {
      if (opts.verbose) {
        console.log(
          `  ${domain}: ${info.count} entries, sources: ${[...info.sources].join(", ")}, latest: ${info.latest.split("T")[0]}`
        );
      } else {
        console.log(`  ${domain}: ${info.count} entries`);
      }
    }
  }
}
