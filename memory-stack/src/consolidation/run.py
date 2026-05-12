"""Consolidation entrypoint.

Usage:
    uv run python -m src.consolidation.run [--collection semantic] [--dry-run]

Loads all facts from the semantic store, runs the 9-stage flywheel, then
writes mutated facts back and deletes archived ones (unless --dry-run).
"""
from __future__ import annotations

import argparse
import logging
import sys

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def _load_facts(collection: str, qdrant_url: str):
    from src.memory.tiered.semantic import SemanticStore
    from src.consolidation.flywheel import ConsolidationFact

    store = SemanticStore(qdrant_url=qdrant_url, collection=collection)
    facts = []
    for f in store.all_facts():
        facts.append(ConsolidationFact(
            id=f.id,
            text=f.text,
            vec=f.vec,
            confidence=f.confidence,
            uses=f.uses,
            success_uses=f.success_uses,
            recalls=f.recalls,
            session_ids=tuple(f.session_ids),
        ))
    return store, facts


def _writeback(store, facts, report) -> None:
    """Upsert all mutated facts; delete archived ones from the index."""
    from src.memory.tiered.semantic import Fact
    from qdrant_client.models import PointIdsList

    archived_ids = set(report.archived)

    # Delete archived facts first
    if archived_ids:
        store._qdrant.delete(
            store.collection,
            points_selector=PointIdsList(points=list(archived_ids)),
        )
        logger.info("Deleted %d archived facts", len(archived_ids))

    # Upsert remaining facts with updated metadata
    for cf in facts:
        if cf.id in archived_ids:
            continue
        store._upsert(Fact(
            id=cf.id,
            text=cf.text,
            vec=cf.vec,
            confidence=cf.confidence,
            uses=cf.uses,
            success_uses=cf.success_uses,
            recalls=cf.recalls,
            session_ids=list(cf.session_ids),
        ))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run memory consolidation flywheel")
    parser.add_argument("--collection", default="semantic")
    parser.add_argument("--qdrant-url", default="http://localhost:6333")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)

    from src.consolidation.flywheel import run_consolidation

    logger.info("Loading facts from collection '%s'…", args.collection)
    store, facts = _load_facts(args.collection, args.qdrant_url)
    logger.info("Loaded %d facts", len(facts))

    if not facts:
        logger.info("No facts to consolidate.")
        return 0

    report = run_consolidation(facts)

    logger.info(
        "Consolidation complete — clusters=%d  strengthened=%d  decayed=%d  "
        "archived=%d  promoted=%d  blacklisted=%d",
        len(report.clusters),
        len(report.strengthened),
        len(report.decayed),
        len(report.archived),
        len(report.promoted),
        len(report.blacklisted),
    )

    if args.dry_run:
        logger.info("Dry-run: no changes persisted.")
    else:
        _writeback(store, facts, report)
        logger.info(
            "Write-back complete. Promoted IDs: %s", report.promoted or "(none)"
        )

    return 0


if __name__ == "__main__":
    sys.exit(main())
