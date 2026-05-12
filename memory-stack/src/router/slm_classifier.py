"""SLMRouter — a tiny rule-based router that maps a user message to a LiteLLM
tier + a retrieval mode, mirroring the manifold tiers in `stack/pipelines/pipe-fixed.py`.

Sixteen cheap heuristics run in priority order; an optional `tiebreak` callable
(in production: a one-shot zero-shot label from the `Fast` tier) is consulted
only when no strong heuristic fires.  Output `RouteDecision.mode` is one of
{fast, auto, expert, heavy, code_heavy} — the keys of pipe-fixed's MODE_CONFIG.
"""
from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass

_URL = re.compile(r"https?://|www\.")
_FENCE = re.compile(r"```")
_CODE_WORD = re.compile(r"\b(def |function |class |import |const |#include)\b")
_BUG = re.compile(r"\b(fix (this |the )?bug|stack trace|traceback|error:|exception|segfault|panic)\b", re.I)
_REFACTOR = re.compile(r"\b(refactor|optimize|optimise|profile|debug)\b", re.I)
_REASON = re.compile(r"\b(prove|derive|think step by step|reason through|why does|why is|theorem|proof)\b", re.I)
_SEARCH = re.compile(r"\b(search|google|latest|news|current|today|recent|look up)\b", re.I)
_SUMMARY = re.compile(r"\b(summari[sz]e|summary|tl;?dr|recap)\b", re.I)
_TRANSLATE = re.compile(r"\b(translate|translation)\b", re.I)
_EXPLAIN = re.compile(r"\b(explain|how (does|do|to)|walk me through|describe)\b", re.I)
_COMPARE = re.compile(r"\b(compare|versus|vs\.?|difference between|pros and cons)\b", re.I)
_SHORT_FACT = re.compile(r"^\s*(what|who|when|where|which)\b.{0,60}\??\s*$", re.I)


@dataclass
class RouteDecision:
    intent: str
    tier: str   # Fast | Code-Fast | Expert | Heavy | Code-Heavy
    mode: str   # fast | auto | expert | heavy | code_heavy


def _looks_like_code(m: str) -> bool:
    return bool(_FENCE.search(m) or _CODE_WORD.search(m))


class SLMRouter:
    def __init__(self, tiebreak: Callable[[str], str] | None = None):
        self.tiebreak = tiebreak

    def classify(self, message: str) -> RouteDecision:
        m = message.strip()
        low = m.lower()
        is_code = _looks_like_code(m)

        # ── strong, unambiguous heuristics first ────────────────────────────
        if is_code and (_BUG.search(low) or _REFACTOR.search(low) or _FENCE.search(m)):
            return RouteDecision("code.fix", "Code-Heavy", "code_heavy")
        if _BUG.search(low):
            return RouteDecision("code.fix", "Code-Heavy", "code_heavy")
        if _REFACTOR.search(low):
            return RouteDecision("code.refactor", "Code-Heavy", "code_heavy")
        if is_code:
            return RouteDecision("code.write", "Code-Fast", "fast")
        if _REASON.search(low):
            return RouteDecision("reason", "Heavy", "heavy")
        if _SEARCH.search(low):
            return RouteDecision("web.search", "Expert", "heavy")
        if _SUMMARY.search(low):
            return RouteDecision("summarize", "Fast", "fast")
        if _TRANSLATE.search(low):
            return RouteDecision("translate", "Fast", "fast")
        if _COMPARE.search(low):
            return RouteDecision("compare", "Expert", "expert")
        if _EXPLAIN.search(low):
            return RouteDecision("explain", "Expert", "expert")
        if _SHORT_FACT.match(m) and len(m) <= 80:
            return RouteDecision("fact.short", "Fast", "fast")
        if _URL.search(m):
            return RouteDecision("web.url", "Expert", "expert")
        if len(m) > 800:
            return RouteDecision("longform", "Heavy", "heavy")
        if len(m.split()) > 200:
            return RouteDecision("longctx", "Expert", "expert")

        # ── nothing strong fired → optional tiny-model tiebreaker ───────────
        if self.tiebreak is not None:
            tier = self.tiebreak(message)
            mode = {"Fast": "fast", "Code-Fast": "fast", "Expert": "expert",
                    "Heavy": "heavy", "Code-Heavy": "code_heavy"}.get(tier, "expert")
            return RouteDecision("tiebreak", tier, mode)

        return RouteDecision("default", "Expert", "expert")
