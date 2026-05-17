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

export class KoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KoError";
  }
}
