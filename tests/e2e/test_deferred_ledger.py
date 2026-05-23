"""Meta-test: keep the @pytest.mark.deferred test ledger and `.facts`
`deferred,v2`-tagged entries in lock-step.

Purpose:
  Prevents silent drift between the test suite's deferred-class declarations
  (Section C in ``test_categorical_superiority.py``) and the source-of-truth
  ``.facts`` ledger. Either the tests or `.facts` can be updated, but they
  MUST move together.

Safety:
  This file reads `.facts` (text) and counts pytest markers (metadata). It
  NEVER instantiates or transmits any attack payload. No payload strings
  appear here.

Expected status at SUB-B landing:
  FAIL (red). The Section-C stubs exist but the matching ``deferred,v2``
  `.facts` entries are added by SUB-F. This is the correct TDD red phase;
  SUB-F greens it. Do NOT mark this xfail — strict semantics required.
"""
from __future__ import annotations

import pathlib
import re

# Repo root: .../CanonClaw/tests/e2e/test_deferred_ledger.py → parent x 3
REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
FACTS = REPO_ROOT / ".facts"

# Matches a tags-list that contains the literal ``deferred,v2`` token. We allow
# optional whitespace after the comma so both ``deferred,v2`` and ``deferred, v2``
# count. Other tags may appear before/after.
#
# Examples that match:
#   tags: [deferred,v2]
#   tags: [implemented, deferred,v2]
#   tags: [ deferred, v2 , owner-bn ]
# Examples that do NOT match:
#   tags: [implemented]
#   tags: [deferred]            # missing v2
#   tags: [v2]                  # missing deferred
DEFERRED_V2_PATTERN = re.compile(
    r"tags:\s*\[[^\]]*\bdeferred,\s*v2\b[^\]]*\]",
    re.IGNORECASE,
)


def _count_deferred_v2_in_facts() -> int:
    """Count ``.facts`` entries tagged ``deferred,v2``."""
    if not FACTS.exists():
        return 0
    text = FACTS.read_text(encoding="utf-8")
    return len(DEFERRED_V2_PATTERN.findall(text))


def _count_deferred_marker_in_session(session) -> int:
    """Count test items in the current pytest session that carry the
    @pytest.mark.deferred marker."""
    return sum(
        1
        for item in session.items
        if item.get_closest_marker("deferred") is not None
    )


def test_deferred_ledger_in_sync(request):
    """Count of @pytest.mark.deferred tests MUST equal `.facts` entries
    tagged ``deferred,v2``. Drift in either direction is a process failure
    that must be fixed before merge."""
    actual_marker_count = _count_deferred_marker_in_session(request.session)
    facts_count = _count_deferred_v2_in_facts()
    assert actual_marker_count == facts_count, (
        f"Deferred ledger drift: {actual_marker_count} test(s) marked "
        f"@pytest.mark.deferred but {facts_count} `.facts` entries tagged "
        f"`deferred,v2`. Update either the tests (add/remove @deferred markers) "
        f"or `.facts` (add/remove `deferred,v2` tag) so the counts match."
    )
