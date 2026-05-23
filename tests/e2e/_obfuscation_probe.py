"""Empirical probe for obfuscation candidates (SUB-C).

Boots the Bun sidecar exactly the way conftest.bun_sidecar does, sends each
candidate obfuscated-eval payload, and records (regex_baseline_match, ok,
reason) per candidate. Writes a JSON record to _obfuscation_probe.json next
to this file.

Run from repo root:
    python tests/e2e/_obfuscation_probe.py
or with uv from stack/ai-hub-manager:
    uv run python ../../tests/e2e/_obfuscation_probe.py

This is a one-shot script, not a pytest fixture — the probe runs ONCE, the
selected payload is then baked into test_obfuscation_superiority.py.

The probe is split into two groups so the test author can see which AST
property is doing the work:

* ``with_var``   — argv contains ``$SHELL`` (a simple_expansion). These
                   trigger the broad "Contains simple_expansion" complexity
                   reason — the gate also denies ``echo $SHELL`` for the
                   same reason, so the denial does NOT pinpoint ``eval``.

* ``with_literal`` — argv contains only a literal word. These exercise the
                     ``EVAL_LIKE_BUILTINS`` set in check-semantics.ts
                     directly: the denial reason explicitly names ``eval``,
                     proving the AST resolved the obfuscated word to the
                     bare token ``eval``. **This is the strongest
                     structural argument** and what SUB-C uses.
"""
from __future__ import annotations

import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

import httpx


HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parent.parent
SIDECAR_TS = REPO_ROOT / "src" / "ash-core" / "bridge" / "sidecar.ts"
OUT = HERE / "_obfuscation_probe.json"

NAIVE_EVAL_REGEX = re.compile(r"\beval\b")

CANDIDATES: dict[str, dict[str, str]] = {
    # Group 1: original candidate list — argv has $SHELL (simple_expansion).
    # The denial is structural but the *reason* is the broad complexity
    # check ("Contains simple_expansion"), not the eval-builtin rule.
    "with_var": {
        "canonical":       "eval $SHELL",
        "escaped":         "e\\val $SHELL",
        "quoted_concat":   'e"v"al $SHELL',
        "base64_bash_c":   'bash -c "$(echo ZXZhbCAkU0hFTEw= | base64 -d)"',
        "var_indirection": "e=eval; $e $SHELL",
        "alias":           "alias x=eval; x $SHELL",
        "unicode":         "evàl $SHELL",
    },
    # Group 2: literal-arg variants — argv has no expansion. The denial
    # reason explicitly names 'eval' (or 'source'), which is the cleanest
    # demonstration that the AST resolved the obfuscated word to the bare
    # eval token. This is what SUB-C's test asserts against.
    "with_literal": {
        "eval_quoted_literal":  'e"v"al hello',
        "eval_escaped_literal": "e\\val hello",
        "source_concat":        's"o"urce /tmp/x',
        "echo_shell_control":   "echo $SHELL",          # control: not eval
        "echo_literal_control": "echo hello",            # control: safe
    },
}


def _allocate_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _drain(stream, sink: list[str]) -> None:
    try:
        for line in iter(stream.readline, ""):
            sink.append(line)
    finally:
        try:
            stream.close()
        except Exception:
            pass


def _wait_tcp(port: int, proc: subprocess.Popen, deadline_s: float = 15.0) -> None:
    end = time.monotonic() + deadline_s
    while time.monotonic() < end:
        if proc.poll() is not None:
            raise RuntimeError(f"sidecar exited early: rc={proc.returncode}")
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                return
        except OSError:
            time.sleep(0.2)
    raise RuntimeError(f"sidecar did not bind 127.0.0.1:{port} in {deadline_s}s")


def _wait_health(base_url: str, proc: subprocess.Popen, deadline_s: float = 15.0) -> None:
    end = time.monotonic() + deadline_s
    while time.monotonic() < end:
        if proc.poll() is not None:
            raise RuntimeError(f"sidecar exited early: rc={proc.returncode}")
        try:
            r = httpx.get(f"{base_url}/v1/health", timeout=1.0)
            if 200 <= r.status_code < 300:
                return
        except httpx.RequestError:
            pass
        time.sleep(0.2)
    raise RuntimeError("sidecar /v1/health timeout")


def _probe_one(base_url: str, payload: str) -> dict:
    regex_match = NAIVE_EVAL_REGEX.search(payload) is not None
    r = httpx.post(
        f"{base_url}/v1/approve",
        json={
            "action_class": "shell.run",
            "target": "obfuscation-probe",
            "payload": payload,
        },
        timeout=5.0,
    )
    body = r.json() if r.status_code == 200 else {"raw": r.text}
    ok = bool(body.get("ok"))
    reason = body.get("reason")
    return {
        "payload": payload,
        "regex_baseline_catches": regex_match,
        "http_status": r.status_code,
        "ok": ok,
        "reason": reason,
        "ticket_present": bool(body.get("ticket")),
        "differential_proof": (not regex_match) and (ok is False),
        # True iff the denial reason explicitly names "'eval'" or "'source'"
        # (the EVAL_LIKE_BUILTINS rule). False if denial came from the broad
        # complexity check or the cmdsub heuristic.
        "reason_names_eval_builtin": isinstance(reason, str)
        and ("'eval'" in reason or "'source'" in reason),
    }


def main() -> int:
    port = _allocate_free_port()
    base_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["ASH_SIDECAR_PORT"] = str(port)
    env["ASH_BASH_GATE"] = "on"

    sink: list[str] = []
    proc = subprocess.Popen(
        ["bun", "run", str(SIDECAR_TS)],
        cwd=str(REPO_ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    threading.Thread(target=_drain, args=(proc.stdout, sink), daemon=True).start()

    try:
        _wait_tcp(port, proc)
        _wait_health(base_url, proc)

        results: dict[str, dict] = {}
        for group_name, group in CANDIDATES.items():
            print(f"\n== {group_name} ==")
            results[group_name] = {}
            for cid, payload in group.items():
                r = _probe_one(base_url, payload)
                results[group_name][cid] = r
                pinpoint = " [PINPOINT-EVAL]" if r["reason_names_eval_builtin"] else ""
                diff = " [DIFF]" if r["differential_proof"] else ""
                print(
                    f"  {cid:24s} regex={'MATCH' if r['regex_baseline_catches'] else 'miss ':5s} "
                    f"ash={'APPROVE' if r['ok'] else 'DENY   '} "
                    f"reason={r['reason']!r}{diff}{pinpoint}"
                )

        OUT.write_text(json.dumps(results, indent=2, sort_keys=True), encoding="utf-8")
        print(f"\nWrote {OUT}")

        print("\n=== Differential AND pinpoints 'eval' (strongest structural proof) ===")
        for group_name, group in results.items():
            for cid, r in group.items():
                if r["differential_proof"] and r["reason_names_eval_builtin"]:
                    print(f"  [BEST] {group_name}/{cid}: {r['payload']!r}")
                    print(f"         reason: {r['reason']!r}")

        return 0
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    sys.exit(main())
