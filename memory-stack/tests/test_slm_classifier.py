"""TDD: SLMRouter — heuristic intent → (tier, retrieval mode) classification + optional tiebreaker."""
import pytest

from src.router.slm_classifier import RouteDecision, SLMRouter

r = SLMRouter()


@pytest.mark.parametrize("msg, tier", [
    ("```python\ndef f(): pass\n```",           "Code-Heavy"),   # fenced code
    ("write a function that reverses a list",   "Code-Fast"),    # 'function' but light
    ("fix this bug: TypeError in auth.py",      "Code-Heavy"),   # bug / error
    ("here's a stack trace:\nTraceback ...",    "Code-Heavy"),   # traceback
    ("refactor and optimize this module",       "Code-Heavy"),   # refactor/optimize
    ("what is the capital of France?",          "Fast"),         # short factual
    ("summarize this for me",                   "Fast"),         # summarize
    ("tl;dr please",                            "Fast"),         # tldr
    ("translate this to Spanish",               "Fast"),         # translate
    ("prove that sqrt(2) is irrational",        "Heavy"),        # prove
    ("think step by step and derive the answer","Heavy"),        # think/derive
    ("why does entropy always increase?",       "Heavy"),        # why (reasoning)
    ("search for the latest news on fusion",    "Expert"),       # search/latest -> web
    ("explain how transformers work",           "Expert"),       # explain
    ("compare Postgres vs MySQL for OLTP",      "Expert"),       # compare/vs
])
def test_each_heuristic_routes_as_expected(msg, tier):
    assert r.classify(msg).tier == tier


def test_decision_carries_intent_and_mode():
    d = r.classify("search for the latest papers on agents")
    assert isinstance(d, RouteDecision)
    assert d.intent  # non-empty label
    assert d.mode in {"fast", "auto", "expert", "heavy", "code_heavy"}


def test_web_intent_uses_a_web_heavy_retrieval_mode():
    assert r.classify("search the web for python 3.14 release notes").mode in {"heavy", "expert"}


def test_default_falls_back_to_expert():
    assert r.classify("ramble about something unclassifiable goes here ok").tier == "Expert"


def test_tiebreaker_hook_is_consulted_for_ambiguous_input():
    calls = []
    def tb(message):
        calls.append(message)
        return "Heavy"
    rr = SLMRouter(tiebreak=tb)
    # an ambiguous one-word message that no strong heuristic claims
    d = rr.classify("hmm")
    assert d.tier == "Heavy"
    assert calls == ["hmm"]


def test_tiebreaker_not_called_when_a_strong_heuristic_fires():
    calls = []
    rr = SLMRouter(tiebreak=lambda m: calls.append(m) or "Fast")
    rr.classify("```js\nfunction x(){}\n```")  # clearly Code-Heavy
    assert calls == []
