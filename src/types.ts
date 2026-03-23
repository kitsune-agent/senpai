export interface KnowledgeEntry {
  id: string;
  domain: string;
  topic: string;
  insight: string;
  tags: string[];
  source: string;
  confidence: number;
  context: string | null;
  created: string;
  updated: string;
  ttl_days: number | null;
  access_count: number;
  last_accessed: string | null;
}

export type OutputFormat = "json" | "text" | "prompt" | "markdown";
