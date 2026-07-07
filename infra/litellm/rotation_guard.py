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
import time
from typing import Any, Dict, List, Optional

import yaml
from litellm._logging import verbose_proxy_logger
from litellm.integrations.custom_logger import CustomLogger

_DEFAULT_POLICY_FILENAME = "rotation-policy.yaml"

_MINUTE_PHRASES = (
    "rate limit",
    "too many requests",
    "requests per minute",
    "high demand",
)


def _deployment_id(kwargs: dict) -> Optional[str]:
    litellm_params = kwargs.get("litellm_params") or {}
    model_info = litellm_params.get("model_info") or {}
    dep_id = model_info.get("id")
    return str(dep_id) if dep_id else None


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
        self._blocked_until: Dict[str, float] = {}

    async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time):
        try:
            if self._policy is None:
                return
            dep_id = _deployment_id(kwargs)
            if dep_id is None:
                return
            exception = kwargs.get("exception")
            text = str(exception or "").lower()
            status = getattr(exception, "status_code", None)
            markers = self._policy["markers"].get("daily", [])
            if any(m in text for m in markers):
                kind = "daily"
                lad = self._policy["ladders"]["daily"]
                until = time.time() + float(lad["floor_s"])
            elif status == 429:
                if not any(p in text for p in _MINUTE_PHRASES):
                    verbose_proxy_logger.warning(
                        f"rotation-guard unclassified-429 body={text[:160]}"
                    )
                kind = "minute"
                lad = self._policy["ladders"]["minute"]
                until = time.time() + float(lad["base_s"])
            else:
                return
            self._blocked_until[dep_id] = until
            verbose_proxy_logger.info(
                f"rotation-guard action=block kind={kind} deployment={dep_id} "
                f"strikes=1 until={until:.0f}"
            )
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard failure-hook contained: {e}")

    async def async_filter_deployments(
        self, model: str, healthy_deployments: List, **_kwargs: Any
    ) -> List[dict]:
        try:
            if self._policy is None or not healthy_deployments:
                return healthy_deployments
            now = time.time()
            allowed = [
                dep
                for dep in healthy_deployments
                if self._blocked_until.get(
                    str((dep.get("model_info") or {}).get("id")), 0
                )
                <= now
            ]
            if not allowed and self._policy.get("fail_open", True):
                verbose_proxy_logger.info(
                    f"rotation-guard action=fail-open model={model}"
                )
                return healthy_deployments
            return allowed
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard filter-hook contained: {e}")
            return healthy_deployments


guard_instance = RotationGuard()
