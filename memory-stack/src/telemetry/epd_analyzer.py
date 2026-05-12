"""DEPTEX — Execution Path Dominance ("Depscore"), arXiv 2605.00179.

EPD = W_entry * alpha^d   models "path friction": exploitation probability decays
geometrically with the number of execution hops d from the asset entry point to
the vulnerable sink.  W_entry weights exposure (e.g. 1.0 public API, 0.1 internal
task).  If a sanitization check is verified, EPD is strictly forced to 0.0.
"""
from __future__ import annotations

from collections import deque

ATTENUATION = 0.85


def epd(w_entry: float, depth: int, alpha: float = ATTENUATION, sanitized: bool = False) -> float:
    if sanitized:
        return 0.0
    return w_entry * (alpha ** depth)


def score_path(graph: dict, entry, sink, w_entry: float = 1.0, alpha: float = ATTENUATION,
               sanitized: bool = False) -> float:
    """BFS shortest hop count entry->sink, then EPD over that depth. No path -> 0.0."""
    if entry == sink:
        return epd(w_entry, 0, alpha, sanitized)
    seen = {entry}
    q = deque([(entry, 0)])
    while q:
        node, d = q.popleft()
        for nxt in graph.get(node, []):
            if nxt == sink:
                return epd(w_entry, d + 1, alpha, sanitized)
            if nxt not in seen:
                seen.add(nxt)
                q.append((nxt, d + 1))
    return 0.0
