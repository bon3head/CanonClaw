"""ElephantBroker — 9-stage idle consolidation flywheel (7/9 stages are zero-LLM).

Stages (each a pure function over an in-memory list of `ConsolidationFact`):
 1. cluster near-duplicates (cosine >= 0.92)               — vector math
 2. canonicalize each cluster (majority vote; LLM only for the <5% ambiguous)
 3. strengthen useful facts:  c' = min(c + (s/u)·0.3, 1.0)
 4. decay unused facts: recalled-unused c' = c·0.9^t ; never-recalled c' = c·0.95^t ; archive if c < 0.1
 5. prune auto-recall noise: blacklist facts with >= 5 recalls and 0 uses
 6. promote episodic→semantic (clusters seen across >= 3 sessions)
 7. refine procedures (step patterns recurring across >= 3 sessions; ~1 LLM call/pattern to name it)
 8. identify verification gaps (claims missing required evidence)
 9. recompute salience: EMA toward a use-derived target, capped at +/-5% per cycle

`run_consolidation` wires them together and returns a `ConsolidationReport`.
"""
from __future__ import annotations

from collections.abc import Callable, Iterable

import numpy as np
from dataclasses import dataclass, field

from src.memory.tiered.procedural import Procedure, refine as refine_procedures

ARCHIVE_THRESHOLD = 0.1
DEDUP_THRESHOLD = 0.92
RECALLED_DECAY = 0.9
NEVER_RECALLED_DECAY = 0.95
BLACKLIST_RECALLS = 5
SALIENCE_CAP = 0.05
PROMOTE_MIN_SESSIONS = 3


@dataclass
class ConsolidationFact:
    id: str
    text: str
    vec: list[float]
    confidence: float = 0.5
    uses: int = 0
    success_uses: int = 0
    recalls: int = 0                       # times auto-recalled
    archived: bool = False
    salience: float = 0.5
    session_ids: tuple[str, ...] = ()
    evidence_present: tuple[str, ...] = ()
    evidence_required: tuple[str, ...] = ()


@dataclass
class ConsolidationReport:
    clusters: list[list[ConsolidationFact]] = field(default_factory=list)
    canonical: dict = field(default_factory=dict)          # cluster index -> canonical fact id
    strengthened: list[str] = field(default_factory=list)
    decayed: list[str] = field(default_factory=list)
    archived: list[str] = field(default_factory=list)
    blacklisted: list[str] = field(default_factory=list)
    promoted: list[str] = field(default_factory=list)      # fact ids promoted episodic->semantic
    procedures: list[Procedure] = field(default_factory=list)
    verification_gaps: dict = field(default_factory=dict)  # fact id -> missing evidence list
    salience_updated: list[str] = field(default_factory=list)


# ── stage 1 ──────────────────────────────────────────────────────────────────
def stage1_cluster_near_dups(facts: list[ConsolidationFact], thr: float = DEDUP_THRESHOLD) -> list[list[ConsolidationFact]]:
    """Cluster near-duplicates using a precomputed N×N cosine similarity matrix (BLAS C ops)."""
    if not facts:
        return []
    max_dim = max(len(f.vec) for f in facts)
    rows = [list(f.vec) + [0.0] * (max_dim - len(f.vec)) for f in facts]
    mat = np.array(rows, dtype=np.float32)
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms = np.where(norms == 0.0, 1.0, norms)
    mat_norm = mat / norms
    sim: np.ndarray = mat_norm @ mat_norm.T  # N×N cosine similarities

    clusters: list[list[ConsolidationFact]] = []
    rep_indices: list[int] = []  # original row index of each cluster's first member

    for i, f in enumerate(facts):
        placed = False
        for ci, rep_i in enumerate(rep_indices):
            if float(sim[i, rep_i]) >= thr:
                clusters[ci].append(f)
                placed = True
                break
        if not placed:
            clusters.append([f])
            rep_indices.append(i)
    return clusters


