/**
 * The deterministic KO predicate ontology (MASTER_SPEC §2.9).
 *
 * Predicates are looked up here, never generated free-form. Synonyms collapse
 * to one canonical snake_case form so `likes_python` and `prefers_python`
 * can never both exist for one relation.
 */
import { KoError } from "./types";

export const CANONICAL_PREDICATES = [
  "prefers",
  "uses",
  "owns",
  "knows",
  "located_in",
  "depends_on",
  "authored_by",
  "member_of",
  "derived_from",
  "verified_by",
] as const;
export type CanonicalPredicate = (typeof CANONICAL_PREDICATES)[number];

/** Free-form variants the LLM might emit, mapped to their canonical form. */
const SYNONYMS: Record<string, CanonicalPredicate> = {
  likes: "prefers",
  prefer: "prefers",
  favors: "prefers",
  utilizes: "uses",
  employs: "uses",
  has: "owns",
  possesses: "owns",
  understands: "knows",
  requires: "depends_on",
  needs: "depends_on",
  written_by: "authored_by",
  belongs_to: "member_of",
};

const CANONICAL_SET: ReadonlySet<string> = new Set(CANONICAL_PREDICATES);

/** Normalize a raw token to snake_case ascii. */
export function toSnakeCase(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

/** Resolve a raw predicate to its canonical ontology form, or throw. */
export function resolvePredicate(raw: string): CanonicalPredicate {
  const norm = toSnakeCase(raw);
  if (CANONICAL_SET.has(norm)) return norm as CanonicalPredicate;
  const synonym = SYNONYMS[norm];
  if (synonym) return synonym;
  throw new KoError(`predicate "${raw}" is not in the deterministic KO ontology`);
}
