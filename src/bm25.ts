import type { KnowledgeEntry } from "./types.js";

const K1 = 1.5;
const B = 0.75;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

function getDocumentText(entry: KnowledgeEntry): string {
  const parts = [entry.insight, entry.topic, entry.tags.join(" ")];
  if (entry.context) parts.push(entry.context);
  return parts.join(" ");
}

export interface ScoredEntry {
  entry: KnowledgeEntry;
  score: number;
}

export function bm25Search(
  entries: KnowledgeEntry[],
  query: string
): ScoredEntry[] {
  if (entries.length === 0) return [];

  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return [];

  // Build document corpus
  const docs = entries.map((entry) => ({
    entry,
    tokens: tokenize(getDocumentText(entry)),
  }));

  // Average document length
  const avgDl =
    docs.reduce((sum, d) => sum + d.tokens.length, 0) / docs.length;

  // Document frequency for each query term
  const df = new Map<string, number>();
  for (const qt of queryTokens) {
    let count = 0;
    for (const doc of docs) {
      if (doc.tokens.includes(qt)) count++;
    }
    df.set(qt, count);
  }

  const N = docs.length;

  const scored: ScoredEntry[] = docs.map((doc) => {
    let score = 0;

    // Term frequency map for this document
    const tf = new Map<string, number>();
    for (const t of doc.tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }

    for (const qt of queryTokens) {
      const termFreq = tf.get(qt) || 0;
      if (termFreq === 0) continue;

      const docFreq = df.get(qt) || 0;
      // IDF with smoothing
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));

      // BM25 term score
      const tfNorm =
        (termFreq * (K1 + 1)) /
        (termFreq + K1 * (1 - B + B * (doc.tokens.length / avgDl)));

      score += idf * tfNorm;
    }

    // Weight by confidence
    score *= doc.entry.confidence;

    return { entry: doc.entry, score };
  });

  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
}

// String similarity for merge deduplication
export function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 && setB.size === 0) return 1;
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return intersection.size / union.size;
}
