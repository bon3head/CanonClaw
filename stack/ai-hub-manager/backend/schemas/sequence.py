"""Phase 8.6 — sequence schema: a strictly ordered chain of run IDs.

A Sequence is the baton-passing chain — runs execute one after another through
the single 8GB GPU. There is deliberately NO concurrency/parallel field: the
data model itself forbids representing concurrent execution.
"""
from pydantic import BaseModel


class SequenceCreate(BaseModel):
    """Request body to create a sequence from an ordered list of run IDs."""

    run_ids: list[str]


class Sequence(BaseModel):
    """An ordered chain of run IDs. ``status`` is ``ready`` or ``halted``."""

    id: str
    run_ids: list[str]
    status: str = "ready"
