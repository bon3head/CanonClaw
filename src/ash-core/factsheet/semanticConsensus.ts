/**
 * Lightweight semantic consensus — clean-room of openrouter-mcp's
 * semantic_similarity.py (SemanticSimilarityCalculator + ResponseGrouper).
 * No embeddings, deterministic. Used by layers F (confidence) + G2 (judge) to group
 * near-duplicate model PROSE outputs (its designed purpose). NOT used for code-patch
 * consensus — validateStage uses exact-equality, because lexical similarity falsely
 * merges semantically-opposite code patches (see SP3-CODE-REVIEW-LEDGER R2-X). Pure only.
 *
 * Hybrid weights mirror the source: 0.30 jaccard + 0.20 levenshtein
 * + 0.35 cosine + 0.15 char-3-gram. Short-affirmation / high-overlap boosts and
 * get_group_representatives are intentionally omitted (YAGNI for code patches).
 */

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "to", "of", "in", "on",
  "and", "or", "if", "it", "this", "that", "for", "with", "as", "at", "by",
]);

const W_JACCARD = 0.3;
const W_LEVENSHTEIN = 0.2;
const W_COSINE = 0.35;
const W_NGRAM = 0.15;
const NGRAM_SIZE = 3;
const MIN_TOKEN_LEN = 2;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\b/g, "num") // numeric variation should not split groups
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  const tokens = text.match(/\b\w+\b/g) ?? [];
  return tokens.filter((t) => t.length >= MIN_TOKEN_LEN && !STOPWORDS.has(t));
}

function jaccard(a: string, b: string): number {
  const sa = new Set(tokenize(a));
  const sb = new Set(tokenize(b));
  // Identical inputs are short-circuited to 1.0 in hybridSimilarity, so reaching
  // here with two empty token sets means two DISTINCT content-free strings — they
  // must not score 1.0 (review finding #3). Fall through to char-level metrics.
  if (sa.size === 0 || sb.size === 0) return 0.0;
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter++;
  return inter / (sa.size + sb.size - inter);
}

function cosine(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  // See jaccard: distinct content-free strings must not score 1.0 (finding #3).
  if (ta.length === 0 || tb.length === 0) return 0.0;
  const tf = (toks: string[]): Map<string, number> => {
    const m = new Map<string, number>();
    for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  };
  const fa = tf(ta);
  const fb = tf(tb);
  const terms = new Set([...fa.keys(), ...fb.keys()]);
  let dot = 0;
  let ma = 0;
  let mb = 0;
  for (const term of terms) {
    const va = fa.get(term) ?? 0;
    const vb = fb.get(term) ?? 0;
    dot += va * vb;
    ma += va * va;
    mb += vb * vb;
  }
  if (ma === 0 || mb === 0) return 0.0;
  return dot / (Math.sqrt(ma) * Math.sqrt(mb));
}

function normLevenshtein(a: string, b: string): number {
  const len1 = a.length;
  const len2 = b.length;
  if (len1 === 0 && len2 === 0) return 1.0;
  if (len1 === 0 || len2 === 0) return 0.0;
  let prev = Array.from({ length: len2 + 1 }, (_, i) => i);
  for (let i = 1; i <= len1; i++) {
    const curr = [i];
    for (let j = 1; j <= len2; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr.push(Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost));
    }
    prev = curr;
  }
  return 1.0 - prev[len2] / Math.max(len1, len2);
}

function charNgrams(text: string, n: number): Set<string> {
  if (text.length < n) return new Set([text]);
  const set = new Set<string>();
  for (let i = 0; i <= text.length - n; i++) set.add(text.slice(i, i + n));
  return set;
}

function ngramSimilarity(a: string, b: string): number {
  const ga = charNgrams(a, NGRAM_SIZE);
  const gb = charNgrams(b, NGRAM_SIZE);
  if (ga.size === 0 && gb.size === 0) return 1.0;
  if (ga.size === 0 || gb.size === 0) return 0.0;
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter++;
  return inter / (ga.size + gb.size - inter);
}

/** Hybrid similarity in [0,1]. Identical normalized texts score 1.0. */
export function hybridSimilarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (na === nb) return 1.0;
  return (
    W_JACCARD * jaccard(na, nb) +
    W_LEVENSHTEIN * normLevenshtein(na, nb) +
    W_COSINE * cosine(na, nb) +
    W_NGRAM * ngramSimilarity(na, nb)
  );
}

export const DEFAULT_GROUP_THRESHOLD = 0.7;

/**
 * Transitive grouping by hybrid similarity. Returns groups of indices into
 * `texts`; a text joins a group when it is >= threshold similar to ANY member
 * already in that group (transitive closure). Identical texts (sim 1.0) always
 * co-group. Deterministic: groups and members preserve input order.
 */
export function groupSimilar(
  texts: string[],
  threshold: number = DEFAULT_GROUP_THRESHOLD,
): number[][] {
  if (texts.length === 0) return [];
  if (texts.length === 1) return [[0]];
  const assigned = new Set<number>();
  const groups: number[][] = [];
  for (let i = 0; i < texts.length; i++) {
    if (assigned.has(i)) continue;
    const group = [i];
    assigned.add(i);
    for (let j = i + 1; j < texts.length; j++) {
      if (assigned.has(j)) continue;
      if (group.some((k) => hybridSimilarity(texts[k], texts[j]) >= threshold)) {
        group.push(j);
        assigned.add(j);
      }
    }
    groups.push(group);
  }
  return groups;
}
