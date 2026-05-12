"""ProceduralStore — reusable step-patterns ("skills") distilled from session traces.

`refine` scans session step-traces and promotes any step-sequence that recurs
across >= MIN_SESSIONS *distinct* sessions to a `Procedure` (ElephantBroker
Stage 7 / Memory-Context procedural memory).  Procedures are kept in a simple
in-memory store; `evidence_required` lists the proof obligations a claim made
by this procedure must satisfy (filled in by the consolidation flywheel).
"""
from __future__ import annotations

import uuid
from collections.abc import Iterable
from dataclasses import dataclass, field

MIN_SESSIONS = 3


@dataclass
class Procedure:
    id: str
    steps: tuple[str, ...]
    session_count: int
    evidence_required: list[str] = field(default_factory=list)


def refine(step_traces: Iterable[tuple[str, list[str]]], min_sessions: int = MIN_SESSIONS) -> list[Procedure]:
    """`step_traces` = iterable of (session_id, [step, step, ...]). Returns promoted procedures."""
    sessions_by_pattern: dict[tuple[str, ...], set[str]] = {}
    for session_id, steps in step_traces:
        sessions_by_pattern.setdefault(tuple(steps), set()).add(session_id)
    return [
        Procedure(id=str(uuid.uuid4()), steps=pattern, session_count=len(sessions))
        for pattern, sessions in sessions_by_pattern.items()
        if len(sessions) >= min_sessions
    ]


class ProceduralStore:
    def __init__(self):
        self._by_id: dict[str, Procedure] = {}

    def add(self, proc: Procedure) -> None:
        self._by_id[proc.id] = proc

    def get(self, proc_id: str) -> Procedure | None:
        return self._by_id.get(proc_id)

    def all_procedures(self) -> list[Procedure]:
        return list(self._by_id.values())
