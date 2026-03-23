import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import type { KnowledgeEntry } from "./types.js";

export function getStorageDir(): string {
  return process.env.SENPAI_DIR || join(homedir(), ".senpai");
}

export function getStoragePath(dir?: string): string {
  return join(dir || getStorageDir(), "knowledge.jsonl");
}

export function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export function loadEntries(dir?: string): KnowledgeEntry[] {
  const path = getStoragePath(dir);
  if (!existsSync(path)) return [];
  const content = readFileSync(path, "utf-8").trim();
  if (!content) return [];
  return content.split("\n").map((line) => JSON.parse(line) as KnowledgeEntry);
}

export function saveEntries(entries: KnowledgeEntry[], dir?: string): void {
  const storageDir = dir || getStorageDir();
  ensureDir(storageDir);
  const path = getStoragePath(dir);
  const content = entries.map((e) => JSON.stringify(e)).join("\n");
  writeFileSync(path, content ? content + "\n" : "");
}

export function appendEntry(entry: KnowledgeEntry, dir?: string): void {
  const storageDir = dir || getStorageDir();
  ensureDir(storageDir);
  const path = getStoragePath(dir);
  const line = JSON.stringify(entry) + "\n";
  appendFileSync(path, line);
}

export function createEntry(fields: {
  domain: string;
  topic: string;
  insight: string;
  source?: string;
  confidence?: number;
  tags?: string[];
  context?: string | null;
  ttl_days?: number | null;
}): KnowledgeEntry {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    domain: fields.domain,
    topic: fields.topic,
    insight: fields.insight,
    tags: fields.tags || [],
    source: fields.source || "unknown",
    confidence: fields.confidence ?? 0.8,
    context: fields.context ?? null,
    created: now,
    updated: now,
    ttl_days: fields.ttl_days ?? null,
    access_count: 0,
    last_accessed: null,
  };
}

export function isExpired(entry: KnowledgeEntry): boolean {
  if (entry.ttl_days === null) return false;
  const created = new Date(entry.created).getTime();
  const now = Date.now();
  const ttlMs = entry.ttl_days * 24 * 60 * 60 * 1000;
  return now - created > ttlMs;
}
