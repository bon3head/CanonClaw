const K1 = 1.5;
const B = 0.75;

export interface Bm25Doc {
  id: string;
  text: string;
}

export interface Bm25Hit {
  id: string;
  score: number;
}

export interface Bm25Index {
  docs: Array<{ id: string; length: number; freqs: Map<string, number> }>;
  /** term -> number of docs containing it */
  docFreq: Map<string, number>;
  avgLength: number;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0);
}

export function buildBm25Index(docs: Bm25Doc[]): Bm25Index {
  const docFreq = new Map<string, number>();

  const indexed = docs.map((doc) => {
    const freqs = new Map<string, number>();
    const tokens = tokenize(doc.text);
    for (const token of tokens) {
      freqs.set(token, (freqs.get(token) ?? 0) + 1);
    }
    for (const term of freqs.keys()) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
    return { id: doc.id, length: tokens.length, freqs };
  });

  const totalLength = indexed.reduce((sum, d) => sum + d.length, 0);

  return {
    docs: indexed,
    docFreq,
    avgLength: indexed.length === 0 ? 0 : totalLength / indexed.length,
  };
}

function idf(index: Bm25Index, term: string): number {
  const n = index.docFreq.get(term) ?? 0;
  const N = index.docs.length;
  return Math.log(1 + (N - n + 0.5) / (n + 0.5));
}

export function bm25Search(index: Bm25Index, query: string, limit = 10): Bm25Hit[] {
  const terms = tokenize(query);
  const avg = index.avgLength || 1;

  return index.docs
    .map((doc) => {
      let score = 0;
      for (const term of terms) {
        const freq = doc.freqs.get(term);
        if (!freq) continue;
        const norm = freq + K1 * (1 - B + (B * doc.length) / avg);
        score += idf(index, term) * ((freq * (K1 + 1)) / norm);
      }
      return { id: doc.id, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
