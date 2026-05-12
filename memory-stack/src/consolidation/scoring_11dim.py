"""ElephantBroker — 11-dimension competitive scoring + budget-constrained greedy assembly.

Eight *independent* dimensions are scored per candidate in pass 1; three
*interaction-dependent* penalty dimensions (redundancy, contradiction, token_cost)
are recomputed in pass 2 against the already-selected set and the remaining token
budget.  Mandatory items are pre-allocated unconditionally; the rest are sorted
by their pass-1 sum and greedily filled while their pass-2-adjusted score stays
positive and they fit the budget (the (1 − 1/e) submodular guarantee in the paper).
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

# pass-1 (independent) dims, then the three pass-2 (penalty) dims — 11 total.
_INDEPENDENT = (
    "turn_rel", "goal_session", "goal_global", "recency",
    "success_prior", "confidence", "evidence", "novelty",
)
_PENALTY = ("redundancy", "contradiction", "token_cost")
DIM_NAMES = _INDEPENDENT + _PENALTY


@dataclass
class Candidate:
    id: str
    tokens: int
    turn_rel: float = 0.0
    goal_session: float = 0.0
    goal_global: float = 0.0
    recency: float = 0.0
    success_prior: float = 0.0
    confidence: float = 0.0
    evidence: float = 0.0
    novelty: float = 0.0


_ZeroFn: Callable = lambda c, selected: 0.0


class Scorer:
    def __init__(self, weights: dict[str, float]):
        missing = set(DIM_NAMES) - set(weights)
        if missing:
            raise ValueError(f"missing weights for dimensions: {sorted(missing)}")
        self.w = dict(weights)

    def pass1_score(self, c: Candidate) -> float:
        return sum(self.w[d] * getattr(c, d) for d in _INDEPENDENT)

    def _pass2_penalty(self, c: Candidate, selected: list[Candidate], remaining_budget: int,
                       redundancy_fn: Callable, contradiction_fn: Callable) -> float:
        red = redundancy_fn(c, selected)
        con = contradiction_fn(c, selected)
        tok = c.tokens / remaining_budget if remaining_budget > 0 else 1.0
        return self.w["redundancy"] * red + self.w["contradiction"] * con + self.w["token_cost"] * tok

    def assemble(self, candidates: list[Candidate], token_budget: int,
                 mandatory: list[Candidate] | None = None,
                 redundancy_fn: Callable | None = None,
                 contradiction_fn: Callable | None = None) -> list[Candidate]:
        redundancy_fn = redundancy_fn or _ZeroFn
        contradiction_fn = contradiction_fn or _ZeroFn
        mandatory = list(mandatory or [])

        selected: list[Candidate] = list(mandatory)
        remaining = token_budget - sum(c.tokens for c in mandatory)

        for c in sorted(candidates, key=self.pass1_score, reverse=True):
            if remaining <= 0 or c.tokens > remaining:
                continue
            adjusted = self.pass1_score(c) - self._pass2_penalty(
                c, selected, remaining, redundancy_fn, contradiction_fn
            )
            if adjusted <= 0:
                continue
            selected.append(c)
            remaining -= c.tokens
        return selected
