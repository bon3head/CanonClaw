/** Memory salience scoring + semantic similarity (MASTER_SPEC §2.3). */
import type { Memory, ScoreWeights } from "./types";

/** S(Mi) = alpha*Ri + beta*Ei + gamma*Ui. */
export function memoryScore(m: Memory, w: ScoreWeights): number {
  return w.alpha * m.recency + w.beta * m.engagement + w.gamma * m.usage;
}

/** Cosine similarity of two signatures; 0 when either is a zero vector. */
export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i += 1) {
    const av = a[i] as number;
    const bv = b[i] as number;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
