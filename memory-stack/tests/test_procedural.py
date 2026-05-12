"""TDD: ProceduralStore — reusable step-patterns ("skills") refined from session traces.

A pattern is promoted to a Procedure when it recurs across >= 3 *distinct* sessions
(ElephantBroker Stage 7).
"""
import pytest

from src.memory.tiered.procedural import Procedure, ProceduralStore, refine

P, C, T = "plan", "code", "test"
A, B = "analyze", "report"


def test_refine_promotes_pattern_seen_in_three_or_more_sessions():
    traces = [
        ("s1", [P, C, T]),
        ("s2", [P, C, T]),
        ("s3", [P, C, T]),
    ]
    procs = refine(traces)
    assert len(procs) == 1
    assert procs[0].steps == (P, C, T)
    assert procs[0].session_count == 3


def test_refine_ignores_patterns_below_threshold():
    procs = refine([("s1", [P, C, T]), ("s2", [P, C, T])])  # only 2 sessions
    assert procs == []


def test_refine_counts_distinct_sessions_not_occurrences():
    # pattern occurs twice in s1, once in s2 -> 2 distinct sessions -> not promoted
    traces = [("s1", [P, C, T]), ("s1", [P, C, T]), ("s2", [P, C, T])]
    assert refine(traces) == []


def test_refine_finds_multiple_distinct_procedures():
    traces = [
        ("s1", [P, C, T]), ("s2", [P, C, T]), ("s3", [P, C, T]),
        ("s4", [A, B]), ("s5", [A, B]), ("s6", [A, B]),
    ]
    procs = {p.steps for p in refine(traces)}
    assert procs == {(P, C, T), (A, B)}


def test_procedure_has_evidence_required_field_default_empty():
    proc = Procedure(id="x", steps=(P, C, T), session_count=3)
    assert proc.evidence_required == []
    proc.evidence_required = ["tests_passed"]
    assert proc.evidence_required == ["tests_passed"]


def test_store_add_and_list_roundtrip():
    store = ProceduralStore()
    proc = Procedure(id="x", steps=(P, C, T), session_count=4, evidence_required=["tests_passed"])
    store.add(proc)
    out = store.all_procedures()
    assert len(out) == 1 and out[0].steps == (P, C, T) and out[0].evidence_required == ["tests_passed"]
    assert store.get("x").session_count == 4
