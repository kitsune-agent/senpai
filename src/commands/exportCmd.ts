import { loadEntries } from "../storage.js";
import type { KnowledgeEntry } from "../types.js";

interface ExportOptions {
  format?: string;
  domain?: string;
  dir?: string;
}

export function exportCmd(opts: ExportOptions): void {
  let entries = loadEntries(opts.dir);

  if (opts.domain) {
    entries = entries.filter((e) => e.domain === opts.domain);
  }

  const format = opts.format || "jsonl";

  switch (format) {
    case "jsonl":
      for (const e of entries) {
        console.log(JSON.stringify(e));
      }
      break;
    case "markdown":
      exportMarkdown(entries);
      break;
    default:
      console.error(`Unknown format: ${format}`);
      process.exit(1);
  }
}

function exportMarkdown(entries: KnowledgeEntry[]): void {
  // Group by domain
  const domains = new Map<string, KnowledgeEntry[]>();
  for (const e of entries) {
    const list = domains.get(e.domain) || [];
    list.push(e);
    domains.set(e.domain, list);
  }

  console.log("# Knowledge Base\n");
  for (const [domain, domainEntries] of domains) {
    console.log(`## ${domain}\n`);
    for (const e of domainEntries) {
      console.log(`### ${e.topic} (confidence: ${e.confidence})\n`);
      console.log(e.insight);
      if (e.context) console.log(`\n> ${e.context}`);
      if (e.tags.length) console.log(`\nTags: ${e.tags.join(", ")}`);
      console.log(`\n*Source: ${e.source} | ${e.created.split("T")[0]}*\n`);
    }
  }
}
