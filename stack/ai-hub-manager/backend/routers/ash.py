"""Phase 5 SUB-E — ASH proxy router: POST /api/v1/ash/approve.

Proxies bash-injection approval requests from the FastAPI hub manager to the
Bun sidecar via AshBridgeClient. This is the production wiring that proves
WHERE the gate sits in the stack — the gate logic itself lives in the sidecar.

Trust model:
    AshBridgeError (any transport failure) → HTTP 502. Fail-closed always.
    The client is injected via Depends so tests can override without a real sidecar.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.deps import get_ash_bridge_client
from backend.services.ash_bridge import AshBridgeClient, AshBridgeError, ApproveResponse

router = APIRouter(prefix="/api/v1/ash", tags=["ash"])


class AshApproveRequest(BaseModel):
    """Body for POST /api/v1/ash/approve."""

    action_class: str
    target: str
    payload: str


class AshApproveResponse(BaseModel):
    """Structured response from the ASH gate (mirrors ApproveResponse dataclass)."""

    ok: bool
    ticket: str | None = None
    reason: str | None = None
    digest: str | None = None
    action_class: str | None = None
    target: str | None = None


@router.post("/approve", response_model=AshApproveResponse)
async def ash_approve(
    body: AshApproveRequest,
    client: AshBridgeClient = Depends(get_ash_bridge_client),
) -> AshApproveResponse:
    """Proxy an action approval request to the Bun ASH sidecar.

    Returns a structured decision (ok=True with ticket, or ok=False with
    reason). Never returns ok=True on transport failure — AshBridgeError
    always maps to HTTP 502 so callers can treat 5xx as denied.
    """
    try:
        result: ApproveResponse = await client.approve(
            action_class=body.action_class,
            target=body.target,
            payload=body.payload,
        )
    except AshBridgeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    return AshApproveResponse(
        ok=result.ok,
        ticket=result.ticket,
        reason=result.reason,
        digest=result.digest,
        action_class=result.action_class,
        target=result.target,
    )
