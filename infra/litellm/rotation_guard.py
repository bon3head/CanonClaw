# infra/litellm/rotation_guard.py
"""Rotation Guard - per-error-kind cooldown escalation for the LiteLLM proxy.

CanonClaw infrastructure adapter. Spec:
docs/superpowers/specs/2026-07-06-rotation-guard-design.md
Wired via `litellm_settings: callbacks: rotation_guard.guard_instance`
(module resolves relative to the config file - get_instance_fn).

Fail-open by construction: a missing or malformed policy file turns the
guard into a NO-OP, never a crash.
"""

import os
from typing import Optional

import yaml
from litellm._logging import verbose_proxy_logger
from litellm.integrations.custom_logger import CustomLogger

_DEFAULT_POLICY_FILENAME = "rotation-policy.yaml"


def _load_policy() -> Optional[dict]:
    path = os.environ.get(
        "ROTATION_POLICY_PATH",
        os.path.join(
            os.path.dirname(os.path.abspath(__file__)), _DEFAULT_POLICY_FILENAME
        ),
    )
    try:
        with open(path, "r", encoding="utf-8") as f:
            policy = yaml.safe_load(f)
        if (
            not isinstance(policy, dict)
            or "ladders" not in policy
            or "markers" not in policy
        ):
            raise ValueError(f"malformed rotation policy: {path}")
        for kind in ("daily", "minute", "server"):
            if kind not in policy["ladders"]:
                raise ValueError(f"rotation policy missing ladder: {kind}")
        return policy
    except Exception as e:  # containment: guard must never break the proxy
        verbose_proxy_logger.error(
            f"rotation-guard policy load FAILED ({e}) - guard is NO-OP"
        )
        return None


class RotationGuard(CustomLogger):
    def __init__(self) -> None:
        super().__init__()
        self._policy = _load_policy()


guard_instance = RotationGuard()
