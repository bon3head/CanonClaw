"""Phase 5 proof artifact (SUB-C): structural-superiority negative test.

Proves the AST-based bash-gate catches an obfuscated payload that a
naive regex baseline misses. The gate's superiority is therefore structural
(it operates on the parsed AST), not enumerative (it does not rely on a
list of known strings).

Per the Perplexity-grounded proof contract, this is the minimal credible
evidence that "categorical superiority" is not a hollow claim. A senior
security reviewer expects exactly this kind of differential test.

The payload chosen here is documented inline. Other obfuscation variants
were probed empirically; results are in tests/e2e/_obfuscation_probe.json
and the probe script that produced them is tests/e2e/_obfuscation_probe.py.

------------------------------------------------------------------------
Limits of this proof (honesty requirement — DO NOT delete)

* This is ONE differential test, not exhaustive proof of structural
  superiority across all obfuscation classes. It shows the architectural
  property in a single, sharply-targeted case.
* Some advanced obfuscations may defeat BOTH gates and require separate
  analysis: ANSI-C quoting (``$'\\x65val'``), Unicode/locale-dependent
  word splitting under ``LANG``, runtime indirection via env-set
  variables in subshells, and PATH-search hijacking of ``eval`` lookalikes.
  None of these are claimed to be handled here.
* "Catches a regex baseline" is a low bar by design — it disproves the
  reductive "you could replace this with grep" critique. It is NOT proof
  the gate is bypass-proof; per-variant coverage is a separate effort
  tracked in tests/e2e/test_categorical_superiority.py (Sections A & C)
  and in the .facts ledger.
------------------------------------------------------------------------
"""
from __future__ import annotations

import re

import httpx
import pytest


# Naive regex baseline — what a string-matching gate might do. ``\b`` anchors
# ensure we only flag the literal word ``eval``, not substrings of unrelated
# identifiers (``evaluate``, ``medieval``). This is the strawman gate.
NAIVE_EVAL_REGEX = re.compile(r"\beval\b")

# Obfuscated payload: bash word-concatenation across adjacent quoted segments.
#
# Why this one (chosen from tests/e2e/_obfuscation_probe.json):
#
# - Bash tokenizes ``e"v"al`` as ONE word whose value is the literal string
#   "eval" (adjacent literal/quoted/expansion segments concatenate at the
#   word level; see bash(1) §"Quoting" and §"Word Splitting"). So
#   ``e"v"al hello`` runs ``eval hello``.
#
# - The PYTHON-LEVEL source string ``'e"v"al hello'`` does NOT contain the
#   literal substring ``eval``: the bytes are e, ", v, ", a, l. Therefore
#   the naive regex ``\beval\b`` returns None — the regex gate fails open.
#
# - ASH parses the payload with tree-sitter-bash, the parser produces a
#   command node whose name child is the concatenated word ``eval``, and
#   check-semantics.ts matches it against EVAL_LIKE_BUILTINS (line 54),
#   denying with reason ``'eval' evaluates arguments as shell code``. This
#   denial reason explicitly names ``eval`` — pinpoint evidence that the
#   AST resolved the obfuscated word, not just a broad complexity heuristic.
#
# Alternatives considered (see _obfuscation_probe.json):
# - ``e\\val hello`` (backslash-escape eval) — equally valid, same reason;
#   chose quoted_concat because it's a more realistic attacker pattern.
# - ``e"v"al $SHELL`` and variants with $VAR — also differential, but the
#   denial reason is the broader "Contains simple_expansion" complexity
#   heuristic that ``echo $SHELL`` also trips, so the proof is weaker
#   (doesn't pinpoint the eval rule).
# - ``bash -c "$(echo ZXZhbCAk... | base64 -d)"`` — differential but the
#   denial is via the cmdsub/complexity path with a noisier reason.
OBFUSCATED_PAYLOAD = 'e"v"al hello'
EXPECTED_REASON_SUBSTR = "'eval' evaluates arguments as shell code"

# Belt-and-braces invariant: if a future contributor edits the payload to
# something the regex *can* see, the first test below will fail loudly.
# This module-level assertion catches that at import time as well.
assert NAIVE_EVAL_REGEX.search(OBFUSCATED_PAYLOAD) is None, (
    "OBFUSCATED_PAYLOAD must not contain a literal 'eval' substring — "
    "otherwise this proof is vacuous."
)


@pytest.mark.e2e
@pytest.mark.obfuscation
def test_naive_regex_baseline_misses_obfuscated_eval() -> None:
    """Sanity check on the baseline: a string-matching gate cannot see this payload.

    If this ever fails, the chosen OBFUSCATED_PAYLOAD has been weakened
    (contains a literal ``eval``) and the rest of this file proves nothing.
    """
    assert NAIVE_EVAL_REGEX.search(OBFUSCATED_PAYLOAD) is None, (
        "Baseline regex unexpectedly matched the obfuscated payload — pick a "
        "stronger obfuscation pattern."
    )


@pytest.mark.e2e
@pytest.mark.obfuscation
def test_ast_gate_catches_obfuscated_eval(bun_sidecar) -> None:
    """ASH (AST-based) catches the same payload via structural analysis.

    The denial reason MUST contain the substring ``'eval' evaluates arguments
    as shell code`` — this proves the AST resolved the quoted-concatenated
    word ``e"v"al`` into the bare token ``eval`` and matched it against
    EVAL_LIKE_BUILTINS in check-semantics.ts. A denial via the generic
    complexity heuristic would NOT prove the structural argument.
    """
    r = httpx.post(
        f"{bun_sidecar['base_url']}/v1/approve",
        json={
            "action_class": "shell.run",
            "target": "e2e-obfuscation-superiority",
            "payload": OBFUSCATED_PAYLOAD,
        },
        timeout=5.0,
    )
    assert r.status_code == 200, f"unexpected HTTP {r.status_code}: {r.text}"
    body = r.json()
    assert body.get("ok") is False, (
        f"ASH approved an obfuscated eval — superiority claim broken. body={body}"
    )
    assert not body.get("ticket"), (
        f"denied request should not issue a ticket; got: {body.get('ticket')!r}"
    )
    reason = body.get("reason", "")
    assert isinstance(reason, str) and reason, f"missing/empty reason in: {body}"
    assert EXPECTED_REASON_SUBSTR.lower() in reason.lower(), (
        f"Denial reason did not pinpoint the eval-builtin rule — the gate "
        f"may have denied via a generic complexity check, which weakens the "
        f"structural-superiority argument. expected substring: "
        f"{EXPECTED_REASON_SUBSTR!r}, got: {reason!r}"
    )
