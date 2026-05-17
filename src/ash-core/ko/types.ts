/**
 * Schema-Consistent KO Compiler types (MASTER_SPEC §2.9).
 *
 * Every episodic extraction is forced into a (subject, predicate, object)
 * tuple with a snake_case predicate drawn from a fixed ontology — eliminating
 * the "Soul Erosion" predicate drift of free-form LLM extraction.
 */

export interface KnowledgeObject {
  subject: string;
  predicate: string;
  object: string;
}

/**
 * A hash-addressed slot: the current value of a (subject, predicate) relation
 * plus its archived prior values (oldest-first). A changed fact is a surgical
 * update — the new object overwrites `current` and the old one is pushed to
 * `history`, so retrieval never decays and no stale duplicate accumulates.
 */
export interface KoRecord {
  key: string;
  current: KnowledgeObject;
  history: KnowledgeObject[];
}

export class KoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KoError";
  }
}
