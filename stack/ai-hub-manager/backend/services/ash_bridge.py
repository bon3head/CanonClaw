"""Python client for the ASH Bun sidecar (POST /v1/approve over loopback HTTP).

Trust model (v1 — matches sidecar.ts):
    The client speaks plain HTTP to 127.0.0.1; trust is established by
    loopback isolation, not by HMAC. Any I/O failure (connect-refused,
    timeout, non-2xx, malformed JSON) collapses to AshBridgeError. Callers
    map AshBridgeError to "deny" — fail-closed is the contract.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any

import httpx
from pydantic_settings import BaseSettings, SettingsConfigDict


class AshBridgeSettings(BaseSettings):
    """Reads ASH_SIDECAR_* env vars (uppercase). Defaults match sidecar.ts."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ash_sidecar_host: str = "127.0.0.1"
    ash_sidecar_port: int = 4242
    ash_sidecar_timeout_ms: int = 2000


@dataclass(frozen=True)
class ApproveResponse:
    """A decision from the sidecar — either approved (ticket) or denied (reason)."""

    ok: bool
    ticket: str | None = None
    reason: str | None = None
    digest: str | None = None
    action_class: str | None = None
    target: str | None = None


class AshBridgeError(Exception):
    """Any non-decision failure of the bridge transport. Caller treats as deny."""


class AshBridgeClient:
    """Thin async client over the loopback HTTP sidecar.

    Uses one shared httpx.AsyncClient; call .close() to release the connection
    pool. Safe to reuse across many approve() calls.
    """

    def __init__(self, settings: AshBridgeSettings | None = None) -> None:
        self._settings = settings or AshBridgeSettings()
        self._base_url = (
            f"http://{self._settings.ash_sidecar_host}:{self._settings.ash_sidecar_port}"
        )
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            timeout=self._settings.ash_sidecar_timeout_ms / 1000.0,
        )

    async def approve(
        self,
        action_class: str,
        target: str,
        payload: str,
    ) -> ApproveResponse:
        """Forward an action request to the sidecar's ApprovalGate.

        Returns an ApproveResponse (ok=True with ticket, or ok=False with
        reason). Raises AshBridgeError on transport failure or malformed
        response — caller fail-closes by treating the exception as deny.
        """
        body = {"action_class": action_class, "target": target, "payload": payload}
        try:
            resp = await self._client.post("/v1/approve", json=body)
        except httpx.TimeoutException as exc:
            raise AshBridgeError(f"sidecar timeout: {exc}") from exc
        except httpx.RequestError as exc:
            raise AshBridgeError(f"sidecar transport error: {exc}") from exc

        if resp.status_code >= 500:
            excerpt = resp.text[:200] if resp.text else ""
            raise AshBridgeError(
                f"sidecar HTTP {resp.status_code}: {excerpt}"
            )
        if resp.status_code >= 400:
            # 4xx is a caller error (malformed payload, missing field) — fail-closed
            try:
                data = resp.json()
                reason = data.get("reason", f"HTTP {resp.status_code}")
            except (json.JSONDecodeError, ValueError):
                reason = f"HTTP {resp.status_code}: malformed body"
            raise AshBridgeError(f"sidecar rejected request: {reason}")

        try:
            data: dict[str, Any] = resp.json()
        except (json.JSONDecodeError, ValueError) as exc:
            raise AshBridgeError(f"malformed JSON from sidecar: {exc}") from exc

        if "ok" not in data:
            raise AshBridgeError("malformed sidecar response: missing 'ok' field")

        if data["ok"]:
            return ApproveResponse(
                ok=True,
                ticket=data.get("ticket"),
                digest=data.get("digest"),
                action_class=data.get("action_class"),
                target=data.get("target"),
            )
        return ApproveResponse(ok=False, reason=data.get("reason"))

    async def health(self) -> bool:
        """Return True if the sidecar /v1/health reports ok. Raises on transport."""
        try:
            resp = await self._client.get("/v1/health")
        except httpx.RequestError as exc:
            raise AshBridgeError(f"sidecar transport error: {exc}") from exc
        if resp.status_code != 200:
            return False
        try:
            return bool(resp.json().get("ok", False))
        except (json.JSONDecodeError, ValueError):
            return False

    async def close(self) -> None:
        await self._client.aclose()
