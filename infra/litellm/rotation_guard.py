# infra/litellm/rotation_guard.py
"""Rotation Guard - per-error-kind cooldown escalation for the LiteLLM proxy.

CanonClaw infrastructure adapter. Spec:
docs/superpowers/specs/2026-07-06-rotation-guard-design.md
Wired via `litellm_settings: callbacks: rotation_guard.guard_instance`
(module resolves relative to the config file - get_instance_fn).

Fail-open by construction: a missing or malformed policy file turns the
guard into a NO-OP, never a crash.
"""

import asyncio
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
        # F2: _deadline reads these leaves unconditionally; a kind present without its
        # leaves would arm a KeyError at failure time. Reject here so the guard NO-OPs.
        ladder_leaves = {
            "daily": ("floor_s", "cap_s"),
            "minute": ("base_s", "ceiling_s"),
            "server": ("base_s", "ceiling_s"),
        }
        for kind, leaves in ladder_leaves.items():
            if kind not in policy["ladders"]:
                raise ValueError(f"rotation policy missing ladder: {kind}")
            for leaf in leaves:
                if leaf not in (policy["ladders"][kind] or {}):
                    raise ValueError(
                        f"rotation policy ladder '{kind}' missing key: {leaf}"
                    )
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
        self._state: Dict[str, Dict[str, Any]] = {}
        self._lock = asyncio.Lock()

    def _classify(self, text: str, status: Optional[int]) -> str:
        markers = self._policy["markers"].get("daily", []) if self._policy else []
        if any(m in text for m in markers):
            return "daily"
        if status == 429 or any(p in text for p in _MINUTE_PHRASES):
            if status == 429 and not any(p in text for p in _MINUTE_PHRASES):
                verbose_proxy_logger.warning(
                    f"rotation-guard unclassified-429 body={text[:160]}"
                )
            return "minute"
        return "server"

    @staticmethod
    def _retry_after_seconds(exception: Any) -> Optional[float]:
        # audit F2: 3-tier header chain mirroring litellm's own _get_response_headers
        # (exception_mapping_utils.py:173-189) — RateLimitError sets .response.headers,
        # never a top-level .headers; .litellm_response_headers is the third real tier.
        headers = getattr(exception, "headers", None)
        if not headers:
            response = getattr(exception, "response", None)
            headers = getattr(response, "headers", None) if response is not None else None
        if not headers:
            headers = getattr(exception, "litellm_response_headers", None)
        if not headers:
            return None
        try:
            value = headers.get("retry-after") or headers.get("Retry-After")
            return float(value) if value is not None else None
        except (TypeError, ValueError, AttributeError):
            return None

    def _deadline(
        self, kind: str, strikes: int, retry_after: Optional[float]
    ) -> float:
        ladders = self._policy["ladders"]  # type: ignore[index]
        now = time.time()
        if kind == "daily":
            lad = ladders["daily"]
            return now + min(
                max(float(lad["floor_s"]), 20.0 * (2 ** (strikes - 1))),
                float(lad["cap_s"]),
            )
        lad = ladders[kind]
        if kind == "minute" and strikes == 1 and retry_after is not None:
            return now + retry_after
        return now + min(
            float(lad["base_s"]) * (2 ** (strikes - 1)), float(lad["ceiling_s"])
        )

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
            kind = self._classify(text, status)
            async with self._lock:
                entry = self._state.setdefault(
                    dep_id, {"kind": None, "strikes": 0, "blocked_until": None}
                )
                entry["strikes"] += 1
                entry["kind"] = kind
                entry["blocked_until"] = self._deadline(
                    kind, entry["strikes"], self._retry_after_seconds(exception)
                )
                strikes = entry["strikes"]
                until = entry["blocked_until"]
            verbose_proxy_logger.info(
                f"rotation-guard action=block kind={kind} deployment={dep_id} "
                f"strikes={strikes} until={until:.0f}"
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
            allowed = []
            # F3 invariant: this read is deliberately lock-free. It is race-free ONLY
            # because no locked critical section in this class contains an await —
            # asyncio's cooperative scheduling means the dict cannot mutate mid-read.
            # If any `async with self._lock:` block ever gains an await, take the lock
            # here too.
            for dep in healthy_deployments:
                dep_id = (dep.get("model_info") or {}).get("id")
                entry = self._state.get(str(dep_id)) if dep_id else None
                if (
                    entry
                    and entry.get("blocked_until")
                    and entry["blocked_until"] > now
                ):
                    continue
                allowed.append(dep)
            if not allowed and self._policy.get("fail_open", True):
                verbose_proxy_logger.info(
                    f"rotation-guard action=fail-open model={model}"
                )
                return healthy_deployments
            return allowed
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard filter-hook contained: {e}")
            return healthy_deployments

    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        try:
            if self._policy is None:
                return
            dep_id = _deployment_id(kwargs)
            if dep_id is None:
                return
            async with self._lock:
                if dep_id in self._state and self._state[dep_id]["strikes"] > 0:
                    self._state[dep_id] = {
                        "kind": None,
                        "strikes": 0,
                        "blocked_until": None,
                    }
                    thawed = True
                else:
                    thawed = False
            if thawed:
                verbose_proxy_logger.info(
                    f"rotation-guard action=thaw deployment={dep_id}"
                )
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard success-hook contained: {e}")


guard_instance = RotationGuard()
