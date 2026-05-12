"""Intelligent-decay utility scoring.

S(Mi) = alpha*R + beta*E + gamma*U      (Memory-Context, arXiv 2509.25250)
  R = e^(-lambda * dt)                   exponential recency
  E = cosine(v_i, v_task)                semantic relevance (caller supplies the cosine)
  U in {0..N}                            discrete human utility (0=forget,1=neutral,N=retain)

half_life_recency(dt, t_half) = exp(-ln2/t_half * dt)   (ElephantBroker half-life variant)

policy(score, keep_thr, distill_thr): score >= keep_thr -> KEEP;
  distill_thr <= score < keep_thr -> DISTILL (summarise into semantic store); else FORGET.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from enum import Enum

# ElephantBroker profile presets for the recency half-life, in SECONDS.
HALF_LIFE_PRESETS: dict[str, int] = {
    "fast": 12 * 3600,
    "coding": 24 * 3600,
    "managerial": 72 * 3600,
    "research": 168 * 3600,
    "personal": 720 * 3600,
}


class DecayAction(Enum):
    KEEP = "keep"
    DISTILL = "distill"
    FORGET = "forget"


@dataclass(frozen=True)
class UtilityScore:
    alpha: float
    beta: float
    gamma: float
    lam: float  # lambda decay-rate constant for exponential recency, per second

    def recency(self, dt_seconds: float) -> float:
        return math.exp(-self.lam * dt_seconds)

    def score(self, dt_seconds: float, sim: float, user_u: float) -> float:
        return self.alpha * self.recency(dt_seconds) + self.beta * sim + self.gamma * user_u


def half_life_recency(dt_seconds: float, t_half_seconds: float) -> float:
    if t_half_seconds <= 0:
        raise ValueError("t_half_seconds must be positive")
    return math.exp(-math.log(2) / t_half_seconds * dt_seconds)


def policy(score: float, keep_thr: float, distill_thr: float) -> DecayAction:
    if keep_thr < distill_thr:
        raise ValueError("keep_thr must be >= distill_thr")
    if score >= keep_thr:
        return DecayAction.KEEP
    if score >= distill_thr:
        return DecayAction.DISTILL
    return DecayAction.FORGET
