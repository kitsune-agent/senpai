import { loadEntries, saveEntries, isExpired } from "../storage.js";

interface ForgetOptions {
  id?: string;
  domain?: string;
  stale?: boolean;
  below?: number;
  dir?: string;
}

export function forget(opts: ForgetOptions): void {
  const entries = loadEntries(opts.dir);
  const before = entries.length;

  let remaining = entries;

  if (opts.id) {
    remaining = remaining.filter((e) => e.id !== opts.id);
  }

  if (opts.domain) {
    remaining = remaining.filter((e) => e.domain !== opts.domain);
  }

  if (opts.stale) {
    remaining = remaining.filter((e) => !isExpired(e));
  }

  if (opts.below !== undefined) {
    remaining = remaining.filter((e) => e.confidence >= opts.below!);
  }

  saveEntries(remaining, opts.dir);
  const removed = before - remaining.length;
  console.log(JSON.stringify({ status: "forgotten", removed }));
}