# ── stage 2 ──────────────────────────────────────────────────────────────────
def stage2_canonicalize(cluster: list[ConsolidationFact], llm: Callable[[list[str]], str] | None = None) -> ConsolidationFact:
    """Pick the canonical fact by majority text vote; ties (ambiguous) optionally broken by `llm`."""
    counts: dict[str, int] = {}
    for f in cluster:
        counts[f.text] = counts.get(f.text, 0) + 1
    top = max(counts.values())
    winners = [t for t, c in counts.items() if c == top]
    if len(winners) == 1 or llm is None:
        winning_text = winners[0]
    else:
        winning_text = llm([f.text for f in cluster])
    for f in cluster:
        if f.text == winning_text:
            return f
    return cluster[0]


# ── stage 3 ──────────────────────────────────────────────────────────────────
def stage3_strengthen(f: ConsolidationFact) -> ConsolidationFact:
    if f.uses > 0 and f.success_uses > 0:
        f.confidence = min(f.confidence + (f.success_uses / f.uses) * 0.3, 1.0)
    return f


# ── stage 4 ──────────────────────────────────────────────────────────────────
def stage4_decay(f: ConsolidationFact, periods: int) -> ConsolidationFact:
    if f.uses == 0:
        rate = RECALLED_DECAY if f.recalls > 0 else NEVER_RECALLED_DECAY
        f.confidence *= rate ** periods
    if f.confidence < ARCHIVE_THRESHOLD:
        f.archived = True
    return f


# ── stage 5 ──────────────────────────────────────────────────────────────────
def stage5_blacklisted(f: ConsolidationFact) -> bool:
    return f.recalls >= BLACKLIST_RECALLS and f.uses == 0


# ── stage 8 ──────────────────────────────────────────────────────────────────
def stage8_verification_gap(f: ConsolidationFact) -> list[str]:
    return [e for e in f.evidence_required if e not in f.evidence_present]


# ── stage 9 ──────────────────────────────────────────────────────────────────
def stage9_recompute_salience(f: ConsolidationFact, target: float, cap: float = SALIENCE_CAP) -> ConsolidationFact:
    delta = target - f.salience
    f.salience += max(-cap, min(cap, delta))
    return f


# ── orchestrator ─────────────────────────────────────────────────────────────
def run_consolidation(
    facts: list[ConsolidationFact],
    *,
    llm: Callable[[list[str]], str] | None = None,
    decay_periods: int = 1,
    step_traces: Iterable[tuple[str, list[str]]] | None = None,
    salience_target_fn: Callable[[ConsolidationFact], float] | None = None,
) -> ConsolidationReport:
    rep = ConsolidationReport()

    # 1 + 2
    rep.clusters = stage1_cluster_near_dups(facts)
    for i, cl in enumerate(rep.clusters):
        rep.canonical[i] = stage2_canonicalize(cl, llm).id
        # 6: promote clusters whose members span >= 3 distinct sessions
        sessions = set()
        for f in cl:
            sessions |= set(f.session_ids)
        if len(sessions) >= PROMOTE_MIN_SESSIONS:
            rep.promoted.append(rep.canonical[i])

    for f in facts:
        before = f.confidence
        stage3_strengthen(f)
        if f.confidence > before:
            rep.strengthened.append(f.id)
        stage4_decay(f, decay_periods)
        if f.uses == 0:
            rep.decayed.append(f.id)
        if f.archived:
            rep.archived.append(f.id)
        if stage5_blacklisted(f):
            rep.blacklisted.append(f.id)
        gap = stage8_verification_gap(f)
        if gap:
            rep.verification_gaps[f.id] = gap
        target = salience_target_fn(f) if salience_target_fn else (f.success_uses / f.uses if f.uses else f.salience)
        stage9_recompute_salience(f, target)
        rep.salience_updated.append(f.id)

    # 7
    if step_traces is not None:
        rep.procedures = refine_procedures(step_traces)

    return rep
