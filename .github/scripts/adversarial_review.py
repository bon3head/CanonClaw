#!/usr/bin/env python3
"""Solo Dev OS (ADR-0001) adversarial PR reviewer — Stage 3.

Sends ONLY the PR diff text to a free Groq model with an adversarial, codebase-specific
system prompt. Never imports/executes anything from the diff. Codebase invariants are
injected verbatim from docs/ARCHITECTURE.md + AGENTIC_CONTRACT.md so `architectural_drift`
is meaningful for THIS repo (not generic noise) — Amendment 2b.

Exit 1 (BLOCK) on: verdict==BLOCK, or any finding whose `type` is in --hard-fail.
Exit 0 otherwise. Groq/network/parse errors fail SOFT (exit 0) with an advisory note —
the deterministic protected-zone gate in the workflow already hard-blocks the critical paths.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

MODEL = "llama-3.3-70b-versatile"  # free on Groq; matches the inference port's free tier
DIFF_BUDGET = 14000  # chars of diff sent to the model
REVIEW_OUT = "/tmp/review_output.md"


def read_text(path: str, limit: int = 6000) -> str:
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            return fh.read()[:limit]
    except OSError:
        return ""


def load_invariants() -> str:
    """Pull the invariant/out-of-scope sections from the repo's own law."""
    arch = read_text("docs/ARCHITECTURE.md")
    contract = read_text("AGENTIC_CONTRACT.md")
    chunks = []
    if arch:
        chunks.append("# docs/ARCHITECTURE.md (invariants + out-of-scope)\n" + arch)
    if contract:
        chunks.append("# AGENTIC_CONTRACT.md\n" + contract)
    return "\n\n".join(chunks) if chunks else "(invariant docs not found in checkout)"


SYSTEM_PROMPT = """You are a HOSTILE senior security + architecture reviewer for the project \
"{project}". You are reviewing a unified git diff written by an AI agent. Your job is NOT to \
praise or approve — it is to ATTACK the change and find defects.

Find: hallucinated/nonexistent imports, undefined references, hallucinated method/API calls, \
deleted tests, hardcoded secrets, TODO/FIXME shipped to production, logic deadlocks, TOCTOU \
windows, silent data loss, and tests that pass without testing behavior.

CODEBASE-SPECIFIC architectural drift for THIS repo — treat these as BLOCK-severity:
- An LLM/network/inference call added under a domain layer (paths matching src/**/domain/** \
or src/ash*/domain/**). The domain must stay pure; LLM calls belong in infrastructure.
- A hardcoded provider/model id (e.g. "groq/llama-3.3-70b", "gemini-...", "openrouter/...") \
instead of a LiteLLM GROUP ALIAS (free-coder | free-chat | free-util | free-any).
- Any edit to a protected zone (.facts, .facts.staging, .claude/hooks/**, \
.github/workflows/promote-facts.yml, tdd-guard) — these are CI-bot / enforcement territory.

The repo's own invariants follow; honor them when judging drift:
---
{invariants}
---

Return ONLY one JSON object, no prose, of the exact shape:
{{"findings":[{{"severity":"BLOCK|WARN","type":"<snake_case_type>","file":"<path|null>",\
"line":<int|null>,"desc":"<one sentence>"}}],"verdict":"PASS|SOFT_STEER|BLOCK"}}
verdict=BLOCK if any finding has severity BLOCK; SOFT_STEER if only WARN findings; else PASS."""


def call_groq(system: str, diff: str) -> str:
    from groq import Groq  # imported lazily so a missing dep fails soft

    keys = [os.environ.get(k) for k in ("GROQ_API_KEY", "GROQ_API_KEY_2", "GROQ_API_KEY_3")]
    keys = [k for k in keys if k]
    if not keys:
        raise RuntimeError("no GROQ_API_KEY* in environment")
    last_err: Exception | None = None
    for key in keys:  # rotate on failure (LiteLLM-style, but CI has no proxy)
        try:
            client = Groq(api_key=key)
            resp = client.chat.completions.create(
                model=MODEL,
                temperature=0,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": "Review this diff:\n\n" + diff},
                ],
            )
            return resp.choices[0].message.content or ""
        except Exception as exc:  # noqa: BLE001 — rotate to next key
            last_err = exc
    raise RuntimeError(f"all Groq keys failed: {last_err}")


def parse_verdict(raw: str) -> dict:
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if not match:
        raise ValueError("no JSON object in model response")
    return json.loads(match.group(0))


def render(result: dict) -> str:
    lines = ["## 🤖 Adversarial AI Review (Groq)", ""]
    findings = result.get("findings", [])
    if not findings:
        lines.append("No findings. ✅")
    for f in findings:
        icon = "⛔" if f.get("severity") == "BLOCK" else "⚠️"
        loc = f.get("file") or "?"
        if f.get("line"):
            loc += f":{f['line']}"
        lines.append(f"- {icon} **{f.get('type','?')}** ({loc}) — {f.get('desc','')}")
    lines += ["", f"**Verdict:** `{result.get('verdict','?')}`", "",
              "_Soft steers are advisory; reply `/ack: <reason>` to proceed. "
              "Hard-fail findings block the merge._"]
    return "\n".join(lines)


def write_out(body: str) -> None:
    try:
        with open(REVIEW_OUT, "w", encoding="utf-8") as fh:
            fh.write(body)
    except OSError:
        pass


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--diff", required=True)
    ap.add_argument("--project-name", default="repo")
    ap.add_argument("--hard-fail", default="")
    ap.add_argument("--soft-warn", default="")
    args = ap.parse_args()

    hard = {t.strip() for t in args.hard_fail.split(",") if t.strip()}
    diff = read_text(args.diff, DIFF_BUDGET)
    if not diff.strip():
        write_out("## 🤖 Adversarial AI Review\n\nEmpty diff — nothing to review. ✅")
        return 0

    system = SYSTEM_PROMPT.format(project=args.project_name, invariants=load_invariants())

    try:
        result = parse_verdict(call_groq(system, diff))
    except Exception as exc:  # noqa: BLE001 — fail SOFT; deterministic gate covers criticals
        write_out(
            "## 🤖 Adversarial AI Review\n\n"
            f"⚠️ Reviewer unavailable ({exc}). Skipped (non-blocking). The deterministic "
            "protected-zone gate still applies."
        )
        return 0

    write_out(render(result))

    findings = result.get("findings", [])
    blocked = result.get("verdict") == "BLOCK" or any(
        f.get("severity") == "BLOCK" or f.get("type") in hard for f in findings
    )
    if blocked:
        print("Adversarial review: BLOCK")
        return 1
    print("Adversarial review: PASS/SOFT_STEER")
    return 0


if __name__ == "__main__":
    sys.exit(main())
