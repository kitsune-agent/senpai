import { learn } from "./commands/learn.js";
import { recall } from "./commands/recall.js";
import { experts } from "./commands/experts.js";
import { forget } from "./commands/forget.js";
import { merge } from "./commands/merge.js";
import { stats } from "./commands/stats.js";
import { exportCmd } from "./commands/exportCmd.js";
import { importCmd } from "./commands/importCmd.js";

function parseArgs(argv: string[]): { command: string; args: string[]; flags: Record<string, string | boolean> } {
  const command = argv[0] || "help";
  const args: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      args.push(arg);
    }
  }

  return { command, args, flags };
}

function showHelp(): void {
  console.log(`senpai (先輩) — Transactive memory for multi-agent systems

Usage: senpai <command> [options]

Commands:
  learn     Register expertise from a completed session
  recall    Query the expertise directory
  experts   List known expertise areas
  forget    Remove stale or incorrect knowledge
  merge     Consolidate duplicate entries
  stats     Overview of the knowledge base
  export    Export knowledge base
  import    Import entries from JSONL

Options:
  --dir     Override storage directory (default: ~/.senpai)
  --help    Show help

Environment:
  SENPAI_DIR  Override default storage directory`);
}

const { command, args, flags } = parseArgs(process.argv.slice(2));

// Global dir override
if (flags.dir && typeof flags.dir === "string") {
  process.env.SENPAI_DIR = flags.dir;
}

switch (command) {
  case "learn":
    learn({
      domain: flags.domain as string | undefined,
      topic: flags.topic as string | undefined,
      insight: flags.insight as string | undefined,
      source: flags.source as string | undefined,
      confidence: flags.confidence ? parseFloat(flags.confidence as string) : undefined,
      tags: flags.tags as string | undefined,
      context: flags.context as string | undefined,
      ttl: flags.ttl ? parseInt(flags.ttl as string, 10) : undefined,
      stdin: flags.stdin === true,
      dir: flags.dir as string | undefined,
    });
    break;

  case "recall":
    recall({
      query: args[0] || "",
      domain: flags.domain as string | undefined,
      tag: flags.tag as string | undefined,
      minConfidence: flags["min-confidence"]
        ? parseFloat(flags["min-confidence"] as string)
        : undefined,
      limit: flags.limit ? parseInt(flags.limit as string, 10) : undefined,
      format: (flags.format as string | undefined) as any,
      since: flags.since as string | undefined,
      source: flags.source as string | undefined,
      dir: flags.dir as string | undefined,
    });
    break;

  case "experts":
    experts({
      domain: flags.domain as string | undefined,
      verbose: flags.verbose === true,
      dir: flags.dir as string | undefined,
    });
    break;

  case "forget":
    forget({
      id: flags.id as string | undefined,
      domain: flags.domain as string | undefined,
      stale: flags.stale === true,
      below: flags.below ? parseFloat(flags.below as string) : undefined,
      dir: flags.dir as string | undefined,
    });
    break;

  case "merge":
    merge({
      domain: flags.domain as string | undefined,
      topic: flags.topic as string | undefined,
      auto: flags.auto === true,
      threshold: flags.threshold ? parseFloat(flags.threshold as string) : undefined,
      dir: flags.dir as string | undefined,
    });
    break;

  case "stats":
    stats({ dir: flags.dir as string | undefined });
    break;

  case "export":
    exportCmd({
      format: flags.format as string | undefined,
      domain: flags.domain as string | undefined,
      dir: flags.dir as string | undefined,
    });
    break;

  case "import":
    importCmd({
      file: args[0] || "",
      merge: flags.merge === true,
      dir: flags.dir as string | undefined,
    });
    break;

  case "help":
  case "--help":
    showHelp();
    break;

  default:
    console.error(`Unknown command: ${command}`);
    showHelp();
    process.exit(1);
}
